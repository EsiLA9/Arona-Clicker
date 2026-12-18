import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthorDeclarationView } from './author-declaration-controls';
import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { declarationKey } from '../../data-services/datapack/declarations';
import { parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { UIContext } from '../runtime/context';
import { entityRoute } from './entity-routes';
import type { AuthorSemanticReferenceResolution } from './author-semantic-reference';
import { editorToolIcon } from './editor-workspace';

type Source = Parameters<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>[2];
type Mode = 'current' | Source;
type DeclarationModeAction = Mode | 'trial';
type Historical = Awaited<ReturnType<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>>;
const labels = { current: '当前编辑版', baseline: '原版文件' } as const;
const versionTabs = {
  baseline: { label: '上一大版本', title: '查看作者工程明确关联的上一版声明。' },
  trial: { label: '上次可运行', title: '此声明上次从当前编辑版被引擎成功组织时的内容。不必实际开播；仅保存或还原不记录。' },
  current: { label: '当前编辑', title: '继续查看和编辑当前工作稿。' },
} as const;

const useLabel = '将此版本设为当前编辑版';
const limit = 256 * 1024;

export interface AuthorFileVersionTarget {
  readonly runtime: RuntimeWorkbenchPort;
  readonly copy: PackWorkingCopy;
  readonly path: string;
  /** A real author declaration, distinct from explicit raw-file tools. */
  readonly contentId?: ContentId;
  /** Existing provider's accepted projected value; never the uncommitted form text. */
  readonly contentValue?: unknown;
  readonly declarationRestoreBlocked?: () => string | undefined;
  readonly isCurrent: () => boolean;
  /** A still-composing field cannot be safely switched to another source. */
  readonly historyBlocked?: () => string | undefined;
  /** Some views still own form input that has not been submitted to the working copy. */
  readonly replacementBlocked?: () => string | undefined;
  readonly onChanged?: (next: PackWorkingCopy) => void;
  readonly renderReadOnly?: (ctx: UIContext, document: AuthorVersionDocument) => string;
}

export function hasAuthorFileVersionTarget(target: AuthorFileVersionTarget | undefined): target is AuthorFileVersionTarget {
  return Boolean(target && typeof target.runtime.readAuthorEditorFileVersion === 'function' && typeof target.runtime.makeAuthorEditorFileVersionCurrent === 'function'
    && target.runtime.workingCopies.isAuthorView(target.copy.recordId)
    && target.copy.baseline.some(file => file.path === target.path));
}

function currentBytes(copy: PackWorkingCopy, path: string): Blob {
  const file = copy.baseline.find(entry => entry.path === path)!;
  if (Object.prototype.hasOwnProperty.call(copy.changes, path)) return new Blob([copy.changes[path]]);
  return file.blob ?? new Blob([typeof file.content === 'string' ? file.content : new Uint8Array(file.content)]);
}

export type AuthorVersionDocument = { path: string; text?: string; truncated: boolean; scope?: string; value?: Record<string, unknown> };

export interface AuthorFileView {
  readonly generation: number;
  readonly declaration?: AuthorDeclarationView;
  readonly historical?: {
    readonly source: Source;
    readonly recordId: string;
    readonly path: string;
    readonly document?: AuthorVersionDocument;
  };
  /** The current same-Mod project is a separate navigation target, never an input to historical projection. */
  readonly semanticReference?: { resolve(tables: readonly string[], id: string): AuthorSemanticReferenceResolution };
  /** A working callback cannot outlive its active document and source mode. */
  readonly canWrite: () => boolean;
}
async function previewBytes(path: string, bytes: Blob, json = /\.json$/i.test(path)): Promise<AuthorVersionDocument> {
  const truncated = bytes.size > limit;
  let text: string | undefined;
  if (json || /\.(md|txt|csv|svg|xml|ya?ml)$/i.test(path)) {
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
        .decode(await bytes.slice(0, limit).arrayBuffer(), { stream: truncated });
    } catch { /* Invalid UTF-8 remains exact bytes; replacement never uses the preview. */ }
  }
  if (!json || truncated || text === undefined) return { path, text, truncated };
  try {
    const raw = parseAuthorJsonForRewrite(text.replace(/^\uFEFF/, ''), path);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { path, text, truncated };
    const identifiers: string[] = [];
    let count = 0;
    for (const [table, value] of Object.entries(raw)) {
      const label = entityRoute(table)?.label ?? table;
      if (Array.isArray(value)) {
        for (const row of value) {
          if (!row || typeof row !== 'object') continue;
          const id = declarationKey(table, row);
          if (typeof id === 'string' && id) {
            count++;
            if (identifiers.length < 8) {
              const name = [row.displayName, row.name, row.title, row.label].find(value => typeof value === 'string' && value.trim());
              identifiers.push(label + '：' + (name && name !== id ? name + '（' + id + '）' : id));
            }
          }
        }
      } else if (value !== null && typeof value === 'object') {
        count++;
        if (identifiers.length < 8) identifiers.push(label + '（配置）');
      }
    }
    return { path, text, truncated, value: raw as Record<string, unknown>, scope: identifiers.length ? identifiers.join('、')
      + (count > identifiers.length ? ' 等 ' + count + ' 项' : '') : '没有识别到带 ID 的声明或对象配置' };
  } catch {
    return { path, text, truncated }; // Duplicate keys or invalid JSON prevent a complete, trustworthy inventory.
  }
}

