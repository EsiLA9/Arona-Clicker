import type { AronaClickerRuntime } from '../../arona-clicker/runtime/runtime';
import { editableWorkingFile, workingFileText, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { UIController } from '../controller/controller';

export type WorkbenchContentRuntime = Pick<AronaClickerRuntime, 'workingCopies' | 'openPackWorkingCopy' |
  'canOpenAuthorFilePack' | 'previewAuthorFilePack' | 'saveAuthorFilePack' |
  'getAppliedWorkingRevision' | 'applyWorkspaceConfiguration' | 'getPackConfiguration' | 'getPackCatalog' |
  'beginWorkspaceAuthoring' | 'endWorkspaceAuthoring' | 'createWorkingStoryAuthoringPreview'>;

export function openPackWorkingFiles(ctrl: UIController, runtime: WorkbenchContentRuntime, id: string,
  onOpen?: (copy: PackWorkingCopy) => void): void {
  if (!onOpen && runtime.canOpenAuthorFilePack?.(id)) {
    void runtime.previewAuthorFilePack(id).then(preview => openAuthorFiles(ctrl, runtime, preview),
      error => {
        const message = document.createElement('span');
        message.textContent = error instanceof Error ? error.message : String(error);
        ctrl.toast.show(message.innerHTML, 'error');
      });
    return;
  }
  const open = onOpen ?? (copy => openFiles(ctrl, runtime, copy));
  const copies = runtime.workingCopies;
  const existing = copies.get(id);
  if (existing) {
    open(existing);
    return;
  }
  const dialog = ctrl.modal.open({
    title: '建立工作副本', appearance: 'editor',
    body: '<label>原始包 ZIP <input data-working-zip type="file" accept=".zip"></label><p role="status" data-working-status>可读取源 ZIP，或从包库现有定义和资产生成兼容基线。</p>',
    footer: '<button class="mini-action" data-modal-action="zip">导入 ZIP</button><button class="mini-action" data-modal-action="generated">生成兼容基线</button>',
    onAction: action => {
      const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
      const zip = action === 'zip' ? dialog.querySelector<HTMLInputElement>('[data-working-zip]')?.files?.[0] : undefined;
      if (action === 'zip' && !zip) { status.textContent = '请选择原始 ZIP。'; return; }
      ctrl.preserveRuntimeDraftBeforeWorkingCopy(id);
      const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('[data-modal-action]')];
      buttons.forEach(button => { button.disabled = true; });
      void runtime.openPackWorkingCopy(id, zip).then(copy => {
        if (dialog.isConnected) {
          ctrl.render();
          open(copy);
        }
      }, error => {
        status.textContent = String(error instanceof Error ? error.message : error);
        buttons.forEach(button => { button.disabled = false; });
      });
    },
  });
}

function openAuthorFiles(ctrl: UIController, runtime: WorkbenchContentRuntime,
  initial: Awaited<ReturnType<WorkbenchContentRuntime['previewAuthorFilePack']>>): void {
  let preview = initial;
  const dialog = ctrl.modal.open({
    title: '数据包工作文件', appearance: 'editor', width: 960,
    body: '<label>文件 <select data-working-file></select></label><textarea data-working-text aria-label="文件内容" rows="20" style="width:100%;font-family:monospace"></textarea><p role="status" data-working-status></p>',
    footer: '<button class="mini-action" data-modal-action="save">保存文件</button><button class="modal-close">关闭</button>',
    onAction: action => { if (action === 'save') void save(); },
  });
  const select = dialog.querySelector<HTMLSelectElement>('[data-working-file]')!;
  const text = dialog.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
  const button = dialog.querySelector<HTMLButtonElement>('[data-modal-action="save"]')!;
  let original = '';
  let showing = 0;
  function updateButton() {
    button.disabled = text.readOnly || text.value === original;
    // Keep a pending edit attached to the displayed path until it is saved or discarded.
    select.disabled = !text.readOnly && text.value !== original;
  }
  async function showFile() {
    const request = ++showing;
    const file = preview.files.find(item => item.path === select.value);
    if (!file) return;
    text.readOnly = true;
    button.disabled = true;
    try {
      const contents = file.kind === 'json' ? await file.bytes.text() : '二进制文件';
      if (!dialog.isConnected || request !== showing) return;
      text.value = original = contents;
      text.readOnly = !editableWorkingFile(file.path);
      status.textContent = preview.root ? `已保存 r${preview.root.head}` : '预览 · 首次保存时建立作者文件';
      updateButton();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error);
    }
  }
  async function save() {
    const file = preview.files.find(item => item.path === select.value);
    if (button.disabled || !file) return;
    const contents = text.value;
    button.disabled = select.disabled = text.readOnly = true;
    try {
      await runtime.saveAuthorFilePack(preview, {
        expected: preview.root ?? { head: 0, auxiliaryVersion: 0 },
        files: [{ path: file.path, expectedFileRevision: file.fileRevision, file: { ...file, bytes: new Blob([contents]) } }],
      });
      preview = await runtime.previewAuthorFilePack(preview.recordId);
      await showFile();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error);
      text.readOnly = false;
      updateButton();
    }
  }
  for (const file of preview.files) select.add(new Option(file.path, file.path));
  select.value = preview.files.find(file => editableWorkingFile(file.path))?.path ?? preview.files[0]?.path ?? '';
  select.addEventListener('change', () => { void showFile(); });
  text.addEventListener('input', updateButton);
  void showFile();
}

