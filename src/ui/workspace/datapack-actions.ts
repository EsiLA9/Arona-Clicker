import type { ModalManager, ModalOptions } from '../interaction/modal';
import type { PackCatalogCommands, PackCatalogEntry, PackCatalogReadModel } from '../../arona-clicker/contracts';
import type { PackApplyResult } from '../../arona-clicker/contracts/runtime/runtime';
import {
  hasDatapackWorkspaceChanges,
  type DatapackWorkspaceSelection,
  setDatapackSelection,
  setDatapackWorkspaceMode,
} from './datapack-workspace-state';
import type { PackConfigurationSession } from './datapack-workspace-state';
import type { ImportExportService } from '../utilities/import-export';
import type { ToastService } from '../components/shared/toast';
import { downloadBytes } from '../utilities/file-download';

interface DatapackActionPorts {
  readonly packs: Partial<PackCatalogReadModel & PackCatalogCommands>;
  readonly packConfiguration: PackConfigurationSession;
  readonly root: HTMLElement;
  readonly modal: Pick<ModalManager, 'open' | 'close'>;
  readonly toast: Pick<ToastService, 'show' | 'showProgress'>;
  readonly io: Pick<ImportExportService, 'importDatapack'>;
  isCurrent(): boolean;
  saveProgress(): boolean;
  hasUnsavedPack(id: string): boolean;
  refreshDatapackWorkspace(workbench: boolean, panels?: Array<'left' | 'center' | 'right'>): void;
  resetDatapackDraft(): void;
  reconcileOpenedPackSources(id?: string, previousDigest?: string): void;
  withDatapackSurface(trigger: Element, action: () => void): void;
  openPackRecordEditor(id: string): boolean;
  applyOnReturn?: () => void;
  render(): void;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

export function bindDatapackPart(ctrl: DatapackActionPorts, scope: HTMLElement, selection: DatapackWorkspaceSelection, workbench: boolean,
  signal?: AbortSignal): void {
  const listen = <K extends keyof HTMLElementEventMap>(node: Element | null | undefined, name: K,
    listener: (event: HTMLElementEventMap[K]) => void, capture = false): void => node?.addEventListener(name, event => {
      if (ctrl.isCurrent()) listener(event as HTMLElementEventMap[K]);
    }, { signal, capture });
  const session = ctrl.packConfiguration;
  const draftView = () => session.read()!;
  const renderedRevision = draftView().revision;
  const host = ctrl.packs;
  const openModal = (options: ModalOptions) => ctrl.modal.open({ ...options, appearance: workbench ? 'editor' : undefined });
  const render = () => ctrl.refreshDatapackWorkspace(workbench);
  const refreshDraft = () => ctrl.refreshDatapackWorkspace(workbench, workbench ? ['center', 'right'] : ['left', 'right']);
  const applyWithProgress = async (apply: () => PackApplyResult): Promise<PackApplyResult> => {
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
    }
  };
  const resetDraft = () => ctrl.resetDatapackDraft();
  listen(scope, 'click', event => {
    if (!draftView().busy) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  listen(scope.querySelector('[data-pack-import]'), 'click', () => {
    ctrl.io.importDatapack({ appearance: workbench ? 'editor' : undefined, onImported: id => {
      setDatapackWorkspaceMode(selection, 'classic');
      setDatapackSelection(selection, id);
    } });
  });
  listen(scope.querySelector('[data-pack-create-empty]'), 'click', () => {
    const create = host.createEmptyAuthorEditingPack?.bind(host) ?? host.createEmptyEditingPack?.bind(host);
    if (!create) return;
    let creating = false;
    const dialog = openModal({
      title: '新建空编辑态数据包',
      body: '<div class="pack-create-empty-form"><label>Mod ID<input data-pack-new-mod required></label><label>版本<input data-pack-new-version required value="0.1.0"></label><p class="pack-form-error" data-pack-form-error role="alert" hidden></p></div>',
      footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="create-empty-pack">创建</button>',
      onAction: async action => {
        if (action !== 'create-empty-pack' || draftView().busy || creating) return;
        const modId = dialog.querySelector<HTMLInputElement>('[data-pack-new-mod]')!.value.trim();
        const versionId = dialog.querySelector<HTMLInputElement>('[data-pack-new-version]')!.value.trim();
        creating = true;
        const result = await create({ modId, versionId });
        creating = false;
        if (!dialog.isConnected) return;
        if (!result.ok) {
          const error = dialog.querySelector<HTMLElement>('[data-pack-form-error]')!;
          error.textContent = result.message;
          error.hidden = false;
          return;
        }
        setDatapackWorkspaceMode(selection, 'classic');
        if (result.packRecordId) setDatapackSelection(selection, result.packRecordId);
        session.report(result);
        ctrl.modal.close();
        render();
      },
    });
    dialog.querySelector<HTMLInputElement>('[data-pack-new-mod]')?.focus();
  });
  const metadataForm = scope.querySelector<HTMLFormElement>('[data-pack-metadata]');
  listen(metadataForm, 'input', event => {
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    selection.metadataEdits ??= new Map();
    selection.metadataEdits.set(form.dataset.packMetadata!, {
      displayName: String(values.get('displayName') ?? ''),
      author: String(values.get('author') ?? ''),
    });
  });
  listen(metadataForm, 'submit', async event => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const recordId = form.dataset.packMetadata!;
    if (draftView().busy || !host.updateEditingPackMetadata) return;
    const fields = form.querySelector('fieldset')!;
    const error = form.querySelector<HTMLElement>('[data-pack-form-error]')!;
    const values = new FormData(form);
    const edit = { displayName: String(values.get('displayName') ?? ''), author: String(values.get('author') ?? '') };
    selection.metadataEdits ??= new Map();
    selection.metadataEdits.set(recordId, edit);
    const previousDigest = host.getPackCatalog?.().entries.find(entry => (entry.packRecordId ?? entry.id) === recordId)?.contentDigest;
    fields.disabled = true;
    const result = await host.updateEditingPackMetadata(recordId, edit).catch(cause => ({
      ok: false as const, status: 'rejected' as const, message: cause instanceof Error ? cause.message : String(cause),
    }));
    fields.disabled = false;
    if (result.status === 'not-compensated') {
      if (selection.metadataEdits.get(recordId) === edit) selection.metadataEdits.delete(recordId);
      ctrl.reconcileOpenedPackSources();
      session.report(result);
      if (ctrl.isCurrent()) render();
      else ctrl.toast.show(escapeHtml(result.message), 'error');
      return;
    }
    if (!result.ok) {
      error.textContent = result.message;
      error.hidden = false;
      if (!form.isConnected) ctrl.toast.show(escapeHtml(result.message), 'error');
      return;
    }
    if (selection.metadataEdits.get(recordId) === edit) selection.metadataEdits.delete(recordId);
    if (result.status === 'saved') ctrl.reconcileOpenedPackSources(recordId, previousDigest);
    else ctrl.reconcileOpenedPackSources();
    session.report(result);
    if (ctrl.isCurrent()) render();
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-datapack-mode]').forEach(button => {
    listen(button, 'click', () => {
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
    listen(button, 'click', () => {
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
    if (!moving || draftView().draftEnabledIds.includes(packId)) return undefined;
    return entries.find(entry => entry.id !== packId
      && entry.modName === moving.modName && draftView().draftEnabledIds.includes(entry.id));
  };
  const validatePackDraft = (): void => {
    const report = host.validatePackConfiguration?.({
      enabledIds: [...draftView().draftEnabledIds],
      order: [...draftView().draftOrder],
    });
    if (!report) return;
    session.validate(report);
    session.report(null);
  };
  const movePack = (packId: string, targetEnabled: boolean, targetIndex: number): void => {
    const entries = host.getPackCatalog?.().entries ?? [];
    const moving = entries.find(entry => entry.id === packId);
    const conflict = targetEnabled ? findEnabledConflict(packId) : undefined;
    if (moving && conflict) {
      const revision = draftView().revision;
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
          if (action !== 'swap-datapack-entry' || draftView().busy) return;
          const latest = host.getPackCatalog?.().entries ?? [];
          const result = session.swap(revision, latest, packId, conflict.id);
          if (result === 'swapped') validatePackDraft();
          else session.report({ ok: false, message: '交换未完成，启用序列已变化或记录不可交换。' });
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
    const moved = session.move(draftView().revision, entries, packId, targetEnabled, targetIndex);
    if (moved === 'blocked') {
      const entry = entries.find(item => item.id === packId);
      const duplicate = entries.find(item => item.id !== packId && item.modName === entry?.modName && draftView().draftEnabledIds.includes(item.id));
      session.report({ ok: false, message: duplicate ? `启用集已有同 ModName 记录：${duplicate.name}。` : '该数据包不能更改状态。' });
      refreshDraft();
      return;
    }
    if (moved === 'moved') {
      validatePackDraft();
      refreshDraft();
    }
  };
  dragger?.querySelectorAll<HTMLElement>('[data-pack-id][draggable="true"]').forEach(card => {
    listen(card, 'dragstart', event => {
      draggedPackId = card.dataset.packId ?? null;
      if (!draggedPackId) return;
      event.dataTransfer?.setData('text/plain', draggedPackId);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      card.classList.add('pack-entry--dragging');
    });
    listen(card, 'dragend', () => {
      draggedPackId = null;
      card.classList.remove('pack-entry--dragging');
      clearDragIndicators();
    });
  });
  listen(dragger, 'dragover', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-pack-dropzone]') : null;
    if (!target) return;
    event.preventDefault();
    clearDragIndicators();
    target.classList.add('is-drop-target');
    if (target.dataset.packDropzone === 'enabled' && draggedPackId) {
      const conflict = findEnabledConflict(draggedPackId);
      if (conflict && dragger) [...dragger.querySelectorAll<HTMLElement>('[data-pack-id]')]
        .find(card => card.dataset.packId === conflict.id)?.classList.add('is-swap-conflict-target');
    }
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });
  listen(dragger, 'dragleave', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-pack-dropzone]') : null;
    const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
    if (target && (!related || !target.contains(related))) clearDragIndicators();
  });
  listen(dragger, 'drop', event => {
    const target = event.target instanceof Element ? event.target : null;
    const column = target?.closest<HTMLElement>('[data-pack-dropzone]');
    const list = column?.querySelector<HTMLElement>('[data-pack-list]');
    const packId = event.dataTransfer?.getData('text/plain') || draggedPackId;
    if (!column || !list || !packId || packId !== draggedPackId || draftView().busy) return;
    event.preventDefault();
    clearDragIndicators();
    const targetCard = target?.closest<HTMLElement>('[data-pack-id]');
    if (targetCard?.dataset.packId === packId) return;
    const targetEnabled = column.dataset.packDropzone === 'enabled';
    const fullLane = draftView().draftOrder.filter(id => id !== packId && draftView().draftEnabledIds.includes(id) === targetEnabled);
    const targetIndex = targetCard?.dataset.packId ? fullLane.indexOf(targetCard.dataset.packId) : fullLane.length;
    if (targetIndex < 0) return;
    movePack(packId, targetEnabled, targetIndex);
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-create-editing]').forEach(button => {
    listen(button, 'click', () => {
      const sourceId = button.dataset.packCreateEditing;
      const create = host.createAuthorEditingPack?.bind(host) ?? host.createEditingPack?.bind(host);
      if (!sourceId || !create) return;
      const source = host.getPackCatalog?.().entries.find(entry => entry.id === sourceId);
      if (!source) return;
      let creating = false;
      const openVersionForm = (versionId = '', error = '') => {
        const dialog = openModal({
          title: '复制为新编辑态',
          width: 440,
          body: `<div class="pack-create-empty-form"><p>编辑态会成为独立记录。请为副本填写一个与来源不同的 Version。</p><label>新 Version<input data-pack-editing-version type="text" value="${escapeHtml(versionId)}" placeholder="例如 ${escapeHtml(source.version)}-dev" autocomplete="off" spellcheck="false"></label>${error ? `<p class="pack-form-error" role="alert">${escapeHtml(error)}</p>` : ''}</div>`,
          footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="create-versioned-editing-pack">创建副本</button>',
          onAction: async action => {
            if (action !== 'create-versioned-editing-pack' || creating) return;
            const nextVersion = document.querySelector<HTMLInputElement>('[data-pack-editing-version]')?.value.trim() ?? '';
            if (!nextVersion || /\s/.test(nextVersion)) {
              openVersionForm(nextVersion, '新 Version 不能为空且不能包含空白字符。');
              return;
            }
            if (nextVersion === source.version) {
              openVersionForm(nextVersion, '新 Version 必须与来源不同。');
              return;
            }
            creating = true;
            const result = await create(sourceId, nextVersion);
            creating = false;
            if (!dialog.isConnected) return;
            session.report({ ok: result.ok, message: result.message });
            if (result.ok && result.packRecordId) setDatapackSelection(selection, result.packRecordId);
            ctrl.modal.close();
            render();
          },
        });
      };
      openVersionForm();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-enabled-toggle]').forEach(button => {
    listen(button, 'click', () => {
      const id = button.dataset.packEnabledToggle;
      if (!id) return;
      const targetEnabled = !draftView().draftEnabledIds.includes(id);
      const targetIndex = draftView().draftOrder.filter(packId => draftView().draftEnabledIds.includes(packId) === targetEnabled).length;
      movePack(id, targetEnabled, targetIndex);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-convert-normal]').forEach(button => {
    listen(button, 'click', async () => {
      const sourceId = button.dataset.packConvertNormal;
      if (!sourceId || button.disabled) return;
      button.disabled = true;
      const result = host.convertAuthorPackToNormal ? await host.convertAuthorPackToNormal(sourceId) : host.convertEditingPackToNormal?.(sourceId);
      button.disabled = false;
      if (!result) return;
      session.report({ ok: result.ok, message: result.message });
      if (result.ok && result.packRecordId) setDatapackSelection(selection, result.packRecordId);
      render();
    });
  });
  for (const format of ['editing', 'runtime'] as const) {
    scope.querySelectorAll<HTMLButtonElement>(`[data-pack-export-${format}]`).forEach(button => {
      listen(button, 'click', async () => {
        const id = button.getAttribute(`data-pack-export-${format}`);
        if (!id || !host.exportAuthorArchive || button.disabled) return;
        button.disabled = true;
        try {
          const { bytes, filename } = await host.exportAuthorArchive(id, format);
          downloadBytes(bytes, filename, 'application/zip');
        } catch (error) {
          session.report({ ok: false, message: error instanceof Error ? error.message : String(error) });
          render();
        } finally { button.disabled = false; }
      });
    });
  }
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-open-editing]').forEach(button => {
    listen(button, 'click', () => {
      const packRecordId = button.dataset.packOpenEditing;
      if (!packRecordId) return;
      if (!host.canOpenAuthorFilePack?.(packRecordId) && hasDatapackWorkspaceChanges(draftView(), host.getPackConfiguration?.())) {
        session.report({ ok: false, message: '请先应用启用集草案，再进入编辑模式。' });
        render();
        return;
      }
      ctrl.withDatapackSurface(button, () => {
        if (!ctrl.openPackRecordEditor(packRecordId)) render();
      });
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-remove]').forEach(button => {
    listen(button, 'click', () => {
      const id = button.dataset.packRemove;
      if (!id) return;
      const entry = host.getPackCatalog?.().entries.find(item => item.id === id);
      if (!entry) return;
      let removing = false;
      const dialog = openModal({
        title: '从包库移除数据包',
        body: `<p>确认将 <strong>${escapeHtml(entry.name)}</strong>（${escapeHtml(entry.modName)} v${escapeHtml(entry.version)}）从包库移除？</p><p class="muted">${entry.sourcePath ? '该操作不会删除开发目录中的文件；下次启动会重新发现此来源。' : '该操作只影响包库；未启用数据包不会影响当前运行内容。'}</p>`,
        footer: '<button class="modal-close">取消</button><button class="toolbar-button" data-modal-action="remove-datapack">确认移除</button>',
        onAction: async action => {
          if (action !== 'remove-datapack' || removing) return;
          removing = true;
          try {
            const editorDirty = ctrl.hasUnsavedPack(id);
            if (host.removePackFromDirectory) await host.removePackFromDirectory(id, { editorDirty });
            else host.removePack?.(id, { editorDirty });
            session.report({ ok: true, message: `已从包库移除：${entry.name}` });
          } catch (error) {
            session.report({ ok: false, message: error instanceof Error ? error.message : String(error) });
          }
          if (dialog.isConnected) ctrl.modal.close();
          render();
        },
      });
    });
  });
  listen(scope.querySelector('[data-pack-acknowledge]'), 'click', () => {
    session.acknowledgeConflicts(renderedRevision);
    refreshDraft();
  });
  listen(scope.querySelector('[data-pack-discard]'), 'click', () => {
    openModal({
      title: '放弃数据包草案',
      body: '<p>将丢弃当前未应用的数据包启用集与加载顺序修改，恢复为已应用的正式配置。</p>',
      footer: '<button class="modal-close">继续编辑</button><button class="toolbar-button" data-modal-action="discard-datapack-draft">放弃修改</button>',
      onAction: action => {
        if (action !== 'discard-datapack-draft' || draftView().busy) return;
        resetDraft();
        session.report({ ok: true, message: '已放弃草案，恢复正式配置。' });
        ctrl.modal.close();
        refreshDraft();
      },
    });
  });
  listen(scope.querySelector('[data-pack-apply]'), 'click', () => {
    if (ctrl.applyOnReturn) { ctrl.applyOnReturn(); return; }
    if (!host.applyPackConfiguration || draftView().busy || draftView().conflicts?.length) return;
    const { revision, draftEnabledIds, draftOrder } = draftView();
    const draft = { enabledIds: draftEnabledIds, order: draftOrder };
    const signature = () => JSON.stringify([
      host.getPackConfiguration?.(),
      host.getPackCatalog?.().entries.map(entry => [entry.id, entry.contentDigest]),
      host.getRunningPackRevision?.(),
    ]);
    const confirmed = signature();
    const staleMessage = '数据包草案或包库已变化，请重新核对后应用。';
    const report = host.validatePackConfiguration?.(draft);
    if (report && !report.ok) {
      session.validate({ ok: false, errors: report.errors, warnings: report.warnings });
      session.report({ ok: false, message: report.errors[0] ?? '启用集校验失败。' });
      refreshDraft();
      return;
    }
    openModal({
      title: '确认应用启用集',
      body: '<p>确认前会先保存当前进度；保存成功后才会重新加载数据包序列，并重建 Registry、图片索引和主题资源。</p><p class="muted">保存失败或取消时不会改变正式数据包序列。</p>',
      footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="apply-datapack">保存并应用</button>',
      onAction: async action => {
        if (action !== 'apply-datapack' || draftView().busy) return;
        const ticket = signature() === confirmed ? session.begin(revision, confirmed) : undefined;
        if (!ticket) {
          session.report({ ok: false, message: staleMessage });
          ctrl.modal.close();
          refreshDraft();
          return;
        }
        const result = await applyWithProgress(() => {
          if (!session.isCurrent(ticket, signature())) throw new Error(staleMessage);
          const saved = ctrl.saveProgress();
          if (!saved) throw new Error('应用已停止：当前进度保存失败，数据包序列未重载。');
          if (!session.isCurrent(ticket, signature())) throw new Error(staleMessage);
          return session.apply(ticket, () => host.applyPackConfiguration!(ticket.draft));
        });
        session.finish(ticket, result,
          host.getPackCatalog?.().entries ?? [], host.getPackConfiguration?.());
        if (result.ok && result.persistence) {
          const refreshPersistence = () => {
            if (ctrl.root.querySelector('[data-pack-workspace-part]')) ctrl.render();
          };
          void result.persistence.then(refreshPersistence, refreshPersistence);
        }
        if (result.ok) {
          ctrl.reconcileOpenedPackSources();
          ctrl.render();
        } else refreshDraft();
      },
    });
  });
}