export function authorVersionRow(document: AuthorVersionDocument, table: string, key: string): Record<string, unknown> {
  if (!document.value) throw new Error(document.truncated
    ? '这份历史文件过大，未投影它的结构化字段。可查看文件原文片段。'
    : '这份历史文件不能判定为有效 JSON 声明。');
  const rows = document.value[table];
  const matches = Array.isArray(rows) ? rows.filter(row => declarationKey(table, row) === key) : [];
  if (matches.length !== 1) throw new Error(matches.length ? '此版同一文件内有多个同标识声明，不能选用其中一项。'
    : '这份历史文件中没有当前声明。不会借用其他文件或来源的同名内容。');
  return matches[0];
}

function replacementReason(target: AuthorFileVersionTarget): string | undefined {
  const { runtime, copy, path } = target;
  if (!target.isCurrent() || runtime.workingCopies.get(copy.recordId) !== copy) return '当前文件已变化，请重新选择版本。';
  if (runtime.workingCopies.authorSaveState(copy.recordId) === 'conflict') return '工作文件有保存冲突。请先处理冲突。';
  if (copy.fieldInputs?.some(input => input.path === path)) return '此文件有未完成的输入。处理后才能替换整份文件。';
  return target.replacementBlocked?.();
}

type VersionSelection = {
  source: Source; target: AuthorFileVersionTarget; version?: Historical['version']; document?: AuthorVersionDocument;
  scope?: string; status: string; confirming: boolean; waiting: boolean; scopePending?: boolean; content?: string;
};

export function authorVersionAction(control: Pick<HTMLElement, 'dataset'>): DeclarationModeAction | 'use' | 'cancel' | undefined {
  const id = control.dataset.authorVersion;
  return id === 'baseline' || id === 'trial' || id === 'current' || id === 'use' || id === 'cancel' ? id : undefined;
}

export function authorRawFileVersionAction(control: Pick<HTMLElement, 'dataset'>): Mode | 'use' | 'cancel' | undefined {
  const action = authorVersionAction(control);
  return action === 'trial' ? undefined : action;
}

const unavailableBaseline = '这份文件没有可读取的同路径原版。';
const originalFileOption = { label: labels.baseline, title: '查看作者工程中相同路径的原版文件，不是历史声明或采用产物。' };

