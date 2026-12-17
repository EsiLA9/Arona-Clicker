import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import type { PackCatalogReadModel, PackCatalogCommands } from '../../arona-clicker/contracts';
import { bindDatapackPart } from '../workspace/datapack-actions';
import type { UIController } from './controller';
import { describePackWorkState, packWorkNeedsApply, showPackWorkState } from '../workspace/pack-work-state';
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
      openAuthorDiagnosticReview(ctrl, runtime, id, { enabledIds: draft.draftEnabledIds, order: draft.draftOrder },
        () => !tool?.signal.aborted && !ctrl.packInteractionBlocked()
          && ctrl.selectedDatapackWorkspace(workbench) === selection && selection.selectedPackId === id
          && ctrl.packConfiguration.read()?.revision === draft.revision);
    }, { signal: tool?.signal });
    const apply = part.querySelector<HTMLButtonElement>('[data-pack-apply]');
    if (apply && runtime) {
      if (workbench) apply.textContent = '应用并返回游戏';
      const initial = ctrl.packConfiguration.read()!;
      if (apply.disabled && !initial.busy && !initial.conflicts?.length) {
        void runtime.readPackWorkStates(initial.draftEnabledIds).then(states => {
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
      applyOnReturn: apply && runtime && workbench ? startNewTest => ctrl.closeEditorWorkspace(startNewTest) : undefined,
      applyConfiguration: runtime && !workbench ? async (draft, startNewTest) => {
        const wasInert = ctrl.root.inert;
        ctrl.root.inert = true;
        try {
          const result = await runtime.applyWorkspaceConfiguration(draft, startNewTest);
          let message = result.message;
          try {
            const states = await runtime.readPackWorkStates(draft.enabledIds);
            const rows = states.filter(state => state.editing).map(state =>
              `${state.name} · ${describePackWorkState(state, { localInput: ctrl.packHasLocalInput(state.recordId) })}`);
            if (rows.length) message += ` ${rows.join(' / ')}`;
          } catch {
            // State lookup is supplemental to the application result.
          }
          if (result.ok && startNewTest && part.isConnected) {
            ctrl.started = false;
            ctrl.pendingRestart = false;
            ctrl.resetSessionPanel();
            ctrl.navigateToService('game', false);
          }
          const warning = result.committed || result.pendingOperationId || result.observationWarning;
          return { ...result, message, validation: { ok: result.ok || Boolean(warning),
            errors: result.ok || warning ? [] : [result.message], warnings: warning ? [result.message] : [] } };
        } finally {
          ctrl.root.inert = wasInert || ctrl.packInteractionBlocked();
        }
      } : undefined,
      render: () => ctrl.render(),
    }, part, selection, workbench, tool?.signal);
  });
}
