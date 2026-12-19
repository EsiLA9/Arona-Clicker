import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthorDeclarationView } from './author-declaration-controls';
import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { declarationKey } from '../../data-services/datapack/declarations';
import { parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { sameWorkingFileInput, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { UIContext } from '../runtime/context';
import { entityRoute } from './entity-routes';
import type { AuthorSemanticReferenceResolution } from './author-semantic-reference';
import type { EditorRibbonCommand } from './editor-ribbon';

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

export type AuthorVersionDocument = { path: string; text?: string; truncated: boolean; scope?: string };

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
    return { path, text, truncated, scope: identifiers.length ? identifiers.join('、')
      + (count > identifiers.length ? ' 等 ' + count + ' 项' : '') : '没有识别到带 ID 的声明或对象配置' };
  } catch {
    return { path, text, truncated }; // Duplicate keys or invalid JSON prevent a complete, trustworthy inventory.
  }
}

function replacementReason(target: AuthorFileVersionTarget): string | undefined {
  const { runtime, copy, path } = target;
  const latest = runtime.workingCopies.get(copy.recordId);
  if (!target.isCurrent() || !latest || !sameWorkingFileInput(copy, latest, path)) return '当前文件已变化，请重新选择版本。';
  if (runtime.workingCopies.authorSaveState(copy.recordId) === 'conflict') return '工作文件有保存冲突。请先处理冲突。';
  if (latest.fieldInputs?.some(input => input.path === path)) return '此文件有未完成的输入。处理后才能替换整份文件。';
  return target.replacementBlocked?.();
}

type VersionSelection = {
  source: Source; target: AuthorFileVersionTarget; version?: Historical['version']; document?: AuthorVersionDocument;
  scope?: string; status: string; confirming: boolean; waiting: boolean; scopePending?: boolean;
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

type VersionCommand = Extract<EditorRibbonCommand, { kind: 'version' }>;

export function authorVersionCommands(target?: AuthorFileVersionTarget,
  options: { readonly baselineOnly?: boolean } = {}): VersionCommand[] {
  const icons = { baseline: 'pack', trial: 'restart', current: 'edit' } as const;
  const choices = (Object.entries(versionTabs) as [DeclarationModeAction, typeof versionTabs[DeclarationModeAction]][])
    .filter(([key]) => !options.baselineOnly || key !== 'trial').map(([key, declarationOption]): VersionCommand => {
      const option = options.baselineOnly && key === 'baseline' ? originalFileOption : declarationOption;
      const unavailable = key === 'baseline' && target
        && target.runtime.hasAuthorEditorFileVersion?.(target.copy.recordId, target.path, 'baseline') === false
        ? unavailableBaseline : undefined;
      return { kind: 'version', id: 'author-version:' + key, action: key, icon: icons[key],
        label: option.label, pressed: key === 'current', disabled: Boolean(unavailable), unavailable: Boolean(unavailable),
        title: unavailable ?? option.title, ariaLabel: unavailable ? option.label + '：' + unavailable : undefined };
    });
  return [...choices,
    { kind: 'version', id: 'author-version:use', action: 'use', icon: 'check', label: '设为当前编辑版', size: 'prominent', disabled: true },
    { kind: 'version', id: 'author-version:cancel', action: 'cancel', label: '取消替换', hidden: true }];
}

export function authorVersionButtons(): string {
  return authorVersionCommands(undefined, { baselineOnly: true }).map(command =>
    '<button type="button" class="mini-action" data-author-version="' + command.action + '" data-editor-key="' + command.id + '"'
    + (command.pressed !== undefined ? ' aria-pressed="' + command.pressed + '"' : '')
    + (command.title ? ' title="' + command.title + '"' : '') + (command.disabled ? ' disabled' : '') + (command.hidden ? ' hidden' : '')
    + '><span' + (command.action === 'use' ? ' data-author-version-label' : '') + '>' + command.label + '</span></button>').join('');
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
      if (!sameWorkingFileInput(target.copy, next, target.path)) target.onChanged?.(next);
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


}
