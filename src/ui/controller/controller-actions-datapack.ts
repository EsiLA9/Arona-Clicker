import { bindDatapackPart, type DatapackActionPorts } from '../workspace/datapack-actions';
import { showPackWorkState } from '../workspace/pack-work-state';
import type { DatapackWorkspaceSelection } from '../workspace/datapack-workspace-state';

export interface DatapackBindingPorts extends Omit<DatapackActionPorts,'isCurrent'|'isPageCurrent'|'nextPage'|'openAdoption'> {
  selectedDatapackWorkspace(workbench:boolean):DatapackWorkspaceSelection|undefined;
  packInteractionBlocked():boolean;
  nextPageCurrent(root:HTMLElement):boolean;
  servicePageCurrent():boolean;
  packHasLocalInput(id:string):boolean;
  subscribeWorkState?(id:string,observer:()=>void):()=>void;
  openWorkingFiles?(id:string,canOpen:()=>boolean):void;
  openDiagnosticReview?(id:string,selection:{enabledIds:readonly string[];order:readonly string[]},canOpen:()=>boolean):void;
  openAdoption?(isPageCurrent:()=>boolean):void;
}

const boundParts = new WeakSet<HTMLElement>();

export function bindDatapackActions(ctrl: DatapackBindingPorts, scope: ParentNode,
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
    const isPageCurrent=()=>!tool?.signal.aborted&&(next?next.root.isConnected&&ctrl.nextPageCurrent(next.root):part.isConnected)
      && ctrl.selectedDatapackWorkspace(workbench)===selection&&!ctrl.packInteractionBlocked();
    const isCurrent = () => !signal?.aborted && part.isConnected && isPageCurrent();
    // Existing file/diagnostic dialogs survive an in-place section replacement,
    // but cannot continue on a different service or after a workbench lease ends.
    const dialogOwnerCurrent=()=>!tool?.signal.aborted
      && (next?next.root.isConnected&&ctrl.nextPageCurrent(next.root):workbench||ctrl.servicePageCurrent())
      && ctrl.selectedDatapackWorkspace(workbench)===selection&&!ctrl.packInteractionBlocked();
    const files = part.querySelector<HTMLButtonElement>('[data-pack-working-files]');
    const packs = ctrl.packs;
    const status = part.querySelector<HTMLElement>('[data-pack-work-state]');
    if (status && packs.readPackWorkStates) {
      const id = status.dataset.packWorkState!;
      let generation = 0;
      const update = () => {
        if (!isCurrent() || !status.isConnected) {
          stop?.();
          window.removeEventListener('focus', update);
          return;
        }
        const request = ++generation;
        void showPackWorkState(status, () => packs.readPackWorkStates!([id]), () => isCurrent() && request === generation, () => ctrl.packHasLocalInput(id));
      };
      const stop = ctrl.subscribeWorkState?.(id, update);
      signal?.addEventListener('abort', () => {
        stop?.();
        window.removeEventListener('focus', update);
      }, { once: true });
      window.addEventListener('focus', update);
      update();
    }
    if (files && ctrl.openWorkingFiles) files.addEventListener('click', () => {
      const id = files.dataset.packWorkingFiles!;
      if (isCurrent()) ctrl.openWorkingFiles!(id,
        () => dialogOwnerCurrent()
          && selection.selectedPackId === id);
    }, { signal });
    const review = part.querySelector<HTMLButtonElement>('[data-pack-diagnostic-review]');
    if (!workbench && review && ctrl.openDiagnosticReview) review.addEventListener('click', () => {
      const id = review.dataset.packDiagnosticReview!;
      const draft = ctrl.packConfiguration.read();
      if (!isCurrent() || !draft) return;
      ctrl.openDiagnosticReview!(id, { enabledIds: draft.draftEnabledIds, order: draft.draftOrder },
        () => dialogOwnerCurrent()
          && selection.selectedPackId === id
          && ctrl.packConfiguration.read()?.revision === draft.revision);
    }, { signal });
    const apply = part.querySelector<HTMLButtonElement>('[data-pack-apply]');
    const adopt = ctrl.openAdoption;
    if (apply && !adopt) {
      apply.textContent = '当前不能应用到游戏';
      apply.disabled = true;
    } else if (apply && adopt) {
      apply.textContent = '应用到游戏…';
    }
    bindDatapackPart({
      packs,
      packConfiguration: ctrl.packConfiguration,
      focusPack:id=>{if(isPageCurrent())ctrl.focusPack(id);},
      modal: ctrl.modal,
      toast: ctrl.toast,
      io: ctrl.io,
      isCurrent,isPageCurrent,nextPage:Boolean(next),
      hasUnsavedPack: ctrl.hasUnsavedPack,
      refreshDatapackWorkspace: (inWorkbench, panels) => {
        if (isPageCurrent()) ctrl.refreshDatapackWorkspace(inWorkbench, panels);
      },
      resetDatapackDraft: () => ctrl.resetDatapackDraft(),
      reconcileOpenedPackSources: (id, digest) => ctrl.reconcileOpenedPackSources(id, digest),
      withDatapackSurface: (trigger, open) => ctrl.withDatapackSurface(trigger, open),
      openPackRecordEditor: id => ctrl.openPackRecordEditor(id),
      openAdoption: adopt ? () => ctrl.openAdoption!(isPageCurrent) : undefined,
    }, part, selection, workbench, signal);
  });
}
