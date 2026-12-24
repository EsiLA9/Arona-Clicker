import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import type { PackCatalogReadModel, PackCatalogCommands } from '../../arona-clicker/contracts';
import { bindDatapackPart } from '../workspace/datapack-actions';
import type { UIController } from './controller';
import { showPackWorkState } from '../workspace/pack-work-state';
import { openAuthorDiagnosticReview } from '../workspace/author-diagnostic-review';
import { openPackWorkingFiles } from '../workspace/pack-working-files';
import type { DatapackWorkspaceSelection } from '../workspace/datapack-workspace-state';

const boundParts = new WeakSet<HTMLElement>();

export function bindDatapackActions(ctrl: UIController, scope: ParentNode,
  tool?: { selection: DatapackWorkspaceSelection; signal: AbortSignal },
  next?:{root:HTMLElement;signal:AbortSignal}): void {
  const parts=scope instanceof HTMLElement&&scope.matches('[data-pack-workspace-part]')?[scope]:[...scope.querySelectorAll<HTMLElement>('[data-pack-workspace-part]')];
  parts.forEach(part => {
    if(part.closest('[data-next-datapack-page]')&&!next)return;
    const signal=tool?.signal??next?.signal;
    if (boundParts.has(part)) return;
    const workbench = part.dataset.packWorkspacePart === 'workbench';
    if (workbench !== Boolean(tool)) return;
    const selection = tool?.selection ?? ctrl.selectedDatapackWorkspace(false);
    if (!selection || !ctrl.packConfiguration.read()) return;
    boundParts.add(part);
    signal?.addEventListener('abort', () => boundParts.delete(part), { once: true });
    const isPageCurrent=()=>!tool?.signal.aborted&&(next?next.root.isConnected&&ctrl.root.contains(next.root)&&ctrl.panelState.service==='datapack':part.isConnected)
      && ctrl.selectedDatapackWorkspace(workbench)===selection&&!ctrl.packInteractionBlocked();
    const isCurrent = () => !signal?.aborted && part.isConnected && isPageCurrent();
    const files = part.querySelector<HTMLButtonElement>('[data-pack-working-files]');
    const runtime = ctrl.workbenchContentRuntime;
    const packs = ctrl.host.packs;
    const status = part.querySelector<HTMLElement>('[data-pack-work-state]');
    if (status && packs.readPackWorkStates) {
      const id = status.dataset.packWorkState!;
      let generation = 0;
      const update = () => {
        if (!isCurrent() || !status.isConnected) {
          stopEditing?.();
          stopSaving?.();
          window.removeEventListener('focus', update);
          return;
        }
        const request = ++generation;
        void showPackWorkState(status, () => packs.readPackWorkStates!([id]), () => isCurrent() && request === generation, () => ctrl.packHasLocalInput(id));
      };
      const stopEditing = runtime?.workingCopies.subscribe(id, update);
      const stopSaving = runtime?.workingCopies.subscribePersistence(id, update);
      signal?.addEventListener('abort', () => {
        stopEditing?.();
        stopSaving?.();
        window.removeEventListener('focus', update);
      }, { once: true });
      window.addEventListener('focus', update);
      update();
    }
    if (files && runtime) files.addEventListener('click', () => {
      const id = files.dataset.packWorkingFiles!;
      if (isCurrent()) openPackWorkingFiles(ctrl, runtime, id, undefined,
        () => !ctrl.packInteractionBlocked()
          && ctrl.selectedDatapackWorkspace(workbench) === selection && selection.selectedPackId === id);
    }, { signal });
    const review = part.querySelector<HTMLButtonElement>('[data-pack-diagnostic-review]');
    if (!workbench && review && runtime?.openWorkingContentQuery) review.addEventListener('click', () => {
      const id = review.dataset.packDiagnosticReview!;
      const draft = ctrl.packConfiguration.read();
      if (!isCurrent() || !draft) return;
      openAuthorDiagnosticReview(ctrl, runtime, id, { enabledIds: draft.draftEnabledIds, order: draft.draftOrder },
        () => !tool?.signal.aborted && !ctrl.packInteractionBlocked()
          && ctrl.selectedDatapackWorkspace(workbench) === selection && selection.selectedPackId === id
          && ctrl.packConfiguration.read()?.revision === draft.revision);
    }, { signal });
    const apply = part.querySelector<HTMLButtonElement>('[data-pack-apply]');
    const adopt = ctrl.host.adoption;
    if (apply && !adopt) {
      apply.textContent = '当前不能应用到游戏';
      apply.disabled = true;
    } else if (apply && adopt) {
      apply.textContent = '应用到游戏…';
    }
    bindDatapackPart({
      packs,
      packConfiguration: ctrl.packConfiguration,
      root: ctrl.root,
      modal: ctrl.modal,
      toast: ctrl.toast,
      io: ctrl.io,
      isCurrent,isPageCurrent,nextPage:Boolean(next),
      hasUnsavedPack: id => {
        const editor = ctrl.panelState.runtimeDatapackEditor;
        return editor?.packRecordId === id && runtimeEditorHasUnsavedChanges(editor);
      },
      refreshDatapackWorkspace: (inWorkbench, panels) => {
        if (isPageCurrent()) ctrl.refreshDatapackWorkspace(inWorkbench, panels);
      },
      resetDatapackDraft: () => ctrl.resetDatapackDraft(),
      reconcileOpenedPackSources: (id, digest) => ctrl.reconcileOpenedPackSources(id, digest),
      withDatapackSurface: (trigger, open) => ctrl.withDatapackSurface('runtime', trigger, open),
      openPackRecordEditor: id => ctrl.openPackRecordEditor(id),
      openAdoption: adopt ? () => ctrl.openWorkspaceAdoption(false, isPageCurrent) : undefined,
      render: () => ctrl.render(),
    }, part, selection, workbench, signal);
  });
}
