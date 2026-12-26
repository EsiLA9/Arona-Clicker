import {handleSave,handleLoad,handleResetSavedGame,bindSaveActions,type LoadedProgress,type SaveActionPorts} from '../controller/controller-save';
import {bindNextSavesPage,type NextSavesPorts} from '../controller/next-saves-actions';
import {createNextScrollMemory} from '../workspace/next-scroll';
import type {PanelState} from '../workspace/panel-state';
import type {UISurfaceToken} from '../update/ui-surface';
import type {ModalManager} from '../interaction/modal';
import type {ToastService} from '../components/shared/toast';
import type {createRuntimeUiHost} from '../../arona-clicker/runtime/runtime-ui-host';
import type {PackConfigurationSession} from '../../arona-clicker/services/runtime/pack-configuration-session';
interface SavesPagePort {
  root:HTMLElement;state():PanelState;owner():string;
  progress:ReturnType<typeof createRuntimeUiHost>['progress'];packs:NextSavesPorts['packs'];
  modal:ModalManager;toast:ToastService;packConfiguration:Pick<PackConfigurationSession,'read'>;
  getCurrentSurfaceToken():UISurfaceToken;isSurfaceCurrent(surface:UISurfaceToken,mounted?:boolean):boolean;
  collectPresentation():ReturnType<SaveActionPorts['collectPresentation']>;acceptRestored(data:LoadedProgress):void;
  resetTemporary():void;acceptReset():void;recordSuccess(message:string):void;reportProblem?(error:unknown):void;render():void;
  decoratePortal(dialog:HTMLElement):void;bindDetailActions(target:HTMLElement):void;
}
/** Pending save/load ownership is stable across page repaints, but not across application adoption. */
export class SavesPageOwner{
  private actions?:SaveActionPorts;
  private readonly positions=createNextScrollMemory<object>();
  constructor(private readonly port:SavesPagePort){}
  mount(root:HTMLElement):()=>void{return bindNextSavesPage(this.nextSavesPorts(this.port.bindDetailActions),root);}
  bind(root:ParentNode):void{bindSaveActions(this.saveActionPorts(),root);}
  load():Promise<void>{return handleLoad(this.saveActionPorts());}
  reset():Promise<void>{return handleResetSavedGame(this.saveActionPorts());}
saveActionPorts():SaveActionPorts {
    const ctrl=this;
  if(this.actions)return this.actions;
  const port:SaveActionPorts={
    progress:{
      get hasPersistentSession(){return ctrl.port.progress.hasPersistentSession;},
      persistProgress:ctrl.port.progress.persistProgress,restoreProgress:ctrl.port.progress.restoreProgress,
      resetSavedProgress:ctrl.port.progress.resetSavedProgress,
    },toast:{show:(...args)=>ctrl.port.toast.show(...args)},
    captureOwnership(reset){
      if(!reset){const surface=ctrl.port.getCurrentSurfaceToken();return ()=>ctrl.port.isSurfaceCurrent(surface,false);}
      const {workspaceNavigation,service}=ctrl.port.state(),route=workspaceNavigation?.current;
      return ()=>ctrl.port.state().service===service&&ctrl.port.state().workspaceNavigation===workspaceNavigation
        &&ctrl.port.state().workspaceNavigation?.current===route&&ctrl.port.isSurfaceCurrent(ctrl.port.getCurrentSurfaceToken(),false);
    },
    collectPresentation:()=>ctrl.port.collectPresentation(),
    acceptRestored:data=>ctrl.port.acceptRestored(data),
    resetTemporary:()=>{ctrl.port.resetTemporary();},
    acceptReset:()=>ctrl.port.acceptReset(),
    recordSuccess:message=>ctrl.port.recordSuccess(message),reportProblem:error=>ctrl.port.reportProblem?.(error),
    render:()=>ctrl.port.render(),
    focusAfterRestore(){
      const doc=ctrl.port.root.ownerDocument;
      if(doc.activeElement===doc.body&&ctrl.port.getCurrentSurfaceToken().key==='game')
        ctrl.port.root.querySelector<HTMLButtonElement>('[data-service="game"]:not(:disabled)')?.focus({preventScroll:true});
    },
    contains:node=>ctrl.port.root.contains(node),
  };
  this.actions=port;return port;
}

nextSavesPorts(bindDetailActions:(target:HTMLElement)=>void):NextSavesPorts {
    const ctrl=this;
  const actions=ctrl.saveActionPorts();
  const progress=ctrl.port.progress,packs=ctrl.port.packs;
  return {
    positions:ctrl.positions(ctrl,ctrl.port.owner()),
    progress:{inspectSavedProgress:progress.inspectSavedProgress,onSavedProgressChange:progress.onSavedProgressChange},
    packs:{getPackConfiguration:packs.getPackConfiguration,getPackCombinations:packs.getPackCombinations},
    modal:{open:(...args)=>ctrl.port.modal.open(...args),close:(...args)=>ctrl.port.modal.close(...args)},toast:{show:(...args)=>ctrl.port.toast.show(...args)},
    currentSelection:()=>{const draft=ctrl.port.packConfiguration.read();return draft?{enabledIds:draft.draftEnabledIds,order:draft.draftOrder}:undefined;},
    contains:root=>ctrl.port.root.contains(root),
    bindDetailActions,
    decoratePortal:dialog=>{ctrl.port.decoratePortal(dialog);},
    save:()=>handleSave(actions),load:selected=>handleLoad(actions,selected),reset:selected=>handleResetSavedGame(actions,selected),
  };
}
}
