import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { UIContext } from '../runtime/context';
import { renderEditorTool } from './editor-workspace';
import { entityRoute } from './entity-routes';

type Source = Parameters<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>[2];
type Mode = 'current' | Source;
type Historical = Awaited<ReturnType<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>>;
const labels = { current: '当前编辑版', baseline: '原版', applied: '上次成功运行的版本' } as const;
const authorFileVersionAction = 'review-author-file-versions';
const useLabel = '将此版本设为当前编辑版';
const limit = 256 * 1024;

export interface AuthorFileVersionTarget {
  readonly runtime: RuntimeWorkbenchPort;
  readonly copy: PackWorkingCopy;
  readonly path: string;
  readonly isCurrent: () => boolean;
  /** Some views still own form input that has not been submitted to the working copy. */
  readonly replacementBlocked?: () => string | undefined;
  readonly onChanged?: (next: PackWorkingCopy) => void;
}

export function renderAuthorFileVersionCommand(ctx: UIContext): string {
  return renderEditorTool(ctx, 'restart', '文件版本', authorFileVersionAction);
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

type Preview = { text?: string; truncated: boolean; scope?: string };
async function previewBytes(path: string, bytes: Blob, json = /\.json$/i.test(path)): Promise<Preview> {
  const truncated = bytes.size > limit;
  let text: string | undefined;
  if (json || /\.(md|txt|csv|svg|xml|ya?ml)$/i.test(path)) {
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
        .decode(await bytes.slice(0, limit).arrayBuffer(), { stream: truncated });
    } catch { /* Invalid UTF-8 remains exact bytes; replacement never uses the preview. */ }
  }
  if (!json || truncated || text === undefined) return { text, truncated };
  try {
    const raw = parseAuthorJsonForRewrite(text.replace(/^\uFEFF/, ''), path);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { text, truncated };
    const identifiers: string[] = [];
    let count = 0;
    for (const [table, value] of Object.entries(raw)) {
      const label = entityRoute(table)?.label ?? table;
      if (Array.isArray(value)) {
        for (const row of value) {
          if (!row || typeof row !== 'object') continue;
          const id = typeof row.id === 'string' ? row.id : row.resourceId;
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
    return { text, truncated, scope: identifiers.length ? identifiers.join('、')
      + (count > identifiers.length ? ' 等 ' + count + ' 项' : '') : '没有识别到带 ID 的声明或对象配置' };
  } catch {
    return { text, truncated }; // Duplicate keys or invalid JSON prevent a complete, trustworthy inventory.
  }
}

export function openAuthorFileVersions(target: AuthorFileVersionTarget, trigger: HTMLElement): void {
  const { runtime, copy, path, isCurrent, onChanged } = target;
  if (!hasAuthorFileVersionTarget(target) || !isCurrent()
    || trigger.ownerDocument.querySelector('dialog.author-version-dialog[open]')) return;
  const isJson = /\.json$/i.test(path);
  const dialog = trigger.ownerDocument.createElement('dialog');
  dialog.className = 'author-version-dialog editor-modal-panel';
  dialog.setAttribute('aria-label', '作者文件版本');
  dialog.innerHTML = '<header class="editor-modal-head"><strong>作者文件版本</strong><code data-author-version-path></code></header>'
    + '<div class="editor-modal-body"><div class="editor-author-actions" role="group" aria-label="文件版本">'
    + (Object.keys(labels) as Mode[]).map(source => '<button type="button" class="mini-action" data-author-version="' + source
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
  let currentPreview: Preview | undefined;
  const current = previewBytes(path, currentBytes(copy, path)).then(shown => currentPreview = shown);
  let selected: Historical | undefined;
  let selectedPreview: Preview | undefined;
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
    availability.textContent = (['baseline', 'applied'] as const).filter(source => !available.has(source))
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
      unavailable.set(source, source === 'baseline' ? '这份文件没有可读取的同路径原版。'
        : '当前游戏没有记录这份文件的确切作者版本，或该版本已不可读取。');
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
  void check('applied');
}
