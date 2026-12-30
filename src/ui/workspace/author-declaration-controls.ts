import { contentIdKey, type ContentId } from '../../data-services/authoring/content-id';
import type { AuthorContentChoice, AuthorContentSelection, AuthorContentSession, AuthorContentOwner } from '../../data-services/authoring/author-content-session';
import type { AuthorContentMode, AuthorContentRead, AuthorContentSource } from '../../data-services/authoring/author-content-sources';
import { prepareAuthorDeclarationRestore, type AuthorDeclarationRestorePlan } from '../../data-services/authoring/author-declaration-restore';
import { escapeHtml } from '../presentation/view-format';
import type { UIContext } from '../runtime/context-contracts';
import { authorVersionAction, type AuthorFileVersionTarget } from './author-file-versions';

import type { AuthorDeclarationView } from './author-view-contracts';
export type { AuthorDeclarationView } from './author-view-contracts';
type Ready = Extract<AuthorContentRead, { kind: 'ready' }>;
type ModeAction = ReturnType<typeof authorVersionAction>;
export type AuthorContentVersionPort =
  Pick<AuthorContentSession, 'probe' | 'choose' | 'choice' | 'choices' | 'selection' | 'selections' | 'restoration' | 'clear' | 'subscribe' | 'subscribeChanges'>;
type Probe = { pending: true } | { pending: false; error?: string; retry?: boolean; label?: string };

export const contentModeLabel = { baseline: '上一大版本', lastRunnable: '上次可运行', current: '当前编辑' } as const;

const message = (error: unknown) => error instanceof Error ? error.message : String(error);

export function authorChoiceTitle(choice: AuthorContentSelection): string {
  if (choice.kind === 'unavailable') return choice.key.id;
  const value = choice.value as Record<string, unknown> | null;
  const name = value && ['displayName', 'name', 'title', 'openingTitle', 'label']
    .map(key => value[key]).find(field => typeof field === 'string' && field.trim());
  return typeof name === 'string' ? name : choice.key.id;
}

/** Ephemeral Ribbon/UI controls only; the author session alone owns accepted choices. */
export class AuthorDeclarationControls {
  readonly key: ContentId;
  readonly encoded: string;
  private readonly probes = new Map<AuthorContentMode, Probe>();
  private readonly epoch?: string;
  private current?: Ready;
  private waiting?: 'read' | 'clear' | 'review' | 'restore';
  private notice = '';
  private selection?: AuthorContentSelection;
  private blocked?: ReturnType<AuthorContentVersionPort['restoration']>;
  private restore?: AuthorDeclarationRestorePlan;

  private action = 0;
  private dead = false;
  private release?: () => void;

  constructor(readonly session: AuthorContentVersionPort,
    private target: AuthorFileVersionTarget & { readonly contentId: ContentId },
    private readonly live: () => boolean,
    private readonly update: (sourceChanged: boolean) => void) {
    this.key = Object.freeze({ ...target.contentId });
    this.encoded = contentIdKey(this.key);
    this.epoch = target.runtime.workingCopies.authorSnapshot(target.copy.recordId)?.root?.recordEpoch;
    this.selection = session.selection(this.key,this.referenceOwnerStamp());
    this.blocked = session.restoration(target.copy.recordId, this.key);
  }

  attach(): void {
    this.release = this.session.subscribe(this.key, reason => {
      if (!this.active()) return;
      const next = this.session.selection(this.key,this.referenceOwnerStamp());
      const blocked = this.session.restoration(this.target.copy.recordId, this.key);
      const changed = this.selection !== next || this.blocked !== blocked;
      this.selection = next;
      this.blocked = blocked;
      if (changed) {
        this.cancelRestore();
        if (this.waiting !== 'read') this.waiting = undefined;
      }
      if (reason === 'lastRunnable') { this.probe('lastRunnable'); if (!changed) this.update(false); }
      // Accepted choices don't invalidate all the available sources. A provider
      // without its own current value needs that value only when the view uses it.
      if (!next && !blocked && !this.probes.has('current')) this.loadCurrent();
      if (changed) this.update(true);
    },this.referenceOwnerStamp());
    this.probe('baseline');
    this.probe('lastRunnable');
    this.loadCurrent();
  }

