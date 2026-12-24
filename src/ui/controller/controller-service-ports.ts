import { createAuthorFileActions, createAuthorDiagnosticActions } from './author-file-actions';
// Composition edge: the action/page modules receive only their named service capabilities.
import type { UIController } from './controller';
import { handleSave, handleLoad, handleResetSavedGame, type SaveActionPorts } from './controller-save';
import type { NextSavesPorts } from './next-saves-actions';
import type { NextDatapackPorts } from '../components/shared/next-datapack-page';
import { bindDatapackActions, type DatapackBindingPorts } from './controller-actions-datapack';
import { nextScrollOwner, createNextScrollMemory } from '../workspace/next-scroll';
import { runtimeEditorHasUnsavedChanges } from '../runtime-editor/state';
import { openPackWorkingFiles } from '../workspace/pack-working-files';
import { openAuthorDiagnosticReview } from '../workspace/author-diagnostic-review';

const saveActions=new WeakMap<UIController,SaveActionPorts>();
const savePositions=createNextScrollMemory<UIController>();
const packPositions=createNextScrollMemory<object>();

/** The pending action lease is shared by legacy, lobby and Next bindings. */
export function saveActionPorts(ctrl:UIController):SaveActionPorts{
  const old=saveActions.get(ctrl);if(old)return old;
  const port:SaveActionPorts={
    progress:{
      get hasPersistentSession(){return ctrl.host.progress.hasPersistentSession;},
      persistProgress:ctrl.host.progress.persistProgress,restoreProgress:ctrl.host.progress.restoreProgress,
      resetSavedProgress:ctrl.host.progress.resetSavedProgress,
    },toast:{show:(...args)=>ctrl.toast.show(...args)},
    captureOwnership(reset){
      if(!reset){const surface=ctrl.getCurrentSurfaceToken();return ()=>ctrl.isSurfaceCurrent(surface,false);}
      const {workspaceNavigation,service}=ctrl.panelState,route=workspaceNavigation?.current;
      return ()=>ctrl.panelState.service===service&&ctrl.panelState.workspaceNavigation===workspaceNavigation
        &&ctrl.panelState.workspaceNavigation?.current===route&&ctrl.isSurfaceCurrent(ctrl.getCurrentSurfaceToken(),false);
    },
    collectPresentation:()=>ctrl.withHistories({chatHistories:undefined} as Pick<import('../../arona-clicker/contracts/runtime/save-data').SaveData,'chatHistories'>),
    acceptRestored(data){
      ctrl.resetSessionPanel();
      if(data.presentation)ctrl.restoreHistories(data.presentation);
      ctrl.started=Boolean(ctrl.game.state.activeInit);ctrl.navigateToService('game');
    },
    resetTemporary:()=>{ctrl.commands.reset();},
    acceptReset(){
      if(ctrl.panelState.workspace)ctrl.disposeWorkspace();
      ctrl.started=false;ctrl.navigateToService('game');ctrl.toast.show('已彻底重置，回到世界线选择','info');
      ctrl.themeFloatOpen=false;ctrl.renderInitSelect();
    },
    recordSuccess:message=>ctrl.commands.recordUiDiagnostic(message,{source:'save',level:'success'}),
    render:()=>ctrl.render(),
    focusAfterRestore(){
      const doc=ctrl.root.ownerDocument;
      if(doc.activeElement===doc.body&&ctrl.getCurrentSurfaceToken().key==='game')
        ctrl.root.querySelector<HTMLButtonElement>('[data-service="game"]:not(:disabled)')?.focus({preventScroll:true});
    },
    contains:node=>ctrl.root.contains(node),
  };
  saveActions.set(ctrl,port);return port;
}

export function nextSavesPorts(ctrl:UIController,bindDetailActions:(target:HTMLElement)=>void):NextSavesPorts{
  const actions=saveActionPorts(ctrl);
  const progress=ctrl.host.progress,packs=ctrl.host.packs;
  return {
    positions:savePositions(ctrl,nextScrollOwner(ctrl.game)),
    progress:{inspectSavedProgress:progress.inspectSavedProgress,onSavedProgressChange:progress.onSavedProgressChange},
    packs:{getPackConfiguration:packs.getPackConfiguration,getPackCombinations:packs.getPackCombinations},
    modal:{open:(...args)=>ctrl.modal.open(...args),close:(...args)=>ctrl.modal.close(...args)},toast:{show:(...args)=>ctrl.toast.show(...args)},
    currentSelection:()=>{const draft=ctrl.packConfiguration.read();return draft?{enabledIds:draft.draftEnabledIds,order:draft.draftOrder}:undefined;},
    contains:root=>ctrl.root.contains(root),
    bindDetailActions,
    decoratePortal:dialog=>{ctrl.gamePagePortalDecorator()?.(dialog);},
    save:()=>handleSave(actions),load:selected=>handleLoad(actions,selected),reset:selected=>handleResetSavedGame(actions,selected),
  };
}

