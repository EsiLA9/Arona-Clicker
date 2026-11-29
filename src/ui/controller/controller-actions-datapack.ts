import { SaveSystem } from '../../data-services/persistence/storage';
import { openRuntimeEditingPack } from '../runtime-editor/actions';
import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import type { UIController } from './controller';
import { withSurfaceStyles } from '../utilities/surface-styles';
import type { ModalOptions } from '../interaction/modal';
import type { PackCatalogCommands, PackCatalogEntry, PackCatalogReadModel } from '../../arona-clicker/contracts';
import type { PackApplyResult } from '../../arona-clicker/contracts/runtime/runtime';
import {
  hasDatapackWorkspaceChanges,
  type DatapackWorkspaceSelection,
  moveDatapackDraftToColumn,
  swapDatapackDraftIntoEnabledSequence,
  setDatapackResult,
  setDatapackSelection,
  setDatapackValidation,
  setDatapackWorkspaceMode,
} from '../workspace/datapack-workspace-state';
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

const boundParts = new WeakSet<HTMLElement>();

export function bindDatapackActions(ctrl: UIController, scope: ParentNode): void {
  scope.querySelectorAll<HTMLElement>('[data-pack-workspace-part]').forEach(part => {
    if (boundParts.has(part)) return;
    const root = ctrl.panelState.datapackWorkspace;
    if (!root) return;
    boundParts.add(part);
    const workbench = part.dataset.packWorkspacePart === 'workbench';
    bindDatapackPart(ctrl, part, workbench ? ctrl.workbench.packManagementSelection : root, workbench);
  });
}