  matches(target: AuthorFileVersionTarget): boolean {
    return this.target.copy.recordId === target.copy.recordId && this.epoch ===
      target.runtime.workingCopies.authorSnapshot(target.copy.recordId)?.root?.recordEpoch;
  }

  updateTarget(target: AuthorFileVersionTarget & { readonly contentId: ContentId }): void {
    const changed = this.target.copy !== target.copy || this.target.contentValue !== undefined && target.contentValue === undefined;
    this.target = target;
    if (changed) {
      this.current = undefined;
      this.probes.delete('current');
      this.loadCurrent();
    }
  }

  referenceOwner(): string { return this.target.copy.recordId; }
  referenceOwnerStamp():AuthorContentOwner|undefined {return this.epoch?{recordId:this.referenceOwner(),recordEpoch:this.epoch}:undefined;}

  view(): AuthorDeclarationView {
    const key = this.key;
    const preference = this.session.restoration(this.target.copy.recordId, key);
    if (preference) return { key, mode: 'current', blocked: true,
      unavailable: { message: preference.kind === 'loading' ? '正在恢复编辑包的版本选择…' : preference.message } };
    const choice = this.session.selection(key,this.referenceOwnerStamp());
    if (choice) {
      const { copy, runtime } = this.target;
      const epoch = runtime.workingCopies.authorSnapshot(copy.recordId)?.root?.recordEpoch;
      if (choice.source.recordId !== copy.recordId || choice.source.recordEpoch !== epoch) {
        return { key, mode: choice.mode, unavailable: { message: '这条历史选择不属于当前作者工程，可切回当前编辑。' } };
      }
      if (choice.kind === 'unavailable') return { key, mode: choice.mode,
        unavailable: { message: choice.message } };
      return { key, mode: choice.mode, choice, value: choice.value, source: choice.source };
    }
    return { key, mode: 'current', value: this.target.contentValue !== undefined ? this.target.contentValue : this.current?.value,
      source: this.current?.source };
  }

  dispose(): void {
    this.dead = true;
    this.release?.();
    this.cancelRestore();
  }

  private active(): boolean { return !this.dead && this.live(); }

  private loadCurrent(): void {
    if (this.target.contentValue === undefined && !this.selection && !this.blocked) this.probe('current');
  }

  private probe(mode: AuthorContentMode): void {
    const pending = { pending: true } as const;
    this.probes.set(mode, pending);
    // Only this key, mode and generation can settle this slot.
    void this.session.probe(this.key, mode,this.referenceOwnerStamp()).then(read => {
      if (!this.active() || this.probes.get(mode) !== pending) return;
      this.probes.set(mode, read.kind === 'ready' ? { pending: false, label: read.source.label }
        : { pending: false, error: read.message, retry: read.reason === 'read-failed' || read.reason === 'stale' });
      // A quick choice may have hidden the current body while it was being read.
      // Keep its matching revision for a subsequent return, but don't repaint a historical view.
      const loadedCurrent = mode === 'current' && this.target.contentValue === undefined && read.kind === 'ready';
      if (loadedCurrent) this.current = read;
      this.update(loadedCurrent && !this.selection && !this.blocked);
    });
  }

