import {type UIUpdateExecutor} from '../update/ui-update-executor';
import {STORY_EDITOR_REGION} from '../story-editor/controller';
import { EditorNavigation } from "./navigation";
import { EditorWorkbenchView } from "./workbench-view";
import { WorkbenchAuthorSources } from "./author-sources";
import { type EntityWorkbenchActions } from "../workspace/entity-sources";
import { type AuthorFileActions, type AuthorDiagnosticActions } from "../workspace/author-file-actions";
import { markdownProviderKey } from "../workspace/author-markdown-workbench";
import { openExactPackWorkingFile } from "../workspace/pack-working-files";
import { mountAuthorDiagnosticReview } from "../workspace/author-diagnostic-review";
import { isContentType, type ContentId } from "../../data-services/authoring/content-id";
import { singleTree } from "../workspace/single-tree";
import type { EditorBrowseInstanceState, WorkbenchToolState } from "../workspace/editor-browse-instances";
import { authorMaintenanceSeed, createAuthorMaintenanceTool } from "../workspace/author-maintenance-tool";
import { createPackManagementTool, findPackManagementRecord, packManagementRecordSeed, packManagementWorkType, packToolSelection, reconcilePackToolSelection } from "../workspace/editor-datapack-management";
import { bindDatapackActions } from "../controller/controller-actions-datapack";
import { storyBrowseIdentity } from "../story-editor/workspace-session";
import { createWorldEditorBusinessProjection, describeWorldExplorer, renderWorldSessionDetail, reuseWorldBrowseState, type WorldEntityRef, type WorldBrowserSession } from "../runtime-editor/world-browser";
import { patchEditorDOM } from "../workspace/editor-dom";
import { refreshEditorExplorerColumn, type EditorExplorerDescription, type EditorExplorerProvider } from "../workspace/editor-explorer-column";
import type { AuthorFileView } from "../workspace/author-file-versions";
import { DatapackExplorer } from "../workspace/datapack-explorer";
import { authorPackAvailable, editorPackSources, runtimePackAvailable, runtimePackId, runtimeWorldPack,browsePackHint,withBrowsePackHint } from "../workspace/runtime-pack-source";
import { declarationAddress } from "../../data-services/authoring/definition-catalog";
import { editorRecoveryNodes } from "../workspace/editor-recovery-tree";
import { type StoryBrowseInstanceState } from "../story-editor/workspace-session";
import { initialWorldProviderState, prepareWorldBrowseSeed, prepareWorldRecoverySeed, prepareWorldTarget, resolveWorldResourceRequest, worldBrowseProviderKey, worldEntityKey } from "../runtime-editor/world-browser-provider";
import { type WorldAuthoringSource } from "../runtime-editor/world-authoring-source";
import { editorPackOrganizationLabel, editorLayout, type EditorWorkspaceChrome } from "../workspace/editor-workspace";
import { type EditorResourceOpenRequest } from "../workspace/editor-resource-request";
import { directoryBrowseStateIsDirty, resolveStoryDirectoryResourceRequest, storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, storyDirectoryResourceRefId, type StoryDirectoryBrowseState } from "../story-editor/directory-instance";
import { storyHierarchyNodeId } from "../../arona-clicker/content/story/story-directory";
import { cloneStoryDirectoryManagementState } from "../story-editor/directory-management-state";
import type { BrowseInstanceSeed } from "../workspace/browse-instance-manager";
import { type UIContext } from "../runtime/context";
import type { BrowseInstance, BrowseInstanceId, BrowseInstanceTarget } from "../workspace/browse-instance-manager";
import { openPackWorkingFiles } from "../workspace/pack-working-files";
import { openStoryEditorDialog } from "../story-editor/editor-dialog";
import { openWorkingListDialog } from "../workspace/working-list-controls";
import { openConditionDialog, openReadonlyCondition } from "../components/shared/conditions/dialog";
import {conditionReferenceTable,type ConditionReferenceCandidate} from "../components/shared/conditions/reference";
import type { PackCatalogReadModel } from "../../arona-clicker/contracts/index";
import { StoryEditorController } from "../story-editor/controller";
import { settingsPane, settingsTool, settingDocumentSeed } from "../workspace/entity-settings";
import { documentFields, documentSeed, duplicateEntitySeed, entityRows, type EntityDraft } from "../workspace/entity-document";
import { entityRoute } from "../workspace/entity-routes";
import { authorMarkdownTool } from "../workspace/author-markdown-workbench";
import { entityExplorers, entityTool, entityPane } from "../workspace/entity-workbench";
import { EditorWorkbench, editorExplorerTypes, type EditorExplorerType, type EditorWorkbenchProjection } from "../workspace/editor-workbench";
import type { PackCatalogEntry } from '../../arona-clicker/contracts';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { StoryEditorHost } from '../story-editor/host';
import type { PackConfigurationSession, DatapackWorkspaceState } from '../../arona-clicker/services/runtime/pack-configuration-session';
import type { ModalManager } from '../interaction/modal';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { WorkspaceColumnSpec, WorkspaceFrameSpec } from '../workspace/workspace-frame-contracts';
import type { WorkspaceColumns } from '../workspace/workspace-columns';
import type { DatapackBindingPorts } from '../controller/controller-actions-datapack';
import { registerWorkbenchDocuments } from './documents';
import { releaseUiResources } from '../controller/ui-session-lifetime';

/** Platform capabilities shared by the game and editor, plus the external
 * navigation receipt. No tool, draft, browse instance or editor DOM escapes
 * into this interface. */
export interface EditorApplicationPlatform {
  readonly root:HTMLElement;
  readonly game:RuntimeUiReadModel;
  readonly host:Pick<ReturnType<typeof createRuntimeUiHost>,'packs'|'events'>;
  readonly commands:StoryEditorHost['commands'];
  readonly modal:ModalManager;
  readonly popovers:PopoverManager;
  readonly toast:ToastService;
  readonly columns:WorkspaceColumns;
  readonly columnFrames:Map<string,WorkspaceFrameSpec>;
  readonly packConfiguration:Pick<PackConfigurationSession,'read'>;
  readonly workbenchContentRuntime:WorkbenchContentRuntime|undefined;
  readonly nextTheme:boolean;
  readonly legacyAuthoringRetired:boolean;
  alive():boolean;
  packInteractionBlocked():boolean;
  datapackWorkspace():DatapackWorkspaceState|undefined;
  datapackBindingPorts():DatapackBindingPorts;
  ensureDatapackWorkspaceState():void;
  preserveRuntimeDraftBeforeWorkingCopy(id:string):void;
  recoveryItems():readonly EditorRecoveryItem[];
  prepareRecovery(request:EditorResourceOpenRequest):{item:EditorRecoveryItem;prepareSwitch():boolean;open():boolean}|undefined;
  createPanelUIContext():UIContext;
  themedContext():UIContext;
  withStoryStyles(trigger:Element,open:()=>void):void;
  render():void;
  renderApp(commit:()=>void,retainExplorer:boolean,verify:()=>void):void;
  requestUIUpdate(request:UIUpdateRequest):void;
  flushUIUpdates():void;
  applyTheme(sync?:boolean):void;
  refreshTheme():void;
  toggleThemeFloat():void;
  openPackManager():void;
  enterEditorRoute(kind:'story-editor'|'world-editor',prepared?:boolean,defer?:boolean):boolean;
  closeEditorWorkspace():void;
  currentRoute():WorkspaceRoute|undefined;
  confirmMount(preserve:boolean):void;
  captureOuterChange():{commit(entering:boolean):void;restore():void};
}

/** Composition point for author tools and documents. All local navigation,
 * mounted resources and source reads have their own owners. */
