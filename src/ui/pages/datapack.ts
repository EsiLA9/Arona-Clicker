import {type DatapackBindingPorts,bindDatapackActions} from '../controller/controller-actions-datapack';
import {type NextDatapackPorts,bindNextDatapackPage} from '../components/shared/next-datapack-page';
import {createNextScrollMemory} from '../workspace/next-scroll';
import {SettingsPackSelection} from '../workspace/system-page-state';
import {openPackWorkingFiles,type WorkbenchContentRuntime} from '../workspace/pack-working-files';
import {openAuthorDiagnosticReview} from '../workspace/author-diagnostic-review';
import {runtimeEditorHasUnsavedChanges} from '../runtime-editor/state';
import type {PanelState} from '../workspace/panel-state';
import type {ModalManager} from '../interaction/modal';
import type {ToastService} from '../components/shared/toast';
import type {PackConfigurationSession} from '../../arona-clicker/services/runtime/pack-configuration-session';
import type {ImportExportService} from '../utilities/import-export';
import type {createRuntimeUiHost} from '../../arona-clicker/runtime/runtime-ui-host';
import {hasDatapackWorkspaceChanges,type DatapackWorkspaceSelection} from '../workspace/datapack-workspace-state';
interface DatapackPagePort{
  root:HTMLElement;state():PanelState;owner():string;
  packs:ReturnType<typeof createRuntimeUiHost>['packs'];packConfiguration:PackConfigurationSession;
  io:Pick<ImportExportService,'importDatapack'>;modal:ModalManager;toast:ToastService;
  authorRuntime():WorkbenchContentRuntime|undefined;
  authorFiles():Parameters<typeof openPackWorkingFiles>[0];authorDiagnostics():Parameters<typeof openAuthorDiagnosticReview>[0];
  reconcileEditorSelection(entries:NonNullable<ReturnType<NonNullable<DatapackPagePort['packs']['getPackCatalog']>>>['entries']):void;
  editorSelection():DatapackWorkspaceSelection|undefined;
  packInteractionBlocked():boolean;packHasLocalInput(id:string):boolean;hasAdoption():boolean;
  openAdoption(current:()=>boolean):void;openPackRecordEditor(id:string):boolean;
  reconcileOpenedPackSources(id?:string,digest?:string):void;withDatapackSurface(trigger:Element,open:()=>void):void;
  refreshPanels(parts:('left'|'center'|'right')[]):void;refreshEditor(parts:('left'|'center'|'right')[]):void;
}
export class DatapackPageOwner{
  private readonly positions=createNextScrollMemory<object>();
  constructor(private readonly port:DatapackPagePort){}
  hasUnappliedDraft():boolean{const draft=this.port.state().datapackWorkspace;return Boolean(draft&&hasDatapackWorkspaceChanges(draft,this.port.packs.getPackConfiguration?.()));}
  mount(root:HTMLElement):()=>void{return bindNextDatapackPage(root,this.nextDatapackPorts());}
  bind(root:ParentNode):void{bindDatapackActions(this.datapackBindingPorts(),root);}
datapackBindingPorts():DatapackBindingPorts {
    const ctrl=this;
  const runtime=ctrl.port.authorRuntime();
  const packs=ctrl.port.packs,session=ctrl.port.packConfiguration;
  return {
    packs:{
      getPackCatalog:packs.getPackCatalog,getPackConfiguration:packs.getPackConfiguration,readPackWorkStates:packs.readPackWorkStates,
      canOpenAuthorFilePack:packs.canOpenAuthorFilePack,convertAuthorPackToNormal:packs.convertAuthorPackToNormal,
      convertEditingPackToNormal:packs.convertEditingPackToNormal,createAuthorEditingPack:packs.createAuthorEditingPack,
      createEditingPack:packs.createEditingPack,createEmptyAuthorEditingPack:packs.createEmptyAuthorEditingPack,
      createEmptyEditingPack:packs.createEmptyEditingPack,exportAuthorArchive:packs.exportAuthorArchive,
      removePack:packs.removePack,removePackFromDirectory:packs.removePackFromDirectory,reviewPackRemoval:packs.reviewPackRemoval,savePackWorkForRelease:packs.savePackWorkForRelease,
      updateEditingPackMetadata:packs.updateEditingPackMetadata,validatePackConfiguration:packs.validatePackConfiguration,
    },
    packConfiguration:{
      read:()=>session.read(),report:result=>session.report(result),validate:report=>session.validate(report),
      swap:(...args)=>session.swap(...args),move:(...args)=>session.move(...args),acknowledgeConflicts:(...args)=>session.acknowledgeConflicts(...args),
    },focusPack:id=>[...ctrl.port.root.querySelectorAll<HTMLButtonElement>('[data-pack-select]')].find(button=>button.dataset.packSelect===id)?.focus(),modal:{open:(...args)=>ctrl.port.modal.open(...args),close:(...args)=>ctrl.port.modal.close(...args)},toast:{show:(...args)=>ctrl.port.toast.show(...args)},io:{importDatapack:(...args)=>ctrl.port.io.importDatapack(...args)},
    selectedDatapackWorkspace:workbench=>ctrl.selectedDatapackWorkspace(workbench),
    packInteractionBlocked:()=>ctrl.port.packInteractionBlocked(),
    nextPageCurrent:root=>ctrl.port.root.contains(root)&&ctrl.port.state().service==='datapack',
    servicePageCurrent:()=>ctrl.port.state().service==='datapack',
    packHasLocalInput:id=>ctrl.port.packHasLocalInput(id),
    subscribeWorkState:runtime?(id,observer)=>{
      const editing=runtime.workingCopies.subscribe(id,observer),saving=runtime.workingCopies.subscribePersistence(id,observer);
      return ()=>{editing?.();saving?.();};
    }:undefined,
    openWorkingFiles:runtime?(id,canOpen)=>openPackWorkingFiles(ctrl.port.authorFiles(),runtime,id,undefined,canOpen):undefined,
    openDiagnosticReview:runtime?.openWorkingContentQuery?(id,selection,canOpen)=>openAuthorDiagnosticReview(ctrl.port.authorDiagnostics(),runtime,id,selection,canOpen):undefined,
    openAdoption:ctrl.port.hasAdoption()?current=>ctrl.port.openAdoption(current):undefined,
    hasUnsavedPack:id=>{const editor=ctrl.port.state().runtimeDatapackEditor;return editor?.packRecordId===id&&runtimeEditorHasUnsavedChanges(editor);},
    refreshDatapackWorkspace:(workbench,panels)=>ctrl.refreshDatapackWorkspace(workbench,panels),
    resetDatapackDraft:()=>ctrl.resetDatapackDraft(),
    reconcileOpenedPackSources:(id,digest)=>ctrl.port.reconcileOpenedPackSources(id,digest),
    withDatapackSurface:(trigger,open)=>ctrl.port.withDatapackSurface(trigger,open),
    openPackRecordEditor:id=>ctrl.port.openPackRecordEditor(id),
  };
}

nextDatapackPorts():NextDatapackPorts {
    const ctrl=this;
  const packs=ctrl.port.packs,session=ctrl.port.packConfiguration;
  return {
    positions:ctrl.positions(ctrl,ctrl.port.owner()),
    packs:{getPackCatalog:packs.getPackCatalog,getPackCombinations:packs.getPackCombinations},
    packConfiguration:{read:()=>session.read(),refillCombination:(...args)=>session.refillCombination(...args),report:result=>session.report(result)},
    modal:{open:(...args)=>ctrl.port.modal.open(...args),close:(...args)=>ctrl.port.modal.close(...args)},toast:{show:(...args)=>ctrl.port.toast.show(...args)},
    current:root=>ctrl.port.root.contains(root)&&ctrl.port.state().service==='datapack',
    selectedDatapackWorkspace:()=>ctrl.selectedDatapackWorkspace(false),
    refreshDatapackWorkspace:parts=>ctrl.refreshDatapackWorkspace(false,parts),
    bindPart:(part,root,signal)=>bindDatapackActions(ctrl.datapackBindingPorts(),part,undefined,{root,signal}),
  };
}

private readonly settingsPackSelection = new SettingsPackSelection();

ensureDatapackWorkspaceState(): void {
    const catalog=this.port.packs.getPackCatalog?.();
    if(!catalog)return;
    this.port.reconcileEditorSelection(catalog.entries);
    this.port.state().datapackWorkspace=this.settingsPackSelection.project(catalog.entries,this.port.packConfiguration.read());
  }

selectedDatapackWorkspace(workbench:boolean) {
    return workbench?this.port.editorSelection():this.settingsPackSelection.current;
  }

selectDatapackPack(packId:string):void { this.settingsPackSelection.select(packId); }

resetDatapackDraft(): void {
    const host = this.port.packs;
    const catalog = host.getPackCatalog?.();
    if (!catalog) return;
    this.port.packConfiguration.reset(catalog.entries, host.getPackConfiguration?.());
    this.ensureDatapackWorkspaceState();
  }

refreshDatapackWorkspace(workbench: boolean, panels: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right']): void {
    if(!workbench){this.ensureDatapackWorkspaceState();this.port.refreshPanels(panels);return;}
    this.port.refreshEditor(panels);
  }
}