  change(action: ModeAction): string | undefined {
    if (!action || !this.active() || this.waiting === 'restore') return;
    if (action === 'cancel') {
      this.action++;
      this.cancelRestore();
      this.waiting = undefined;
      this.notice = '';
      this.update(false);
      return;
    }
    if (action === 'use') { void this.use(); return; }
    const mode = action === 'trial' ? 'lastRunnable' : action;
    const probe = this.probes.get(mode);
    if (probe && !probe.pending && probe.retry && (mode !== this.view().mode || mode === 'current' && !this.selection)) {
      this.probe(mode);
      this.update(false);
      return;
    }
    if (mode !== 'current' && mode !== this.view().mode && (!probe || probe.pending || probe.error)) return;
    if (action === 'current') return this.clear();
    const blocked = this.target.historyBlocked?.();
    if (blocked) return blocked;
    const serial = ++this.action;
    this.cancelRestore();
    this.waiting = 'read';
    this.notice = '';
    this.update(false);
    void this.session.choose(this.key, action === 'trial' ? 'lastRunnable' : 'baseline',
      () => this.active() && serial === this.action && !this.target.historyBlocked?.(),this.referenceOwnerStamp()).then(result => {
      if (!this.active() || serial !== this.action) return;
      this.waiting = undefined;
      if (result.kind === 'unavailable') this.notice = result.message;
      this.update(false);
    });
  }

  clear(): string | undefined {
    const blocked = this.target.historyBlocked?.();
    if (blocked) return blocked;
    if (!this.active() || this.waiting === 'restore' || this.waiting === 'clear') return;
    this.action++;
    this.cancelRestore();
    this.waiting = 'clear';
    this.notice = '';
    const serial = this.action;
    void this.session.clear(this.key,this.referenceOwnerStamp()).then(problem => {
      if (!this.active() || this.action !== serial) return;
      this.waiting = undefined;
      if (problem) this.notice = problem;
      this.update(false);
    });
    this.update(false);
  }

  private cancelRestore(): void {
    this.restore?.cancel();
    this.restore = undefined;
  }

  private async use(): Promise<void> {
    const choice = this.view().choice;
    if (!choice || this.waiting) return;
    const serial = this.restore ? this.action : ++this.action;
    const current = () => this.active() && serial === this.action && this.session.choice(this.key,this.referenceOwnerStamp()) === choice;
    const blocked = () => this.target.historyBlocked?.() ?? this.target.declarationRestoreBlocked?.();
    this.notice = '';
    if (!this.restore) {
      this.waiting = 'review';
      this.update(false);
      try {
        const plan = await prepareAuthorDeclarationRestore(this.target.runtime.workingCopies, choice, { isCurrent: current, blocked });
        if (current()) this.restore = plan;
        else plan.cancel();
      } catch (error) {
        if (current()) this.notice = message(error);
      } finally {
        if (current()) { this.waiting = undefined; this.update(false); }
      }
      return;
    }
    const plan = this.restore;
    this.waiting = 'restore';
    this.update(false);
    try {
      const next = await plan.confirm();
      // Accepting a working revision may synchronously replace the bound view.
      // The confirmed write was already authorized; only clear the exact consumed choice.
      const bound = current();
      if (bound) {
        this.waiting = undefined;
        this.restore = undefined;
      }
      if (this.session.choice(this.key,choice.source) === choice) {
        const problem = await this.session.clear(this.key,choice.source);
        if (problem && this.active()) this.notice = '已替换当前工作稿，但' + problem;
      }
      if (bound && this.active() && serial === this.action && next.changed) this.target.onChanged?.(next.copy);
    } catch (error) {
      if (current()) this.notice = '未替换当前编辑：' + message(error);
    } finally {
      if (this.active() && serial === this.action) {
        this.cancelRestore();
        this.waiting = undefined;
        this.update(false);
      }
    }
  }

