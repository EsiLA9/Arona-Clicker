import type { AronaClickerRuntime } from '../../arona-clicker/runtime/runtime';
import { editableWorkingFile, workingFileText, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { createWorkingDefinitionFile } from '../../data-services/datapack/working-definitions';
import { parseEntityId } from '../../engine/core/entity-id';
import { authorConflictControls, bindAuthorConflictControls } from './author-save-conflicts';
import type { UIController } from '../controller/controller';

export type WorkbenchContentRuntime = Pick<AronaClickerRuntime, 'workingCopies' | 'openPackWorkingCopy' |
  'canOpenAuthorFilePack' | 'hasStoredAuthorFilePack' | 'openAuthoringWorkingView' | 'restoreAuthorEditorFile' | 'legacyAuthoringRetired' |
  'getAppliedWorkingRevision' | 'applyWorkspaceConfiguration' | 'getPackConfiguration' | 'getPackCatalog' |
  'beginWorkspaceAuthoring' | 'endWorkspaceAuthoring' | 'createWorkingStoryAuthoringPreview'>;

export function openPackWorkingFiles(ctrl: UIController, runtime: WorkbenchContentRuntime, id: string,
  onOpen?: (copy: PackWorkingCopy) => void): void {
  const open = onOpen ?? (copy => openFiles(ctrl, runtime, copy));
  if (runtime.canOpenAuthorFilePack?.(id)) {
    void runtime.openAuthoringWorkingView(id).then(copy => { ctrl.render(); open(copy); },
      error => {
        const message = document.createElement('span');
        message.textContent = error instanceof Error ? error.message : String(error);
        ctrl.toast.show(message.innerHTML, 'error');
      });
    return;
  }
  const copies = runtime.workingCopies;
  const existing = copies.get(id);
  if (existing) {
    open(existing);
    return;
  }
  if (runtime.legacyAuthoringRetired) {
    ctrl.toast.show('作者文件存储不可用，请重新打开包库。', 'error');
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
    body: '<label>文件 <select data-working-file></select></label><textarea data-working-text aria-label="文件内容" rows="20" spellcheck="false" style="width:100%;font-family:monospace"></textarea><p role="status" data-working-status></p>'
      + (initial.entityFileMod ? '<details><summary>新建 Init</summary><label>ID 名称 <input data-author-init-id></label><label>显示名称 <input data-author-init-name></label><button class="mini-action" data-modal-action="create-init">新建 Init</button></details>' : '')
      + (copies.isAuthorView(id) ? '<details><summary>更多</summary><button class="mini-action" data-modal-action="restore-baseline">还原打开前的原版</button><button class="mini-action" data-modal-action="restore-applied">取回已应用版本</button><label>历史修订 <input type="number" min="0" step="1" data-author-history></label><button class="mini-action" data-modal-action="restore-history">取回此版</button>' + authorConflictControls + '</details>' : ''),
    footer: '<button class="mini-action" data-modal-action="undo">撤销编辑</button><button class="mini-action" data-modal-action="redo">重做</button><button class="mini-action" data-modal-action="save">立即保存</button><button class="modal-close">完成</button>',
    onClose: () => { unsubscribe(); unsubscribePersistence(); save(); },
    onAction: action => {
      if (action === 'create-init') {
        const suffix = dialog.querySelector<HTMLInputElement>('[data-author-init-id]')?.value.trim();
        const name = dialog.querySelector<HTMLInputElement>('[data-author-init-name]')?.value.trim();
        const entityId = `${copy.entityFileMod}:init:${suffix ?? ''}`;
        try {
          if (!name || !parseEntityId(entityId)) throw new Error('请填写有效的 ID 和名称。');
          const next = createWorkingDefinitionFile(copies, copy, 'inits', { id: entityId, name, defaultAreas: [] });
          select.value = next.baseline[next.baseline.length - 1].path;
          showFile();
          save();
        } catch (error) { status.textContent = String(error instanceof Error ? error.message : error); }
        return;
      }
      if (action.startsWith('restore-')) {
        const field = dialog.querySelector<HTMLInputElement>('[data-author-history]');
        const revision = action === 'restore-baseline' ? copies.authorBaseline(id)
          : action === 'restore-applied' ? runtime.getAppliedWorkingRevision(id)
          : field?.value ? field.valueAsNumber : undefined;
        if (revision === undefined || !Number.isSafeInteger(revision) || revision < 0 || !editableWorkingFile(select.value)) {
          status.textContent = '当前文件没有可取回的指定修订。';
          return;
        }
        void runtime.restoreAuthorEditorFile(id, select.value, revision).then(showRevision, error => {
          status.textContent = error instanceof Error ? error.message : String(error);
        });
        return;
      }
      if (action === 'undo' || action === 'redo') {
        const undone = action === 'undo' ? copies.undo(id) : copies.redo(id);
        if (!undone) return;
        copy = undone.copy;
        if (undone.copy.baseline.some(file => file.path === undone.path)) select.value = undone.path;
        showFile();
      }
      save();
    },
  });
  const select = dialog.querySelector<HTMLSelectElement>('[data-working-file]')!;
  const text = dialog.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
  bindAuthorConflictControls(dialog, copies, id);
  let writing = false;
  const showRevision = (): void => {
    const applied = runtime.getAppliedWorkingRevision(id);
    const saved = copies.savedRevision(id);
    const revision = copies.isAuthorView(id) ? copies.authorHead(id) : saved;
    const saveLabel = saved === copy.revision ? revision === undefined ? '预览 · 首次编辑时保存' : `已保存 r${revision}` : '正在保存';
    const active = !runtime.getPackConfiguration().enabledIds.includes(id) ? '游戏未启用此包'
      : revision === undefined || applied !== revision ? '待应用' : `游戏已应用 r${applied}`;
    const fields = copy.fieldInputs?.length ? ` · ${copy.fieldInputs.length} 个待修正表单输入` : '';
    status.textContent = `${copy.source === 'generated' ? '兼容基线' : '原始 ZIP'} · ${saveLabel} · ${active}${fields}`;
  };
  const showFile = (): void => {
    const file = copy.baseline.find(entry => entry.path === select.value)!;
    text.readOnly = !editableWorkingFile(file.path) || Boolean(copies.isAuthorView(id) && copy.fieldInputs?.some(input => input.path === file.path));
    const textual = /\.(json|txt|md|svg|csv|xml|ya?ml)$/i.test(file.path);
    text.value = (file.blob || typeof file.content !== 'string') && !textual
      ? '二进制文件' : workingFileText(copy, file);
    if (file.blob && textual) void file.blob.text().then(value => {
      if (dialog.isConnected && select.value === file.path) text.value = value;
    });
  };
  const showPaths = (path?: string): void => {
    select.replaceChildren(...copy.baseline.map(file => {
      const option = document.createElement('option');
      option.value = file.path;
      option.textContent = file.path;
      return option;
    }));
    select.value = path && copy.baseline.some(file => file.path === path) ? path
      : copy.baseline.find(file => editableWorkingFile(file.path))?.path ?? copy.baseline[0].path;
  };
  const unsubscribe = copies.subscribe(id, next => {
    if (writing || !dialog.isConnected) return;
    const pathsChanged = copy.baseline !== next.baseline;
    copy = next;
    if (pathsChanged) showPaths(select.value);
    showFile();
    showRevision();
  });
  const unsubscribePersistence = copies.subscribePersistence(id, (saved, error) => {
    if (copy !== saved) return;
    if (error) status.textContent = `保存失败：${String(error instanceof Error ? error.message : error)}`;
    else showRevision();
  });
  showPaths(initialPath);
  select.addEventListener('change', showFile);
  const recordInput = () => {
    if (text.readOnly) return;
    writing = true;
    try { copy = copies.write(id, copy.revision, [{ path: select.value, text: text.value }]); }
    catch (error) { status.textContent = String(error instanceof Error ? error.message : error); return; }
    finally { writing = false; }
    showRevision();
  };
  text.addEventListener('input', event => {
    if (!(event instanceof InputEvent) || !event.isComposing) recordInput();
  });
  text.addEventListener('compositionend', recordInput);
  showFile();
  showRevision();
}
