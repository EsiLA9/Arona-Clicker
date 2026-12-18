import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';

type Source = Parameters<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>[2];
const labels = { baseline: '原版', applied: '上个可运行版本' } as const;
const limit = 256 * 1024;

export function openAuthorFileVersions(runtime: RuntimeWorkbenchPort, copy: PackWorkingCopy, path: string,
  trigger: HTMLElement, isCurrent: () => boolean, onChanged?: (next: PackWorkingCopy) => void): void {
  if (!isCurrent() || !runtime.workingCopies.isAuthorView(copy.recordId)) return;
  const dialog = trigger.ownerDocument.createElement('dialog');
  dialog.className = 'author-version-dialog editor-modal-panel';
  dialog.setAttribute('aria-label', '工作文件版本');
  dialog.innerHTML = '<header class="editor-modal-head"><strong>工作文件版本</strong><code data-author-version-path></code></header>'
    + '<div class="editor-modal-body"><div class="editor-author-actions" role="group" aria-label="只读版本">'
    + '<button type="button" class="mini-action" data-author-version="baseline" aria-pressed="false">原版</button>'
    + '<button type="button" class="mini-action" data-author-version="applied" aria-pressed="false">上个可运行版本</button></div>'
    + '<p role="status" data-author-version-status></p><pre data-author-version-preview hidden></pre>'
    + '<p role="alert" data-author-version-warning hidden>将替换整个包内文件，并清除这份文件的待修正输入。其他文件、玩家存档和运行版本不变。</p>'
    + '</div><footer class="editor-modal-foot editor-author-actions">'
    + '<button type="button" class="mini-action" data-author-version-close>回到当前版本</button>'
    + '<button type="button" class="mini-action mini-action--danger" data-author-version-use disabled>将该版本设为当前版本</button></footer>';
  dialog.querySelector<HTMLElement>('[data-author-version-path]')!.textContent = path;
  const status = dialog.querySelector<HTMLElement>('[data-author-version-status]')!;
  const preview = dialog.querySelector<HTMLElement>('[data-author-version-preview]')!;
  const warning = dialog.querySelector<HTMLElement>('[data-author-version-warning]')!;
  const use = dialog.querySelector<HTMLButtonElement>('[data-author-version-use]')!;
  const sources = [...dialog.querySelectorAll<HTMLButtonElement>('[data-author-version]')];
  let selected: Awaited<ReturnType<RuntimeWorkbenchPort['readAuthorEditorFileVersion']>>['version'] | undefined;
  let request = 0;
  let committing = false;
  const active = () => dialog.open && isCurrent();
  function resetConfirmation(): void {
    warning.hidden = true;
    use.textContent = '将该版本设为当前版本';
  }

  async function load(source: Source): Promise<void> {
    const sequence = ++request;
    selected = undefined;
    use.disabled = true;
    resetConfirmation();
    preview.hidden = true;
    preview.textContent = '';
    for (const button of sources) button.setAttribute('aria-pressed', String(button.dataset.authorVersion === source));
    status.textContent = '正在读取' + labels[source] + '…';
    try {
      const result = await runtime.readAuthorEditorFileVersion(copy.recordId, path, source);
      const { file, version } = result;
      const textual = file.kind === 'json' || /\.(md|txt|csv|svg|xml|ya?ml)$/i.test(path);
      let content: string | undefined;
      if (textual) {
        try {
          const bytes = await file.bytes.slice(0, limit).arrayBuffer();
          content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes, { stream: file.bytes.size > limit });
        } catch { /* Invalid UTF-8 remains an exact Blob, not a writable string. */ }
      }
      if (!dialog.open || request !== sequence) return;
      if (!isCurrent()) {
        status.textContent = '当前文档已变化，请回到当前版本后重新打开。';
        return;
      }
      selected = version;
      status.textContent = labels[source] + ' · r' + version.revision + ' · 只读'
        + (content === undefined ? ' · 此文件不能作为 UTF-8 文本预览，原始字节不变。'
          : file.bytes.size > limit ? ' · 仅显示文件开头 256 KiB。' : '');
      if (content !== undefined) {
        preview.textContent = content;
        preview.hidden = false;
      }
      use.disabled = runtime.workingCopies.get(copy.recordId) !== copy;
    } catch (error) {
      if (dialog.open && request === sequence) status.textContent = labels[source] + '不可用：' + message(error);
    }
  }

  function message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  async function promote(): Promise<void> {
    if (!selected || !active() || committing) return;
    if (warning.hidden) {
      warning.hidden = false;
      use.textContent = '确认替换工作稿';
      return;
    }
    committing = true;
    use.disabled = true;
    sources.forEach(button => { button.disabled = true; });
    try {
      const next = await runtime.makeAuthorEditorFileVersionCurrent(selected, copy, active);
      if (dialog.open) dialog.close();
      if (next !== copy) onChanged?.(next);
    } catch (error) {
      if (active()) status.textContent = '未替换工作稿：' + message(error);
    } finally {
      committing = false;
      use.disabled = runtime.workingCopies.get(copy.recordId) !== copy;
      sources.forEach(button => { button.disabled = false; });
      resetConfirmation();
    }
  }

  for (const button of sources) button.addEventListener('click', () => {
    if (active() && !committing) void load(button.dataset.authorVersion as Source);
  });
  use.addEventListener('click', () => void promote());
  dialog.querySelector<HTMLButtonElement>('[data-author-version-close]')!.addEventListener('click', () => dialog.close());
  // Keep editor shortcuts (including Escape in the file modal behind this dialog) out of previews.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => {
    request++;
    dialog.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  (trigger.closest('.modal-panel') ?? trigger.ownerDocument.body).append(dialog);
  dialog.showModal();
  void load('baseline');
}