  reflect(root: ParentNode): void {
    const { mode, choice, blocked: loading, unavailable: sourceIssue } = this.view();
    const status = root.querySelector<HTMLElement>('[data-author-version-status]');
    const text = this.statusMessage();
    if (status && status.textContent !== text) { status.textContent = text; status.title = text; status.hidden = !text; }
    const notice = root.querySelector<HTMLElement>('[data-author-confirmation-slot]');
    if (notice) {
      if (this.restore && notice.dataset.plan !== String(this.action)) {
        notice.innerHTML = this.confirmation({ escapeHtml });
        notice.dataset.plan = String(this.action);
      } else if (!this.restore && notice.firstChild) {
        notice.replaceChildren();
        delete notice.dataset.plan;
      }
      const wrapper = notice.closest<HTMLElement>('.editor-workspace__ribbon-notice');
      if (wrapper) wrapper.hidden = !this.restore;
    }
    const restoring = this.waiting === 'restore';
    const blocked = this.target.historyBlocked?.() ?? this.target.declarationRestoreBlocked?.();
    for (const button of root.querySelectorAll<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version]')) {
      const action = authorVersionAction(button);
      if (action === 'use') {
        const label = button.querySelector('[data-author-version-label]') ?? button;
        const text = this.waiting === 'review' ? '正在核对…' : restoring ? '正在替换…'
          : this.restore ? '确认替换此声明' : '设为当前编辑版';
        if (label.textContent !== text) label.textContent = text;
        button.disabled = !choice || !!this.waiting || !!blocked;
        button.title = blocked ?? '仅替换这条声明，可撤销，不会采用到当前游戏。';
        button.classList.toggle('mini-action--danger', !!this.restore);
      } else if (action === 'cancel') {
        button.hidden = !this.restore && this.waiting !== 'review';
        button.disabled = restoring;
      } else if (action) {
        const next = action === 'trial' ? 'lastRunnable' : action;
        const probe = this.probes.get(next);
        const checking = next !== 'current' && next !== mode && (!probe || probe.pending);
        const error = probe && !probe.pending && (next !== mode || next === 'current' && !this.selection) ? probe.error : undefined;
        const retry = !!error && probe && !probe.pending && probe.retry;
        const title = checking ? '正在检查' + contentModeLabel[next] + '…'
          : retry ? '读取失败：' + error + '；点击重试' : error || (next === mode ? sourceIssue?.message : undefined)
            || (probe && !probe.pending && probe.label) || contentModeLabel[next];
        button.setAttribute('aria-pressed', String(next === mode && !loading));
        button.disabled = restoring || (next === 'current' && this.waiting === 'clear') || checking || (!!error && !retry && next !== 'current');
        button.toggleAttribute('data-author-version-unavailable', !!error && !retry);
        button.title = title;
        button.setAttribute('aria-label', contentModeLabel[next] + (checking || error ? '：' + title : ''));
        // If the persisted choice is unknown, no button pretends its value is current.
        if (loading && next !== 'current') button.disabled = true;
      }
    }
  }

  private statusMessage(): string {
    const view = this.view();
    return this.notice || (this.waiting === 'clear' ? '正在切回当前编辑…' : undefined)
      || view.unavailable?.message || (this.waiting === 'read' ? '正在读取所选版本…' : undefined)
      || (view.choice ? contentModeLabel[view.mode] + ' · ' + view.choice.source.label + ' · 只读；下次预备会使用此版本。' : '');
  }

  status(ctx: Pick<UIContext, 'escapeHtml'>): string {
    const text = ctx.escapeHtml(this.statusMessage());
    return '<span data-author-version-status role="status" title="' + text + '"' + (text ? '' : ' hidden') + '>' + text + '</span>';
  }

  confirmation(ctx: Pick<UIContext, 'escapeHtml'>): string {
    const plan = this.restore;
    if (!plan) return '';
    const e = ctx.escapeHtml;
    const changed = plan.changedFields.join('、');
    const pending = plan.pendingInputs.map(({ field }) => field).join('、');
    return '<div class="editor-author-version-confirmation" data-author-version-warning role="alert">'
      + '<strong>' + e('只替换“' + plan.name + '”（' + plan.key.id + '）') + '</strong>'
      + '<p>' + e('所选来源：' + plan.sourceLabel + '。' + (changed ? '覆盖字段：' + changed + '。' : '声明内容相同。')
        + (pending ? '丢弃此声明的待处理输入：' + pending + '。' : '')
        + '其他声明不变，可以撤销，不会采用。') + '</p></div>';
  }
}
