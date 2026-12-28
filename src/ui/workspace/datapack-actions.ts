import { editorLayout } from './editor-workspace';
import { bindSwitchTabs } from '../components/shared/switch-tabs';
import type { ModalManager, ModalOptions } from '../interaction/modal';
import type { PackCatalogCommands, PackCatalogEntry, PackCatalogReadModel } from '../../arona-clicker/contracts';
import type { AuthorReleaseInput } from '../../arona-clicker/contracts/runtime/runtime';
import {
  hasDatapackWorkspaceChanges,
  type DatapackWorkspaceSelection,
  setDatapackSelection,
  setDatapackWorkspaceMode,
} from './datapack-workspace-state';
import type { PackConfigurationSession } from './datapack-workspace-state';
import type { ImportExportService } from '../utilities/import-export';
import type { ToastService } from '../components/shared/toast';
import { describePackWorkState } from './pack-work-state';
import { downloadBytes } from '../utilities/file-download';
import { PackReleaseError, type PackReleaseReport } from '../../data-services/datapack/pack-release';

export type DatapackCatalogActions = Partial<Pick<PackCatalogReadModel,'getPackCatalog'|'getPackConfiguration'|'readPackWorkStates'> & Pick<PackCatalogCommands,
  'canOpenAuthorFilePack'|'convertAuthorPackToNormal'|'convertEditingPackToNormal'|'createAuthorEditingPack'|'createEditingPack'
  |'createEmptyAuthorEditingPack'|'createEmptyEditingPack'|'exportAuthorArchive'|'removePack'|'removePackFromDirectory'|'reviewPackRemoval'
  |'savePackWorkForRelease'|'updateEditingPackMetadata'|'validatePackConfiguration'>>;