export function datapackBindingPorts(ctrl:UIController):DatapackBindingPorts{
  const runtime=ctrl.workbenchContentRuntime;
  const packs=ctrl.host.packs,session=ctrl.packConfiguration;
  return {
    packs:{
      getPackCatalog:packs.getPackCatalog,getPackConfiguration:packs.getPackConfiguration,readPackWorkStates:packs.readPackWorkStates,
      canOpenAuthorFilePack:packs.canOpenAuthorFilePack,convertAuthorPackToNormal:packs.convertAuthorPackToNormal,
      convertEditingPackToNormal:packs.convertEditingPackToNormal,createAuthorEditingPack:packs.createAuthorEditingPack,
      createEditingPack:packs.createEditingPack,createEmptyAuthorEditingPack:packs.createEmptyAuthorEditingPack,
      createEmptyEditingPack:packs.createEmptyEditingPack,exportAuthorArchive:packs.exportAuthorArchive,
      removePack:packs.removePack,removePackFromDirectory:packs.removePackFromDirectory,savePackWorkForRelease:packs.savePackWorkForRelease,
      updateEditingPackMetadata:packs.updateEditingPackMetadata,validatePackConfiguration:packs.validatePackConfiguration,
    },
    packConfiguration:{
      read:()=>session.read(),report:result=>session.report(result),validate:report=>session.validate(report),
      swap:(...args)=>session.swap(...args),move:(...args)=>session.move(...args),acknowledgeConflicts:(...args)=>session.acknowledgeConflicts(...args),
    },focusPack:id=>[...ctrl.root.querySelectorAll<HTMLButtonElement>('[data-pack-select]')].find(button=>button.dataset.packSelect===id)?.focus(),modal:{open:(...args)=>ctrl.modal.open(...args),close:(...args)=>ctrl.modal.close(...args)},toast:{show:(...args)=>ctrl.toast.show(...args)},io:{importDatapack:(...args)=>ctrl.io.importDatapack(...args)},
    selectedDatapackWorkspace:workbench=>ctrl.selectedDatapackWorkspace(workbench),
    packInteractionBlocked:()=>ctrl.packInteractionBlocked(),
    nextPageCurrent:root=>ctrl.root.contains(root)&&ctrl.panelState.service==='datapack',
    servicePageCurrent:()=>ctrl.panelState.service==='datapack',
    packHasLocalInput:id=>ctrl.packHasLocalInput(id),
    subscribeWorkState:runtime?(id,observer)=>{
      const editing=runtime.workingCopies.subscribe(id,observer),saving=runtime.workingCopies.subscribePersistence(id,observer);
      return ()=>{editing?.();saving?.();};
    }:undefined,
    openWorkingFiles:runtime?(id,canOpen)=>openPackWorkingFiles(createAuthorFileActions(ctrl),runtime,id,undefined,canOpen):undefined,
    openDiagnosticReview:runtime?.openWorkingContentQuery?(id,selection,canOpen)=>openAuthorDiagnosticReview(createAuthorDiagnosticActions(ctrl),runtime,id,selection,canOpen):undefined,
    openAdoption:ctrl.host.adoption?current=>ctrl.openWorkspaceAdoption(false,current):undefined,
    hasUnsavedPack:id=>{const editor=ctrl.panelState.runtimeDatapackEditor;return editor?.packRecordId===id&&runtimeEditorHasUnsavedChanges(editor);},
    refreshDatapackWorkspace:(workbench,panels)=>ctrl.refreshDatapackWorkspace(workbench,panels),
    resetDatapackDraft:()=>ctrl.resetDatapackDraft(),
    reconcileOpenedPackSources:(id,digest)=>ctrl.reconcileOpenedPackSources(id,digest),
    withDatapackSurface:(trigger,open)=>ctrl.withDatapackSurface('runtime',trigger,open),
    openPackRecordEditor:id=>ctrl.openPackRecordEditor(id),
  };
}

export function nextDatapackPorts(ctrl:UIController):NextDatapackPorts{
  const packs=ctrl.host.packs,session=ctrl.packConfiguration;
  return {
    positions:packPositions(ctrl.panelState,nextScrollOwner(ctrl.game)),
    packs:{getPackCatalog:packs.getPackCatalog,getPackCombinations:packs.getPackCombinations},
    packConfiguration:{read:()=>session.read(),refillCombination:(...args)=>session.refillCombination(...args),report:result=>session.report(result)},
    modal:{open:(...args)=>ctrl.modal.open(...args),close:(...args)=>ctrl.modal.close(...args)},toast:{show:(...args)=>ctrl.toast.show(...args)},
    current:root=>ctrl.root.contains(root)&&ctrl.panelState.service==='datapack',
    selectedDatapackWorkspace:()=>ctrl.selectedDatapackWorkspace(false),
    refreshDatapackWorkspace:parts=>ctrl.refreshDatapackWorkspace(false,parts),
    bindPart:(part,root,signal)=>bindDatapackActions(datapackBindingPorts(ctrl),part,undefined,{root,signal}),
  };
}
