import { SaveSystem } from '../../data-services/persistence/storage';
import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import type { PackCatalogReadModel, PackCatalogCommands } from '../../arona-clicker/contracts';
import { bindDatapackPart } from '../workspace/datapack-actions';
import type { UIController } from './controller';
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
    const isCurrent = () => !tool?.signal.aborted && part.isConnected && ctrl.selectedDatapackWorkspace(workbench) === selection;
    const files = part.querySelector<HTMLButtonElement>('[data-pack-working-files]');
    const runtime = ctrl.workbenchContentRuntime;
    if (files && runtime) files.addEventListener('click', () => {
      if (isCurrent()) openPackWorkingFiles(ctrl, runtime, files.dataset.packWorkingFiles!);
    }, { signal: tool?.signal });
    const apply = workbench && runtime ? part.querySelector<HTMLButtonElement>('[data-pack-apply]') : null;
    if (apply) apply.textContent = '应用并返回游戏';
    bindDatapackPart({
      packs: ctrl.game as typeof ctrl.game & Partial<PackCatalogReadModel & PackCatalogCommands>,
      packConfiguration: ctrl.packConfiguration,
      root: ctrl.root,
      modal: ctrl.modal,
      toast: ctrl.toast,
      io: ctrl.io,
      isCurrent,
      saveProgress: () => SaveSystem.save(ctrl.withHistories(ctrl.commands.save())),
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
      applyOnReturn: apply ? () => ctrl.closeEditorWorkspace() : undefined,
      render: () => ctrl.render(),
    }, part, selection, workbench, tool?.signal);
  });
}