export function authorVersionButtons(ribbon: boolean, target?: AuthorFileVersionTarget,
  options: { readonly baselineOnly?: boolean } = {}): string {
  const klass = ribbon ? 'editor-workspace__tool' : 'mini-action';
  const action = ribbon ? ' data-editor-workspace-action="author-file-version"' : '';
  const icons = { baseline: 'pack', trial: 'restart', current: 'edit' } as const;
  return (Object.entries(versionTabs) as [DeclarationModeAction, typeof versionTabs[DeclarationModeAction]][])
    .filter(([key]) => !options.baselineOnly || key !== 'trial').map(([key, declarationOption]) => {
    const option = options.baselineOnly && key === 'baseline' ? originalFileOption : declarationOption;
    const unavailable = key === 'baseline' && target
      && target.runtime.hasAuthorEditorFileVersion?.(target.copy.recordId, target.path, 'baseline') === false
      ? unavailableBaseline : undefined;
    const hint = unavailable ? ` disabled data-author-version-unavailable aria-label="${option.label}：${unavailable}"` : '';
    return `<button type="button" class="${klass}" data-author-version="${key}" data-editor-key="author-version:${key}"${action}
      aria-pressed="${key === 'current'}" title="${unavailable ?? option.title}"${hint}>${ribbon ? editorToolIcon(icons[key]) : ''}<span>${option.label}</span></button>`;
  }).join('')
    + `<button type="button" class="${klass}" data-author-version="use" data-editor-key="author-version:use"${action}
      disabled>${ribbon ? editorToolIcon('check') : ''}<span data-author-version-label>设为当前编辑版</span></button>
      <button type="button" class="${klass}" data-author-version="cancel" data-editor-key="author-version:cancel"${action} hidden>取消替换</button>`;
}

export class AuthorFileVersionSelection {
  private selected?: VersionSelection;

  current(): VersionSelection | undefined {
    if (this.selected && !this.selected.target.isCurrent()) this.clear();
    return this.selected;
  }

  clear(): void { this.selected = undefined; }

  /** Reading a historical file never changes the working copy or its accepted revision. */
  choose(source: Mode, target: AuthorFileVersionTarget, refresh: () => void, showLoading = true): void {
    if (this.current()?.waiting) return;
    if (source === 'current') { this.clear(); refresh(); return; }
    if (source !== 'baseline' || !hasAuthorFileVersionTarget(target) || !target.isCurrent()) return;
    const item: VersionSelection = { source, target, status: '正在读取这份历史文件…', confirming: false, waiting: false };
    this.selected = item;
    if (showLoading) refresh();
    const stillReading = () => this.selected === item && target.isCurrent();
    const { runtime, copy, path } = target;
    void runtime.readAuthorEditorFileVersion(copy.recordId, path, source).then(async result => {
      if (!stillReading()) return;
      const document = await previewBytes(path, result.file.bytes, result.file.kind === 'json' || /\.json$/i.test(path));
      if (!stillReading()) return;
      item.version = result.version; item.document = document;
      item.status = labels[source] + ' · r' + result.version.revision + ' · 只读';
      refresh();
    }).catch(() => {
      if (!stillReading()) return;
      item.status = unavailableBaseline;
      refresh();
    });
  }

  cancel(refresh: () => void): void {
    const item = this.current();
    if (item && !item.waiting) { item.confirming = false; item.scopePending = false; refresh(); }
  }

  async use(refresh: () => void, onUsed?: () => void): Promise<void> {
    const item = this.current();
    if (!item?.version || item.waiting || item.scopePending) return;
    const { target, version } = item;
    if (replacementReason(target)) { item.confirming = false; refresh(); return; }
    if (!item.confirming) {
      item.confirming = true;
      item.scopePending = true;
      refresh();
      const { copy, path } = target;
      try {
        const working = await previewBytes(path, currentBytes(copy, path));
        if (this.selected !== item || !target.isCurrent() || !item.confirming) return;
        item.scope = working.scope;
      } catch { /* Unknown scope must remain visibly unknown. */ }
      item.scopePending = false;
      refresh();
      return;
    }
    item.waiting = true;
    refresh();
    try {
      const next = await target.runtime.makeAuthorEditorFileVersionCurrent(version, target.copy, () =>
        this.selected === item && !replacementReason(target));
      if (this.selected === item) {
        this.clear();
        onUsed?.();
      }
      if (next !== target.copy) target.onChanged?.(next);
    } catch (error) {
      if (this.selected === item) item.status = '未替换工作稿：' + (error instanceof Error ? error.message : String(error));
    } finally {
      item.waiting = false; item.confirming = false;
      refresh();
    }
  }

