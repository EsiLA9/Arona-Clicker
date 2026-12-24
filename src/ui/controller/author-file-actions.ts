import type { EntityWorkbenchActions } from '../workspace/entity-sources';
import type { UIController } from './controller';
import type { AuthorFileActions, AuthorDiagnosticActions } from '../workspace/author-file-actions';
import { markdownProviderKey } from '../workspace/author-markdown-workbench';
import { openExactPackWorkingFile } from '../workspace/pack-working-files';

/** Composition adapter only: explicitly bind methods, never hand the tool the controller. */
export function createAuthorFileActions(ctrl:UIController):AuthorFileActions {
  return {
    modal:{open:options=>ctrl.modal.open(options),close:()=>ctrl.modal.close()},
    toast:(message,level)=>ctrl.toast.show(message,level),
    refresh:()=>ctrl.render(),
    preserveRuntimeDraft:id=>ctrl.preserveRuntimeDraftBeforeWorkingCopy(id),
    blocked:()=>ctrl.packInteractionBlocked?.()??false,
    prepareNavigation:()=>ctrl.prepareWorkbenchNavigation?.()??(()=>true),
    editorOpen:()=>ctrl.workbench?.isOpen??false,
    markdownProvider:()=>ctrl.workbench?.tool(markdownProviderKey),
    openResource:request=>ctrl.workbench?.openResource(request)??false,
    openDeclaration:(...args)=>ctrl.openAuthorDeclaration(...args),
  };
}
export function createAuthorDiagnosticActions(ctrl:UIController):AuthorDiagnosticActions {
  const files=createAuthorFileActions(ctrl);
  return {modal:files.modal,openExact:(runtime,copy,path,pointer,current)=>openExactPackWorkingFile(files,runtime,copy,path,pointer,current)};
}

/** Top-level assembly only. Entity projection and document operations receive no player controller. */
export function createEntityWorkbenchActions(ctrl:UIController):EntityWorkbenchActions {
  return {
    get packs(){return ctrl.host.packs;},get runtime(){return ctrl.workbenchContentRuntime;},
    index:()=>ctrl.authoringProjectIndex(),files:createAuthorFileActions(ctrl),
    get loadingSources(){return ctrl.explorerSourcesPending;},
    explorer:section=>ctrl.workbench.explorer.snapshot(section),
    captureView:()=>ctrl.captureActiveWorkbenchView(),updateDocument:state=>ctrl.refreshEntityDocument(state),
  };
}
