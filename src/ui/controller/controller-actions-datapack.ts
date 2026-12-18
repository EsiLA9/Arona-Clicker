import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import type { PackCatalogReadModel, PackCatalogCommands } from '../../arona-clicker/contracts';
import { bindDatapackPart } from '../workspace/datapack-actions';
import type { UIController } from './controller';
import { packWorkNeedsApply, showPackWorkState } from '../workspace/pack-work-state';
import { openAuthorDiagnosticReview } from '../workspace/author-diagnostic-review';
import { openPackWorkingFiles } from '../workspace/pack-working-files';
import type { DatapackWorkspaceSelection } from '../workspace/datapack-workspace-state';

const boundParts = new WeakSet<HTMLElement>();

export function bindDatapackActions(ctrl: UIController, scope: ParentNode,
  tool?: { selection: DatapackWorkspaceSelection; signal: AbortSignal }): void {
  scope.querySelectorAll<HTMLElement>('[data-pack-workspace-part]').forEach(part => {
    if (boundParts.has(part)) return;
    const workbench = part.dataset.packWorkspacePart === 'workbench';
    if (workbench !== Boolean(tool)) return;
    const selection = tool?.selection ?? ctrl.selectedDatapackWorkspace(false);
    if (!selection || !ctrl.packConfiguration.read()) return;
    boundParts.add(part);
    tool?.signal.addEventListener('abort', () => boundParts.delete(part), { once: true });
    const isCurrent = () => !tool?.signal.aborted && part.isConnected && ctrl.selectedDatapackWorkspace(workbench) === selection
      && !ctrl.packInteractionBlocked();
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
      tool?.signal.addEventListener('abort', () => {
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
    }, { signal: tool?.signal });
    const review = part.querySelector<HTMLButtonElement>('[data-pack-diagnostic-review]');
    if (review && runtime?.openWorkingContentQuery) review.addEventListener('click', () => {
      const id = review.dataset.packDiagnosticReview!;
      const draft = ctrl.packConfiguration.read();
      if (!isCurrent() || !draft) return;
      if (ctrl.workbench.isOpen) { ctrl.openAuthorMaintenance(id); return; }
      openAuthorDiagnosticReview(ctrl, runtime, id, { enabledIds: draft.draftEnabledIds, order: draft.draftOrder },
        () => !tool?.signal.aborted && !ctrl.packInteractionBlocked()
          && ctrl.selectedDatapackWorkspace(workbench) === selection && selection.selectedPackId === id
          && ctrl.packConfiguration.read()?.revision === draft.revision);
    }, { signal: tool?.signal });
    const apply = part.querySelector<HTMLButtonElement>('[data-pack-apply]');
    const adopt = ctrl.host.adoption;
    if (apply && !adopt) {
      apply.textContent = '此会话不支持采用';
      apply.disabled = true;
    } else if (apply && adopt) {
      apply.textContent = '采用版本…';
      const initial = ctrl.packConfiguration.read()!;
      if (apply.disabled && !initial.busy && !initial.conflicts?.length && packs.readPackWorkStates) {
        void packs.readPackWorkStates(initial.draftEnabledIds).then(states => {
          if (isCurrent() && ctrl.packConfiguration.read()?.revision === initial.revision && states.some(packWorkNeedsApply)) {
            apply.disabled = false;
          }
        }).catch(() => {});
      }
    }
    bindDatapackPart({
      packs,
      packConfiguration: ctrl.packConfiguration,
      root: ctrl.root,
      modal: ctrl.modal,
      toast: ctrl.toast,
      io: ctrl.io,
      isCurrent,
      hasUnsavedPack: id => {
        const editor = ctrl.panelState.runtimeDatapackEditor;
        return editor?.packRecordId === id && runtimeEditorHasUnsavedChanges(editor);
      },
      refreshDatapackWorkspace: (inWorkbench, panels) => {
        if (isCurrent()) ctrl.refreshDatapackWorkspace(inWorkbench, panels);
      },
      resetDatapackDraft: () => ctrl.resetDatapackDraft(),
      reconcileOpenedPackSources: (id, digest) => ctrl.reconcileOpenedPackSources(id, digest),
      withDatapackSurface: (trigger, open) => ctrl.withDatapackSurface('runtime', trigger, open),
      openPackRecordEditor: id => ctrl.openPackRecordEditor(id),
      openAdoption: adopt ? () => ctrl.openWorkspaceAdoption(false, isCurrent) : undefined,
      render: () => ctrl.render(),
    }, part, selection, workbench, tool?.signal);
  });
}