  reflect(root: ParentNode): void {
    const item = this.current();
    const reason = item ? replacementReason(item.target) : undefined;
    if (item?.confirming && reason && !item.waiting) { item.confirming = false; item.scopePending = false; }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-author-version]')) {
      const action = authorRawFileVersionAction(button);
      if (!action) continue;
      if (action === 'use') {
        button.disabled = !item?.version || Boolean(reason) || Boolean(item.waiting || item.scopePending);
        const label = button.querySelector('[data-author-version-label]') ?? button;
        const text = item?.waiting ? '正在替换…' : item?.scopePending ? '核对影响范围…' : item?.confirming ? '确认替换整份文件' : '设为当前编辑版';
        if (label.textContent !== text) label.textContent = text;
        button.classList.toggle('mini-action--danger', Boolean(item?.confirming));
        button.title = reason ?? '把所选历史文件放回当前工作稿，即可编辑或试播。不会采用到正式游戏。';
      } else if (action === 'cancel') {
        button.hidden = !item?.confirming;
        button.disabled = Boolean(item?.waiting);
      } else {
        button.setAttribute('aria-pressed', String(action === (item?.source ?? 'current')));
        button.disabled = Boolean(item?.waiting) || button.hasAttribute('data-author-version-unavailable');
      }
    }
  }

  notice(ctx: Pick<UIContext, 'escapeHtml'>): string {
    const item = this.current();
    if (!item) return '';
    const e = ctx.escapeHtml;
    const blocked = item.version ? replacementReason(item.target) : undefined;
    const unknown = '无法完整列出（可能文件过大、格式无效或不是可识别的 JSON 声明）';
    return `<p role="status" data-author-version-status>${e(item.status)}${blocked ? ' · ' + e(blocked) : ''}</p>
      ${item.confirming ? `<div role="alert" data-author-version-warning><p>将以所选历史版替换整份文件，覆盖当前工作稿里的同文件声明与配置，不是只替换当前这一个对象。可以从作者文件历史撤销，不会采用到游戏或改动存档。</p>
        <p>${e(/\.json$/i.test(item.target.path) ? '当前文件：' + (item.scope ?? unknown) + '。所选版本：'
          + (item.document?.scope ?? unknown) + '。' : '替换范围：' + item.target.path + ' 的全部内容（包括未显示的部分）。')}</p></div>` : ''}`;
  }

  content(ctx: UIContext): string {
    const item = this.current();
    if (!item?.document) return '';
    if (item.content !== undefined) return item.content;
    const doc = item.document;
    const e = ctx.escapeHtml;
    let view;
    let diagnostic = '';
    try { view = item.target.renderReadOnly?.(ctx, doc); }
    catch (error) { diagnostic = error instanceof Error ? error.message : String(error); }
    return item.content = this.sourceDescription(ctx) + (view || (diagnostic ? '<p>' + e(diagnostic) + '</p>' : '')) + this.rawText(ctx);
  }

  sourceDescription(ctx: Pick<UIContext, 'escapeHtml'>): string {
    const item = this.current();
    return item ? `<p class="editor-author-hint">文件：<code>${ctx.escapeHtml(item.target.path)}</code></p>` : '';
  }

  rawText(ctx: Pick<UIContext, 'escapeHtml'>): string {
    const doc = this.current()?.document;
    if (!doc) return '';
    return doc.text === undefined ? '<p>此文件没有可显示的 UTF-8 文本；原始字节不变。</p>'
      : `<details data-editor-key="author-historical-text"><summary>${doc.truncated ? '文件原文（开头 256 KiB）' : '文件原文'}</summary><pre>${ctx.escapeHtml(doc.text)}</pre></details>`;
  }
}

