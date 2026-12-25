import {CodexReadingSession} from './codex/reading-session';
import {RuntimeEditorDraftPersistence} from './persistence';
import {restoreRuntimeEditorDraft} from './debug';
import type {RuntimeDatapackEditorState} from './state';
import type {PanelState} from '../workspace/panel-state';
import type {GameCommands} from '../../arona-clicker/contracts/index';
import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {createRuntimeUiHost} from '../../arona-clicker/runtime/runtime-ui-host';
import type {ModalManager} from '../interaction/modal';
import type {ToastService} from '../components/shared/toast';
import type {PopoverManager} from '../interaction/popovers';
import type {PackConfigurationSession} from '../../arona-clicker/services/runtime/pack-configuration-session';
import type {WorkbenchContentRuntime} from '../workspace/pack-working-files';
import type {SelectorPage} from '../navigation/selector-page';
import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
interface RuntimeEditorPlatform{
  panelState:Pick<PanelState,'runtimeDatapackEditor'|'runtimeEditorPanelOpen'>;game:RuntimeUiReadModel;
  packs:Pick<ReturnType<typeof createRuntimeUiHost>['packs'],'getEditingPackDraft'|'getPackConfiguration'|'getPackRecord'|'getRuntimeContentState'|'getRuntimeMod'|'openEditingPack'|'getRunningPackId'|'getRunningStoryPackId'>;
  commands:Pick<GameCommands,'applyRuntimeMod'|'applyRuntimeWorldDraft'|'runtimeDefinitionEditor'|'setRuntimeModMetadata'>;
  modal:ModalManager;toast:ToastService;popovers:PopoverManager;packConfiguration:Pick<PackConfigurationSession,'read'>;
  workbenchContentRuntime:WorkbenchContentRuntime|undefined;legacyAuthoringRetired:boolean;selectorPage:Pick<SelectorPage,'selectedInitId'|'restoreInitSelection'>;
  authoringProjectIndex():AuthoringProjectIndex|undefined;openPackRecordEditor(id:string):boolean;navigateToService(service:NonNullable<PanelState['service']>):boolean;
  refreshWorkspace():void;refreshRuntimeSpotContent(reason:string):void;render():void;beginContentRefreshBatch():void;endContentRefreshBatch():void;withRuntimeStyles(trigger:Element,open:()=>void):void;
}
/** Actual floating tool lifetime and draft preservation. Individual form,
 * collection and apply handlers borrow just the appropriate product port. */
export class RuntimeEditorHost {
  constructor(private readonly platform:RuntimeEditorPlatform){}
  runtimeEditorPanelOpen=false;
  runtimeEditorLauncherOpen=false;
  runtimeEditorLauncherPos:{x:number;y:number}|null=null;
  runtimeEditorSurface:'mod'|'browser'|'codex'|'definition'|'spot'='mod';
  runtimeEditorDraftRestored=false;
  readonly suspendedDrafts=new Map<string,RuntimeDatapackEditorState>();
  readonly codexReading=new CodexReadingSession();
  readonly runtimeEditorPersistence=new RuntimeEditorDraftPersistence(undefined,message=>{const editor=this.panelState.runtimeDatapackEditor;if(editor)editor.notice=message;},
    editor=>!editor.packRecordId||!this.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId),()=>!this.legacyAuthoringRetired);
  restoreDraft():void{
    if(this.panelState.runtimeDatapackEditor)return;
    const draft=restoreRuntimeEditorDraft(this.runtimeEditorPersistence.load(),()=>this.game.getView().currentAreaId??this.game.registry.areas.keys().next().value??null);
    if(draft.status==='invalid')this.toast.show(draft.reason,'error');
    if(draft.status==='restored'){this.panelState.runtimeDatapackEditor=draft.editor;this.runtimeEditorDraftRestored=true;}
  }
  dispose():void{try{this.codexReading.detach();}finally{this.suspendedDrafts.clear();this.runtimeEditorPersistence.dispose();}}
  get panelState(){return this.platform.panelState;}
  get game(){return this.platform.game;}
  get packs(){return this.platform.packs;}
  get commands(){return this.platform.commands;}
  get modal(){return this.platform.modal;}
  get toast(){return this.platform.toast;}
  get popovers(){return this.platform.popovers;}
  get packConfiguration(){return this.platform.packConfiguration;}
  get workbenchContentRuntime(){return this.platform.workbenchContentRuntime;}
  get legacyAuthoringRetired(){return this.platform.legacyAuthoringRetired;}
  get selectorPage(){return this.platform.selectorPage;}
  authoringProjectIndex(){return this.platform.authoringProjectIndex();}
  openPackRecordEditor(id:string){return this.platform.openPackRecordEditor(id);}
  navigateToService(service:NonNullable<PanelState['service']>){return this.platform.navigateToService(service);}
  refreshWorkspace(){this.platform.refreshWorkspace();}
  refreshRuntimeSpotContent(reason:string){this.platform.refreshRuntimeSpotContent(reason);}
  render(){this.platform.render();}
  beginContentRefreshBatch(){this.platform.beginContentRefreshBatch();}
  endContentRefreshBatch(){this.platform.endContentRefreshBatch();}
  withRuntimeStyles(trigger:Element,open:()=>void){this.platform.withRuntimeStyles(trigger,open);}
}