function bindDatapackPart(ctrl: UIController, scope: HTMLElement, selection: DatapackWorkspaceSelection, workbench: boolean): void {
  const root = ctrl.panelState.datapackWorkspace!;
  const host = ctrl.game as typeof ctrl.game & Partial<PackCatalogReadModel & PackCatalogCommands>;
  const openModal = (options: ModalOptions) => ctrl.modal.open({ ...options, appearance: workbench ? 'editor' : undefined });
  const render = () => ctrl.refreshDatapackWorkspace(workbench);
  const refreshDraft = () => ctrl.refreshDatapackWorkspace(workbench, workbench ? ['center', 'right'] : ['left', 'right']);
  const applyWithProgress = async (apply: () => PackApplyResult): Promise<PackApplyResult> => {
    root.busy = true;
    const loading = ctrl.toast.showProgress('正在加载数据包…');
    ctrl.modal.close();
    try {
      // Paint the notification before synchronous Registry and Runtime work begins.
      await new Promise<void>(resolve => {
        if (document.visibilityState === 'visible') requestAnimationFrame(() => setTimeout(resolve, 0));
        else setTimeout(resolve, 0);
      });
      const result = apply();
      loading.finish(result.message, result.ok ? 'success' : 'error');
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      loading.finish(message, 'error');
      return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
    } finally {
      root.busy = false;
    }
  };
  const resetDraft = () => ctrl.resetDatapackDraft();
  scope.addEventListener('click', event => {
    if (!root.busy) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  scope.querySelector('[data-pack-import]')?.addEventListener('click', () => {
    ctrl.io.importDatapack({ appearance: workbench ? 'editor' : undefined, onImported: id => {
      setDatapackWorkspaceMode(selection, 'classic');
      setDatapackSelection(selection, id);
    } });
  });
  scope.querySelector('[data-pack-create-empty]')?.addEventListener('click', () => {
    if (!host.createEmptyEditingPack) return;
    const dialog = openModal({
      title: '新建空编辑态数据包',
      body: '<div class="pack-create-empty-form"><label>Mod ID<input data-pack-new-mod required></label><label>版本<input data-pack-new-version required value="0.1.0"></label><p class="pack-form-error" data-pack-form-error role="alert" hidden></p></div>',
      footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="create-empty-pack">创建</button>',
      onAction: action => {
        if (action !== 'create-empty-pack' || root.busy) return;
        const modId = dialog.querySelector<HTMLInputElement>('[data-pack-new-mod]')!.value.trim();
        const versionId = dialog.querySelector<HTMLInputElement>('[data-pack-new-version]')!.value.trim();
        const result = host.createEmptyEditingPack!({ modId, versionId });
        if (!result.ok) {
          const error = dialog.querySelector<HTMLElement>('[data-pack-form-error]')!;
          error.textContent = result.message;
          error.hidden = false;
          return;
        }
        setDatapackWorkspaceMode(selection, 'classic');
        if (result.packRecordId) setDatapackSelection(selection, result.packRecordId);
        setDatapackResult(root, result);
        ctrl.modal.close();
        render();
      },
    });
    dialog.querySelector<HTMLInputElement>('[data-pack-new-mod]')?.focus();
  });
  const metadataForm = scope.querySelector<HTMLFormElement>('[data-pack-metadata]');
  metadataForm?.addEventListener('input', () => {
    const values = new FormData(metadataForm);
    selection.metadataEdits ??= new Map();
    selection.metadataEdits.set(metadataForm.dataset.packMetadata!, {
      displayName: String(values.get('displayName') ?? ''),
      author: String(values.get('author') ?? ''),
    });
  });
  metadataForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const recordId = form.dataset.packMetadata!;
    if (root.busy || !host.updateEditingPackMetadata) return;
    const fields = form.querySelector('fieldset')!;
    const error = form.querySelector<HTMLElement>('[data-pack-form-error]')!;
    const values = new FormData(form);
    const edit = { displayName: String(values.get('displayName') ?? ''), author: String(values.get('author') ?? '') };
    selection.metadataEdits ??= new Map();
    selection.metadataEdits.set(recordId, edit);
    const previousDigest = host.getPackCatalog?.().entries.find(entry => (entry.packRecordId ?? entry.id) === recordId)?.contentDigest;
    fields.disabled = true;
    const result = await host.updateEditingPackMetadata(recordId, edit).catch(cause => ({
      ok: false, message: cause instanceof Error ? cause.message : String(cause),
    }));
    fields.disabled = false;
    if (!result.ok) {
      error.textContent = result.message;
      error.hidden = false;
      if (!form.isConnected) ctrl.toast.show(escapeHtml(result.message), 'error');
      return;
    }
    if (selection.metadataEdits.get(recordId) === edit) selection.metadataEdits.delete(recordId);
    ctrl.storyEditor.reconcilePackMetadata(recordId, previousDigest);
    setDatapackResult(root, result);
    const part = workbench ? 'workbench' : 'settings';
    if (ctrl.root.querySelector(`[data-pack-workspace-part="${part}"]`)) render();
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-datapack-mode]').forEach(button => {
    button.addEventListener('click', () => {
      const mode = button.dataset.datapackMode;
      if (mode !== 'classic' && mode !== 'development') return;
      setDatapackWorkspaceMode(selection, mode);
      const entries = host.getPackCatalog?.().entries ?? [];
      const visibleEntries = mode === 'development' ? entries.filter(entry => Boolean(entry.sourcePath)) : entries;
      if (!visibleEntries.some(entry => entry.id === selection.selectedPackId)) {
        setDatapackSelection(selection, visibleEntries.find(entry => !entry.capabilities?.required)?.id ?? visibleEntries[0]?.id ?? null);
      }
      render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-select]').forEach(button => {
    button.addEventListener('click', () => {
      const id = button.dataset.packSelect ?? null;
      if (id === selection.selectedPackId) return;
      setDatapackSelection(selection, id);
      for (const row of scope.querySelectorAll<HTMLButtonElement>('[data-pack-select]')) {
        const active = row.dataset.packSelect === id;
        row.setAttribute('aria-pressed', String(active));
        row.closest('[data-pack-id]')?.classList.toggle('is-selected', active);
      }
      ctrl.refreshDatapackWorkspace(workbench, ['right']);
    });
  });
  let draggedPackId: string | null = null;
  const dragger = scope.matches('[data-pack-dragger]') ? scope : scope.querySelector<HTMLElement>('[data-pack-dragger]');
  const clearDragIndicators = (): void => {
    dragger?.querySelectorAll('.is-drop-target, .is-swap-conflict-target').forEach(target => {
      target.classList.remove('is-drop-target', 'is-swap-conflict-target');
    });
  };
  const findEnabledConflict = (packId: string): PackCatalogEntry | undefined => {
    const entries = host.getPackCatalog?.().entries ?? [];
    const moving = entries.find(entry => entry.id === packId);
    if (!moving || root.draftEnabledIds.includes(packId)) return undefined;
    return entries.find(entry => entry.id !== packId
      && entry.modName === moving.modName && root.draftEnabledIds.includes(entry.id));
  };
  const validatePackDraft = (): void => {
    const report = host.validatePackConfiguration?.({
      enabledIds: [...root.draftEnabledIds],
      order: [...root.draftOrder],
    });
    if (!report) return;
    setDatapackValidation(root, report);
    setDatapackResult(root, null);
  };
  const movePack = (packId: string, targetEnabled: boolean, targetIndex: number): void => {
    const entries = host.getPackCatalog?.().entries ?? [];
    const moving = entries.find(entry => entry.id === packId);
    const conflict = targetEnabled ? findEnabledConflict(packId) : undefined;
    if (moving && conflict) {
      const baseSwap = moving.modName === 'base' && conflict.modName === 'base';
      const protectedConflict = !baseSwap && (conflict.sourceKind === 'builtin'
        || conflict.capabilities?.required === true
        || conflict.capabilities?.reorderable === false);
      if (protectedConflict) {
        openModal({
          title: '此数据包不能交换',
          body: `<p><strong>${escapeHtml(conflict.name)}</strong>（${escapeHtml(conflict.modName)}）当前不能被替换。</p><p>请保持这条记录未启用。</p>`,
          footer: '<button class="modal-close">知道了</button>',
          onClose: clearDragIndicators,
        });
        return;
      }
      openModal({
        title: '交换同名数据包',
        body: `<p>启用序列中已有 <strong>${escapeHtml(conflict.name)}</strong>（${escapeHtml(conflict.modName)} v${escapeHtml(conflict.version)}）。</p><p>交换后，<strong>${escapeHtml(moving.name)}</strong> 会占用它当前的启用位置；原记录会返回未启用列表。</p>`,
        footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="swap-datapack-entry">交换并启用</button>',
        onAction: action => {
          if (action !== 'swap-datapack-entry' || root.busy) return;
          const latest = host.getPackCatalog?.().entries ?? [];
          const result = swapDatapackDraftIntoEnabledSequence(root, latest, packId, conflict.id);
          if (result === 'swapped') validatePackDraft();
          else setDatapackResult(root, { ok: false, message: '交换未完成，启用序列已变化或记录不可交换。' });
          ctrl.modal.close();
          refreshDraft();
          if (result === 'swapped') {
            [...ctrl.root.querySelectorAll<HTMLButtonElement>('[data-pack-select]')]
              .find(button => button.dataset.packSelect === packId)?.focus();
          }
        },
        onClose: clearDragIndicators,
      });
      return;
    }
    const moved = moveDatapackDraftToColumn(root, entries, packId, targetEnabled, targetIndex);
    if (moved === 'blocked') {
      const entry = entries.find(item => item.id === packId);
      const duplicate = entries.find(item => item.id !== packId && item.modName === entry?.modName && root.draftEnabledIds.includes(item.id));
      setDatapackResult(root, { ok: false, message: duplicate ? `启用集已有同 ModName 记录：${duplicate.name}。` : '该数据包不能更改状态。' });
      refreshDraft();
      return;
    }
    if (moved === 'moved') {
      validatePackDraft();
      refreshDraft();
    }
  };
  dragger?.querySelectorAll<HTMLElement>('[data-pack-id][draggable="true"]').forEach(card => {
    card.addEventListener('dragstart', event => {
      draggedPackId = card.dataset.packId ?? null;
      if (!draggedPackId) return;
      event.dataTransfer?.setData('text/plain', draggedPackId);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      card.classList.add('pack-entry--dragging');
    });
    card.addEventListener('dragend', () => {
      draggedPackId = null;
      card.classList.remove('pack-entry--dragging');
      clearDragIndicators();
    });
  });
  dragger?.addEventListener('dragover', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-pack-dropzone]') : null;
    if (!target) return;
    event.preventDefault();
    clearDragIndicators();
    target.classList.add('is-drop-target');
    if (target.dataset.packDropzone === 'enabled' && draggedPackId) {
      const conflict = findEnabledConflict(draggedPackId);
      if (conflict) [...dragger.querySelectorAll<HTMLElement>('[data-pack-id]')]
        .find(card => card.dataset.packId === conflict.id)?.classList.add('is-swap-conflict-target');
    }
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });
  dragger?.addEventListener('dragleave', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-pack-dropzone]') : null;
    const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
    if (target && (!related || !target.contains(related))) clearDragIndicators();
  });
  dragger?.addEventListener('drop', event => {
    const target = event.target instanceof Element ? event.target : null;
    const column = target?.closest<HTMLElement>('[data-pack-dropzone]');
    const list = column?.querySelector<HTMLElement>('[data-pack-list]');
    const packId = event.dataTransfer?.getData('text/plain') || draggedPackId;
    if (!column || !list || !packId || packId !== draggedPackId || root.busy) return;
    event.preventDefault();
    clearDragIndicators();
    const targetCard = target?.closest<HTMLElement>('[data-pack-id]');
    if (targetCard?.dataset.packId === packId) return;
    const targetEnabled = column.dataset.packDropzone === 'enabled';
    const fullLane = root.draftOrder.filter(id => id !== packId && root.draftEnabledIds.includes(id) === targetEnabled);
    const targetIndex = targetCard?.dataset.packId ? fullLane.indexOf(targetCard.dataset.packId) : fullLane.length;
    if (targetIndex < 0) return;
    movePack(packId, targetEnabled, targetIndex);
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-create-editing]').forEach(button => {
    button.addEventListener('click', () => {
      const sourceId = button.dataset.packCreateEditing;
      if (!sourceId || !host.createEditingPack) return;
      const source = host.getPackCatalog?.().entries.find(entry => entry.id === sourceId);
      if (!source) return;
      const openVersionForm = (versionId = '', error = '') => openModal({
        title: '复制为新编辑态',
        width: 440,
        body: `<div class="pack-create-empty-form"><p>编辑态会成为独立记录。请为副本填写一个与来源不同的 Version。</p><label>新 Version<input data-pack-editing-version type="text" value="${escapeHtml(versionId)}" placeholder="例如 ${escapeHtml(source.version)}-dev" autocomplete="off" spellcheck="false"></label>${error ? `<p class="pack-form-error" role="alert">${escapeHtml(error)}</p>` : ''}</div>`,
        footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="create-versioned-editing-pack">创建副本</button>',
        onAction: action => {
          if (action !== 'create-versioned-editing-pack') return;
          const nextVersion = document.querySelector<HTMLInputElement>('[data-pack-editing-version]')?.value.trim() ?? '';
          if (!nextVersion || /\s/.test(nextVersion)) {
            openVersionForm(nextVersion, '新 Version 不能为空且不能包含空白字符。');
            return;
          }
          if (nextVersion === source.version) {
            openVersionForm(nextVersion, '新 Version 必须与来源不同。');
            return;
          }
          const result = host.createEditingPack!(sourceId, nextVersion);
          setDatapackResult(root, { ok: result.ok, message: result.message });
          if (result.ok && result.packRecordId) setDatapackSelection(selection, result.packRecordId);
          ctrl.modal.close();
          render();
        },
      });
      openVersionForm();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-enabled-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const id = button.dataset.packEnabledToggle;
      if (!id) return;
      const targetEnabled = !root.draftEnabledIds.includes(id);
      const targetIndex = root.draftOrder.filter(packId => root.draftEnabledIds.includes(packId) === targetEnabled).length;
      movePack(id, targetEnabled, targetIndex);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-convert-normal]').forEach(button => {
    button.addEventListener('click', () => {
      const sourceId = button.dataset.packConvertNormal;
      if (!sourceId || !host.convertEditingPackToNormal) return;
      const result = host.convertEditingPackToNormal(sourceId);
      setDatapackResult(root, { ok: result.ok, message: result.message });
      if (result.ok && result.packRecordId) setDatapackSelection(selection, result.packRecordId);
      render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-open-editing]').forEach(button => {
    button.addEventListener('click', () => {
      const packRecordId = button.dataset.packOpenEditing;
      if (!packRecordId) return;
      if (hasDatapackWorkspaceChanges(root, host.getPackConfiguration?.())) {
        setDatapackResult(root, { ok: false, message: '请先应用启用集草案，再进入编辑模式。' });
        render();
        return;
      }
      withSurfaceStyles(ctrl, 'runtime', button, () => {
        if (!openRuntimeEditingPack(ctrl, packRecordId)) render();
      });
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-remove]').forEach(button => {
    button.addEventListener('click', () => {
      const id = button.dataset.packRemove;
      if (!id) return;
      const entry = host.getPackCatalog?.().entries.find(item => item.id === id);
      if (!entry) return;
      openModal({
        title: '从包库移除数据包',
        body: `<p>确认将 <strong>${escapeHtml(entry.name)}</strong>（${escapeHtml(entry.modName)} v${escapeHtml(entry.version)}）从包库移除？</p><p class="muted">${entry.sourcePath ? '该操作不会删除开发目录中的文件；下次启动会重新发现此来源。' : '该操作只影响包库；未启用数据包不会影响当前运行内容。'}</p>`,
        footer: '<button class="modal-close">取消</button><button class="toolbar-button" data-modal-action="remove-datapack">确认移除</button>',
        onAction: action => {
          if (action !== 'remove-datapack') return;
          try {
            const editorDirty = ctrl.panelState.runtimeDatapackEditor?.packRecordId === id
              && runtimeEditorHasUnsavedChanges(ctrl.panelState.runtimeDatapackEditor);
            host.removePack?.(id, { editorDirty });
            setDatapackResult(root, { ok: true, message: `已从包库移除：${entry.name}` });
          } catch (error) {
            setDatapackResult(root, { ok: false, message: error instanceof Error ? error.message : String(error) });
          }
          ctrl.modal.close();
          render();
        },
      });
    });
  });
  scope.querySelector('[data-pack-discard]')?.addEventListener('click', () => {
    openModal({
      title: '放弃数据包草案',
      body: '<p>将丢弃当前未应用的数据包启用集与加载顺序修改，恢复为已应用的正式配置。</p>',
      footer: '<button class="modal-close">继续编辑</button><button class="toolbar-button" data-modal-action="discard-datapack-draft">放弃修改</button>',
      onAction: action => {
        if (action !== 'discard-datapack-draft' || root.busy) return;
        resetDraft();
        setDatapackResult(root, { ok: true, message: '已放弃草案，恢复正式配置。' });
        ctrl.modal.close();
        refreshDraft();
      },
    });
  });
  scope.querySelector('[data-pack-apply]')?.addEventListener('click', () => {
    if (!host.applyPackConfiguration || root.busy) return;
    const draft = { enabledIds: [...root.draftEnabledIds], order: [...root.draftOrder] };
    const signature = () => JSON.stringify([
      root.draftEnabledIds, root.draftOrder, host.getPackConfiguration?.(),
      host.getPackCatalog?.().entries.map(entry => [entry.id, entry.contentDigest]),
    ]);
    const confirmed = signature();
    const staleMessage = '数据包草案或包库已变化，请重新核对后应用。';
    const report = host.validatePackConfiguration?.(draft);
    if (report && !report.ok) {
      setDatapackValidation(root, { ok: false, errors: report.errors, warnings: report.warnings });
      setDatapackResult(root, { ok: false, message: report.errors[0] ?? '启用集校验失败。' });
      refreshDraft();
      return;
    }
    openModal({
      title: '确认应用启用集',
      body: '<p>确认前会先保存当前进度；保存成功后才会重新加载数据包序列，并重建 Registry、图片索引和主题资源。</p><p class="muted">保存失败或取消时不会改变正式数据包序列。</p>',
      footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="apply-datapack">保存并应用</button>',
      onAction: async action => {
        if (action !== 'apply-datapack' || root.busy) return;
        if (signature() !== confirmed) {
          setDatapackResult(root, { ok: false, message: staleMessage });
          ctrl.modal.close();
          refreshDraft();
          return;
        }
        const saved = SaveSystem.save(ctrl.withHistories(ctrl.commands.save()));
        if (!saved) {
          setDatapackResult(root, { ok: false, message: '应用已停止：当前进度保存失败，数据包序列未重载。' });
          ctrl.modal.close();
          refreshDraft();
          return;
        }
        const result = await applyWithProgress(() => {
          if (signature() !== confirmed) throw new Error(staleMessage);
          return host.applyPackConfiguration!(draft);
        });
        if (result.ok) {
          resetDraft();
          setDatapackResult(root, { ok: true, message: result.message });
          setDatapackValidation(root, result.validation);
        } else {
          setDatapackValidation(root, result.validation);
          setDatapackResult(root, { ok: false, message: result.message });
        }
        if (result.ok) {
          ctrl.storyEditor.reconcilePackConfiguration();
          ctrl.render();
        } else refreshDraft();
      },
    });
  });
}