export class EditorApplication {
  refreshPanelsBefore():boolean{
    if(!this.storyEditor.isOpen())return false;
    this.storyEditor.requestRefresh();this.platform.flushUIUpdates();return true;
  }
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>update.hostId===STORY_EDITOR_REGION,()=>{
      let applied=this.storyEditor.refresh(this.platform.themedContext());
      const recovery=!applied&&this.storyEditor.isOpen();
      if(recovery){this.platform.render();applied=true;}
      if(applied)this.platform.applyTheme(false);
      return {outcome:applied?'applied':'not-found',metric:applied?'regionRefreshes':undefined,reason:recovery?'story-editor-shell-recovery':undefined,publish:true};
    });
    executor.region(update=>update.hostId.startsWith('workspace.editor-data.'),update=>{
      if(!this.workbench.isOpen)return {outcome:'not-found',record:false};
      if(update.hostId==='workspace.editor-data.pack-status')this.refreshWorkbenchPackStatus();
      else if(update.hostId==='workspace.editor-data.content-change')this.refreshWorkbenchData(false);
      else if(update.hostId.startsWith('workspace.editor-data.record.')){
        this.refreshWorkbenchData(false,update.hostId.slice('workspace.editor-data.record.'.length));
        if(update.reason==='author-source-ready'&&this.storyEditor.isOpen())this.storyEditor.requestRefresh();
      }else return {outcome:'unsupported',record:false};
      return {outcome:'applied'};
    });
  }

  readonly authorMarkdownRegistration:ReturnType<EditorApplication['installAuthorMarkdown']>;
  constructor(private readonly platform:EditorApplicationPlatform){
    try {
    registerWorkbenchDocuments({workbench:this.workbench,storyEditor:this.storyEditor,runtime:()=>this.platform.workbenchContentRuntime,packs:()=>this.platform.host.packs,
      enterEditorRoute:kind=>this.platform.enterEditorRoute(kind,true,true),closeEditorWorkspace:()=>this.platform.closeEditorWorkspace(),
      closeEditorBrowseInstance:id=>{this.editorNavigation.closeEditorBrowseInstance(id);}}, {
      openStoryResource: (...args) => this.openStoryResource(...args),
      openDirectoryResource: (...args) => this.openDirectoryResource(...args),
      openRecoveryResource: (...args) => this.openRecoveryResource(...args),
      openWorldResourceRequest: (...args) => this.openWorldResourceRequest(...args),
      worldResourceSeed: (...args) => this.worldResourceSeed(...args),
      projectWorldDocument: (...args) => this.projectWorldDocument(...args),
      activeWorldTarget: (...args) => this.activeWorldTarget(...args),
      duplicateWorldResource: (...args) => this.duplicateWorldResource(...args),
    });
    this.authorMarkdownRegistration=this.installAuthorMarkdown();
    } catch(error) {
      releaseUiResources([()=>this.storyEditor.dispose(),()=>this.releaseSources(),()=>this.disposeDocuments()]);
      throw error;
    }
  }
  disposeDocuments():void {
    releaseUiResources(this.browseInstances.snapshot().instances.map(instance=>()=>this.workbench.disposeInstance(instance)));
    this.editorView.workbenchFocus.clear();this.editorView.workbenchScroll.clear();
  }
  markPackRevision(revision:number|undefined):void{this.lastEditorExplorerPackRevision=revision;}
  refreshDatapackWorkspace(panels:Array<'left'|'center'|'right'>=['left','center','right']):void {
    this.platform.ensureDatapackWorkspaceState();
    if(this.workbench.isOpen&&this.activePackManagementSelection())this.editorView.refreshWorkbenchToolColumns(panels);
  }
  releaseSources():void {
    releaseUiResources([()=>this.editorView.release(),()=>this.authorSources.release()]);
  }
  reconcilePackSelection(entries:readonly PackCatalogEntry[]):void {
    const active=this.browseInstances.active;
    if(active?.providerKey===packManagementWorkType)reconcilePackToolSelection(active.state as WorkbenchToolState,entries);
  }
  createAuthorFileActions():AuthorFileActions {
    const ctrl=this;
  return {
    modal:{open:options=>ctrl.platform.modal.open(options),close:()=>ctrl.platform.modal.close()},
    toast:(message,level)=>ctrl.platform.toast.show(message,level),
    refresh:()=>ctrl.platform.render(),
    preserveRuntimeDraft:id=>ctrl.platform.preserveRuntimeDraftBeforeWorkingCopy(id),
    blocked:()=>ctrl.platform.packInteractionBlocked?.()??false,
    prepareNavigation:()=>ctrl.prepareWorkbenchNavigation?.()??(()=>true),
    editorOpen:()=>ctrl.workbench?.isOpen??false,
    markdownProvider:()=>ctrl.workbench?.tool(markdownProviderKey),
    openResource:request=>ctrl.workbench?.openResource(request)??false,
    openDeclaration:(...args)=>ctrl.openAuthorDeclaration(...args),
  };
  }

  createAuthorDiagnosticActions():AuthorDiagnosticActions {
    const ctrl=this;
  const files=ctrl.createAuthorFileActions();
  return {modal:files.modal,openExact:(runtime,copy,path,pointer,current)=>openExactPackWorkingFile(files,runtime,copy,path,pointer,current)};
  }

  createEntityWorkbenchActions():EntityWorkbenchActions {
    const ctrl=this;
  return {
    get packs(){return ctrl.platform.host.packs;},get runtime(){return ctrl.platform.workbenchContentRuntime;},
    index:()=>ctrl.authoringProjectIndex(),files:ctrl.createAuthorFileActions(),effectEditorModal:ctrl.platform.modal,
    get loadingSources(){return ctrl.explorerSourcesPending;},
    referenceDirectory:ctx=>ctrl.storyEditor.naviDirectory(ctx),
    explorer:section=>ctrl.workbench.explorer.snapshot(section),
    captureView:ignoreFileSource=>ctrl.captureActiveWorkbenchView(ignoreFileSource),updateDocument:state=>ctrl.refreshEntityDocument(state),
    canWriteDocument:state=>ctrl.browseInstances.active?.state===state&&ctrl.workbench.authorFileView().canWrite()&&ctrl.captureActiveWorkbenchView()(),
  };
  }

  private lastEditorExplorerPackRevision?: number;

  private readonly entityEditor=this.createEntityWorkbenchActions();

  readonly workbench: EditorWorkbench = new EditorWorkbench([settingsTool(() => this.entityEditor), createAuthorMaintenanceTool(() => ({
    entries:()=>this.platform.host.packs.getPackCatalog?.().entries??[],
    active:state=>this.browseInstances.active?.state===state,
    canOpenFiles:()=>Boolean(this.platform.workbenchContentRuntime),
    canReview:()=>Boolean(this.platform.workbenchContentRuntime?.openWorkingContentQuery),
    configuration:()=>this.platform.packConfiguration.read(),
    captureView:()=>this.editorNavigation.captureActiveWorkbenchView(),
    mountReview:(id,configuration,host,current)=>{
      const runtime=this.platform.workbenchContentRuntime;
      return runtime?mountAuthorDiagnosticReview(this.createAuthorDiagnosticActions(),runtime,id,configuration,host,current):()=>{};
    },
    openMaintenance:id=>{this.openAuthorMaintenance(id);},
    openDirectories:()=>{this.editorNavigation.setActiveEditorExplorer('story');},
    openFiles:(id,current)=>{
      const runtime=this.platform.workbenchContentRuntime;
      if(runtime)openPackWorkingFiles(this.createAuthorFileActions(),runtime,id,undefined,current);
    },
  })), {
    ...entityTool(() => this.entityEditor),
    open: request => this.openEntityResource(request),
    duplicate: () => this.duplicateEntityDocument(),
    locate: instance => {
      if (!instance.resourceKey || !('tool' in instance.state)) return;
      const { identity } = instance.state.tool as EntityDraft;
      const route = entityRoute(identity.table);
      return route && { type: route.section, resourceKey: instance.resourceKey, sourceKey: 'pack:' + identity.record };
    },
  }, { ...createPackManagementTool(() => this.platform.datapackWorkspace(),
    selection => (root, signal) => {
      const bind = () => bindDatapackActions(this.platform.datapackBindingPorts(), root, { selection, signal });
      bind();
      return { afterContentUpdate: bind, dispose: () => {} };
    }), restore: target => target.view === 'record'
      ? packManagementRecordSeed(target.id, findPackManagementRecord(this.packManagementEntries(), target.id)) : undefined,
  }],
    [...editorExplorerTypes.map(type => ({ ...type, provider: (ctx: UIContext) => this.explorerBindings(this.explorerProviders[type.id](ctx), type.id, ctx) })),
      ...entityExplorers(() => this.entityEditor, seed => this.openWorkbenchToolRecord(seed)).map(type => ({
        ...type, provider: (ctx: UIContext) => this.withExplorerSources(type.id, ctx, type.provider(ctx)),
       }))], () => this.authoringProjectIndex(), controlsOnly => {
      if (!controlsOnly) { this.editorView.refreshWorkbenchFileView(); return; }
      const shell = this.platform.root.querySelector<HTMLElement>('[data-editor-workspace]');
      if (shell) this.workbench.reflectFileVersionView(shell);
    },
    () => this.platform.workbenchContentRuntime?.getAuthorContentSession?.());

  private readonly datapackExplorer = new DatapackExplorer();

  readonly authorSources = new WorkbenchAuthorSources({
    runtime:()=>this.platform.workbenchContentRuntime,packs:()=>this.platform.host.packs,session:()=>this.workbench.session,
    open:()=>this.workbench.isOpen,alive:()=>this.platform.alive(),blocked:()=>this.platform.packInteractionBlocked(),
    context:()=>this.platform.createPanelUIContext(),observe:copy=>this.workbench.observeWorkingSource(copy),
    changed:(id,reason)=>this.requestWorkbenchProjection(id,reason),
  });

  authorStoryWorkingProjects(){return this.authorSources.authorStoryWorkingProjects();}

  authoringProjectIndex(){return this.authorSources.authoringProjectIndex();}

  get browseInstances() { return this.workbench.browseInstances; }

  readonly editorView:EditorWorkbenchView=this.createEditorView();

  private createEditorView():EditorWorkbenchView{const app=this;return new EditorWorkbenchView({
    get root(){return app.platform.root;},get workbench(){return app.workbench;},get browseInstances(){return app.browseInstances;},
    get storyEditor(){return app.storyEditor;},get columns(){return app.platform.columns;},get columnFrames(){return app.platform.columnFrames;},
    get popovers(){return app.platform.popovers;},get toast(){return app.platform.toast;},get workbenchContentRuntime(){return app.platform.workbenchContentRuntime;},
    runtimeUi:()=>app.platform.host,createPanelUIContext:()=>app.platform.createPanelUIContext(),
    confirmMount:preserve=>app.platform.confirmMount(preserve),
    applyTheme:sync=>app.platform.applyTheme(sync),render:()=>app.platform.render(),toggleThemeFloat:()=>app.platform.toggleThemeFloat(),
    flushUIUpdates:()=>app.platform.flushUIUpdates(),closeEditorWorkspace:()=>app.platform.closeEditorWorkspace(),
    captureActiveWorkbenchView:flag=>app.editorNavigation.captureActiveWorkbenchView(flag),packInteractionBlocked:()=>app.platform.packInteractionBlocked(),
    createAuthorFileActions:()=>app.createAuthorFileActions(),createEditorWorkbenchProjection:(...args)=>app.createEditorWorkbenchProjection(...args),
    ensureDatapackWorkspaceState:()=>app.platform.ensureDatapackWorkspaceState(),requestWorkbenchProjection:kind=>app.requestWorkbenchProjection(kind),
    activeWorldTarget:ctx=>app.activeWorldTarget(ctx),activeDatapackTarget:ctx=>app.activeDatapackTarget(ctx),
    activePackManagementSelection:()=>app.activePackManagementSelection(),packManagementEntries:()=>app.packManagementEntries(),
    activateEditorBrowseInstance:(id,focusType)=>app.editorNavigation.activateEditorBrowseInstance(id,focusType),closeEditorBrowseInstance:id=>app.editorNavigation.closeEditorBrowseInstance(id),
    locateWorkbenchInstance:(...args)=>app.editorNavigation.locateWorkbenchInstance(...args),locateActiveEditorResource:where=>app.editorNavigation.locateActiveEditorResource(where),
    transitionWorkbench:(...args)=>app.editorNavigation.transitionWorkbench(...args),resolveWorkbenchSources:(...args)=>app.editorNavigation.resolveWorkbenchSources(...args),
    workbenchDescriptionSeed:target=>app.workbenchDescriptionSeed(target),prepareWorkbenchTarget:(...args)=>app.editorNavigation.prepareWorkbenchTarget(...args),
    dispatchEditorResource:request=>app.dispatchEditorResource(request),openAuthorContent:(...args)=>app.openAuthorContent(...args),
    openAuthorMaintenance:id=>app.openAuthorMaintenance(id),openStoryDirectoryResource:(...args)=>app.openStoryDirectoryResource(...args),
    openWorkbenchHome:target=>app.openWorkbenchHome(target),openWorkbenchToolRecord:(...args)=>app.openWorkbenchToolRecord(...args),
    returnWorkbenchLocation:()=>app.editorNavigation.returnWorkbenchLocation(),setActiveEditorExplorer:(...args)=>app.editorNavigation.setActiveEditorExplorer(...args),
  });}

  reflectWorkbenchChrome(ctx:UIContext,shell:HTMLElement,chrome:EditorWorkspaceChrome){return this.editorView.reflectWorkbenchChrome(ctx,shell,chrome);}

  refreshWorkbenchFileView(){this.editorView.refreshWorkbenchFileView();}

  readonly editorNavigation:EditorNavigation=this.createEditorNavigation();

  private createEditorNavigation():EditorNavigation{const app=this;return new EditorNavigation({
    get root(){return app.platform.root;},get workbench(){return app.workbench;},get browseInstances(){return app.browseInstances;},
    get storyEditor(){return app.storyEditor;},get columns(){return app.platform.columns;},get columnFrames(){return app.platform.columnFrames;},
    get editorView(){return app.editorView;},get authorSources(){return app.authorSources;},get toast(){return app.platform.toast;},
    get modal(){return app.platform.modal;},get workbenchContentRuntime(){return app.platform.workbenchContentRuntime;},
    alive:()=>app.platform.alive(),packs:()=>app.platform.host.packs,currentRoute:()=>app.platform.currentRoute(),
    captureOuterChange:()=>app.platform.captureOuterChange(),
    createPanelUIContext:()=>app.platform.createPanelUIContext(),packInteractionBlocked:()=>app.platform.packInteractionBlocked(),
    enterEditorRoute:(...args)=>app.platform.enterEditorRoute(...args),renderApp:(...args)=>app.platform.renderApp(...args),
    authoringProjectIndex:()=>app.authoringProjectIndex(),activeDatapackTarget:ctx=>app.activeDatapackTarget(ctx),
    resolveAuthorExplorerRequest:request=>app.resolveAuthorExplorerRequest(request),
  });}

  prepareWorkbenchNavigation(){return this.editorNavigation.prepareWorkbenchNavigation();}

  captureActiveWorkbenchView(ignoreFileSource=false){return this.editorNavigation.captureActiveWorkbenchView(ignoreFileSource);}

  navigateEditorResource(request:EditorResourceOpenRequest){return this.editorNavigation.navigateEditorResource(request);}

  returnWorkbenchLocation(){return this.editorNavigation.returnWorkbenchLocation();}

  setActiveEditorExplorer(type:EditorExplorerType,search?:{pane:string;channel:string},defer=false){return this.editorNavigation.setActiveEditorExplorer(type,search,defer);}

  activateEditorBrowseInstance(id:string){return this.editorNavigation.activateEditorBrowseInstance(id);}

  closeEditorBrowseInstance(id:string){return this.editorNavigation.closeEditorBrowseInstance(id);}

  locateActiveEditorResource(destination:'type'|'path'){return this.editorNavigation.locateActiveEditorResource(destination);}

  readonly storyEditor = new StoryEditorController(this.createStoryEditorHost(),this.createAuthorFileActions());

  private createStoryEditorHost(): import('../story-editor/host').StoryEditorHost {
    const app=this;
    return {
      get root(){return app.platform.root;},get game(){return app.platform.game;},
      get commands(){return app.platform.commands;},get host(){return {packs:app.platform.host.packs};},
      get modal(){return app.platform.modal;},get toast(){return app.platform.toast;},get popovers(){return app.platform.popovers;},
      get columns(){return app.platform.columns;},get workbench(){return app.workbench;},get browseInstances(){return app.workbench.browseInstances;},
      get workbenchContentRuntime(){return app.platform.workbenchContentRuntime;},get nextTheme(){return app.platform.nextTheme;},
      get legacyAuthoringRetired(){return app.platform.legacyAuthoringRetired;},
      themedContext:()=>app.platform.themedContext(),
      activeEditorTheme:()=>app.workbench.activeTheme,authoringProjectIndex:()=>app.authoringProjectIndex(),
      authorStoryWorkingProjects:()=>app.authorStoryWorkingProjects(),
      captureActiveWorkbenchView:(...args)=>app.editorNavigation.captureActiveWorkbenchView(...args),
      closeEditorWorkspace:()=>app.platform.closeEditorWorkspace(),
      createEditorWorkbenchProjection:ctx=>app.createEditorWorkbenchProjection(ctx),
      dispatchEditorResource:request=>app.dispatchEditorResource(request),enterEditorRoute:kind=>app.platform.enterEditorRoute(kind),
      navigateEditorResource:request=>app.editorNavigation.navigateEditorResource(request),openAuthorDeclaration:(...args)=>app.openAuthorDeclaration(...args),
      openManagedStoryDocument:(...args)=>app.openManagedStoryDocument(...args),
      openStoryDirectoryResource:(...args)=>app.openStoryDirectoryResource(...args),
      reflectWorkbenchChrome:(...args)=>app.reflectWorkbenchChrome(...args),
      refreshWorkbenchFileView:()=>app.refreshWorkbenchFileView(),refreshTheme:()=>app.platform.refreshTheme(),render:()=>app.platform.render(),
      requestUIUpdate:request=>app.platform.requestUIUpdate(request),
      openPackManager:()=>{app.platform.openPackManager();},
    };
  }

  openAuthorDeclaration(record: string, table: string, id: string, path?: string, locate = false): boolean {
    const owner = editorPackSources(this.platform.host.packs).find(source => source.packRecordId === record);
    if (!owner) return false;
    const index = this.authoringProjectIndex();
    const resolved = table === 'storyEntries' ? index?.resolveReference(record, ['storyEntries'], id, owner.modName) : undefined;
    if (resolved?.kind === 'unique' && resolved.row.contentId) {
      return this.openAuthorContent(resolved.row.contentId, { ownerRecordId: record, path, locate });
    }
    return isContentType(table) && this.openAuthorContent({ mod: owner.modName, type: table, id },
      { ownerRecordId: record, path, locate });
  }

  openAuthorContent(content: ContentId, options: { ownerRecordId?: string; path?: string; locate?: boolean } = {}): boolean {
    if (!this.workbench.isOpen || this.platform.packInteractionBlocked()) return false;
    const owners = editorPackSources(this.platform.host.packs).filter(pack => pack.modName === content.mod);
    const selectedOwner = options.ownerRecordId === undefined
      ? owners.length === 1 ? owners[0] : undefined
      : owners.find(owner => owner.packRecordId === options.ownerRecordId);
    if (!selectedOwner) return false;
    const record = selectedOwner.packRecordId;
    const { type: table, id } = content;
    const { path, locate } = options;
    const resolution = this.authoringProjectIndex()?.resolveContent(content, { ownerRecordId: record });
    if (resolution?.kind === 'ambiguous') return false;
    const declaration = resolution?.kind === 'unique' ? resolution.row.declaration : undefined;
    // A writeable project is the authoritative source, even while some files are unreadable.
    if ((!declaration && this.platform.workbenchContentRuntime?.workingCopies.owns(record))
      || (path && declaration?.record.source.path !== path)) return false;
    if (table === 'gearConfig' || table === 'characterPersistConfig' || table === 'affectionConfig') {
      const seed = id === table && settingDocumentSeed(this.entityEditor, record, table);
      return Boolean(seed && this.openWorkbenchToolRecord(seed));
    }
    const sourceKey = 'pack:' + record;
    const open = (request: EditorResourceOpenRequest) => locate ? this.editorNavigation.navigateEditorResource(request) : this.dispatchEditorResource(request);
    if (table === 'storyDirectories' && !editorLayout.state.neo) {
      if (!declaration) return false;
      const value = declaration.record.value as { initId?: unknown; hierarchyString?: unknown };
      if (typeof value.initId !== 'string') return false;
      const directory = { sourceKey, initId: value.initId,
        logicalDirectoryKey: typeof value.hierarchyString === 'string' ? storyHierarchyNodeId(value.hierarchyString) : id };
      return open({ origin:'external', sourceKey, content, resource:{ providerKey:storyDirectoryBrowseProviderKey,
        ...storyDirectoryResourceRefId(directory), resourceKey:storyDirectoryResourceKey(directory) } });
    }
    if (table === 'stories' || table === 'activeStories' || table === 'passiveStories') {
      const kind = table === 'stories' ? 'story' : 'entry';
      const { resourceKey } = storyBrowseIdentity(table === 'stories' ? { kind:'story', id } : { kind:'entry', id, table },sourceKey);
      return open({origin:'external',sourceKey,content,resource:{providerKey:'story',kind,id,resourceKey}});
    }
    if (table === 'inits' || table === 'areas' || table === 'spots') {
      const kind = table === 'inits' ? 'init' : table === 'areas' ? 'area' : 'spot';
      return open({origin:'external', sourceKey, content, resource:{
        providerKey:worldBrowseProviderKey, kind, id, resourceKey:worldEntityKey({kind,id}),
      }});
    }
    const field = table as keyof typeof documentFields;
    if (!Object.prototype.hasOwnProperty.call(documentFields,field)) return false;
    return open({origin:'external', sourceKey, content, declarationPath:path, resource:{
      providerKey:'entity-document', kind:field, id, resourceKey:declarationAddress(record, field, id),
    }});
  }

  private resolveAuthorExplorerRequest(request: EditorResourceOpenRequest): EditorResourceOpenRequest | undefined {
    if (request.content || !request.sourceKey?.startsWith('pack:')) return request;
    const record = request.sourceKey.slice(5);
    if (!this.platform.workbenchContentRuntime?.workingCopies.owns(record)) return request;
    const { resource: { providerKey, kind, id } } = request;
    const table = providerKey === 'story' ? kind === 'story' ? 'stories' : kind === 'entry' ? 'storyEntries' : undefined
      : providerKey === worldBrowseProviderKey ? kind === 'init' ? 'inits' : kind === 'area' ? 'areas' : kind === 'spot' ? 'spots' : undefined
        : providerKey === 'entity-document' ? kind : undefined;
    if (!table) return request;
    const index = this.authoringProjectIndex();
    const key = index?.forRecord({ recordId: record, table, key: id });
    const result = key ? index?.resolveContent(key, { ownerRecordId: record })
      : index?.resolve({ recordId: record, table, key: id });
    if (result?.kind !== 'unique' || !result.row.contentId) return undefined;
    return { ...request, content: result.row.contentId };
  }

  dispatchEditorResource(request: EditorResourceOpenRequest): boolean {
    if (this.workbench.transitionInProgress || this.platform.packInteractionBlocked()) return false;
    const resolved = this.resolveAuthorExplorerRequest(request);
    const opened = Boolean(resolved && this.workbench.openResource(resolved));
    if (!opened) this.platform.toast.show('资源未能打开；已保留当前工作区和目录选择。', 'error');
    return opened;
  }

  private openEntityResource(request: EditorResourceOpenRequest): boolean {
    const record = request.sourceKey?.startsWith('pack:') ? request.sourceKey.slice(5) : undefined;
    const { kind, id, resourceKey } = request.resource;
    const field = kind as keyof typeof documentFields;
    if (!record || !Object.prototype.hasOwnProperty.call(documentFields, field) || resourceKey !== declarationAddress(record, field, id)) return false;
    const matches = entityRows(this.entityEditor, [field]).filter(row => row.record === record && row.key === id);
    return matches.length === 1 && (!request.declarationPath || matches[0].path === request.declarationPath)
      && this.openWorkbenchToolRecord(documentSeed(matches[0]));
  }

  private openRecoveryResource(request: EditorResourceOpenRequest): boolean {
    const recovery = this.platform.prepareRecovery(request);
    if (!recovery) return false;
    const seed = prepareWorldRecoverySeed(recovery.item, request);
    const old = (this.browseInstances.findReusable(seed.providerKey, seed.reuseKey) as WorldBrowserSession | undefined)?.state.provider.recovery;
    if (old && old.sourceKey !== request.sourceKey
      && !window.confirm('此文档已有另一份历史草稿。保留原草稿并切换恢复来源吗？')) return false;
    if (!recovery.prepareSwitch()) return false;
    return this.openWorldBrowseSeed(seed) && recovery.open();
  }

  private openDirectoryResource(request: EditorResourceOpenRequest): boolean {
    const resource = resolveStoryDirectoryResourceRequest(request);
    const active = this.browseInstances.active;
    const archiveTarget = active?.providerKey === storyDirectoryBrowseProviderKey
      ? (active.state as StoryDirectoryBrowseState).management.archiveTarget : undefined;
    return resource ? this.openStoryDirectoryResource(resource, archiveTarget) : false;
  }

  private openStoryResource(request: EditorResourceOpenRequest): boolean {
    const alreadyStoryActive = this.storyEditor.isOpen();
    const opened = this.storyEditor.openResourceRequest(request);
    if (opened && alreadyStoryActive) {
      this.storyEditor.requestRefresh();
      this.platform.flushUIUpdates();
    }
    return opened;
  }

  private openWorldResourceRequest(request: EditorResourceOpenRequest): boolean {
    const activeWorld = this.activeWorldBrowseInstance();
    if (request.origin === 'instance-link' && activeWorld && !this.activeWorldTarget(this.platform.createPanelUIContext())) return false;
    const target = resolveWorldResourceRequest(request);
    if (!target) return false;
    const ctx = this.platform.createPanelUIContext();
    const requestedPack = request.sourceKey?.startsWith('pack:') ? request.sourceKey.slice(5) : undefined;
    if (request.sourceKey !== undefined && request.sourceKey !== '' && !requestedPack) return false;
    if (requestedPack) {
      const source = this.authorSources.worldAuthoringSources(ctx).find(item => item.packRecordId === requestedPack);
      const copyExists = this.platform.workbenchContentRuntime?.workingCopies.owns(requestedPack) ?? false;
      if (copyExists ? !source : runtimeWorldPack(ctx, target) !== requestedPack) return false;
    } else if (request.sourceKey === '') {
      const owner = runtimeWorldPack(ctx, target);
      if (owner && (!request.locate || this.platform.workbenchContentRuntime?.workingCopies.owns(owner))) return false;
    }
    return this.openWorldResource(target, request.origin === 'external' && !request.locate, request.sourceKey);
  }

  openStoryDirectoryResource(resource: StoryDirectoryBrowseState['management']['resource'], archiveTarget?: StoryDirectoryBrowseState['management']['archiveTarget']): boolean {
    if (!this.workbench.isOpen || this.platform.packInteractionBlocked()) return false;
    if (resource.ownerModName && !resource.sourceKey) {
      const query = this.platform.host.packs;
      if ((query.getRunningPackId || query.getRunningStoryPackId) && !runtimePackId(query, resource.ownerModName)) return false;
    }
    const seed = this.storyEditor.directoryTools.createDirectoryBrowseSeed(resource, archiveTarget);
    if (!seed) return false;
    return this.editorNavigation.transitionWorkbench((rollback, prepareLeave) => {
      const opened = this.browseInstances.openTarget(seed, candidate => {
        const leaving = prepareLeave();
        if (!leaving.ok) return leaving;
        this.editorNavigation.prepareWorkbenchTarget(candidate, rollback);
        return leaving;
      }, (current, requested) => {
        const existing = cloneStoryDirectoryManagementState((current.state as StoryDirectoryBrowseState).management);
        const incoming = (requested.state as StoryDirectoryBrowseState).management;
        const target = incoming.archiveTarget;
        const previous = existing.archiveTarget;
        const changedTarget = JSON.stringify(previous ?? null) !== JSON.stringify(target ?? null);
        if (target && changedTarget && directoryBrowseStateIsDirty(existing)) {
          return { ok: false, message: '当前目录操作尚未完成，请先保存或取消后再切换归档目标。' };
        }
        const nextBinding = incoming.writeBinding;
        if (nextBinding && (existing.writeBinding?.packRecordId !== nextBinding.packRecordId
          || existing.writeBinding.expectedDigest !== nextBinding.expectedDigest)) {
          if (directoryBrowseStateIsDirty(existing)) {
            return { ok: false, message: '编辑态包已有其他修改；目录表单已保留，请重新载入前先处理未保存输入。' };
          }
          existing.writeBinding = { ...nextBinding };
        }
        if (target && changedTarget) existing.archiveTarget = { ...target };
        return { ok: true, value: { ...requested, state: { ...(current.state as StoryDirectoryBrowseState), management: existing } } };
      });
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  openManagedStoryDocument(seed: BrowseInstanceSeed<EditorBrowseInstanceState>, duplicate = false, replace?: BrowseInstanceId): boolean {
    return this.openDocumentSeed(seed, duplicate, { replace, explorer: 'story' });
  }

  openWorkbenchDocument(seed: BrowseInstanceSeed<EditorBrowseInstanceState>, duplicate = false): boolean {
    return this.openDocumentSeed(seed, duplicate, {});
  }

  private openDocumentSeed(seed: BrowseInstanceSeed<EditorBrowseInstanceState>, duplicate: boolean, options: {
    replace?: BrowseInstanceId; explorer?: EditorExplorerType; advanced?: boolean; refreshOnReuse?: boolean; allowUnavailable?: boolean;
  }): boolean {
    const { replace, explorer } = options;
    if (seed.kind === 'tool' || !this.workbench.document(seed.providerKey) || (!explorer && !this.workbench.isOpen)) return false;
    const entering = !this.workbench.isOpen;
    return this.editorNavigation.transitionWorkbench((rollback, prepareLeave) => {
      const ready = prepareLeave();
      if (!ready.ok) throw new Error(ready.message);
      const prepare = (candidate: BrowseInstance<EditorBrowseInstanceState>) => {
        this.editorNavigation.prepareWorkbenchTarget(candidate, rollback, options.allowUnavailable ?? false);
        return ready;
      };
      const opened = duplicate ? this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepare)
        : this.workbench.openContentTarget(seed, prepare, options.refreshOnReuse
          ? (current, requestedSeed) => ({ ok: true, value: current.providerKey==='world' && requestedSeed.providerKey==='world'
            ? {...requestedSeed,state:reuseWorldBrowseState(current.state as WorldBrowserSession['state'],requestedSeed.state as WorldBrowserSession['state'])}
            : requestedSeed }) : undefined);
      if (!opened.ok) throw new Error(opened.message);
      if (options.advanced) editorLayout.setMode('advanced');
      if (replace && replace !== opened.value.id) this.browseInstances.close(replace);
      if (entering && explorer) this.workbench.activeExplorerType = explorer;
    });
  }

  private refreshWorldDetail(ctx: UIContext, session: WorldBrowserSession): void {
    if (this.platform.packInteractionBlocked()) return;
    const version = this.workbench.authorFileView();
    if (version.historical || version.declaration && version.declaration.mode !== 'current') return;
    if (editorLayout.state.neo || this.platform.root.querySelector('[data-author-file-history]')) { this.editorView.refreshWorkbenchFileView(); return; }
    const detail = this.platform.root.querySelector<HTMLElement>('[data-world-detail]');
    if (!detail) return;
    const source = session.state.provider.packRecordId
      ? this.authorSources.worldAuthoringSources(ctx).find(item => item.packRecordId === session.state.provider.packRecordId) : undefined;
    const sourceCtx = source?.authoringIndex ? { ...ctx, authoringProjectIndex: source.authoringIndex } : ctx;
    const markup = renderWorldSessionDetail(sourceCtx, session, this.platform.workbenchContentRuntime?.workingCopies, source);
    if (detail.innerHTML === markup) return;
    const candidate = detail.cloneNode(false) as HTMLElement;
    candidate.innerHTML = markup;
    patchEditorDOM(detail, candidate, removed => this.platform.popovers.dismissBeforeRootMutation(removed));
  }

  get explorerSourcesPending(): boolean {
    return this.authorSources.explorerSourceReads().some(entry => entry.task);
  }

  packHasLocalInput(recordId: string): boolean {
    return this.browseInstances.snapshot().instances.some(instance => {
      if (instance.kind !== 'tool' || !('tool' in instance.state) || !this.workbench.hasPendingToolInput(instance)) return false;
      if (instance.providerKey === 'entity-settings') return (instance.state.tool as { id: string })?.id === recordId;
      return instance.providerKey === 'entity-document' && (instance.state.tool as EntityDraft).identity.record === recordId;
    });
  }

  hasUnsubmittedAuthorInput(): boolean {
    return this.browseInstances.snapshot().instances.some(instance => this.workbench.hasPendingToolInput(instance)
      || (instance.providerKey === storyDirectoryBrowseProviderKey
        && directoryBrowseStateIsDirty((instance.state as StoryDirectoryBrowseState).management)));
  }

  private packManagementEntries() {
    return this.platform.host.packs.getPackCatalog?.().entries ?? [];
  }

  activePackManagementSelection() {
    const instance = this.browseInstances.active;
    return instance?.providerKey === packManagementWorkType
      ? packToolSelection(instance.state as WorkbenchToolState)
      : undefined;
  }

  private workbenchDescriptionSeed(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined {
    return this.workbench.seedForDescription(target);
  }

  openWorkbenchHome(target: Extract<BrowseInstanceTarget, { view: 'blank' }>): boolean {
    if (!this.workbench.isOpen || this.platform.packInteractionBlocked()) return false;
    const existing = this.browseInstances.snapshot().instances.find(instance =>
      instance.target?.view === 'blank' && instance.target.kind === target.kind);
    if (existing) return this.editorNavigation.activateEditorBrowseInstance(existing.id);
    return this.editorNavigation.transitionWorkbench((rollback, prepareLeave) => {
      const seed = this.workbenchDescriptionSeed(target);
      if (!seed) throw new Error('该业务首页不可用。');
      const opened = this.browseInstances.openBlank(seed, candidate => {
        const ready = prepareLeave();
        if (ready.ok) this.editorNavigation.prepareWorkbenchTarget(candidate, rollback);
        return ready;
      });
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  openAuthorMaintenance(recordId: string): boolean {
    const entry = findPackManagementRecord(this.packManagementEntries(), recordId);
    if (entry?.editingMode !== 'editing' || !this.platform.workbenchContentRuntime?.openWorkingContentQuery || !this.platform.packConfiguration.read()) {
      this.platform.toast.show('当前无法检查这个编辑包，请确认数据包仍可用。', 'error');
      return false;
    }
    if (this.platform.packInteractionBlocked()) {
      this.platform.toast.show('数据包正在切换，请稍后再试。', 'error');
      return false;
    }
    return this.openWorkbenchToolRecord(authorMaintenanceSeed(entry.packRecordId ?? entry.id));
  }

  openWorkbenchToolRecord(seed: BrowseInstanceSeed<EditorBrowseInstanceState>, duplicate?: true): boolean {
    if (!this.workbench.isOpen || this.platform.packInteractionBlocked()) return false;
    return this.editorNavigation.transitionWorkbench((_rollback, prepareLeave) => {
      const opened = duplicate ? this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepareLeave)
        : this.workbench.openContentTarget(seed, prepareLeave);
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  private duplicateEntityDocument(): boolean {
    const active = this.browseInstances.active;
    if (active?.kind !== 'tool' || active.providerKey !== 'entity-document' || !('tool' in active.state)) return false;
    const seed = duplicateEntitySeed(active.state, active.presentation,active.packHint);
    return this.editorNavigation.transitionWorkbench((_rollback, prepareLeave) => {
      const opened = this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepareLeave);
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  installAuthorMarkdown() {
    const lease = this.workbench.registerTool(authorMarkdownTool({
      runtime: () => this.platform.workbenchContentRuntime,
      current: () => this.platform.alive() && lease.current(),
      active: state => this.workbench.isOpen && this.browseInstances.active?.state === state,
      open: (seed, duplicate) => this.openWorkbenchToolRecord(seed, duplicate),
      refresh: state => {
        if (this.workbench.isOpen && this.browseInstances.active?.state === state) this.editorView.refreshWorkbenchToolColumns(['center']);
      },
    }));
    return lease;
  }

  refreshEntityDocument(state: WorkbenchToolState): void {
    const active = this.browseInstances.active;
    if (!this.platform.alive() || !this.workbench.isOpen || !active
      || !['entity-document','entity-settings'].includes(active.providerKey) || active.state !== state) return;
    this.editorView.refreshWorkbenchToolColumns(['center', 'right']);
  }

  private projectWorldDocument(ctx: UIContext, world: WorldBrowserSession, fileView?: AuthorFileView) {
    const worldSource = !fileView?.historical && world.state.provider.packRecordId
      ? this.authorSources.worldAuthoringSources(ctx).find(source => source.packRecordId === world.state.provider.packRecordId) : undefined;
    const runtime = this.platform.workbenchContentRuntime;
    const openContent = runtime?.openWorkingContentQuery;
    return createWorldEditorBusinessProjection(worldSource?.authoringIndex ? { ...ctx, authoringProjectIndex: worldSource.authoringIndex } : ctx,
        world, this.platform.workbenchContentRuntime?.workingCopies,
        message => this.platform.toast.show(`工作文件保存失败：${message}`, 'error'), worldSource,
        (trigger, options) => this.platform.withStoryStyles(trigger, () => {
          const currentContext=()=>({...ctx,authoringProjectIndex:this.authorSources.worldAuthoringSources(ctx).find(source=>source.packRecordId===world.state.provider.packRecordId)?.authoringIndex??this.authoringProjectIndex()});
          const context=currentContext();
          const references={scope:world.state.provider.packRecordId,directory:this.storyEditor.naviDirectory<ConditionReferenceCandidate>(context),browseReference:(kind:string,row:ConditionReferenceCandidate)=>{const table=conditionReferenceTable(kind);return !!table&&!!row.source&&!row.disabled&&this.openAuthorDeclaration(row.source,table,row.value,row.path,true);}};
          if(options)openConditionDialog(this.platform.modal,context,trigger,{
            ...options,...references,currentContext,beforeRemove:target=>this.platform.popovers.dismissBeforeRootMutation(target),
          });else openReadonlyCondition(this.platform.modal,context,trigger,references);
        }), (trigger, options) => this.platform.withStoryStyles(trigger, () => {
          openWorkingListDialog(this.platform.modal, { ...ctx, authoringProjectIndex: this.authoringProjectIndex() }, trigger, {...options,scope:world.state.provider.packRecordId});
        }), (trigger, options) => openStoryEditorDialog(this.platform.modal, options, trigger),
        (id, recordId, kind) => { this.openAuthorDeclaration(recordId, kind === 'init' ? 'inits' : kind === 'area' ? 'areas' : 'spots', id); },
        openContent && (recordId => openContent.call(runtime,[recordId])), fileView,{modal:this.platform.modal,view:()=>this.workbench.authorFileView(),index:()=>this.authoringProjectIndex(),refresh:()=>this.editorView.refreshWorkbenchFileView(),openReference:(record,table,id)=>this.openAuthorDeclaration(record,table,id),referenceDirectory:context=>this.storyEditor.naviDirectory(context),pictures:this.createEntityWorkbenchActions()});
  }

  createEditorWorkbenchProjection(ctx: UIContext, explorerColumn?: WorkspaceColumnSpec): EditorWorkbenchProjection {
    const business = this.workbench.projectActive(ctx);
    this.workbench.prepareProjection();
    const projection = this.workbench.project(ctx, business, undefined, { explorerColumn });
    const frame = { ...projection.frame, onBack: () => {
      const active = this.browseInstances.active;
      if (active?.kind === 'tool') this.editorNavigation.closeWorkbenchInstance(active.id);
      else if (!this.workbench.backActive()) this.platform.closeEditorWorkspace();
    } };
    return { ...projection, frame, chrome: { ...projection.chrome,
      canReturn: this.editorNavigation.hasReturn(),
      exitLabel: '返回游戏' } };
  }

  private readonly explorerProviders = {
    story: (ctx: UIContext) => this.storyEditor.explorerProvider(ctx),
    world: (ctx: UIContext) => ({ describe: () => describeWorldExplorer(ctx, this.workbench.explorer.snapshot('world'),
      this.activeWorldTarget(ctx), editorRecoveryNodes(this.platform.recoveryItems()), this.authorSources.worldAuthoringSources(ctx)) }),
    datapacks: (ctx: UIContext) => ({ describe: () => this.datapackExplorer.describe(ctx, this.workbench.explorer.snapshot('datapacks'),
      this.activeDatapackTarget(ctx), editorRecoveryNodes([...this.storyEditor.recoveryItems(), ...this.platform.recoveryItems()])) }),
  };

  private explorerBindings(provider: EditorExplorerProvider, section: 'story' | 'world' | 'datapacks', ctx: UIContext): EditorExplorerProvider {
    return this.withExplorerSources(section, ctx, { pending:{}, ...provider, describe: () => {
      const description = provider.describe();
      const extra = section === 'datapacks'
        ? settingsPane(this.entityEditor, ctx, seed => this.openWorkbenchToolRecord(seed))
        : entityPane(this.entityEditor, ctx, section, seed => this.openWorkbenchToolRecord(seed));
      return singleTree(section, this.workbench.explorer.snapshot(section), extra, description);
    }, beforeRemove: root => this.platform.popovers.dismissBeforeRootMutation(root),
      openResource: request => this.dispatchEditorResource(request) });
  }

  private withExplorerSources(section: EditorExplorerType, ctx: UIContext, provider: EditorExplorerProvider): EditorExplorerProvider {
    const session = this.workbench.session;
    const current = () => Boolean(this.platform.alive() && session && this.workbench.session === session
      && this.workbench.activeExplorerType === section && (provider.isCurrent?.() ?? true));
    const withNotice = (description: EditorExplorerDescription): EditorExplorerDescription => {
      const reads = this.authorSources.explorerSourceReads();
      const failure = reads.find(read => read.error)?.error;
      return { ...description, loadNotice: failure ? { status: 'failed', message: failure }
        : reads.some(read => read.task) ? { status: 'loading', message: '正在读取作者文件…' } : description.loadNotice };
    };
    return {
      ...provider, isCurrent: current,
      describe: () => withNotice(provider.describe()),
      load: async (signal, explicitRetry) => {
        const checkOwner = () => {
          if (!current() || signal.aborted) throw new DOMException('Directory owner changed', 'AbortError');
        };
        checkOwner();
        this.authorSources.prepareAuthoringSources(undefined, explicitRetry);
        if (explicitRetry) this.authorSources.retryFailed();
        await Promise.all(this.authorSources.explorerSourceReads().map(read => read.task));
        checkOwner();
        // Attaching a newly opened view yields one immutable exact-revision project read.
        this.authorSources.worldAuthoringSources(ctx, true);
        await Promise.all(this.authorSources.explorerSourceReads().map(read => read.task));
        checkOwner();
        return withNotice(provider.load ? await provider.load(signal, explicitRetry) : provider.describe());
      },
    };
  }

  private activeWorldTarget(ctx: UIContext): { resourceKey: string; sourceKey?: string } | undefined {
    const active = this.activeWorldBrowseInstance();
    if (!active?.resourceKey) return;
    const { target, packRecordId, recovery } = active.state.provider;
    if (recovery && this.platform.recoveryItems().some(item => item.node.resource?.resourceKey === recovery.resource.resourceKey)) {
      return { resourceKey: recovery.resource.resourceKey, sourceKey: recovery.sourceKey };
    }
    if (!target) return;
    if (packRecordId && this.platform.workbenchContentRuntime?.workingCopies.owns(packRecordId)) {
      const source = this.authorSources.worldAuthoringSources(ctx).find(item => item.packRecordId === packRecordId);
      if (!source || !prepareWorldTarget(source.catalog, target)) return;
      return { resourceKey: worldEntityKey(target), sourceKey: `pack:${packRecordId}` };
    }
    if (!prepareWorldTarget(ctx.game.registry, target) || packRecordId && runtimeWorldPack(ctx, target) !== packRecordId) return;
    return { resourceKey: worldEntityKey(target), sourceKey: packRecordId ? 'pack:' + packRecordId : undefined };
  }

  private activeDatapackTarget(ctx: UIContext): { resourceKey: string; sourceKey: string } | undefined {
    const active = this.browseInstances.active;
    if (!active) return;
    if (active.providerKey === worldBrowseProviderKey) {
      const world = this.activeWorldTarget(ctx);
      return world?.sourceKey ? { resourceKey: world.resourceKey, sourceKey: world.sourceKey } : undefined;
    }
    if (active.providerKey !== 'story') return;
    const recovery = this.storyEditor.activeRecoveryIdentity();
    if (recovery) return recovery;
    const story = active.state as StoryBrowseInstanceState;
    const target = story.snapshot.target;
    const source = story.snapshot.sourceSelection;
    const packId = source?.startsWith('pack:') ? source.slice(5) : story.document?.packId;
    if (!target || !packId) return undefined;
    const sourceKey = 'pack:' + packId;
    return { resourceKey: storyBrowseIdentity(target, sourceKey).resourceKey, sourceKey };
  }

  activeWorldBrowseInstance(): WorldBrowserSession | undefined {
    const active = this.browseInstances.active;
    return active?.providerKey === 'world' ? active as unknown as WorldBrowserSession : undefined;
  }

  isWorldBrowserOpen(): boolean {
    return this.workbench.isOpen && this.browseInstances.active?.providerKey === worldBrowseProviderKey;
  }

  openWorldBrowser(advanced = true): void {
    if (this.isWorldBrowserOpen() || this.editorNavigation.restoreEditorWorkbench('world-editor', advanced)) return;
    const existing = this.browseInstances.lastActive(worldBrowseProviderKey);
    const prior = existing?.providerKey === worldBrowseProviderKey
      ? (existing as unknown as WorldBrowserSession).state
      : undefined;
    if (prior?.provider.target && existing && this.workbench.isOpen && this.editorNavigation.activateEditorBrowseInstance(existing.id)) return;
    const requested = prior?.provider.target ?? initialWorldProviderState(this.platform.game.registry, this.platform.game.state.activeInit).target;
    if (requested) this.openWorldResource(requested, advanced);
  }

  openWorldResource(ref: WorldEntityRef, advanced = false, sourceKey?: string): boolean {
    const seed = this.worldResourceSeed(ref, sourceKey);
    return Boolean(seed && this.openWorldBrowseSeed(seed, advanced));
  }

  private worldResourceSeed(ref: WorldEntityRef, sourceKey?: string) {
    if (this.platform.packInteractionBlocked()) return;
    const ctx = this.platform.createPanelUIContext();
    const requestedPack = sourceKey?.startsWith('pack:') ? sourceKey.slice(5) : undefined;
    if (requestedPack && !authorPackAvailable(this.platform.host.packs, requestedPack)
      && !runtimePackAvailable(ctx.game as Partial<PackCatalogReadModel>, requestedPack)) return;
    const source = requestedPack ? this.authorSources.worldAuthoringSources(ctx).find(item => item.packRecordId === requestedPack) : undefined;
    const copyExists = Boolean(requestedPack && this.platform.workbenchContentRuntime?.workingCopies.owns(requestedPack));
    if (requestedPack && copyExists && !source) return;
    if (source && !this.worldAuthoringDeclarationUnique(source, ref)) return;
    if (requestedPack && !copyExists && runtimeWorldPack(ctx, ref) !== requestedPack) return;
    const packId = requestedPack ?? runtimeWorldPack(ctx, ref);
    const catalog = source?.catalog ?? ctx.game.registry;
    const target = prepareWorldTarget(catalog, ref);
    if (!target) return;
    const query = this.platform.host.packs;
    const digest = packId ? query.getPackCatalog?.().entries.find(pack => (pack.packRecordId ?? pack.id) === packId)?.contentDigest : undefined;
    const seed=prepareWorldBrowseSeed(catalog, target, packId, {
      digest, runtimeRevision: source ? undefined : query.getRunningPackRevision?.(),
      workingRevision: source ? this.platform.workbenchContentRuntime?.workingCopies.get(packId!)?.revision : undefined,
    });
    return seed&&withBrowsePackHint(seed,browsePackHint(query,packId),ref.kind,ref.id);
  }

  private duplicateWorldResource(): boolean {
    const active = this.activeWorldBrowseInstance();
    return Boolean(active && this.openWorldBrowseSeed({ ...active, state: { provider: { ...active.state.provider } } }, false, true));
  }

  private openWorldBrowseSeed(seed: NonNullable<ReturnType<typeof prepareWorldBrowseSeed>>, advanced = false, duplicate = false): boolean {
    return this.openDocumentSeed(seed, duplicate, { explorer: 'world', advanced, refreshOnReuse: true, allowUnavailable: true });
  }

  canNavigateToWorldEntity(ref: WorldEntityRef, sourceKey?: string): boolean {
    const ctx = this.platform.createPanelUIContext();
    const pack = sourceKey?.startsWith('pack:') ? sourceKey.slice(5) : undefined;
    if (sourceKey && !pack) return false;
    const runtimeOwner = runtimeWorldPack(ctx, ref);
    if (sourceKey === '' && runtimeOwner && this.platform.workbenchContentRuntime?.workingCopies.owns(runtimeOwner)) return false;
    if (pack && !authorPackAvailable(this.platform.host.packs, pack) && !runtimePackAvailable(this.platform.host.packs, pack)) return false;
    const source = pack ? this.authorSources.worldAuthoringSources(ctx).find(item => item.packRecordId === pack) : undefined;
    if (pack && !source && (this.platform.workbenchContentRuntime?.workingCopies.owns(pack) || runtimeOwner !== pack)) return false;
    if (source && !this.worldAuthoringDeclarationUnique(source, ref)) return false;
    const target = prepareWorldTarget(source?.catalog ?? this.platform.game.registry, ref);
    return Boolean(target);
  }

  private worldAuthoringDeclarationUnique(source: WorldAuthoringSource, ref: WorldEntityRef): boolean {
    const table = ref.kind === 'init' ? 'inits' : ref.kind === 'area' ? 'areas' : 'spots';
    const matches = source.authoringIndex?.candidates(table, ref.id).filter(row => row.recordId === source.packRecordId) ?? [];
    return matches.length === 1;
  }

  navigateToWorldEntity(ref: WorldEntityRef, sourceKey?: string): boolean {
    if (!this.canNavigateToWorldEntity(ref, sourceKey)) return false;
    return this.editorNavigation.navigateEditorResource({ origin: 'external', sourceKey,
      resource: { providerKey: worldBrowseProviderKey, kind: ref.kind, id: ref.id, resourceKey: worldEntityKey(ref) } });
  }

  private requestWorkbenchProjection(target: 'pack-status' | 'content-change', reason?: undefined): void;

  private requestWorkbenchProjection(target: string, reason: 'author-source-ready' | 'working-project-ready'): void;

  private requestWorkbenchProjection(target: string, reason?: string): void {
    this.platform.requestUIUpdate({ type: 'region', destination: { kind: 'host' },
      hostId: 'workspace.editor-data.' + (reason ? 'record.' + target : target), reason: reason ?? target });
  }

  refreshWorkbenchPackStatus(): void {
    const query = this.platform.host.packs;
    const status = query.getPackOrganizationStatus?.();
    if (!status) return;
    const element = this.platform.root.querySelector<HTMLElement>('[data-editor-workspace] [data-editor-pack-organization]');
    const label = editorPackOrganizationLabel(status);
    if (element && element.textContent !== label) {
      element.textContent = label;
      element.title = label;
    }
    if (status.stage !== 'ready' && status.stage !== 'failed') return;
    if (query.getRunningPackRevision?.() !== this.lastEditorExplorerPackRevision) {
      this.lastEditorExplorerPackRevision = query.getRunningPackRevision?.();
      this.storyEditor.reconcilePackConfiguration();
      this.refreshWorkbenchData(true);
    } else this.refreshMountedEditorExplorer();
  }

  refreshWorkbenchData(packChanged: boolean, workingRecordId?: string): void {
    if (!this.platform.alive() || !this.workbench.isOpen || this.platform.packInteractionBlocked()) return;
    if (workingRecordId && this.storyEditor.refreshAuthorAnalysis(workingRecordId)) {
      this.refreshMountedEditorExplorer();
      return;
    }
    const historical = this.workbench.authorFileView().historical;
    if (historical && (!workingRecordId || historical.recordId === workingRecordId)) {
      // Re-resolve only navigation to current references while the historical document remains pinned.
      this.editorView.refreshWorkbenchFileView();
      this.refreshMountedEditorExplorer();
      return;
    }
    if (this.storyEditor.isOpen() && (!workingRecordId || this.storyEditor.state.target?.kind === 'entry')) {
      this.storyEditor.requestRefresh();
      if (this.workbench.activeExplorerType !== 'story') this.refreshMountedEditorExplorer();
      return;
    }
    const world = this.activeWorldBrowseInstance();
    if (world && (!workingRecordId || world.state.provider.packRecordId === workingRecordId)) {
      this.refreshWorldDetail(this.platform.createPanelUIContext(), world);
    }
    if (packChanged && this.activePackManagementSelection()) this.refreshDatapackWorkspace();
    const entity = this.browseInstances.active;
    if (entity?.providerKey === 'entity-document' && 'tool' in entity.state
      && (!workingRecordId || (entity.state.tool as EntityDraft).identity.record === workingRecordId)) {
      this.refreshEntityDocument(entity.state);
    }
    this.refreshMountedEditorExplorer();
  }

  private refreshMountedEditorExplorer(captureScroll = true): boolean {
    return refreshEditorExplorerColumn(this.platform.columns.node('editor-workbench/editor-explorer'), captureScroll);
  }

  shouldResumeStartupSurface(): boolean {
    return this.platform.alive() && !this.workbench.isOpen && editorLayout.shouldResumeEditor();
  }

  restoreStartupSurface(): void {
    if (!this.shouldResumeStartupSurface()) return;
    if (!this.editorNavigation.restoreEditorWorkbench('story-editor', true, true)) this.openStoryEditor(true);
  }

  openStoryEditor(advanced = true): void {
    if (this.editorNavigation.restoreEditorWorkbench('story-editor', advanced)) return;
    if (advanced) this.storyEditor.preferAdvancedWorkspace();
    this.storyEditor.open();
  }
}