export function openAuthorFileVersions(target: AuthorFileVersionTarget, trigger: HTMLElement): void {
  const { runtime, copy, path, isCurrent, onChanged } = target;
  if (!hasAuthorFileVersionTarget(target) || !isCurrent()
    || trigger.ownerDocument.querySelector('dialog.author-version-dialog[open]')) return;
  const isJson = /\.json$/i.test(path);
  const fileHistorySources = ['baseline'] as const;
  const fileModes = ['current', ...fileHistorySources] as const;
  const dialog = trigger.ownerDocument.createElement('dialog');
  dialog.className = 'author-version-dialog editor-modal-panel';
  dialog.setAttribute('aria-label', '作者文件版本');
  dialog.innerHTML = '<header class="editor-modal-head"><strong>作者文件版本</strong><code data-author-version-path></code></header>'
    + '<div class="editor-modal-body"><div class="editor-author-actions" role="group" aria-label="文件版本">'
    + fileModes.map(source => '<button type="button" class="mini-action" data-author-version="' + source
      + '" aria-pressed="false"' + (source === 'current' ? '' : ' disabled') + '>' + labels[source] + '</button>').join('')
    + '</div><p role="status" data-author-version-availability></p><p role="status" data-author-version-status></p>'
    + (isJson ? '<p data-author-version-scope></p><details data-author-version-raw hidden><summary>查看文件原文</summary>'
      + '<pre data-author-version-preview hidden></pre></details>' : '<pre data-author-version-preview hidden></pre>')
    + '<p role="status" data-author-version-blocked hidden></p>'
    + '<div role="alert" data-author-version-warning hidden><p>将替换整份文件，不是只替换当前实体。同文件的其他声明、配置、格式和原始字节也可能改变。'
    + '这不会直接采用到游戏，也不会覆盖玩家存档。可以在作者文件编辑历史中撤销。</p>'
    + '<p data-author-version-impact></p></div></div><footer class="editor-modal-foot editor-author-actions">'
    + '<button type="button" class="mini-action" data-author-version-close>返回编辑</button>'
    + '<button type="button" class="mini-action mini-action--danger" data-author-version-use disabled>' + useLabel + '</button></footer>';
  dialog.querySelector<HTMLElement>('[data-author-version-path]')!.textContent = path;
  const status = dialog.querySelector<HTMLElement>('[data-author-version-status]')!;
  const availability = dialog.querySelector<HTMLElement>('[data-author-version-availability]')!;
  const preview = dialog.querySelector<HTMLElement>('[data-author-version-preview]')!;
  const raw = dialog.querySelector<HTMLDetailsElement>('[data-author-version-raw]');
  const scope = dialog.querySelector<HTMLElement>('[data-author-version-scope]');
  const warning = dialog.querySelector<HTMLElement>('[data-author-version-warning]')!;
  const impact = dialog.querySelector<HTMLElement>('[data-author-version-impact]')!;
  const blocked = dialog.querySelector<HTMLElement>('[data-author-version-blocked]')!;
  const use = dialog.querySelector<HTMLButtonElement>('[data-author-version-use]')!;
  const sources = [...dialog.querySelectorAll<HTMLButtonElement>('[data-author-version]')];
  const available = new Map<Source, Historical>();
  const unavailable = new Map<Source, string>();
  let currentPreview: AuthorVersionDocument | undefined;
  const current = previewBytes(path, currentBytes(copy, path)).then(shown => currentPreview = shown);
  let selected: Historical | undefined;
  let selectedPreview: AuthorVersionDocument | undefined;
  let request = 0;
  let committing = false;
  const active = () => dialog.open && isCurrent();
  const sameCopy = () => runtime.workingCopies.get(copy.recordId) === copy;
  function reason(): string | undefined {
    if (!active() || !sameCopy()) return '当前编辑版或文件来源已变化。请返回编辑后重新打开版本。';
    if (runtime.workingCopies.authorSaveState(copy.recordId) === 'conflict') return '工作文件有保存冲突。请先处理冲突。';
    if (copy.fieldInputs?.some(input => input.path === path)) return '此文件有待修正的输入。处理这些输入后才能替换整份文件。';
    return target.replacementBlocked?.();
  }
  function reflectAction(): void {
    const message = selected ? reason() : undefined;
    blocked.hidden = !message;
    blocked.textContent = message ?? '';
    use.disabled = !selected || Boolean(message) || committing;
  }
  function resetConfirmation(): void {
    warning.hidden = true;
    impact.textContent = '';
    use.textContent = useLabel;
  }
  function reflectSources(): void {
    for (const button of sources) {
      const source = button.dataset.authorVersion as Mode;
      button.disabled = committing || source !== 'current' && !available.has(source);
      const why = source === 'current' ? undefined : unavailable.get(source);
      if (why) button.title = why;
      else button.removeAttribute('title');
    }
    availability.textContent = fileHistorySources.filter(source => !available.has(source))
      .map(source => unavailable.has(source) ? labels[source] + '不可用：' + unavailable.get(source) : '正在核对' + labels[source] + '…').join(' ');
  }
  async function load(source: Mode): Promise<void> {
    const sequence = ++request;
    selected = undefined;
    selectedPreview = undefined;
    reflectAction();
    resetConfirmation();
    preview.hidden = true;
    preview.textContent = '';
    if (raw) { raw.open = false; raw.hidden = true; }
    if (scope) scope.textContent = '';
    for (const button of sources) button.setAttribute('aria-pressed', String(button.dataset.authorVersion === source));
    status.textContent = '正在读取' + labels[source] + '…';
    const history = source === 'current' ? undefined : available.get(source);
    if (source !== 'current' && !history) return;
    const shown = history ? await previewBytes(path, history.file.bytes, history.file.kind === 'json' || /\.json$/i.test(path)) : await current;
    if (!dialog.open || request !== sequence) return;
    if (!active() || !sameCopy()) {
      status.textContent = '当前编辑版或文件来源已变化。请返回编辑后重新打开版本。';
      return;
    }
    selected = history;
    selectedPreview = shown;
    status.textContent = labels[source] + ' · r' + (history?.version.revision ?? copy.revision) + (history ? ' · 只读' : ' · 文件预览')
      + (shown.text === undefined ? ' · 此文件不能作为 UTF-8 文本预览，原始字节不变。'
        : shown.truncated ? ' · 仅显示文件开头 256 KiB；替换仍影响整份文件。' : '');
    if (scope) scope.textContent = shown.scope ? '此文件包含：' + shown.scope + '。'
      : '无法列出完整内容：文件可能过大、含无效字节，或不是可辨认的 JSON 声明。';
    if (shown.text !== undefined) {
      preview.textContent = shown.text;
      preview.hidden = false;
      if (raw) raw.hidden = false;
    }
    reflectAction();
  }

  async function check(source: Source): Promise<void> {
    try {
      const result = await runtime.readAuthorEditorFileVersion(copy.recordId, path, source);
      if (!active() || !sameCopy()) return;
      available.set(source, result);
    } catch {
      if (!active() || !sameCopy()) return;
      unavailable.set(source, unavailableBaseline);
    }
    reflectSources();
  }
  async function promote(): Promise<void> {
    const version = selected?.version;
    if (!version || committing) return;
    reflectAction();
    if (use.disabled) return;
    if (warning.hidden) {
      const unseen = '无法完整列出（文件过大、格式无效或不是可识别的 JSON 声明文件）';
      impact.textContent = isJson
        ? '当前文件：' + (currentPreview?.scope ?? unseen) + '。所选版本：' + (selectedPreview?.scope ?? unseen) + '。'
        : '替换范围：' + path + ' 的全部内容（包括未显示的部分）。';
      warning.hidden = false;
      use.textContent = '确认替换整份文件';
      return;
    }
    committing = true;
    reflectAction();
    reflectSources();
    try {
      const next = await runtime.makeAuthorEditorFileVersionCurrent(version, copy, () => !reason());
      if (dialog.open) dismiss();
      if (next !== copy) onChanged?.(next);
    } catch (error) {
      if (dialog.open) status.textContent = '未替换工作稿：' + (error instanceof Error ? error.message : String(error));
    } finally {
      committing = false;
      reflectSources();
      reflectAction();
      resetConfirmation();
    }
  }
  for (const button of sources) button.addEventListener('click', () => {
    if (active() && !committing) void load(button.dataset.authorVersion as Mode);
  });
  use.addEventListener('click', () => void promote());
  function remove(): void {
    if (!dialog.isConnected) return;
    request++;
    dialog.remove();
    if (trigger.isConnected && !trigger.ownerDocument.querySelector('dialog.author-version-dialog[open]')) {
      trigger.focus({ preventScroll: true });
    }
  }
  function dismiss(): void {
    dialog.close();
    remove();
  }
  dialog.querySelector<HTMLButtonElement>('[data-author-version-close]')!.addEventListener('click', dismiss);
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', remove, { once: true });
  (trigger.closest('.modal-panel') ?? trigger.ownerDocument.body).append(dialog);
  dialog.showModal();
  reflectSources();
  void load('current');
  void check('baseline');
}