export function openPackWorkingFile(ctrl: UIController, runtime: WorkbenchContentRuntime, id: string, path: string): void {
  openPackWorkingFiles(ctrl, runtime, id, copy => openFiles(ctrl, runtime, copy, path));
}

function openFiles(ctrl: UIController, runtime: WorkbenchContentRuntime, initial: PackWorkingCopy, initialPath?: string): void {
  const copies = runtime.workingCopies;
  const id = initial.recordId;
  let copy = initial;
  const save = (): void => {
    void copies.flush(copy).then(showRevision, error => {
      status.textContent = `保存失败：${String(error instanceof Error ? error.message : error)}`;
    });
  };
  const dialog = ctrl.modal.open({
    title: '数据包工作文件', appearance: 'editor', width: 960,
    body: '<label>文件 <select data-working-file></select></label><textarea data-working-text aria-label="文件内容" rows="20" spellcheck="false" style="width:100%;font-family:monospace"></textarea><p role="status" data-working-status></p>',
    footer: '<button class="mini-action" data-modal-action="undo">撤销编辑</button><button class="mini-action" data-modal-action="save">立即保存</button><button class="modal-close">完成</button>',
    onClose: () => { unsubscribe(); unsubscribePersistence(); save(); },
    onAction: action => {
      if (action === 'undo') {
        const undone = copies.undo(id);
        if (!undone) return;
        copy = undone.copy;
        select.value = undone.path;
        showFile();
      }
      save();
    },
  });
  const select = dialog.querySelector<HTMLSelectElement>('[data-working-file]')!;
  const text = dialog.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
  let writing = false;
  const showRevision = (): void => {
    const applied = runtime.getAppliedWorkingRevision(id);
    const saved = copies.savedRevision(id);
    const saveLabel = saved === copy.revision ? `已保存 r${saved}` : '正在保存';
    const active = !runtime.getPackConfiguration().enabledIds.includes(id) ? '游戏未启用此包'
      : applied !== copy.revision ? '待应用' : `游戏已应用 r${applied}`;
    const fields = copy.fieldInputs?.length ? ` · ${copy.fieldInputs.length} 个待修正表单输入` : '';
    status.textContent = `${copy.source === 'generated' ? '兼容基线' : '原始 ZIP'} · ${saveLabel} · ${active}${fields}`;
  };
  const showFile = (): void => {
    const file = copy.baseline.find(entry => entry.path === select.value)!;
    text.readOnly = !editableWorkingFile(file.path);
    text.value = typeof file.content !== 'string' && !/\.(json|txt|md|svg|csv|xml|ya?ml)$/i.test(file.path)
      ? '二进制文件' : workingFileText(copy, file);
  };
  const unsubscribe = copies.subscribe(id, next => {
    if (writing || !dialog.isConnected) return;
    copy = next;
    showFile();
    showRevision();
  });
  const unsubscribePersistence = copies.subscribePersistence(id, (saved, error) => {
    if (copy !== saved) return;
    if (error) status.textContent = `保存失败：${String(error instanceof Error ? error.message : error)}`;
    else showRevision();
  });
  for (const file of copy.baseline) {
    const option = document.createElement('option');
    option.value = file.path;
    option.textContent = file.path;
    select.append(option);
  }
  select.value = initialPath && copy.baseline.some(file => file.path === initialPath) ? initialPath
    : copy.baseline.find(file => editableWorkingFile(file.path))?.path ?? copy.baseline[0].path;
  select.addEventListener('change', showFile);
  text.addEventListener('input', () => {
    if (text.readOnly) return;
    writing = true;
    try { copy = copies.write(id, copy.revision, [{ path: select.value, text: text.value }]); }
    catch (error) { status.textContent = String(error instanceof Error ? error.message : error); return; }
    finally { writing = false; }
    showRevision();
  });
  showFile();
  showRevision();
}