export interface DatapackActionPorts {
  readonly packs: DatapackCatalogActions;
  readonly packConfiguration: Pick<PackConfigurationSession,'read'|'report'|'validate'|'swap'|'move'|'acknowledgeConflicts'>;
  focusPack(id:string):void;
  readonly modal: Pick<ModalManager, 'open' | 'close'>;
  readonly toast: Pick<ToastService, 'show'>;
  readonly io: Pick<ImportExportService, 'importDatapack'>;
  isCurrent(): boolean;
  isPageCurrent?(): boolean;
  nextPage?: boolean;
  hasUnsavedPack(id: string): boolean;
  refreshDatapackWorkspace(workbench: boolean, panels?: Array<'left' | 'center' | 'right'>): void;
  resetDatapackDraft(): void;
  reconcileOpenedPackSources(id?: string, previousDigest?: string): void;
  withDatapackSurface(trigger: Element, action: () => void): void;
  openPackRecordEditor(id: string): boolean;
  openAdoption?(): void;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function renderReleaseReport(report: PackReleaseReport): string {
  const actionLabels = { include: '保留', exclude: '排除' };
  const reasons = { fixed: '作者控制文件，固定排除', marked: '作者标注', documentation: '创作资料默认排除' };
  const rows = report.inputs.map(input => {
    const identity = input.savedRevision === undefined ? '固定来源' : `已保存 r${input.savedRevision}`;
    const role = input.recordId === report.targetRecordId ? '目标' : '依赖';
    return `<li><strong>${role} · ${escapeHtml(input.label)}</strong> · <code>${escapeHtml(identity)}</code>`
      + (input.paths.length ? `<details><summary>文件结构 · ${input.paths.length}</summary><ul>`
        + input.paths.map(path => `<li><code>${escapeHtml(path)}</code></li>`).join('') + '</ul></details>' : '')
      + (input.decisions.length ? `<details><summary>文件决策 · ${input.decisions.length}</summary><ul>`
        + input.decisions.map(decision => `<li><code>${escapeHtml(decision.path)}</code> · ${actionLabels[decision.action]} · ${reasons[decision.reason]}</li>`).join('')
        + '</ul></details>' : '') + '</li>';
  });
  return `<div data-pack-release-report>${rows.length ? `<ul>${rows.join('')}</ul>` : ''}</div>`;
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
  const openModal = (options: ModalOptions) => ctrl.modal.open({ ...options, appearance: workbench ? 'editor' : undefined,
    panelClass:[options.panelClass,workbench&&editorLayout.state.neo?'neo-controls':''].filter(Boolean).join(' ')||undefined,
    overlayScrollbar: options.overlayScrollbar ?? (workbench && editorLayout.state.neo) });
  const render = () => ctrl.refreshDatapackWorkspace(workbench);
  const refreshDraft = () => ctrl.refreshDatapackWorkspace(workbench, ctrl.nextPage?['left','center','right']:workbench ? ['center', 'right'] : ['left', 'right']);
  const resetDraft = () => ctrl.resetDatapackDraft();
  listen(scope, 'click', event => {
    if (!draftView().busy) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  listen(scope.querySelector('[data-pack-import]'), 'click', () => {
    ctrl.io.importDatapack({ appearance: workbench ? 'editor' : undefined, isCurrent:ctrl.isPageCurrent??ctrl.isCurrent, onImported: id => {
      if(!(ctrl.isPageCurrent??ctrl.isCurrent)())return;
      setDatapackWorkspaceMode(selection, 'classic');
      setDatapackSelection(selection, id);
      if(ctrl.nextPage)selection.nextSearch='';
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
        if (action !== 'create-empty-pack' || draftView().busy || creating || !dialog.isConnected || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
        const modId = dialog.querySelector<HTMLInputElement>('[data-pack-new-mod]')!.value.trim();
        const versionId = dialog.querySelector<HTMLInputElement>('[data-pack-new-version]')!.value.trim();
        creating = true;
        const result = await create({ modId, versionId });
        creating = false;
        if (!dialog.isConnected || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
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
  listen(metadataForm,'change',event=>{
    const form=event.currentTarget as HTMLFormElement;
    if (!form.hasAttribute('data-pack-metadata-auto') || !selection.metadataEdits?.has(form.dataset.packMetadata!)) return;
    if (form.checkValidity()) form.requestSubmit();
    else { const error=form.querySelector<HTMLElement>('[data-pack-form-error]');if(error){error.textContent='显示名称不能为空。';error.hidden=false;} }
  });
  listen(metadataForm, 'submit', async event => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const recordId = form.dataset.packMetadata!;
    if (draftView().busy || !host.updateEditingPackMetadata) return;
    const fields = form.querySelector('fieldset')!;
    const error = form.querySelector<HTMLElement>('[data-pack-form-error]')!;
    if (fields.disabled) return;
    const values = new FormData(form);
    const edit = { displayName: String(values.get('displayName') ?? ''), author: String(values.get('author') ?? '') };
    selection.metadataEdits ??= new Map();
    selection.metadataEdits.set(recordId, edit);
    const previousDigest = host.getPackCatalog?.().entries.find(entry => (entry.packRecordId ?? entry.id) === recordId)?.contentDigest;
    error.hidden=true;
    const retry=form.querySelector<HTMLButtonElement>('[data-pack-metadata-retry]');if(retry)retry.hidden=true;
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
      error.hidden = false; if(retry) retry.hidden=false;
      if (!form.isConnected) ctrl.toast.show(escapeHtml(result.message), 'error');
      return;
    }
    if (selection.metadataEdits.get(recordId) === edit) selection.metadataEdits.delete(recordId);
    if (result.status === 'saved') ctrl.reconcileOpenedPackSources(recordId, previousDigest);
    else ctrl.reconcileOpenedPackSources();
    session.report(result);
    if (ctrl.isCurrent()) render();
  });
  const selectMode=(mode:string|undefined)=>{
    if(!ctrl.isCurrent()||draftView().busy||mode!=='classic'&&mode!=='development'||selection.mode===mode)return;
    setDatapackWorkspaceMode(selection,mode);
    const entries=host.getPackCatalog?.().entries??[];
    const visibleEntries=mode==='development'?entries.filter(entry=>Boolean(entry.sourcePath)):entries;
    if(!entries.some(entry=>entry.id===selection.selectedPackId)){
      setDatapackSelection(selection,visibleEntries.find(entry=>!entry.capabilities?.required)?.id??visibleEntries[0]?.id??null);
    }
    render();
  };
  if(scope.querySelector('[data-switch-tabs="pack-scope"]'))bindSwitchTabs(scope,'pack-scope',['classic','development'],selectMode,signal);
  for(const button of scope.querySelectorAll<HTMLButtonElement>('[data-datapack-mode]')){
    if(!button.closest('[data-switch-tabs="pack-scope"]'))listen(button,'click',()=>selectMode(button.dataset.datapackMode));
  }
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
  listen(scope.querySelector('[data-pack-validate]'),'click',()=>{validatePackDraft();refreshDraft();});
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
          if (action !== 'swap-datapack-entry' || draftView().busy || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
          const latest = host.getPackCatalog?.().entries ?? [];
          const result = session.swap(revision, latest, packId, conflict.id);
          if (result === 'swapped') validatePackDraft();
          else session.report({ ok: false, message: '交换未完成，启用序列已变化或记录不可交换。' });
          ctrl.modal.close();
          refreshDraft();
          if (result === 'swapped') {
            ctrl.focusPack(packId);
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
  scope.querySelectorAll<HTMLButtonElement>('[data-next-pack-move]').forEach(button=>listen(button,'click',()=>{
    const id=button.closest<HTMLElement>('[data-pack-id]')?.dataset.packId;
    if(!id)return;
    const enabled=draftView().draftEnabledIds.includes(id),lane=draftView().draftOrder.filter(row=>draftView().draftEnabledIds.includes(row)===enabled);
    const current=lane.indexOf(id),delta=button.dataset.nextPackMove==='up'?-1:1,target=current+delta;
    const entries=host.getPackCatalog?.().entries??[];
    if(current<0||target<0||target>=lane.length||entries.find(row=>row.id===lane[target])?.capabilities?.reorderable===false)return;
    movePack(id,enabled,target);
  }));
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
      const fromBase = button.hasAttribute('data-from-base');
      const create = host.createAuthorEditingPack?.bind(host) ?? host.createEditingPack?.bind(host);
      if (!sourceId || !create) return;
      const source = host.getPackCatalog?.().entries.find(entry => entry.id === sourceId);
      if (!source) return;
      let creating = false;
      const openVersionForm = (versionId = '', error = '') => {
        const occupied = fromBase && host.getPackCatalog?.().entries.find(row =>
          row.modName === 'base' && draftView().draftEnabledIds.includes(row.id));
        const before = draftView();
        const dialog = openModal({
          title: fromBase ? '从源码新建编辑副本' : '复制为新编辑态',
          width: 440,
          body: `<div class="pack-create-empty-form"><p>${fromBase ? '使用本次启动载入的 Base 源码，保留原副本。应用草案前，游戏继续使用当前版本。' : '编辑态会成为独立记录。'}请为副本填写一个与来源不同的 Version。</p><label>新 Version<input data-pack-editing-version type="text" value="${escapeHtml(versionId)}" placeholder="例如 ${escapeHtml(source.version)}-dev" autocomplete="off" spellcheck="false"></label>${error ? `<p class="pack-form-error" role="alert">${escapeHtml(error)}</p>` : ''}</div>`,
          footer: `<button class="modal-close">取消</button><button class="${occupied?'':'primary-button'}" data-modal-action="create-versioned-editing-pack">创建副本</button>${occupied ? '<button class="primary-button" data-modal-action="create-and-stage-base">创建并替换草案中的 Base</button>' : ''}`,
          onAction: async action => {
            const stage = occupied && action === 'create-and-stage-base';
            if ((!stage && action !== 'create-versioned-editing-pack') || creating || !dialog.isConnected || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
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
            if (fromBase && host.getPackCatalog?.().entries.some(row => row.modName === 'base' && row.version === nextVersion)) {
              creating = false;
              openVersionForm(nextVersion, '此版本已存在，请为新副本填写其他版本。');
              return;
            }
            const result = await create(sourceId, nextVersion);
            creating = false;
            if (!dialog.isConnected || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
            session.report({ ok: result.ok, message: result.message });
            if (result.ok && result.packRecordId) {
              setDatapackSelection(selection, result.packRecordId);
              if (stage && occupied) {
                const latest = host.getPackCatalog?.().entries ?? [];
                // Creating the record itself updates the catalog revision. Only accept
                // that addition if the entire existing selection and order survived.
                const current = draftView();
                const sameDraft = JSON.stringify(before.draftEnabledIds) === JSON.stringify(current.draftEnabledIds)
                  && JSON.stringify(before.draftOrder) === JSON.stringify(current.draftOrder.filter(id=>id!==result.packRecordId));
                if (!current.busy && sameDraft && session.swap(current.revision, latest, result.packRecordId, occupied.id) === 'swapped') validatePackDraft();
                else session.report({ok:false,message:'已创建副本。启用集草案已变化，请重新选择要启用的版本。'});
              }
            }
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
  const confirmRelease = async (button: HTMLButtonElement, id: string, title: string,
    release: (input?: AuthorReleaseInput) => Promise<PackReleaseReport | undefined>, format: 'editing' | 'runtime' = 'runtime') => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      const [state] = await host.readPackWorkStates?.([id]) ?? [];
      if (!ctrl.isCurrent()) return;
      const savedStamp = state?.savedStamp;
      const savedRevision = savedStamp?.head;
      const canSave = state?.hasUnsavedInput && state.workingStamp !== undefined
        && host.canOpenAuthorFilePack?.(id) && host.savePackWorkForRelease;
      if (!state || (savedRevision === undefined && !canSave)) {
        await release();
        render();
        return;
      }
      const archive = format === 'editing' ? '编辑 ZIP' : '运行 ZIP';
      const paths = savedStamp?.files.map(file => file.path) ?? [];
      let busy = false;
      const dialog = openModal({
        title,
        body: `<p><strong>${escapeHtml(state.name)}</strong></p><p>${escapeHtml(describePackWorkState(state))}</p>
          <p>${savedRevision === undefined ? '先保存所选工作副本以取得发行输入；发行不会改游戏当前采用版本。'
            : `发行可使用已提交的 r${savedRevision}。${state.pendingInputCount || state.savedPendingInputCount ? '待修正输入仍保留在编辑器中。' : ''}`}</p>
          ${paths.length ? `<details data-pack-release-layout><summary>r${savedRevision} 源文件结构 · ${paths.length}</summary><ul>${paths.map(path =>
            `<li><code>${escapeHtml(path)}</code></li>`).join('')}</ul>${format === 'runtime' ? '<p>运行 ZIP 会排除作者控制文件和未标注的私稿。</p>' : ''}</details>` : ''}
          <p role="alert" data-pack-release-error hidden></p><div data-pack-release-details></div>`,
        footer: '<button class="modal-close">取消</button>'
          + (savedRevision === undefined ? '' : `<button class="mini-action" data-modal-action="release-saved">${format === 'editing' ? '导出已保存版本' : '发行已保存版本'}</button>`)
          + (canSave ? '<button class="primary-button" data-modal-action="release-save">保存后继续</button>' : ''),
        onAction: async action => {
          if (busy || !ctrl.isCurrent() || (action !== 'release-saved' && action !== 'release-save')) return;
          if (action === 'release-save' ? !canSave : savedRevision === undefined) return;
          const status = dialog.querySelector<HTMLElement>('[data-pack-release-error]')!;
          const controls = dialog.querySelectorAll<HTMLButtonElement>('button');
          busy = true;
          controls.forEach(control => { control.disabled = true; });
          const details = dialog.querySelector<HTMLElement>('[data-pack-release-details]')!;
          details.replaceChildren();
          status.hidden = true;
          try {
            const input = action === 'release-save'
              ? await host.savePackWorkForRelease!(id, state.workingStamp!) : { savedRevision: savedRevision!, savedStamp: savedStamp! };
            if (!dialog.isConnected || !ctrl.isCurrent()) return;
            const report = await release(input);
            if (dialog.isConnected && ctrl.isCurrent()) {
              if (report) openModal({ title: `${archive} 文件报告`, body: renderReleaseReport(report) });
              else ctrl.modal.close();
            }
            render();
          } catch (error) {
            status.textContent = error instanceof Error ? error.message : String(error);
            status.hidden = false;
            if (error instanceof PackReleaseError) {
              details.innerHTML = renderReleaseReport(error.report);
            }
          } finally {
            busy = false;
            controls.forEach(control => { control.disabled = false; });
          }
        },
      });
    } catch (error) {
      session.report({ ok: false, message: error instanceof Error ? error.message : String(error) });
      render();
    } finally {
      button.disabled = false;
    }
  };
  scope.querySelectorAll<HTMLButtonElement>('[data-pack-convert-normal]').forEach(button => {
    listen(button, 'click', () => {
      const id = button.dataset.packConvertNormal;
      if (!id) return;
      void confirmRelease(button, id, '复制为普通态', async input => {
        const result = host.convertAuthorPackToNormal ? await host.convertAuthorPackToNormal(id, input) : host.convertEditingPackToNormal?.(id);
        if (!result) return;
        const report = 'report' in result ? result.report as PackReleaseReport | undefined : undefined;
        if (!result.ok) throw report ? new PackReleaseError(report) : new Error(result.message);
        if (!ctrl.isCurrent()) return;
        session.report({ ok: true, message: result.message });
        if (result.packRecordId) setDatapackSelection(selection, result.packRecordId);
        return report;
      });
    });
  });
  for (const format of ['editing', 'runtime'] as const) {
    scope.querySelectorAll<HTMLButtonElement>(`[data-pack-export-${format}]`).forEach(button => {
      listen(button, 'click', async () => {
        const id = button.getAttribute(`data-pack-export-${format}`);
        if (!id || !host.exportAuthorArchive || button.disabled) return;
        const release = async (input?: AuthorReleaseInput) => {
          const { bytes, filename, savedRevision, report } = await host.exportAuthorArchive!(id, format, input);
          if (!ctrl.isCurrent()) return;
          downloadBytes(bytes, filename, 'application/zip');
          if (savedRevision !== undefined) session.report({ ok: true, message: `已从已保存修订 r${savedRevision} 导出${format === 'editing' ? '编辑' : '运行'} ZIP。` });
          else session.report({ ok: true, message: `已导出 ${filename}。` });
          return report;
        };
        await confirmRelease(button, id, format === 'editing' ? '导出编辑 ZIP' : '导出运行 ZIP', release, format);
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
      let removing = false, token: string | undefined;
      const dialog = openModal({
        title: '从包库移除数据包',
        ...(workbench && editorLayout.state.neo ? {width:560,panelClass:'neo-pack-removal',overlayScrollbar:true} : {}),
        body: `<p><strong>${escapeHtml(entry.name)}</strong> · v${escapeHtml(entry.version)} · ${entry.editingMode === 'editing' ? '编辑态' : '普通态'}</p>
          <p class="muted">${escapeHtml(entry.modName)} · ${escapeHtml(entry.packRecordId ?? entry.id)}</p>
          <p>仅移除此记录及其本地文件和历史；其他数据包、已保存的游戏进度和外部文件保留。此操作不可撤销。</p>
          <p data-pack-remove-status role="status">正在核对来源和保存状态…</p>`,
        footer: '<button class="modal-close">取消</button><button class="toolbar-button" data-modal-action="recheck-remove-datapack">重新检查</button><button class="toolbar-button mini-action--danger" data-modal-action="remove-datapack" disabled>确认移除</button>',
        onAction: async action => {
          if (removing || !dialog.isConnected || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
          if (action === 'recheck-remove-datapack') { await review(); return; }
          if (action !== 'remove-datapack' || !token) return;
          if (draftView().draftEnabledIds.includes(id)) { status.textContent = '请先将此包移出启用集并应用。'; return; }
          removing = true;
          confirm.disabled = true;
          try {
            const editorDirty = ctrl.hasUnsavedPack(id);
            if (!host.removePackFromDirectory) throw new Error('当前环境无法确认持久化删除。');
            await host.removePackFromDirectory(id, { editorDirty, expectedToken: token });
            session.report({ ok: true, message: `已从包库移除：${entry.name}` });
            if (selection.selectedPackId === id) setDatapackSelection(selection, null);
            ctrl.reconcileOpenedPackSources();
            if (dialog.isConnected) ctrl.modal.close();
            render();
          } catch (error) {
            status.textContent = error instanceof Error ? error.message : String(error);
            token = undefined;
          } finally { removing = false; }
        },
      });
      const status = dialog.querySelector<HTMLElement>('[data-pack-remove-status]')!;
      const confirm = dialog.querySelector<HTMLButtonElement>('[data-modal-action="remove-datapack"]')!;
      const review = async () => {
        token = undefined;
        confirm.disabled = true;
        removing = true;
        try {
          if (draftView().draftEnabledIds.includes(id)) throw new Error('请先将此包移出启用集并应用。');
          if (!host.reviewPackRemoval) throw new Error('当前环境无法核对记录来源。');
          const result = await host.reviewPackRemoval(id, { editorDirty: ctrl.hasUnsavedPack(id) });
          if (!dialog.isConnected) return;
          if (!result.allowed) throw new Error(result.reason);
          token = result.token;
          status.textContent = '已核对来源与保存状态，可以移除。';
          confirm.disabled = false;
        } catch (error) {
          status.textContent = error instanceof Error ? error.message : String(error);
        } finally { removing = false; }
      };
      void review();
    });
  });
  listen(scope.querySelector('[data-pack-acknowledge]'), 'click', () => {
    session.acknowledgeConflicts(renderedRevision);
    refreshDraft();
  });
  listen(scope.querySelector('[data-pack-discard]'), 'click', () => {
    openModal({
      title: '撤回名单修改？',
      body: '<p>把要用的数据包和顺序改回游戏现在的设置。不影响文件内容。</p>',
      footer: '<button class="modal-close">继续编辑</button><button class="toolbar-button" data-modal-action="discard-datapack-draft">放弃修改</button>',
      onAction: action => {
        if (action !== 'discard-datapack-draft' || draftView().busy || !(ctrl.isPageCurrent??ctrl.isCurrent)()) return;
        resetDraft();
        session.report({ ok: true, message: '数据包名单和顺序已恢复，游戏没有改变。' });
        ctrl.modal.close();
        refreshDraft();
      },
    });
  });
  if (ctrl.openAdoption) listen(scope.querySelector('[data-pack-apply]'), 'click', ctrl.openAdoption);
}
