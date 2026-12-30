import { applyNeoField, neoFieldKeyForPath, type NeoActions } from './neo-fields';
import { neoLine,neoValue } from '../components/shared/neo-controls';
import type { NeoLocation } from './neo-relations';
import { currentRelatedFlagCatalog } from './flag-catalog-view';
import { openReadonlyCondition } from '../components/shared/conditions/dialog';
import {conditionReferenceTable,type ConditionReferenceCandidate} from '../components/shared/conditions/reference';
import { renameStoryCatalogFlag, storyFlagRenameUses, storyFlagHasReturnContract } from './flag-catalog';
import type { NeoRowAction } from './neo-collection';
import { changeCast, castUsages } from './cast-model';
import { copyStoryNode, pasteStoryNode } from './node-clipboard';
import { StoryDocumentProjection } from './document-projection';
import { prepareStoryWorkingPreview } from './preview-preparation';
import { StoryDirectoryTools } from './directory-tools';
import { StoryEntryActions } from './entry-actions';
import { StoryIdentityActions } from './identity-actions';
import { StoryAuthoringFields } from './authoring-fields';
import { reviewWorkingDeclarationChange } from './working-declaration-dialog';
import { StoryDocumentSession } from './document-session';
import type { AuthorFileActions } from '../workspace/author-file-actions';
import { StoryRegionBindings } from './region-binding';
import { StoryNodeInteractions } from './binding-node-interactions';
import { writeThemeContentValue } from './binding-inspector';
import type { WorkingNodeBinding } from './binding-contracts';

import { StoryFlagInspector } from './flag-inspector';
import { StoryPropertyInspector, parsePropertyPath, acceptsWorkingInspectorProperty, editStoryPropertyInDraft, editChoiceCondition } from './property-inspector';

import { planNodeRename } from './node-rename';
import { castExplorer } from './cast-explorer';
import { switchTabs } from '../components/shared/switch-tabs';
import { planWorkingNodeOrder, planWorkingNodeMutation, planWorkingNodeInsert } from './working-node-commands';

import { StoryPreviewSession, type StoryPreviewHost } from './preview-session';

import { copyPaletteSlot, createPaletteSlot } from '../../engine/theme-next/palette-document';
import { referenceFields, resolveReference } from '../workspace/author-reference';

import { type AuthorViewSaveResult } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';

import { type NaviRow } from '../workspace/author-navi';
import { openLinkedStoryCombobox } from './linked-story-combobox';
import { prepareLinkedStoryAttachment, type SelectedStoryReference } from './linked-story-attachment';
import { openLinkedStoryNavi } from './linked-story-navi';
import { searchStorySubject, storySearchToken, type StorySearchSubject } from '../workspace/story-search';
import type { StoryDef } from '../../data-services/contracts/story';
import { storyDraftContains } from './recovery-tree';
import { editorRecoveryNodes, type EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import { openPackWorkingFile } from '../workspace/pack-working-files';
import type { AuthorFileVersionTarget, AuthorFileView } from '../workspace/author-file-versions';

import { runtimePackAvailable, runtimePackId,browsePackHint,withBrowsePackHint,browseSourceChanged } from '../workspace/runtime-pack-source';

import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, STORY_AUTHORING_TABLES } from '../../data-services/authoring/story-authoring';

import { knownModStoryIds, storyEditingMod, storyEditingMods } from './identity';

import { StoryNodeContextMenu } from './node-context-menu';
import { openStoryEditorDialog } from './editor-dialog';
import { openStoryCardGradientDialog } from './card-gradient-dialog';
import { storyCardStyle } from './target-view';
import { isStoryCardGradient } from '../../data-services/validation/story-card-gradient';

import { storyDirectoryBrowseProviderKey, type StoryDirectoryBrowseState } from './directory-instance';

import { storyEntryReferenceRows } from './reference-navi-rows';
import { storyReferenceDocuments } from './property-options';
import { resolveStoryIdentity } from '../components/story/story-identity';

import { openReferenceNavi, prepareReferenceNavi, referenceChoices, type ReferenceField } from './reference-navi';
import { hydrateStoryAuthoring, writeStructuredValue, compileStoryAuthoring, copyStoryIdentity } from './authoring-model';

import { storyRelationsForView, storyRelationTarget } from './relations-model';
import { type AuthorStoryAnalysis } from './author-story-analysis';

import { RequiredFlagDropdown, requiredFlagOptions } from './required-flag-dropdown';
import { StoryInlineTextEditor } from './inline-text';

import { currentAuthoringDraft, storyEditorTargetKey, storyEntries, suspendedStoryDraft, type StoryDraft, type StoryEditorState, type StoryEditorTarget } from './model';

import { storyReferenceOptions } from './property-options';

import { openLegacyDraftReview } from '../workspace/pack-working-definitions';
import { changeWorkingDefinitions, restoreWorkingDefinitions, workingEntityFiles, type WorkingDefinition } from '../../data-services/datapack/working-definitions';

import { valueAt, type ValuePath } from './structured-value';

import type { StoryEditorHost } from './host';

import type { UIContext } from '../runtime/context';
import { createUIContext, createNextUIContext } from '../runtime/context';
import { nextStoryNodeId, appendNode, composer, createStoryEditorState, createStoryTalklet, currentDraft, currentNode, deleteNode, moveNodeToInsertionPoint, isGeneratedStoryNodeId, moveNode, renameStoryChoiceOptionId, renameStoryNodeId, storyDefinitionFromDraft, suggestStoryNodeId, type StoryDraftNode } from './model';
import { StoryDraftPersistence } from './persistence';

import { cachedWorkingProject } from '../../data-services/datapack/working-copy';

import { createStoryExplorerState, parseStoryExplorerSource, storyDatapackFromProject, storyExplorerSourceValue, storyPackCatalog, storyPackSource, storySourceGame, type StoryExplorerProjection } from './pack-source';
import { describeStoryEditorExplorer, reflectNeoComposerSender, senderAvatar, storySenders } from './view';
import { editorLayout, editorWorkspaceViewAttributes, isEditorWorkspaceSlotVisible, setEditorWorkspaceView, type EditorWorkspaceView } from '../workspace/editor-workspace';
import { createStoryBrowseInstanceSeed, createStoryTargetBrowseSeed, storyBrowseIdentity, editorPanels, storyEditorEdges, storyWorkType, type EditorScroll, type StoryBrowseInstance, type StoryBrowseInstanceState, type StoryInstanceScroll } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { type EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import { buildStoryExplorerNodes, sidebarInitIds } from './sidebar-tree';
import { refreshEditorDirectoryScrollbars } from '../workspace/editor-directory-scroll';
import { editorToolIcon } from '../workspace/editor-ribbon';
import { unfilteredExplorerState } from '../workspace/editor-explorer-service';
import { editorExplorerScroll, refreshEditorExplorerColumn, refreshEditorExplorerSelection, type EditorExplorerProvider } from '../workspace/editor-explorer-column';
import { storyEditorSceneTarget } from './scene-view';
import { patchEditorDOM } from '../workspace/editor-dom';
import { captureWorkspaceScroll, restoreWorkspaceScroll, type WorkspaceScrollPosition } from '../interaction/workspace-scroll';

import { editProperty, removeProperty, selectNodeType, switchWorkingNodeType } from './property-model';
import type { PropertyPath } from './property-model';

/** Split `nodes[3].action.effects[1].op` into the node index and the node-relative property path. */
function splitIssuePath(raw: string): { index: number; path: (string | number)[] } | null {
  const head = /^nodes\[(\d+)\]/.exec(raw);
  if (!head) return null;
  const path: (string | number)[] = [];
  const pattern = /\.([^.[\]]+)|\[(\d+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw.slice(head[0].length)))) path.push(match[1] === undefined ? Number(match[2]) : match[1]);
  return { index: Number(head[1]), path };
}

export const STORY_EDITOR_REGION = 'workspace.story-editor';

/** Draft owner; explicit Runtime saves go through GameCommands, never playback. */
export class StoryEditorController {
  private readonly projectionSession=this.createProjectionSession();
  private createProjectionSession():StoryDocumentProjection{
    const c=this;
    return new StoryDocumentProjection({get documents(){return c.documentSession;},game:c.ctrl.game,browseInstances:c.ctrl.browseInstances,runtime:()=>c.ctrl.workbenchContentRuntime,
      index:()=>c.ctrl.authoringProjectIndex(),workingProjects:()=>c.ctrl.authorStoryWorkingProjects(),legacyRetired:()=>c.ctrl.legacyAuthoringRetired,alive:()=>!c.disposed,open:()=>c.isOpen(),advanced:()=>c.advanced,navigation:key=>c.ctrl.workbench.navigation(key),get explorer(){return c.explorer;},get explorerState(){return c.explorerState;},
      neoActions:()=>c.neoActions(), entryTab:(rendered,tab)=>c.selectEntryTab(rendered,tab),
      refreshInspector:id=>c.refreshNeoInspector(id),
      parkInput:()=>c.inlineText.park(),bindCurrent:(root,canWrite)=>c.bind(root,canWrite),bindHistorical:(...args)=>c.bindReadOnlyDocument(...args),inspectorBack:()=>c.action('info'),
      refresh:()=>c.requestRefresh(),refreshFile:()=>c.ctrl.refreshWorkbenchFileView(),renderDirectory:()=>c.ctrl.render(),storySearchScope:()=>c.storySearchScope()});
  }

  readonly directoryTools=this.createDirectoryTools();
  private createDirectoryTools():StoryDirectoryTools{
    const c=this;
    return new StoryDirectoryTools({get documents(){return c.documentSession;},authorFiles:c.authorFiles,game:c.ctrl.game,workbench:c.ctrl.workbench,browseInstances:c.ctrl.browseInstances,modal:c.ctrl.modal,toast:c.ctrl.toast,popovers:c.ctrl.popovers,root:c.ctrl.root,runtime:()=>c.ctrl.workbenchContentRuntime,
      sourceKey:()=>c.directoryExplorerSourceKey(),sourceProjection:source=>c.projectionSession.syncStoryExplorerSource(source),context:()=>c.editorContext(),themedContext:()=>c.ctrl.themedContext(),
      dispatch:request=>c.ctrl.dispatchEditorResource(request),openDirectory:resource=>c.ctrl.openStoryDirectoryResource(resource),openDocument:(target,source)=>c.openFromExplorer(target,source),render:()=>c.ctrl.render(),refreshHistorical:()=>c.ctrl.refreshWorkbenchFileView(),refreshStory:()=>c.requestRefresh(),storyOpen:()=>c.isOpen(),writeBlocked:()=>c.writeBlocked,
      get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;},closeDialog:()=>c.closeEditorDialog()});
  }

  private readonly entryActions=this.createEntryActions();
  private createEntryActions():StoryEntryActions {
    const c=this;
    return new StoryEntryActions({get documents(){return c.documentSession;},game:c.ctrl.game,workbench:c.ctrl.workbench,runtime:()=>c.ctrl.workbenchContentRuntime,
      modal:c.ctrl.modal,toast:c.ctrl.toast,get popovers(){return c.ctrl.popovers;},context:()=>c.editorContext(),index:()=>c.projectionSession.authoringProjectIndex,projectIndex:()=>c.ctrl.authoringProjectIndex(),open:()=>c.isOpen(),writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),
      get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;},reviewChange:(...args)=>c.reviewWorkingDeclaration(...args),directory:ctx=>c.projectionSession.naviDirectory(ctx),browseReference:(kind,row)=>c.browseConditionReference(kind,row)});
  }
  private reviewWorkingDeclaration(...args:Parameters<typeof reviewWorkingDeclarationChange> extends [unknown,...infer Rest]?Rest:never):void{
    const c=this;reviewWorkingDeclarationChange({documents:c.documentSession,modal:c.ctrl.modal,get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;}},...args);
  }
  private readonly identityActions=this.createIdentityActions();
  private createIdentityActions():StoryIdentityActions {
    const c=this;
    return new StoryIdentityActions({get documents(){return c.documentSession;},game:c.ctrl.game,commands:c.ctrl.commands,root:c.ctrl.root,runtime:()=>c.ctrl.workbenchContentRuntime,
      modal:c.ctrl.modal,toast:c.ctrl.toast,context:()=>c.editorContext(),projectIndex:()=>c.ctrl.authoringProjectIndex(),open:()=>c.isOpen(),writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),
      get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;},reviewChange:(...args)=>c.reviewWorkingDeclaration(...args),browse:(...args)=>c.openBrowseTarget(...args),
      closePreview:()=>c.closeAuthoringPreview(),closeDialog:()=>c.closeEditorDialog(),closeTheme:()=>c.closeThemeContentEdit(),closeNavi:()=>c.closeSelectionNavi(),closeFlags:()=>c.requiredFlagDropdown.close()});
  }
  private readonly authoringFields=this.createAuthoringFields();
  private createAuthoringFields():StoryAuthoringFields{
    const c=this;
    return new StoryAuthoringFields({get documents(){return c.documentSession;},game:c.ctrl.game,commands:c.ctrl.commands,runtime:()=>c.ctrl.workbenchContentRuntime,
      get preview(){return c.previewSession;},writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),get entry(){return c.entryActions;},get identity(){return c.identityActions;},
      editCatalog:(trigger,draft)=>c.directoryTools.editEntryCatalog(trigger,draft),closePreview:()=>c.closeAuthoringPreview(),closeTheme:()=>c.closeThemeContentEdit(),mutateNode:(...args)=>c.mutateWorkingNode(...args)});
  }

  private createDocumentSession():StoryDocumentSession{
    const c=this;
    return new StoryDocumentSession({
      root:c.ctrl.root,get browseInstances(){return c.ctrl.browseInstances;},get workbench(){return c.ctrl.workbench;},get explorer(){return c.explorer;},get explorerState(){return c.explorerState;},
      query:()=>c.ctrl.host.packs,runtime:()=>c.ctrl.workbenchContentRuntime,registry:()=>c.ctrl.game.registry,get persistence(){return c.persistence;},legacyRetired:()=>c.ctrl.legacyAuthoringRetired,alive:()=>!c.disposed,open:()=>c.isOpen(),advanced:()=>c.advanced,get inlineText(){return c.inlineText;},
      captureScroll:()=>c.captureInstanceScroll(),scrollPosition:panel=>c.editorScrollPosition(panel),context:()=>c.editorContext(),
      closeTools:reason=>{
        switch(reason){
          case 'source':c.closeAuthoringPreview();c.closeEditorDialog();c.closeSelectionNavi();c.closeThemeContentEdit();c.requiredFlagDropdown.close();c.nodeMenu.close();break;
          case 'target':c.nodeMenu.close();c.closeSelectionNavi();c.closeEditorDialog();c.requiredFlagDropdown.close();break;
          case 'preview':c.closeAuthoringPreview();c.previewSession.discardReturn();c.closeThemeContentEdit();break;
          case 'restore':c.nodeMenu.close();c.closeSelectionNavi();c.closeEditorDialog();c.requiredFlagDropdown.close();c.closeThemeContentEdit();break;
          case 'invalid':c.closeAuthoringPreview();c.closeEditorDialog();c.closeSelectionNavi();c.closeThemeContentEdit();break;
        }
      },
      closeActivePreview:()=>{if(c.previewSession.active)c.closeAuthoringPreview();},
      resetFocus:()=>{c.revealNodeId=null;c.pendingFocus=undefined;c.focusName=false;},
      resetRestoreFocus:()=>{c.explorer.takeFocusRequest('story');c.flagInspector.discardReveal();c.revealNodeId=null;c.pendingFocus=undefined;c.focusName=false;},
      refresh:()=>c.requestRefresh(),refreshSourceProjection:()=>c.projectionSession.refreshWorkingSourceProjection(),
    });
  }

  readonly documentSession=this.createDocumentSession();
  get state(){return this.documentSession.state;}
  readonly explorerState: ReturnType<typeof createStoryExplorerState> = {...createStoryExplorerState(), auxiliaryTool:editorLayout.viewChoice('story.left.view')==='cast'?'cast':undefined};
  private get browseInstances() { return this.ctrl.browseInstances; }
  private get explorer() { return this.ctrl.workbench.explorer; }
  private disposed = false;
  private readonly nodeMenu = new StoryNodeContextMenu();
  private revealNodeId: string | null = null;
  private readonly flagInspector=new StoryFlagInspector({
    state:this.state,root:this.ctrl.root,modal:this.ctrl.modal,context:()=>this.editorContext(),
    inspectorBody:()=>this.editorScrollHost('right'),writeBlocked:()=>this.writeBlocked,isOpen:()=>this.isOpen(),
    refresh:()=>this.requestRefresh(),closeRequiredDropdown:()=>this.requiredFlagDropdown.close(),
    isWorkingClick:input=>this.selectedWorkingNode(input)?.type==='click',
    workingDocument:()=>this.documentSession.readWorkingTarget()?.row.value as StoryDraft['document']|undefined,
    setNaviOpen:value=>{this.selectionNaviOpen=value;},
    navigate:source=>source.recordId?this.openFromExplorer(source,'pack:'+source.recordId):this.documentSession.browseTarget(source),
    revealNode:node=>{this.revealNodeId=node;},selectDocument:key=>this.documentSession.selectDocument(key),
    save:()=>this.save(false,false),
  });
  private focusName = false;
  private focusWorkspaceMode = false;
  /** Node-relative property path JSON to focus after the next refresh; set by issue location. */
  private pendingFocus?: string | null;
  private readonly propertyInspector = new StoryPropertyInspector({
    state:this.state,context:()=>({...this.editorContext(),authoringProjectIndex:this.projectionSession.authoringProjectIndex}),
    mutateWorkingNode:(mutate,accepts,options)=>this.mutateWorkingNode(mutate,accepts,options),
  });
  private readonly previewSession = new StoryPreviewSession(this.previewHost());
  private selectionNaviOpen = false;
  private closeAuthorNavi?: () => void;
  private linkedStoryInput?: ReturnType<typeof openLinkedStoryCombobox> & { field: ReferenceField; current(): boolean };
  private editorDialog?: HTMLElement;
  private readonly requiredFlagDropdown: RequiredFlagDropdown;
  private readonly inlineText: StoryInlineTextEditor;
  private readonly unbindWorkspace: () => void;
  constructor(private readonly ctrl: StoryEditorHost, private readonly authorFiles:AuthorFileActions, readonly persistence = new StoryDraftPersistence()) {
    this.unbindWorkspace = this.bindWorkspace();
    this.inlineText = new StoryInlineTextEditor(ctrl.root, ctrl.game, () => this.isOpen() ? currentDraft(this.state) : undefined,
      () => this.writeBlocked, nodeId => {
        if (nodeId !== this.state.selectedNodeId) this.closeThemeContentEdit();
        this.documentSession.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.documentSession.pendingInspectorScroll = undefined;
        this.state.selectedNodeId = nodeId;
      }, () => this.requestRefresh());
    this.requiredFlagDropdown = new RequiredFlagDropdown(ctrl.root,
      () => this.isOpen() ? JSON.stringify([this.state.target,this.state.selectedNodeId]) : '',
      () => requiredFlagOptions(this.state,storyRelationsForView(this.editorContext(), this.state)));
  }
  releaseWorkingSource(alsoReleaseSave=true):void{return this.documentSession.releaseWorkingSource(alsoReleaseSave);}
  private editorContext(): UIContext {
    const game=this.editorGame;

    const themed=this.ctrl.themedContext();
    return themed.next ? createNextUIContext(game,themed.next.input,undefined,undefined,themed.next.root.recipe,themed.next.cache) : createUIContext(game);
  }
  private get editorGame() { return storySourceGame(this.ctrl.game, { ...this.state, authoringProjectIndex: this.projectionSession.authoringProjectIndex }); }
  private get advanced() { return editorLayout.state.mode === 'advanced'; }
  private get explorerSnapshot() { return this.explorer.snapshot('story'); }
  private queryChannel(): string { return this.explorerState.auxiliaryTool === 'senders' ? 'senders' : !this.advanced && this.explorer.filter('story', 'kind') === 'entries' ? 'entries' : 'stories'; }
  directoryExplorerSourceKey(): string { return this.explorerSnapshot.reveal?.sourceKey ?? storyExplorerSourceValue(this.explorerState.source); }
  explorerSourceForNavigation(): string { return storyExplorerSourceValue(this.explorerState.source); }
  restoreExplorerSourceForNavigation(value: string): void {
    const source = parseStoryExplorerSource(value);
    if (source) this.explorerState.source = source;
  }
  explorerProvider(ctx: UIContext): EditorExplorerProvider {
    const tabs = (active: 'directory' | 'cast') => switchTabs(ctx, 'left', 'neo-story-sidebar', '故事左栏', [
      { id: 'directory', label: '故事目录' }, { id: 'cast', label: '演出角色' },
    ] as const, active);
    const home = '<button type="button" class="mini-action editor-explorer-icon-action" data-editor-workspace-action="story-home" title="打开故事首页" aria-label="打开故事首页">' + editorToolIcon('mode') + '</button>';
    return {
      pending: {tools:home,className:'story-editor-column story-editor-left'},
      describe: () => {
        const neo = this.advanced && editorLayout.state.neo;
        if (neo && this.explorerState.auxiliaryTool === 'cast' && !this.explorerSnapshot.reveal) {
          const context = this.editorContext();
          const working = this.documentSession.readWorkingTarget();
          const draft = currentDraft(this.state);
          const nodes = working?.kind === 'story' ? working.row.value.nodes : draft?.document.nodes;
          return castExplorer(this.explorerState, tabs('cast').html + home, context, this.explorerSnapshot,
            Array.isArray(nodes) ? nodes : [], draft && this.neoActions().writable && this.documentSession.authorViewWritable
              ? composer(this.state).sender : undefined, senderAvatar, this.currentSenders());
        }
        const active = this.browseInstances.active;
        const hintedSource = parseStoryExplorerSource(this.directoryExplorerSourceKey());
        const source = hintedSource?.kind === 'draft' && this.advanced ? this.explorerState.source : hintedSource ?? this.explorerState.source;
        const description = describeStoryEditorExplorer(ctx, this.state, this.explorerState, this.projectionSession.syncStoryExplorerSource(source), this.advanced ? unfilteredExplorerState(this.explorerSnapshot) : this.explorerSnapshot,
          this.isOpen() && active?.providerKey === storyWorkType,
          active?.providerKey === storyWorkType || active?.providerKey === storyDirectoryBrowseProviderKey
            ? this.activeRecoveryIdentity()?.resourceKey ?? active.resourceKey : undefined,
          this.advanced ? editorRecoveryNodes(this.recoveryItems()).map(node => node.resource ? { ...node,
            filterValues: { ...node.filterValues, kind: node.resource.kind === 'story' ? 'stories' : 'entries' } } : node) : []);
        return { ...description, panes: description.panes.map(pane => !pane.hidden ? {
          ...pane, tools: (neo ? tabs('directory').html : '') + home + (pane.tools ?? ''),
        } : pane) };
      },
      changeControl: (control, value) => this.changeExplorerControl(control, value),
      searchChanged: () => this.clearStorySearchHit(),
      bindActions: root => {
        const unbind = this.bindExplorerAuthorActions(root);
        const unbindTabs = tabs('directory').bind(root, value => {
          if (this.changeExplorerControl('view', value)) refreshEditorExplorerSelection(root);
        });
        return () => { unbindTabs(); unbind(); };
      },
    };
  }
  /** The shared tree owns its controls. Only these Story draft actions need the document's capability. */
  private bindExplorerAuthorActions(root: HTMLElement): () => void {
    const abort = new AbortController();
    root.addEventListener('click', event => {
      if (!this.isOpen() || !this.documentSession.authorViewWritable || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>('button[data-editor-action="new"], button[data-editor-action="rename"], button[data-editor-action="delete-draft"], button[data-editor-sender]');
      if (!button || !root.contains(button) || button.disabled) return;
      button.closest('details.story-editor-sidebar-ops')?.removeAttribute('open');
      const sender = button.dataset.editorSender;
      if (sender) {
        const selected = this.currentSenders().find(item => item.id === sender);
        if (currentDraft(this.state) && selected) {
          composer(this.state).sender = selected.id;
          // This is a local composer selection, not an author-file edit. Keep
          // the mounted control in sync immediately even when a broader Story
          // projection is deferred behind source analysis.
          reflectNeoComposerSender(this.editorContext(),this.ctrl.root.querySelector<HTMLElement>('[data-editor-workspace] .neo-composer'),selected);
        }
      } else this.action(button.dataset.editorAction ?? '', button);
      this.requestRefresh();
    }, { signal: abort.signal });
    return () => abort.abort();
  }

  activeRecoveryIdentity(): { resourceKey: string; sourceKey: string } | undefined {
    const active = this.browseInstances.active;
    if (active?.providerKey !== storyWorkType) return;
    const target = this.state.target ?? (active.state as StoryBrowseInstanceState).snapshot.target;
    const source = this.state.sourceSelection ?? '';
    if (!target || !source.startsWith('draft:')) return;
    return { resourceKey: storyBrowseIdentity(target, source).resourceKey, sourceKey: source };
  }
  prepareWorkbenchPresentation():void{return this.projectionSession.prepareWorkbenchPresentation();}
  authorRelations(recordId:string):AuthorStoryAnalysis|undefined{return this.projectionSession.authorRelations(recordId);}
  releaseAuthorAnalysis():void{return this.projectionSession.releaseAuthorAnalysis();}
  refreshAuthorAnalysis(recordId?:string):boolean{return this.projectionSession.refreshAuthorAnalysis(recordId);}
  naviDirectory<T extends import('../components/shared/navi').NaviItem>(ctx:UIContext){return this.projectionSession.naviDirectory<T>(ctx);}
  businessProjection(ctx: UIContext,versionView?: AuthorFileView,inspectorOnly=false):EditorWorkbenchBusinessProjection{return this.projectionSession.businessProjection(ctx,versionView,inspectorOnly);}

  private browseDocumentClick(root: HTMLElement, event: Event, state: StoryEditorState): boolean {
    if (!(event.target instanceof Element) || !root.contains(event.target)) return false;
    const control = event.target.closest<HTMLElement>('button,[data-column-action]');
    if (control?.matches(':disabled,[aria-disabled="true"]')) return false;
    const attachment = event.target.closest<HTMLButtonElement>('[data-linked-story-target]');
    if (attachment && root.contains(attachment)) {
      if (!attachment.disabled) this.openSelectedStoryAttachment(attachment);
      return true;
    }
    const storyLink = event.target.closest<HTMLButtonElement>('[data-editor-story-target]');
    if (storyLink && root.contains(storyLink)) {
      if (!storyLink.disabled) {
        const source = storyLink.dataset.editorTargetSource;
        if (source && storyLink.dataset.editorStoryTarget) {
          this.openFromExplorer({ kind: 'story', id: storyLink.dataset.editorStoryTarget }, source);
          this.requestRefresh();
          return true;
        }
        const key = this.documentSession.storyKey(storyLink.dataset.editorStoryTarget ?? '');
        if (key) {
          this.browseStory(key, this.advanced);
          const nodeId = storyLink.closest<HTMLElement>('[data-story-flag-node]')?.dataset.storyFlagNode;
          if (nodeId && this.state.target?.id === storyLink.dataset.editorStoryTarget && currentDraft(this.state)?.document.nodes.some(node => node.id === nodeId)) {
            if (!storyLink.closest('.story-editor-flag-catalog')) this.state.inspectorView = 'node';
            this.state.selectedNodeId = nodeId; this.revealNodeId = nodeId;
          }
        }
        this.requestRefresh();
      }
      return true;
    }
    const flowFlag = event.target.closest<HTMLElement>('[data-story-flow-flag]');
    if (flowFlag && root.contains(flowFlag)) {
      const nodeId = flowFlag.closest<HTMLElement>('[data-editor-node]')?.dataset.editorNode;
      const name = flowFlag.dataset.storyFlagName;
      if (nodeId && name && state.target?.kind === 'story') {
        if (state === this.state) this.documentSession.rememberInspectorScroll();
        state.inspectorView = 'story';
        state.storyInspectorTab = 'flags';
        if (state === this.state) this.documentSession.restoreInspectorScroll();
        this.flagInspector.queueReveal({storyId:state.target.id,name,kind:'local'});
      }
      return true;
    }
    const element = event.target.closest<HTMLElement>('[data-editor-entry-target],[data-column-action]');
    if (!element || !root.contains(element)) return false;
    if (element.dataset.editorEntryTarget) {
      const target = { kind: 'entry' as const, id: element.dataset.editorEntryTarget };
      if (element.dataset.editorTargetSource) this.openFromExplorer(target, element.dataset.editorTargetSource);
      else if (this.advanced || this.browseInstances.active?.target?.view === 'blank') this.openBrowseTarget(target);
      else this.documentSession.browseTarget(target);
      return true;
    }
    const inspectorTab = element.dataset.columnAction?.startsWith('story-editor-inspector-tab:') ? element.dataset.columnAction.slice('story-editor-inspector-tab:'.length) : undefined;
    const entryTab = element.dataset.columnAction?.startsWith('story-editor-entry-tab:') ? element.dataset.columnAction.slice('story-editor-entry-tab:'.length) : undefined;
    if (entryTab && ['basic','rewards','gates','organize'].includes(entryTab) && state.target?.kind==='entry') {
      this.selectEntryTab(state,entryTab as NonNullable<StoryEditorState['entryEditorTab']>);
    } else if (inspectorTab && ['overview','relations','flags','tools'].includes(inspectorTab)) {
      if (state === this.state) this.documentSession.rememberInspectorScroll();
      state.inspectorView = 'story';
      state.storyInspectorTab = inspectorTab as StoryEditorState['storyInspectorTab'];
      if (state === this.state) this.documentSession.restoreInspectorScroll();
    } else return false;
    return true;
  }

  private selectEntryTab(state: StoryEditorState, tab: NonNullable<StoryEditorState['entryEditorTab']>) {
    if (this.documentSession.currentComposing||state.target?.kind !== 'entry' || !['basic','rewards','gates','organize'].includes(tab)) return;
    const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .neo-story') ?? this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
    const key=state===this.state?state.target.id:`${state.target.id}:history`;
    const scrolls=this.documentSession.entryTabScroll.get(key)??{};
    if (state.entryEditorTab!==tab) this.closeEditorDialog();
    scrolls[state.entryEditorTab??'basic']=body?.scrollTop??0;
    this.documentSession.entryTabScroll.set(key,scrolls);
    state.entryEditorTab=tab;
    if (this.advanced&&editorLayout.state.neo) {
      editorLayout.setViewChoice('entry.center.page',tab);
      if(state!==this.state) this.state.entryEditorTab=tab;
    }
    if (state===this.state) this.documentSession.entryTabs.set(state.target.id,tab);
    this.documentSession.pendingEntryScroll=scrolls[tab]??0;
    this.requestRefresh();
  }

  private handleSceneCard(root: HTMLElement, event: MouseEvent): void {
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-scene-card') : null;
    if (!card || !root.contains(card) || !card.isConnected || !this.isOpen()) return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    // Use the scene actually displayed, including a historical start or move.
    const { sceneKind, sceneId } = card.dataset;
    if (!sceneId) return;
    const target = storyEditorSceneTarget({ ...this.editorContext(), authoringProjectIndex: this.projectionSession.authoringProjectIndex },
      sceneKind === 'area' ? { type: 'area', areaId: sceneId } : { type: 'chara', characterId: sceneId });
    if (!target) return;
    if (event.type === 'auxclick') {
      if (!target.recordId) return;
      event.preventDefault();
      if (!this.ctrl.openAuthorDeclaration(target.recordId, sceneKind === 'area' ? 'areas' : 'characterVariants', sceneId)) {
        this.ctrl.toast.show('无法打开此引用，请检查来源。', 'error');
      }
      return;
    }
    this.ctrl.activeEditorTheme()?.applyEditorTheme({ kind: 'scene', theme: target.theme ?? {}, label: target.name });
    this.ctrl.refreshTheme();
  }

  // History owns a separate set of view coordinates, not an alternate implementation
  // of a card or a command. Never install mutable editor listeners on this view.
  private bindReadOnlyDocument(root: HTMLElement, view: AuthorFileView, state: StoryEditorState,
    document: StoryDraft['document'] | undefined) {
    const active = () => this.projectionSession.historicalBrowse?.state === state && this.documentSession.authorFileView?.generation === view.generation
      && this.documentSession.authorFileView.declaration?.choice === view.declaration?.choice && this.isOpen() && !this.state.preview;
    const abort = new AbortController();
    const browseOnly = (event: Event) => {
      if (!active() || !(event.target instanceof Element) || !root.contains(event.target)) return;
      const condition = event.target.closest<HTMLButtonElement>('[data-nc-readonly]');
      if(event.type==='click'&&condition){event.preventDefault();event.stopPropagation();openReadonlyCondition(this.ctrl.modal,this.editorContext(),condition,{state, directory:this.projectionSession.naviDirectory(this.editorContext()),browseReference:(kind,row)=>this.browseConditionReference(kind,row)});return;}
      const element = event.target.closest<HTMLElement>('[data-editor-node],[data-editor-action="info"],[data-column-action^="story-editor-designer:"]');
      if (event instanceof KeyboardEvent && (!element || event.target !== element || !element.hasAttribute('data-editor-node')
        || event.key !== 'Enter' && event.key !== ' ')) return;
      if (event.type === 'click' && this.browseDocumentClick(root, event, state)) {
        event.preventDefault(); event.stopPropagation(); this.requestRefresh(); return;
      }
      if (!element || element.matches(':disabled,[aria-disabled="true"]')
        || event.target.closest('[data-author-semantic-reference],button:not([data-editor-action="info"],[data-column-action^="story-editor-designer:"])')) return;
      const action = element.dataset.columnAction?.slice('story-editor-designer:'.length);
      if (action === 'basic' || action === 'appearance' || action === 'performance') state.nodeDesignerTab = action;
      else if (element.dataset.editorAction === 'info') state.inspectorView = 'story';
      else if (element.dataset.editorNode && document?.nodes.some(row => row.id === element.dataset.editorNode)) {
        state.selectedNodeId = element.dataset.editorNode;
        state.inspectorView = 'node';
      } else return;
      event.preventDefault(); event.stopPropagation(); this.requestRefresh();
    };
    for (const type of ['dblclick', 'auxclick'] as const) root.addEventListener(type, event => {
      if (active()) this.handleSceneCard(root, event);
    }, { signal: abort.signal });
    root.addEventListener('click', browseOnly, { signal: abort.signal });
    root.addEventListener('keydown', browseOnly, { signal: abort.signal });
    // Browsing and native text selection are allowed; no mutation event can
    // bubble to delegated write handlers from the read-only projection.
    for (const type of ['input', 'change', 'dragstart', 'dragover', 'drop']) {
      root.addEventListener(type, event => event.stopImmediatePropagation(), { capture: true, signal: abort.signal });
    }
    this.prepareReferenceControls(root);
    return () => abort.abort();
  }
  async saveWorkingDocument():Promise<AuthorViewSaveResult|undefined>{return this.documentSession.saveWorkingDocument();}
  workingClosePlan(instance: StoryBrowseInstance):AuthorWorkbenchClosePlan | undefined{return this.documentSession.workingClosePlan(instance);}
  hasLocalInput(instance:StoryBrowseInstance,recordId?:string):boolean{return this.documentSession.hasLocalInput(instance,recordId);}
  hasLocalComposition(instance:StoryBrowseInstance):boolean{return this.documentSession.hasLocalComposition(instance);}
  workingFileVersionTarget():AuthorFileVersionTarget | undefined{return this.documentSession.workingFileVersionTarget();}

  private selectedWorkingNode(target: Element, working = this.documentSession.readWorkingTarget()): StoryDraftNode | undefined {
    const nodeId = this.state.selectedNodeId;
    const nodes = working?.row.value.nodes;
    if (!nodeId || target.closest<HTMLElement>('[data-story-node-properties]')?.dataset.storyNodeProperties !== nodeId
      || working?.kind !== 'story' || this.state.storageBlocked || working.hasPending('nodes') || !Array.isArray(nodes)) return;
    const matches = nodes.filter((node): node is StoryDraftNode => valueAt(node, ['id']) === nodeId);
    return matches.length === 1 ? matches[0] : undefined;
  }

  private mutateWorkingOperation(mutate: (draft: StoryDraft, node: StoryDraftNode, state: StoryEditorState) => boolean): boolean | undefined {
    return this.mutateWorkingNode(mutate, node => node.type === 'operation');
  }

  private editableWorkingStartContext() {
    const working = this.documentSession.readWorkingTarget();
    if (working?.kind === 'story' && !this.state.storageBlocked && !working.hasPending('startContext')) return working;
  }

  private editWorkingStartContext(target: HTMLSelectElement): boolean {
    const field = target.dataset.editorField;
    if (!this.documentSession.workingTargetSource() || !['story-context-type', 'story-context-area', 'story-context-character'].includes(field ?? '')) return false;
    const working = this.editableWorkingStartContext();
    if (!working || target.selectedOptions[0]?.disabled) return true;
    const previous = working.row.value.startContext;
    const type = field === 'story-context-type' ? target.value : field === 'story-context-area' ? 'area' : 'chara';
    if (type !== 'area' && type !== 'chara' || field === 'story-context-type' && valueAt(previous, ['type']) === type) return true;
    const id = field === 'story-context-type' ? '' : target.value;
    const property = type === 'area' ? referenceFields.startArea : referenceFields.startCharacter;
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.ctrl.authoringProjectIndex() };
    if (!resolveReference(property, id, storyReferenceOptions(ctx, property.kind, this.state)).canChoose) {
      this.ctrl.toast.show('引用不存在或不唯一，请重新选择。', 'error');
      return true;
    }
    const value = type === 'area' ? { type, areaId: id } : { type, characterId: id };
    const { copies, copy, path, row } = working;
    try {
      const next = this.documentSession.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [
        { kind: 'field', path, table: row.table, id: row.id, pointer: row.pointer, field: 'startContext', raw: JSON.stringify(value) },
      ]);
      void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  private neoActions(): Omit<NeoActions, 'select'> {
    const working = !!this.documentSession.workingTargetSource();
    const allowed = () => editorLayout.state.neo && this.isOpen() && !this.state.storageBlocked
      && (working ? !!this.documentSession.readWorkingTarget() : !!currentAuthoringDraft(this.state) && !this.writeBlocked && !this.state.readOnlyReason);
    // Branch edits and deletion must not destroy a live unaccepted field.
    // Node IDs, not selection indices, identify these local inputs.
    const protectPending = (id?:string, except?:string) => {
      const pending=this.documentSession.activeBrowseInstance.state.neoPending;
      const blocked=[...pending?.keys()??[]].some(address=>{
        const [,node,,key]=JSON.parse(address) as [string,string,string,string];
        return (id===undefined||node===id)&&key!==except;
      });
      if(blocked)this.ctrl.toast.show('请先修正或按 Esc 放弃该节点的未提交输入。','error');
      return !blocked;
    };
    return {
      writable: allowed(),
      naviModal: this.ctrl.modal,
      condition:trigger=>{if(allowed())this.editChoiceCondition(trigger);},
      entryReference: (field, values) => {
        if (!allowed()) return false;
        const target=this.documentSession.readWorkingTarget();
        if (target?.kind!=='entry'||target.row.id!==field.owner||target.copy.recordId!==field.scope) return false;
        try {
          if (!this.entryActions.applyNavi(target,field,values)) return false;
          this.requestRefresh();
          return true;
        } catch(error) {
          this.ctrl.toast.show(error instanceof Error?error.message:String(error),'error');
          return false;
        }
      },
      nodeType: (id, type) => {
        if (!allowed() || this.state.selectedNodeId !== id || this.state.inspectorView !== 'node' || !protectPending(id)) return;
        if (working) {
          if (!this.mutateWorkingNode((draft, node) => switchWorkingNodeType(draft, node, type),
            node => node.type !== type, { nodeId: id })) return;
        } else {
          const draft = currentDraft(this.state);
          if (!draft || !selectNodeType(draft, id, type)) return;
          this.documentSession.persist();
        }
        this.state.nodeDesignerTab = 'basic';
        this.requestRefresh();
      },
      sendText: () => {
        if (!allowed()) return false;
        const input = composer(this.state);
        const senders = this.currentSenders();
        if (!input.text.trim() || !senders.some(sender => sender.id === input.sender)) return false;
        if (working) {
          const insertion = this.newStoryInsertion('talklet', input.sender, input.text);
          if (!this.commitWorkingNodeInsertion(this.state.insertionBeforeNodeId, insertion)) return false;
          input.text = '';
        } else {
          const node = appendNode(this.state, 'text', senders);
          if (!node) return false;
          this.revealNodeId = node.id;
          this.state.inspectorView = 'node';
          this.documentSession.persist();
        }
        this.requestRefresh();
        return true;
      },
      rowAction: (id, action) => { if (allowed() && (action!=='delete'||protectPending(id))) this.neoRowAction(id, action); },
      move: (id, before) => { if (allowed()) this.neoMoveNode(id, before); },
      navigate: (location, rendered) => this.neoNavigate(location,rendered ?? this.state),
      renameFlag:(name,kind,scope)=>{if(allowed()&&protectPending())this.neoRenameFlag(name,kind,scope);},
      editCast: key => { if (allowed()) this.openCast(key); },
      renameNode: id => {
        if (allowed() && id === this.state.selectedNodeId && protectPending(id)) this.openNodeIdPrompt(id, id);
      },
      write: (id, key, value, reference) => {
        if (!allowed() || this.state.selectedNodeId !== id || this.state.inspectorView !== 'node') return;
        if (['sender','interaction','action','layout','reset','overlay','presentation','entryType','localOp','localType','transferMode'].includes(key)&&!protectPending(id,key)) return;
        const senders = key === 'sender' ? this.currentSenders() : [];
        let result: StoryDraftNode | undefined;
        const apply = (draft: StoryDraft, node: StoryDraftNode, state: StoryEditorState) => {
          if (!applyNeoField(draft, node, state, senders, key, value, reference)) return false;
          result = draft.document.nodes.find(row => row.id === id);
          return true;
        };
        if (working) {
          if (!this.mutateWorkingNode(apply, () => true, { nodeId: id, fileOnly: false })) return;
        } else {
          const draft = currentDraft(this.state), node = currentNode(this.state);
          if (!draft || !node || !apply(draft, node, this.state)) return;
          if (!this.documentSession.persist()) this.requestRefresh();
        }
        if (reference || ['sender', 'interaction', 'action', 'layout', 'reset', 'overlay', 'presentation', 'entryType', 'localOp', 'localType'].includes(key)) this.requestRefresh();
        return result;
      },
    };
  }

  private browseConditionReference(kind:string,row:ConditionReferenceCandidate):boolean {
    const table=conditionReferenceTable(kind);
    return !!table&&!!row.source&&!row.disabled&&this.ctrl.openAuthorDeclaration(row.source,table,row.value,row.path,true);
  }

  private neoNavigate(location:NeoLocation,rendered:StoryEditorState) {
    if(!this.isOpen()||!editorLayout.state.neo)return;
    const historical=rendered.historical || this.projectionSession.historicalBrowse?.state===rendered;
    if('entity' in location){
      if(historical){this.ctrl.toast.show('当前历史版本没有同版目标，不能跳转到当前声明。','info');return;}
      const {recordId,table,id}=location.entity;
      if(!this.ctrl.openAuthorDeclaration(recordId,table,id,undefined,true))this.ctrl.toast.show('当前来源未找到目标。','error');
      return;
    }
    const {target,nodeId,optionId}=location;let {path}=location;
    const resolution=rendered.authorRelations?.resolve(target);
    if(rendered.authorRelations&&(!resolution?.target||!resolution.definition||target.recordId&&resolution.target.recordId!==target.recordId)) {
      this.ctrl.toast.show('引用来源已变化或不唯一。','error');return;
    }
    const exact=resolution?.target??target;
    const own=rendered.target && rendered.target.kind===exact.kind && rendered.target.id===exact.id
      && (!exact.recordId || (rendered.sourceSelection?.slice(5)===exact.recordId || rendered.target.recordId===exact.recordId));
    if(historical&&(!own || exact.kind!=='story' || !nodeId)){
      this.ctrl.toast.show('历史版本只能定位本声明中的节点与选项。','info');return;
    }
    if(!own){
      // A concrete node or Entry field identifies an exact document even without
      // a directory placement. Open its instance, then focus that location.
      const locate=exact.kind==='story'?!nodeId:!path;
      const opened=exact.recordId?this.ctrl.openAuthorDeclaration(exact.recordId,exact.kind==='story'?'stories':exact.table??'storyEntries',exact.id,undefined,locate)
        :this.navigateToTarget(exact);
      if(!opened)return;
      const historical=this.projectionSession.historicalBrowse?.state;
      rendered=historical?.target?.id===exact.id&&historical.target.kind===exact.kind?historical:this.state;
    }
    if(rendered.target?.kind!==exact.kind||rendered.target.id!==exact.id)return;
    if(exact.kind==='story'&&nodeId){
      const doc=historical?this.documentSession.authorFileView?.declaration?.value:resolution?.definition;
      const nodes=doc&&typeof doc==='object'&&'nodes' in doc&&Array.isArray(doc.nodes)?doc.nodes as StoryDraft['document']['nodes']:undefined;
      const node=nodes?.find(row=>row.id===nodeId)??(!historical?(this.workingCanvasDocument()??currentDraft(this.state)?.document)?.nodes.find(row=>row.id===nodeId):undefined);
      if(!node){this.ctrl.toast.show('引用位置已变化。','error');return;}
      if(optionId&&path){
        const options=node.type==='click'&&node.interaction.kind==='choice'?node.interaction.options:[];
        const index=options.findIndex(option=>option.id===optionId);
        if(index<0||options.filter(option=>option.id===optionId).length!==1){this.ctrl.toast.show('选项位置已变化。','error');return;}
        path=path.replace(/\.interaction\.options\[\d+\]/,'.interaction.options['+index+']');
      }
      rendered.nodeDesignerTab='basic';rendered.selectedNodeId=nodeId;rendered.inspectorView='node';this.revealNodeId=nodeId;
      if(path){const key=neoFieldKeyForPath(node,path);this.pendingFocus=key?'neo-field:'+key:'neo-use:'+JSON.stringify({nodeId,path});}
    }else if(exact.kind==='entry'&&path){
      const field=path.match(/^\$\.([^.[\]]+)/)?.[1];
      if(field) {
        rendered.entryEditorTab= /reward|reaction/i.test(field)?'rewards':/condition|block|reveal|followUp/i.test(field)?'gates':'basic';
        this.pendingFocus='neo-entry:'+field;
      }
    }
    this.requestRefresh();
  }

  private neoRenameFlag(name:string,kind:'local'|'global',scope:string) {
    const base=currentDraft(this.state), working=this.documentSession.readWorkingTarget();
    if(!base||this.state.authorRelations?.issue)return this.ctrl.toast.show('当前分析不完整，请先核对来源。','error');
    const catalog=()=>currentRelatedFlagCatalog(this.editorContext(),this.state);
    const guard=this.documentSession.authorViewGuard();
    const record=working?.copy.recordId??base.packSource?.packRecordId??base.targetPackId;
    const uses=()=>storyFlagRenameUses(catalog(),base.document.id,kind,name,scope,record);
    const returns=()=>kind==='local'&&(uses().locations.some(use=>use.usage==='return')||storyFlagHasReturnContract(storyRelationsForView(this.editorContext(),this.state),storyRelationTarget(this.state,this.state.target!),name));
    if(returns())return this.ctrl.toast.show('该标记参与入口回传，请核对两端声明后分别调整。','error');
    if(!uses().locations.length||uses().external.length)return this.ctrl.toast.show('该标记有外部同作用域引用或位置已变化，请逐一核对后再改名。','error');
    const e=this.editorContext().escapeHtml;
    const panel=this.ctrl.modal.open({appearance:'editor',title:'更改本篇 Flag 名称',body:`<label>新名称<input data-neo-flag-name autocomplete="off" value="${e(name)}"></label><p role="alert" data-neo-flag-error></p>`,
      footer:'<button type="button" class="mini-action modal-close">取消</button><button type="button" class="mini-action" data-modal-action="rename-neo-flag">确认</button>',
      onAction:action=>{
        if(action!=='rename-neo-flag')return;
        const error=panel.querySelector<HTMLElement>('[data-neo-flag-error]')!, next=panel.querySelector<HTMLInputElement>('[data-neo-flag-name]')!.value.trim();
        if(!guard()||!this.isOpen()||currentDraft(this.state)!==base||this.state.authorRelations?.issue||uses().external.length||returns()){error.textContent='来源或引用已变化，请重试。';return;}
        try{
          const draft=structuredClone(base);
          if(working){
            const current=this.documentSession.readWorkingTarget();
            if(!current||current.copy!==working.copy||current.hasPending('nodes')){error.textContent='工作文件已变化，请重试。';return;}
            draft.document=structuredClone(current.row.value) as StoryDraft['document'];draft.editorState=undefined;
          }
          const reason=renameStoryCatalogFlag(draft,catalog(),kind,name,scope,next);
          if(reason){error.textContent=reason;return;}
          if(working){
            const saved=this.documentSession.changeWorkingDefinitions(working.copies,working.copy.recordId,working.copy.revision,[{kind:'field',table:'stories',path:working.path,id:working.row.id,pointer:working.row.pointer,field:'nodes',raw:JSON.stringify(draft.document.nodes)}]);
            void working.copies.flush(saved).catch(cause=>this.ctrl.toast.show('工作文件保存失败：'+String(cause),'error'));
          }else{Object.assign(base,draft);this.documentSession.persist();}
          this.ctrl.modal.close();this.requestRefresh();
        }catch(cause){error.textContent=String(cause);}
      }});
    panel.querySelector<HTMLInputElement>('[data-neo-flag-name]')?.focus();
  }
  private acceptsWorkingInspectorProperty(target:HTMLElement,node:StoryDraftNode):boolean {return acceptsWorkingInspectorProperty(target,node);}
  private mutateWorkingNode(mutate: (draft: StoryDraft, node: StoryDraftNode, state: StoryEditorState) => boolean,
    accepts: (node: StoryDraftNode) => boolean,
    { nodeId = this.state.selectedNodeId, fileOnly = false }: { nodeId?: string | null; fileOnly?: boolean } = {}): boolean | undefined {
    const source = this.documentSession.workingTargetSource();
    const base = currentDraft(this.state);
    if (!source || source.kind !== 'story' || !base || !nodeId) return undefined;
    const working = this.documentSession.readWorkingTarget(source);
    if (!working || working.row.table !== 'stories' || !Array.isArray(working.row.value.nodes)) return undefined;
    const matches = working.row.value.nodes.filter((node): node is StoryDraftNode => valueAt(node, ['id']) === nodeId);
    if (matches.length !== 1 || !accepts(matches[0])) return undefined;
    if (this.state.storageBlocked || working.hasPending('nodes')) {
      this.ctrl.toast.show('节点列表有待修正的文件输入，请先处理该输入。', 'error');
      return true;
    }
    try {
      const {draft,edits}=planWorkingNodeMutation(working,base,this.state,nodeId,fileOnly,mutate);
      if (edits.length) {
        const next = this.documentSession.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, edits);
        void working.copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
      }
      if (!fileOnly) {
        base.editorState = draft.editorState;
        base.structuredInputs = draft.structuredInputs;
        base.localFlagInputs = draft.localFlagInputs;
      }
    } catch (error) {
      this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
      return false;
    }
    return true;
  }

  private editWorkingNodeOrder(action: 'up' | 'down' | 'delete-node' | { nodeId: string; before: string | null }, neoNodeId?: string): boolean {
    const source = this.documentSession.workingTargetSource();
    if (source?.kind !== 'story') return false;
    if (this.state.storageBlocked) return true;
    const working = this.documentSession.readWorkingTarget(source);
    if (!working || working.hasPending('nodes')) return true;
    const { copies, copy, path, row } = working;
    const plan=planWorkingNodeOrder({path,row},neoNodeId ?? this.state.selectedNodeId,action);
    if(!plan)return true;
    const {changes,nodeId,following}=plan;
    try {
      const next = this.documentSession.changeWorkingDefinitions(copies, copy.recordId, copy.revision, changes);
      if (action === 'delete-node') {
        if (this.state.insertionBeforeNodeId === nodeId) {
          this.state.insertionBeforeNodeId = following;
        }
        if (!neoNodeId || this.state.selectedNodeId === nodeId) {
          const previous = Array.isArray(row.value.nodes) ? row.value.nodes[row.value.nodes.findIndex(node => valueAt(node, ['id']) === nodeId) - 1] : undefined;
          const adjacent = neoNodeId ? following ?? valueAt(previous, ['id']) : null;
          this.state.selectedNodeId = typeof adjacent === 'string' ? adjacent : null;
          this.state.inspectorView = this.state.selectedNodeId ? 'node' : 'story';
        }
      } else if (typeof action === 'object' && !neoNodeId) {
        this.state.insertionBeforeNodeId = action.before;
        this.state.selectedNodeId = action.nodeId;
        this.state.inspectorView = 'node';
      }
      void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  private insertWorkingDialogue(kind: 'talklet' | 'click'): void { this.insertWorkingNode(kind); }
  private insertWorkingAction(kind: 'operation' | 'transfer' | 'moveToArea' | 'moveToCharaspace'): void { this.insertWorkingNode(kind); }
  private currentSenders() {
    const working = this.documentSession.readWorkingTarget();
    const document = working?.kind === 'story' ? working.row.value as unknown as StoryDraft['document'] : currentDraft(this.state)?.document;
    return storySenders(this.editorContext(), document);
  }
  private newStoryInsertion(kind: 'talklet' | 'narration' | 'click' | 'choice' | 'operation' | 'transfer' | 'moveToArea' | 'moveToCharaspace', senderId?: string, text = '') {
    const sender = this.currentSenders().find(item => item.id === (senderId ?? composer(this.state).sender))
      ?? { id: 'narrator', label: '旁白' };
    const type = kind === 'talklet' || kind === 'narration' ? 'text' : kind === 'choice' ? 'click' : kind;
    const id = nextStoryNodeId(currentDraft(this.state), type, this.documentSession.readWorkingTarget()?.row.value.nodes);
    let node: StoryDraftNode;
    if (kind === 'talklet' || kind === 'narration') node = createStoryTalklet(id, text, kind === 'narration' ? { id: 'narrator', label: '旁白' } : sender);
    else if (kind === 'click') node = { id, type: 'click', interaction: { kind: 'button', text: '继续' } };
    else if (kind === 'choice') node = { id, type: 'click', interaction: { kind: 'choice', options: [{ id: 'option-1', text: '选项一' }, { id: 'option-2', text: '选项二' }] } };
    else if (kind === 'operation') node = { id, type: kind, action: { kind: 'state', effects: [] } };
    else if (kind === 'transfer') node = { id, type: kind, transfer: { mode: 'goto', storyId: '' } };
    else if (kind === 'moveToArea') node = { id, type: kind, areaId: '' };
    else node = { id, type: kind, characterId: '' };
    return { node };
  }
  private commitWorkingNodeInsertion(before: string | null, insertion: Parameters<typeof planWorkingNodeInsert>[2]): boolean {
    const working = this.documentSession.readWorkingTarget();
    if (!working || working.kind !== 'story' || this.state.storageBlocked) return false;
    const plan = planWorkingNodeInsert(working, before, insertion);
    if (!plan) { this.ctrl.toast.show('插入位置或节点已变化，请检查工作文件后重试。', 'error'); return false; }
    try {
      const next = this.documentSession.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, plan.changes);
      this.state.nodeDesignerTab = 'basic';
      this.state.selectedNodeId = plan.node.id; this.state.inspectorView = 'node'; this.revealNodeId = plan.node.id;
      if (this.advanced) this.setWorkspaceView('three');
      void working.copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
      this.requestRefresh();
      return true;
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); return false; }
  }
  private insertWorkingNode(kind: Parameters<StoryEditorController['newStoryInsertion']>[0], senderId?: string) {
    return this.commitWorkingNodeInsertion(this.state.insertionBeforeNodeId, this.newStoryInsertion(kind, senderId));
  }
  private neoRowAction(id: string, action: NeoRowAction) {
    const working = this.documentSession.workingTargetSource(), draft = currentDraft(this.state);
    const nodes = working ? this.workingCanvasDocument()?.nodes : draft?.document.nodes;
    if (!nodes || nodes.filter(node => node.id === id).length !== 1) return;
    const at = nodes.findIndex(node => node.id === id), before = nodes[at + 1]?.id ?? null;
    const selected = this.state.selectedNodeId;
    if (working) {
      if (action === 'copy') this.commitWorkingNodeInsertion(before, { copyId: id });
      else this.editWorkingNodeOrder(action === 'delete' ? 'delete-node' : action, id);
    } else if (draft) {
      if (action === 'copy') {
        const clipboard = copyStoryNode(draft, id);
        const added = clipboard && pasteStoryNode(this.state, clipboard, before);
        if (added) { this.state.inspectorView = 'node'; this.revealNodeId = added.id; }
      } else {
        this.state.selectedNodeId = id;
        if (action === 'delete') {
          deleteNode(this.state);
          this.state.selectedNodeId = selected === id ? before ?? nodes[at - 1]?.id ?? null : selected;
          this.state.inspectorView = this.state.selectedNodeId ? 'node' : 'story';
        } else { moveNode(this.state, action === 'up' ? -1 : 1); this.state.selectedNodeId = selected; }
      }
      this.documentSession.persist();
    }
    this.requestRefresh();
  }
  private neoMoveNode(id: string, before: string | null) {
    if (this.documentSession.workingTargetSource()) this.editWorkingNodeOrder({ nodeId: id, before }, id);
    else {
      const selected = this.state.selectedNodeId;
      if (!moveNodeToInsertionPoint(this.state, id, before)) return;
      this.state.selectedNodeId = selected; this.documentSession.persist();
    }
    this.requestRefresh();
  }
  workspaceBack(): void {
    if (this.previewSession.active) { this.closeAuthoringPreview(); this.requestRefresh(); }
    else this.close();
  }
  private clearExplorerReveal(): void { this.explorer.clearReveal('story'); }
  private get writeBlocked() {
    if (!this.documentSession.authorViewWritable) return true;
    const draft = currentAuthoringDraft(this.state);
    return this.state.storageBlocked || Boolean(this.state.suspendedDraftId || draft && !this.documentSession.draftSaveAllowed(draft));
  }

  reconcilePackConfiguration(): void {
    if (this.isOpen()) this.documentSession.syncSource(true);
  }

  reconcilePackMetadata(packId: string, previousDigest: string | undefined): void {
    const entry = this.documentSession.storyPackEntries().find(item => (item.packRecordId ?? item.id) === packId);
    if (!entry) return;
    const source = storyPackSource(entry);
    this.documentSession.refreshPackSource(packId, previousDigest, source);
    for (const instance of this.browseInstances.snapshot().instances) {
      if (instance.providerKey !== storyDirectoryBrowseProviderKey) continue;
      const directory = instance.state as StoryDirectoryBrowseState;
      const binding = directory.management.writeBinding;
      if (binding?.packRecordId === packId && binding.expectedDigest === previousDigest) {
        directory.management.writeBinding = { ...binding, expectedDigest: source.digest };
      }
    }
  }
  recoveryItems():EditorRecoveryItem[]{return this.projectionSession.recoveryItems();}
  private browseStory(key: string, openInstance = false): void {
    const id = this.state.drafts.find(draft => draft.draftId === key)?.document.id ?? (key.startsWith('source:') ? key.slice(7) : undefined);
    if (!id) return;
    const target = { kind: 'story' as const, id };
    if (openInstance) this.openBrowseTarget(target);
    else this.documentSession.browseTarget(target);
  }
  canNavigateToTarget(target: StoryEditorTarget, source = this.state.sourceSelection ?? ''): boolean {
    return !!this.resolveNavigationTarget(target, source);
  }
  resolveNavigationTarget(target: StoryEditorTarget, source: string) {
    if (target.kind !== 'story' && target.kind !== 'entry') return;
    const normalized = parseStoryExplorerSource(source);
    if (!normalized) return;
    const projection = this.projectionSession.syncStoryExplorerSource(normalized);
    if (this.canOpenFromExplorer(target, projection)) return this.storyBrowseSeed(target, source, projection);
  }
  private canOpenFromExplorer(target: StoryEditorTarget, projection: StoryExplorerProjection): boolean {
    if (!projection.available || this.documentSession.packQuery.isPackInteractionBlocked?.()) return false;
    if (projection.source.kind === 'draft') return projection.drafts.some(draft => storyDraftContains(draft, target));
    const registry = projection.sourceRegistry ?? this.ctrl.game.registry;
    if (projection.source.kind === 'pack') {
      const packId = projection.source.packId;
      const copy=this.ctrl.workbenchContentRuntime?.workingCopies.get(packId);
      if (copy) {
        if(!runtimePackAvailable(this.documentSession.packQuery,packId))return false;
        const index = projection.authoringProjectIndex;
        const table = target.kind === 'story' ? 'stories' : target.table ?? 'storyEntries';
        const project=cachedWorkingProject(copy);
        if(index&&project&&index.coversSource(packId,copy.revision,project))
          return index.resolve({ recordId: packId, table, key: target.id }).kind === 'unique';
        // An accepted write can briefly leave the project-index refresh pending.
        // Check only the exact admitted working source, never a sibling record.
        const tables=target.kind==='story'?['stories'] as const:target.table?[target.table]:['activeStories','passiveStories'] as const;
        try { return workingEntityFiles(copy,tables,target.id).flatMap(file=>file.rows.filter(row=>row.id===target.id)).length===1; }
        catch { return false; }
      }
      const owner = registry.storyDirectoryContentOwner(target.id, target.kind);
      if (!projection.sourceRegistry && owner && runtimePackId(this.documentSession.packQuery, owner) !== packId) return false;
    }
    if (target.kind === 'story') return registry.stories.has(target.id)
      || projection.drafts.some(draft => !draft.entryOnly && draft.document.id === target.id);
    const entry=storyEntries({drafts:projection.drafts},registry.storyEntries).get(target.id);
    if(target.table)return Boolean(entry&&storyEntryType(entry)===(target.table==='activeStories'?'active':'passive'));
    return Boolean(entry)||projection.drafts.some(draft=>draft.entryOnly===target.id);
  }
  openFromExplorer(target: StoryEditorTarget, source = storyExplorerSourceValue(this.explorerState.source)): boolean {
    const normalizedSource = parseStoryExplorerSource(source);
    if (!normalizedSource) return false;
    const projection = this.projectionSession.syncStoryExplorerSource(normalizedSource);
    if (this.isOpen()) {
      if (!this.canOpenFromExplorer(target, projection)) return false;
      const previous = storyEditorTargetKey(this.state);
      this.openBrowseTarget(target, false, source);
      if (this.state.target?.kind !== target.kind || this.state.target.id !== target.id) return false;
      if (previous !== storyEditorTargetKey(this.state)) this.requestRefresh();
      if (normalizedSource.kind === 'draft') {
        return (suspendedStoryDraft(this.state) ?? currentAuthoringDraft(this.state))?.draftId === normalizedSource.draftId;
      }
      return (this.state.sourceSelection ?? '') === source;
    }
    if (!projection.available || !this.canOpenFromExplorer(target, projection)) return false;
    const seed = this.storyBrowseSeed(target, source, projection);
    return this.ctrl.openManagedStoryDocument(seed);
  }
  openResourceRequest(request: EditorResourceOpenRequest): boolean {
    if (request.resource.providerKey !== storyWorkType
      || request.resource.kind !== 'story' && request.resource.kind !== 'entry'
      || !request.resource.id) return false;
    const { kind, id } = request.resource;
    const table = request.content?.type;
    const target: StoryEditorTarget = kind === 'entry' ? { kind, id,
      table: table === 'activeStories' || table === 'passiveStories' ? table : undefined } : { kind, id };
    const source = request.sourceKey ?? storyExplorerSourceValue(this.explorerState.source);
    const normalized = parseStoryExplorerSource(source);
    if (!normalized) return false;
    const projection = this.projectionSession.syncStoryExplorerSource(normalized);
    const seed = this.storyBrowseSeed(target, source, projection);
    const expected = seed.resourceKey;
    if (!expected || expected !== request.resource.resourceKey
      && (target.kind !== 'entry' || !target.table
        || request.resource.resourceKey !== storyBrowseIdentity({ kind:'entry', id }, source).resourceKey)) return false;
    if (request.locate) return this.canOpenFromExplorer(target, projection) && this.ctrl.openManagedStoryDocument(seed);
    const search = request.origin === 'explorer-placement' && request.search
      && request.search.query === this.explorer.query('story', request.search.channel).trim() ? request.search : undefined;
    const same = this.isOpen() && this.browseInstances.active?.resourceKey === expected
      && this.state.target?.kind === target.kind && this.state.target.id === target.id
      && (target.kind === 'story' || this.state.target.kind === 'entry' && this.state.target.table === target.table);
    if (!(search && same ? this.canOpenFromExplorer(target, projection) : this.openFromExplorer(target, source))) return false;
    if (search) this.selectStorySearchHit(target, source, projection, expected, search, same);
    return true;
  }

  private storySearchScope(): string {
    const copy = this.documentSession.workingTargetSource()?.copy;
    const filters = this.explorerSnapshot.filters;
    return JSON.stringify([this.browseInstances.active?.resourceKey, this.state.sourceSelection, this.documentSession.packQuery.getRunningPackRevision?.(),
      copy?.recordId, copy?.revision, filters.category, filters.kind, filters.init, filters.storySearchView]);
  }

  private clearStorySearchHit(): void {
    if (this.isOpen() && this.documentSession.activeBrowseInstance.state.storySearch) {
      this.documentSession.activeBrowseInstance.state.storySearch = undefined;
      this.requestRefresh();
    }
  }

  private selectStorySearchHit(target: StoryEditorTarget, source: string, projection: StoryExplorerProjection, resourceKey: string,
    search: NonNullable<EditorResourceOpenRequest['search']>, same: boolean): void {
    if (!this.isOpen() || this.state.preview) return;
    const active = this.documentSession.activeBrowseInstance.state;
    const registry = projection.sourceRegistry ?? this.ctrl.game.registry;
    const working = this.documentSession.workingTargetSource();
    const row = working && this.documentSession.readWorkingTarget(working);
    const input = row?.row.value ?? (working ? undefined : target.kind === 'story'
      ? projection.drafts.find(draft => !draft.entryOnly && draft.document.id === target.id)?.document ?? registry.stories.get(target.id)
      : storyEntries({ drafts: projection.drafts }, registry.storyEntries).get(target.id));
    const value = input as Record<string, unknown> | undefined;
    if (!value || value.id !== target.id) { active.storySearch = undefined; this.requestRefresh(); return; }
    const label = target.kind === 'story' && typeof value.name === 'string' ? value.name
      : typeof value.openingTitle === 'string' && value.openingTitle ? value.openingTitle
      : registry.stories.get(String(value.storyId))?.name ?? target.id;
    const subject: StorySearchSubject = { resourceKey, sourceKey: source, id: target.id, kind: target.kind, label,
      definition: value as unknown as StoryDef | StoryEntryDef,
      metadata: [row?.path ?? '', typeof value.storyId === 'string' ? value.storyId : ''] };
    const hits = searchStorySubject(subject, storySearchToken(search.query));
    if (!hits.length) { active.storySearch = undefined; this.requestRefresh(); return; }
    const scope = this.storySearchScope();
    const signature = JSON.stringify(hits.map(hit => [hit.key, hit.excerpt]));
    const previous = active.storySearch;
    const continuing = same && previous?.scope === scope && previous.query === search.query && previous.channel === search.channel
      && previous.signature === signature;
    const index = continuing ? (previous.index + 1) % hits.length : 0;
    const hit = hits[index];
    active.storySearch = { ...search, scope, signature, index, total: hits.length, hit };
    if (hit.nodeId) {
      if (this.state.selectedNodeId !== hit.nodeId) this.closeThemeContentEdit();
      this.documentSession.rememberInspectorScroll();
      this.documentSession.pendingInspectorScroll = undefined;
      this.state.inspectorView = 'node';
      this.state.selectedNodeId = hit.nodeId;
      this.revealNodeId = hit.nodeId;
    } else if (target.kind === 'story') this.state.inspectorView = 'story';
    else this.state.entryEditorTab = 'basic';
    if (continuing && index === 0) this.ctrl.toast.show('已到本故事最后一处命中，回到第一处。');
    this.requestRefresh();
  }
  duplicateActiveResource(): boolean {
    if (!this.isOpen() || !this.state.target) return false;
    const previousId = this.browseInstances.activeId;
    this.openBrowseTarget(this.state.target, true);
    const duplicated = Boolean(this.browseInstances.activeId && this.browseInstances.activeId !== previousId);
    if (duplicated) this.requestRefresh();
    return duplicated;
  }
  openStoryKeyFromExplorer(key: string, source = storyExplorerSourceValue(this.explorerState.source)): boolean {
    const id = this.state.drafts.find(draft => draft.draftId === key)?.document.id
      ?? (key.startsWith('source:') ? key.slice('source:'.length) : undefined);
    return id ? this.openFromExplorer({ kind: 'story', id }, source) : false;
  }
  navigateToTarget(target: StoryEditorTarget, source = this.state.sourceSelection ?? ''): boolean {
    const seed = this.resolveNavigationTarget(target, source);
    return !!seed?.resourceKey && this.ctrl.navigateEditorResource({ origin: 'development', sourceKey: source,
      resource: { providerKey: storyWorkType, resourceKey: seed.resourceKey, kind: target.kind, id: target.id } });
  }
  private storyBrowseSeed(target: StoryEditorTarget, source: string,
    projection = this.projectionSession.syncStoryExplorerSource(parseStoryExplorerSource(source) ?? this.explorerState.source)): ReturnType<typeof createStoryTargetBrowseSeed> {
    const drafts = projection.drafts;
    const registry = projection.sourceRegistry ?? this.ctrl.game.registry;
    const draft = target.kind === 'story'
      ? drafts.find(item => !item.entryOnly && item.document.id === target.id)
      : drafts.find(item => item.entryOnly === target.id
        || [...(item.authoring?.activeStories ?? []), ...(item.authoring?.passiveStories ?? [])].some(entry => entry.id === target.id));
    const { resourcePackId, documentPackId, documentSource, recovery } = this.documentSession.storyBrowseSource(target, source, registry);
    const name = target.kind === 'story'
      ? draft?.document.name ?? registry.stories.get(target.id)?.name ?? target.id
      : target.id;
    const matchedDraft = recovery ?? draft;
    // The tree resolves the clicked resource scope; instance reuse resolves the actual document scope.
    const entryType=target.kind==='entry'?storyEntryType(storyEntries(projection,registry.storyEntries).get(target.id)):undefined;
    const detached= documentSource.startsWith('draft:') || Boolean(matchedDraft&&(matchedDraft.dirty||matchedDraft.persisted));
    const seed=createStoryTargetBrowseSeed(this.state, documentSource, target, {
      resourceKey: storyBrowseIdentity(target, source, resourcePackId).resourceKey,
      reuseKey: matchedDraft && (matchedDraft.dirty || matchedDraft.persisted)
        ? storyBrowseIdentity(target, `draft:${matchedDraft.draftId}`).reuseKey
        : storyBrowseIdentity(target, documentSource, documentPackId).reuseKey,
    }, { name, packId: documentPackId, draftId: recovery?.draftId ?? matchedDraft?.draftId,entryType });
    const table=target.kind==='story'?'stories':target.table??(entryType==='active'?'activeStories':entryType==='passive'?'passiveStories':'entry');
    return withBrowsePackHint(seed,detached?undefined:browsePackHint(this.documentSession.packQuery,documentPackId),table,target.id);
  }
  prepareManagedBrowseActivation(instance: import('../workspace/browse-instance-manager').BrowseInstance<EditorBrowseInstanceState>,allowUnavailable = true):(() => void) | undefined{return this.documentSession.prepareManagedBrowseActivation(instance,allowUnavailable);}
  isOpen(): boolean {
    return !this.disposed && this.ctrl.workbench.isOpen && this.browseInstances.active?.providerKey === storyWorkType;
  }
  dispose(): void {
    if (this.disposed) return;
    // Flush the last live text edit before retiring its draft lookup.
    try { this.inlineText.finish(); } catch (error) { console.error('剧情原位编辑结束失败', error); }
    this.disposed = true;
    const releases = [
      this.unbindWorkspace,
      () => this.documentSession.releaseWorkingSave(),
      () => this.releaseAuthorAnalysis(),
      () => this.releaseWorkingSource(),
      () => this.inlineText.dispose(),
      () => this.requiredFlagDropdown.dispose(),
      () => this.nodeMenu.close(),
      () => this.closeSelectionNavi(),
      () => this.closeEditorDialog(),
      () => this.closeAuthoringPreview(),
      () => this.closeThemeContentEdit(),
      () => this.documentSession.prepareTransition(),
    ];
    for (const release of releases) {
      try { release(); } catch (error) { console.error('剧情编辑器资源释放失败', error); }
    }
  }
  open(): void {
    if (this.disposed) return;
    if (this.isOpen()) return;
    const enteringWorkbench = !this.ctrl.workbench.isOpen;
    this.documentSession.loadDraftPersistence();
    const previousActive = this.browseInstances.active;
    const rememberedStory = this.browseInstances.lastActive(storyWorkType);
    if (!rememberedStory) {
      const opened = this.browseInstances.createPrepared(() => ({ ok: true, value: createStoryBrowseInstanceSeed() }), true,
        () => this.ctrl.enterEditorRoute('story-editor')
          ? { ok: true, value: undefined }
          : { ok: false, message: 'The current editor refused to enter the Story workspace.' });
      if (!opened.ok) return;
    } else {
      if (rememberedStory.id !== previousActive?.id) {
        const activated = this.browseInstances.activate(rememberedStory.id, candidate => {
          if (candidate.providerKey !== storyWorkType) return { ok: false, message: 'The remembered instance is not a Story instance.' };
          return this.documentSession.restoreBrowseInstance(candidate as StoryBrowseInstance, true)
            ? { ok: true, value: undefined }
            : { ok: false, message: 'The remembered Story session could not be restored.' };
        });
        if (!activated.ok) return;
      }
      if (!this.ctrl.enterEditorRoute('story-editor')) {
        if (previousActive) this.browseInstances.activate(previousActive.id);
        return;
      }
    }
    this.documentSession.bindBrowseInputs(this.documentSession.activeBrowseInstance.state);
    this.documentSession.syncSource(true);
    this.projectionSession.syncStoryExplorerSource();
    if (enteringWorkbench) this.ctrl.workbench.activeExplorerType = 'story';
    this.ctrl.render();
    if (this.browseInstances.active?.target?.view === 'blank') this.ctrl.workbench.saveDescriptions();
  }
  save(manual = false,refresh = true):boolean{return this.documentSession.save(manual,refresh);}
  prepareAuthoringTransition(): boolean {return this.documentSession.prepareTransition();}
  saveToRuntime(): boolean {
    const draft = currentDraft(this.state);
    if (!draft || this.writeBlocked) return false;
    if (draft.renamedFromId && draft.renamedFromId !== draft.document.id && this.documentSession.registry.stories.has(draft.renamedFromId)) {
      this.state.error = '此 Story 已在 Mod 中更改 ID，请先重新载入该 Mod。'; this.requestRefresh(); return false;
    }
    this.state.notice = null;
    const compiled = storyDefinitionFromDraft(draft);
    if (!compiled.ok) {
      this.state.error = compiled.message;
      const issue = compiled.issues[0];
      if (issue) this.locateIssue(draft, issue.path);
      this.requestRefresh(); return false;
    }
    const result = draft.targetPackId
      ? this.ctrl.commands.saveStoryDefinition(compiled.story, draft.targetPackId)
      : this.ctrl.commands.saveStoryDefinition(compiled.story);
    if (!result.ok) { this.state.error = result.message; this.requestRefresh(); return false; }
    // Associate newly registered local stories so the source and draft stay one row.
    draft.sourceId = result.storyId;
    draft.dirty = true;
    const localSaved = this.save(false, false);
    this.state.notice = localSaved ? '已保存到运行内容，仅当前运行有效。' : '运行内容已更新，本地草稿保存失败；请重试保存草稿。';
    this.requestRefresh();
    return true;
  }
  beforeLeave(commit = true): boolean {
    if (!this.isOpen()) return true;
    if (!this.prepareWorkbenchLeave()) {
      if (commit) this.requestRefresh();
      return false;
    }
    if (commit) this.commitWorkbenchLeave();
    return true;
  }

  prepareWorkbenchLeave(): boolean {
    if (!this.prepareAuthoringTransition()) return false;
    this.documentSession.rememberBrowseInstance();
    return true;
  }

  activateWorkbenchWorkingSource(): void {
    if (this.isOpen()) this.documentSession.syncSource();
  }

  commitWorkbenchLeave(): void {
    const working = this.documentSession.workingTargetSource();
    this.documentSession.workingSaveSession.releaseIfInactive(working);
    this.closeAuthoringPreview(); this.previewSession.discardReturn();
    this.nodeMenu.close(); this.closeSelectionNavi(); this.closeEditorDialog(); this.requiredFlagDropdown.close(); this.closeThemeContentEdit();
  }
  preferAdvancedWorkspace(): void {
    editorLayout.setMode('advanced');
  }

  close(): void {
    if (this.isOpen()) this.ctrl.closeEditorWorkspace();
  }
  private refreshNeoInspector(id: string | null): void {
    const columns = this.ctrl.columns;
    const flow = columns.node('editor-workbench/editor-content')?.querySelector<HTMLElement>('[data-scroll-key="neo-story-center"]');
    const inspector = 'editor-workbench/editor-inspector';
    if (!flow || !columns.node(inspector)) return this.requestRefresh();
    const previous = flow.querySelector<HTMLElement>('[data-neo-node].is-selected');
    const next = id === null ? null : flow.querySelector<HTMLElement>(`[data-neo-node="${CSS.escape(id)}"]`);
    if (id !== null && !next) return this.requestRefresh();
    const ctx = this.ctrl.themedContext();
    const right = this.ctrl.workbench.projectActive(ctx, ['right'])?.columns.find(column => column.slot === 'right');
    if (!right || !columns.update(inspector, right, undefined, ctx, undefined, {
      prepare: root => this.prepareReferenceControls(root),
      beforeRemove: root => this.nodeMenu.dismissBeforeMutation(root),
      patch: patchEditorDOM,
    })) return this.requestRefresh();
    if (previous !== next) {
      previous?.classList.remove('is-selected');
      next?.classList.add('is-selected');
    }
    this.setEditorScroll('right', this.documentSession.pendingInspectorScroll ?? 0);
    this.documentSession.pendingInspectorScroll = undefined;
  }

  requestRefresh(): void {
    if (this.isOpen()) this.ctrl.requestUIUpdate({ type: 'region', destination: { kind: 'host' }, hostId: STORY_EDITOR_REGION, reason: 'story-editor-change' });
  }

  private openBrowseTarget(target: StoryEditorTarget, duplicate = false, source = this.state.sourceSelection ?? ''): void {
    if (this.browseInstances.active?.target?.view === 'blank') {
      this.ctrl.openManagedStoryDocument(this.storyBrowseSeed(target, source), duplicate);
      return;
    }
    if (!this.advanced) {
      const seed = this.storyBrowseSeed(target, source);
      const selection = seed.state.snapshot.sourceSelection ?? '';
      if (selection !== (this.state.sourceSelection ?? '')) this.documentSession.selectSource(selection);
      if (selection !== (this.state.sourceSelection ?? '')) return;
      this.documentSession.browseTarget(target);
      return;
    }
    const seed = this.storyBrowseSeed(target, source);
    const sameSource = (seed.state.snapshot.sourceSelection ?? '') === (this.state.sourceSelection ?? '');
    if (sameSource && !this.documentSession.hasTarget(target) && !(target.kind === 'entry' && target.table)) return;
    if (!sameSource && source.startsWith('pack:') && !this.documentSession.packSource(source.slice(5))) return;
    const current = this.documentSession.activeBrowseInstance;
    if (!duplicate && sameSource && !browseSourceChanged(current.packHint,seed.packHint) && this.state.target?.kind === target.kind && this.state.target.id === target.id
      && (target.kind === 'story' || this.state.target.kind === 'entry' && this.state.target.table === target.table)) return;
    const reusable = duplicate ? undefined : this.browseInstances.findReusable(storyWorkType, seed.reuseKey);
    if (!duplicate && !this.state.target && sameSource && !reusable && !(target.kind === 'entry' && target.table)) {
      this.documentSession.browseTarget(target);
      return;
    }
    this.ctrl.openManagedStoryDocument(seed, duplicate, !this.state.target && !current.state.document ? current.id : undefined);
  }
  clearClosedView():void{return this.documentSession.clearClosedView();}

  private setWorkspaceView(view: EditorWorkspaceView): void {
    const shell = this.ctrl.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (shell) setEditorWorkspaceView(shell, storyEditorEdges, view, this.workspaceViewBinding());
    else editorLayout.setView(view);
  }

  private readonly viewAnchors = new WeakMap<StoryBrowseInstanceState,
    Partial<Record<typeof editorPanels[number], WorkspaceScrollPosition>>>();

  workspaceViewBinding() {
    return {
      onBeforeViewChange: () => {
        const state = this.documentSession.activeBrowseInstance.state;
        state.scroll = this.captureInstanceScroll();
        this.viewAnchors.set(state, { ...this.viewAnchors.get(state), ...this.captureLayoutAnchors() });
        editorExplorerScroll(this.ctrl.columns.node('editor-workbench/editor-explorer'), 'capture');
      },
      onViewChange: (view: EditorWorkspaceView) => {
        editorExplorerScroll(this.ctrl.columns.node('editor-workbench/editor-explorer'), 'restore');
        const state = this.documentSession.activeBrowseInstance.state;
        const positions = this.viewAnchors.get(state);
        if (view === 'three' && !positions?.right) this.setEditorScroll('right', state.scroll.right ?? 0);
        if (positions) this.restoreLayoutAnchors(positions, editorPanels);
      },
    };
  }

  onWorkbenchModeChange(): void {
    this.focusWorkspaceMode = true;
    this.requestRefresh();
  }

  private revealWorkspaceLeft(): void {
    if (editorLayout.state.view === 'focus') this.setWorkspaceView('browse');
  }

  private bindWorkspace(): () => void {
    const root = this.ctrl.root;
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const owner = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const shell = event.target.closest<HTMLElement>('[data-editor-workspace]');
      return this.isOpen() ? shell : undefined;
    };
    root.addEventListener('click', event => {
      const shell = owner(event);
      const element = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('button[data-editor-workspace-action], [data-editor-workspace-header] button[data-authoring-action]') : null;
      if (!shell || !element || element.disabled) return;
      const intent = element.dataset.editorWorkspaceAction;
      if (intent === 'mode' || intent === 'back') return;
      if (!this.state.preview && editorLayout.state.mode === 'advanced') {
        if (intent === 'issue') {
          const draft = currentDraft(this.state);
          const issue = draft?.editorIssues?.find(item => item.nodeId);
          if (draft && issue) {
            this.setWorkspaceView('three');
            this.locateIssue(draft, issue.path);
            this.revealNodeId = this.state.selectedNodeId;
          }
        } else if (element.dataset.authoringAction) this.authoringFields.authoringClick(element);
      }
      this.requestRefresh();
    }, options);
    return () => abort.abort();
  }

  private get sidebarScrollKey() {
    return this.editorScrollHost('left')?.dataset.scrollKey
      ?? (this.explorerState.auxiliaryTool === 'senders' ? 'senders' : 'stories');
  }

  refresh(ctx: UIContext): boolean {
    if (!this.isOpen()) return false;
    const shell = this.ctrl.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const host = shell?.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
    if (!shell || !host) return false;
    this.documentSession.syncSource();
    this.projectionSession.syncStoryExplorerSource();
    if (this.state.target) this.documentSession.activeBrowseInstance.state.unavailable = false;
    const draft = currentDraft(this.state);
    if (draft) hydrateStoryAuthoring(draft, this.documentSession.registry);
    const projection = this.ctrl.createEditorWorkbenchProjection(ctx);
    const chrome = projection.chrome;
    const attributes = editorWorkspaceViewAttributes(chrome);
    const layoutChanged = Object.entries(attributes).some(([key, value]) => shell.getAttribute(key) !== value);
    const layoutScroll = layoutChanged && !chrome.temporaryView && shell.dataset.editorWorkspaceTemporary === 'false'
      ? this.captureLayoutAnchors() : undefined;
    const current = host.querySelector<HTMLElement>(':scope > [data-workspace-frame="editor-workbench"]');
    const center = current?.querySelector<HTMLElement>('.story-editor-center');
    const oldBinding = center?.dataset.columnBinding;
    const flowSelector = '[data-scroll-key="neo-story-center"]';
    const selection = (flow: HTMLElement) => flow.querySelector<HTMLElement>('[data-neo-node].is-selected')?.dataset.neoNode;
    const flow = center?.querySelector<HTMLElement>(flowSelector);
    const before = flow && { top: flow.scrollTop, selected: selection(flow) };
    const stream = current?.querySelector<HTMLElement>('[data-preview-stream]');
    const followPreview = !stream || stream.scrollHeight - stream.clientHeight - stream.scrollTop <= 8;
    this.ctrl.columns.mount(host, ctx, projection.frame, {
      prepare: next => { this.inlineText.prepare(next); this.prepareReferenceControls(next); },
      beforeRemove: root => this.nodeMenu.dismissBeforeMutation(root),
      patch: (mounted, next, beforeRemove) => {
        if (mounted.dataset.columnInstance === 'editor-workbench/editor-explorer') refreshEditorExplorerColumn(mounted, false);
        else patchEditorDOM(mounted, next, beforeRemove);
      },
    });
    this.nodeMenu.retainIfAnchored();
    const nextCenter = host.querySelector<HTMLElement>('.story-editor-center');
    const mountedComposer=nextCenter?.querySelector<HTMLElement>('.neo-composer');
    if(mountedComposer) {
      const selected=this.currentSenders().find(sender=>sender.id===composer(this.state).sender);
      if(selected)reflectNeoComposerSender(this.editorContext(),mountedComposer,selected);
    }
    if (current && oldBinding !== nextCenter?.dataset.columnBinding) {
      this.setEditorScroll('center', 0);
      this.setEditorScroll('right', 0);
    } else if (before && !layoutChanged) {
      // An inspector swap can temporarily move row anchors. Keep the same flow offset
      // before applying explicit navigation, reveal and visit requests below.
      const nextFlow = nextCenter?.querySelector<HTMLElement>(flowSelector);
      if (nextFlow && selection(nextFlow) !== before.selected) this.setEditorScroll('center', before.top);
    }
    const chromeFocus = document.activeElement instanceof HTMLElement && !host.contains(document.activeElement)
      && shell.contains(document.activeElement) ? document.activeElement : null;
    if (!this.ctrl.reflectWorkbenchChrome(ctx, shell, chrome)) return false;
    if (chromeFocus?.isConnected && document.activeElement !== chromeFocus) chromeFocus.focus({ preventScroll: true });
    if (this.focusWorkspaceMode) {
      this.focusWorkspaceMode = false;
      shell.querySelector<HTMLElement>('[data-editor-workspace-action="mode"]')?.focus({ preventScroll: true });
    }
    if (layoutScroll) this.restoreLayoutAnchors(layoutScroll, this.documentSession.restoreInstanceScroll ? ['left'] : editorPanels);
    for (const select of shell.querySelectorAll<HTMLSelectElement>('[data-authoring-preview-entry], [data-entry-replay-policy]')) {
      const selected = select.querySelector<HTMLOptionElement>('option[selected]');
      if (selected && select.value !== selected.value) select.value = selected.value;
    }
    if (this.state.preview && followPreview) {
      const body = this.ctrl.root.querySelector<HTMLElement>('[data-preview-stream]');
      if (body) body.scrollTop = body.scrollHeight;
    }
    this.previewSession.restoreReturn();
    if (this.documentSession.pendingVisit) {
      for (const panel of ['center', 'right'] as const) {
        this.setEditorScroll(panel, this.documentSession.pendingVisit[`${panel}Scroll`]);
      }
      this.documentSession.pendingVisit = undefined;
    }
    const explorerFocus = this.explorerSnapshot.focusRequest;
    if (!this.state.preview && this.directoryTools.takeReveal()) {
      const root = this.ctrl.columns.node('editor-workbench/editor-explorer');
      const key = this.explorerSnapshot.selectedPlacementKey;
      if (root?.dataset.columnBinding === 'story-explorer' && key && this.explorerState.auxiliaryTool !== 'senders') {
        this.explorer.revealPlacement(root, 'story', key, this.explorer.query('story', this.queryChannel()).trim() ? 'search' : 'normal');
      }
    }
    if (this.documentSession.pendingInspectorScroll !== undefined) {
      this.setEditorScroll('right', this.documentSession.pendingInspectorScroll);
      this.documentSession.pendingInspectorScroll = undefined;
    }
    if(this.flagInspector.hasReveal)this.revealInspectorFlag();
    if (this.documentSession.pendingEntryScroll !== undefined) {
      this.setEditorScroll('center',this.documentSession.pendingEntryScroll);
      this.documentSession.pendingEntryScroll = undefined;
    }
    if (this.revealNodeId) {
      const nodeId = this.revealNodeId;
      const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      const node = [...(body?.querySelectorAll<HTMLElement>('[data-editor-node], [data-neo-node]') ?? [])].find(item => (item.dataset.editorNode ?? item.dataset.neoNode) === nodeId);
      if (node?.scrollIntoView) node.scrollIntoView({ block: 'nearest' });
      this.revealNodeId = null;
    }
    if (this.focusName) {
      this.ctrl.root.querySelector<HTMLInputElement>('[data-editor-field="name"]')?.focus();
      this.focusName = false;
    }
    if (explorerFocus?.startsWith('search:')) {
      const channel = explorerFocus.slice('search:'.length);
      const selector = channel === 'senders' ? '[data-editor-sender-search]' : '[data-sidebar-search]';
      shell.querySelector<HTMLInputElement>(selector)?.focus({ preventScroll: true });
      this.explorer.takeFocusRequest('story');
    }
    if (this.pendingFocus !== undefined) {
      const target = this.pendingFocus;
      this.pendingFocus = undefined;
      this.focusIssueField(target);
    }
    if (this.documentSession.restoreInstanceScroll) {
      this.restoreEditorScroll(this.documentSession.restoreInstanceScroll);
      this.documentSession.restoreInstanceScroll = undefined;
    }
    refreshEditorDirectoryScrollbars(host);
    this.requiredFlagDropdown.refresh();
    if (this.linkedStoryInput && !this.linkedStoryInput.current()) this.linkedStoryInput.close();
    return true;
  }
  private focusIssueField(raw: string | null): void {
    if(raw?.startsWith('neo-field:')){
      const key=raw.slice(10),field=[...this.ctrl.root.querySelectorAll<HTMLElement>('[data-neo-field]')].find(item=>item.dataset.neoField===key);
      field?.focus({preventScroll:true});return;
    }
    if(raw?.startsWith('neo-entry:')){
      const key=raw.slice(10),field=[...this.ctrl.root.querySelectorAll<HTMLElement>('[data-working-entry-field],[data-neo-entry-path]')].find(item=>item.dataset.workingEntryField===key||item.dataset.neoEntryPath===key);
      field?.focus({preventScroll:true});return;
    }
    if (!raw) { this.ctrl.root.querySelector<HTMLElement>('[data-story-node-type]')?.focus({ preventScroll: true }); return; }
    for (const control of this.ctrl.root.querySelectorAll<HTMLElement>('[data-story-property-path]')) {
      if (control.dataset.storyPropertyPath === raw) { control.focus({ preventScroll: true }); return; }
    }
    for (const control of this.ctrl.root.querySelectorAll<HTMLElement>('[data-choice-condition]')) {
      const path = control.dataset.choiceCondition;
      if (path && (raw === path || raw.startsWith(path.slice(0, -1) + ','))) {
        control.focus({ preventScroll: true });
        return;
      }
    }
  }
  private changeExplorerControl(control: string, value: string): boolean {
    if (control === 'view' && (value === 'directory' || value === 'senders' || value === 'cast')) {
      this.explorerState.auxiliaryTool = value === 'directory' ? undefined : value;
      if(this.advanced&&editorLayout.state.neo&&value!=='senders')editorLayout.setViewChoice('story.left.view',value);
      this.clearExplorerReveal();
      return true;
    }
    if (control === 'source') {
      if (!this.advanced) return false;
      const source = parseStoryExplorerSource(value);
      if (!source) return false;
      this.explorerState.source = source;
    } else return false;
    this.clearExplorerReveal();
    this.explorer.clearSearchExpansions('story');
    return true;
  }

  private readonly regionBindings=new StoryRegionBindings(new StoryNodeInteractions());
  private selectBoundNode(id:string|null):void{
    if(this.documentSession.currentComposing)return;
    this.documentSession.rememberInspectorScroll();this.state.inspectorView='node';this.documentSession.pendingInspectorScroll=undefined;
    if(id!==this.state.selectedNodeId)this.closeThemeContentEdit();
    this.state.selectedNodeId=id;this.requestRefresh();
  }
  bind(root:HTMLElement,canWrite=()=>this.documentSession.authorViewWritable):()=>void{
    this.inlineText.prepare(root);this.prepareReferenceControls(root);
    const self=this;
    const state=this.state;
    const requestRefresh=()=>this.requestRefresh();
    const read={editorContext:()=>this.editorContext(),get registry(){return self.documentSession.registry;},get writeBlocked(){return self.writeBlocked;}};
    const mutations:WorkingNodeBinding={
      mutateWorkingNode:(...args)=>this.mutateWorkingNode(...args),
      mutateWorkingOperation:mutate=>this.mutateWorkingOperation(mutate),
    };
    const parsePropertyPath=(raw?:string)=>this.parsePropertyPath(raw);
    const select=(event:Event)=>{
      const target=event.target instanceof Element?event.target.closest<HTMLElement>('[data-editor-node]'):null;
      if(!target||!root.contains(target))return;
      if(event.type==='contextmenu')event.preventDefault();
      this.selectBoundNode(target.dataset.editorNode??null);
    };
    const compositionOwner=this.documentSession.browseStateOwner.state;
    return this.regionBindings.bind(root,{
      compositionChanged:(key,active)=>{const fields=compositionOwner.authorComposing??=new Set();if(active)fields.add(key);else fields.delete(key);},
      documentClick:{state,requestRefresh,appRoot:this.ctrl.root,
        browseDocumentClick:(...args)=>this.browseDocumentClick(...args),
        beforeLeave:()=>this.beforeLeave(),
        openPackManager:()=>{this.ctrl.openPackManager();},
        copyRecovery:trigger=>this.copyRecovery(trigger),reviewRecoveryDraft:()=>this.reviewRecoveryDraft(),
        editingMods:()=>storyEditingMods(this.ctrl.game),packSource:id=>this.documentSession.packSource(id),selectSource:value=>this.documentSession.selectSource(value)},
      inspectorGuard:{get writeBlocked(){return self.writeBlocked;},selectedWorkingNode:target=>this.selectedWorkingNode(target),
        acceptsWorkingInspectorProperty:(target,node)=>this.acceptsWorkingInspectorProperty(target,node)},
      previewReferences:{state,requestRefresh,previewActive:()=>!!this.previewSession.active,decide:(id,selections)=>this.previewSession.decide(id,selections),
        openContentNavi:(field,anchor)=>this.openContentNavi(field,anchor),openFlagNavi:(input,internal)=>this.openFlagNavi(input,internal),
        confirmFlagImport:key=>this.confirmFlagImport(key),openFlagRename:slot=>this.openFlagRename(slot),openCardGradient:trigger=>this.openCardGradient(trigger)},
      designer:{state,requestRefresh,...mutations,editorContext:read.editorContext,get registry(){return self.documentSession.registry;},get writeBlocked(){return self.writeBlocked;},
        parsePropertyPath,browseTarget:target=>this.documentSession.browseTarget(target),themeContentClick:trigger=>this.themeContentClick(trigger),
        workingCanvasDocument:()=>this.workingCanvasDocument(),select,applyPositionTool:button=>this.applyPositionTool(button)},
      entry:{state,requestRefresh,editEntryCondition:trigger=>this.entryActions.editEntryCondition(trigger),
        editWorkingEntryTrigger:trigger=>this.entryActions.editWorkingEntryTrigger(trigger),
        reviewWorkingEntryCreation:trigger=>this.entryActions.reviewWorkingEntryCreation(trigger),reviewWorkingEntryIdentity:trigger=>this.entryActions.reviewWorkingEntryIdentity(trigger),
        editWorkingPool:trigger=>this.entryActions.editWorkingPool(trigger),editWorkingEntryOutcomeDialog:trigger=>this.entryActions.editWorkingEntryOutcomeDialog(trigger),
        editChoiceCondition:trigger=>this.editChoiceCondition(trigger),authoringClick:trigger=>this.authoringFields.authoringClick(trigger)},
      inspector:{state,requestRefresh,...mutations,editorContext:read.editorContext,get registry(){return self.documentSession.registry;},get writeBlocked(){return self.writeBlocked;},
        select,openNodeIdPrompt:(id,value)=>this.openNodeIdPrompt(id,value),openChoiceOptionIdPrompt:element=>this.openChoiceOptionIdPrompt(element),
        removeReadonlyProperty:element=>this.removeReadonlyProperty(element),propertyAction:element=>this.propertyAction(element),
        action:(name,element)=>this.action(name,element)},
      documentInput:{state,requestRefresh,get advanced(){return self.advanced;},
        updateLinkedStoryInput:field=>this.updateLinkedStoryInput(field),
        noteInput:()=>{if(this.isOpen())this.documentSession.workingSaveSession.noteInput(this.documentSession.activeBrowseInstance.state);},
        readWorkingTarget:()=>this.documentSession.readWorkingTarget(),changeWorkingDefinitions:(...args)=>this.documentSession.changeWorkingDefinitions(...args),
        report:error=>{this.ctrl.toast.show(error instanceof Error?error.message:String(error),'error');},selectSource:value=>this.documentSession.selectSource(value)},
      inspectorInput:{state,requestRefresh,editorContext:read.editorContext,get registry(){return self.documentSession.registry;},get writeBlocked(){return self.writeBlocked;},
        parsePropertyPath,editWorkingStartContext:target=>this.editWorkingStartContext(target),
        editWorkingEntryOutcomeControl:target=>this.entryActions.editWorkingEntryOutcomeControl(target),editWorkingEntryInput:(target,type)=>this.entryActions.editWorkingEntryInput(target,type),
        editWorkingInspectorInput:(target,type)=>this.editWorkingInspectorInput(target,type),editWorkingTravelInput:(target,type)=>this.editWorkingTravelInput(target,type),
        authoringInput:(target,type)=>this.authoringFields.authoringInput(target,type),editStoryProperty:target=>this.editStoryProperty(target)},
      nodes:{state,requestRefresh,...mutations,editorContext:read.editorContext,get registry(){return self.documentSession.registry;},get writeBlocked(){return self.writeBlocked;},
        parsePropertyPath,nodeMenu:this.nodeMenu,selectNode:id=>this.selectBoundNode(id),isOpen:()=>this.isOpen(),
        activeBrowseId:()=>this.browseInstances.activeId,clearFlagTableDrop:row=>this.clearFlagTableDrop(row),editWorkingNodeOrder:action=>this.editWorkingNodeOrder(action),
        openGeneratedNodeIdPrompt:(...args)=>this.openGeneratedNodeIdPrompt(...args),workingCanvasDocument:()=>this.workingCanvasDocument(),
        workingTargetSource:()=>this.documentSession.workingTargetSource(),handleSceneCard:(node,event)=>this.handleSceneCard(node,event),
        updateLinkedStoryInput:field=>this.updateLinkedStoryInput(field),linkedStoryIsCurrent:field=>this.linkedStoryInput?.input===field},
    },canWrite);
  }
  private workingCanvasDocument(): StoryDraft['document'] | undefined {
    if (!this.documentSession.workingTargetSource()) return this.writeBlocked ? undefined : currentDraft(this.state)?.document;
    const working = this.documentSession.readWorkingTarget();
    if (working?.kind === 'story' && !this.state.storageBlocked && !working.hasPending('nodes') && Array.isArray(working.row.value.nodes)) {
      return working.row.value as StoryDraft['document'];
    }
  }

  private applyPositionTool(button: HTMLButtonElement): void {
    const handled = this.mutateWorkingNode((draft, node) => {
      this.editPositionTool(button, draft, node);
      return true;
    }, node => node.type === 'talklet' || node.type === 'click', { fileOnly: true });
    if (handled === undefined && !this.writeBlocked) {
      const draft = currentDraft(this.state), node = currentNode(this.state);
      if (draft && node) this.editPositionTool(button, draft, node);
    }
    this.requestRefresh();
  }

  private editPositionTool(button: HTMLButtonElement, draft: StoryDraft, node: StoryDraftNode): void {
    if (!draft || !node || (node.type !== 'talklet' && node.type !== 'click')) return;
    const layout = node.performance?.layout;
    if (layout?.mode !== 'positioned' || this.state.inspectorView === 'story' || !this.state.performanceEditing?.[draft.draftId]?.includes(node.id)) return;
    const path = ['performance', 'layout'];
    const { storyPositionUnit: unit, storyPositionX: horizontal, storyPositionY: vertical } = button.dataset;
    const pixels = layout.unit === 'px';
    const anchorX = horizontal === 'left' || horizontal === 'center' || horizontal === 'right' ? horizontal : undefined;
    const anchorY = vertical === 'bottom' || vertical === 'center' || vertical === 'top' ? vertical : undefined;
    if (layout.anchor && (anchorX || anchorY)) {
      if (anchorX) editProperty(draft, node.id, [...path, 'anchor', 'x'], anchorX);
      if (anchorY) editProperty(draft, node.id, [...path, 'anchor', 'y'], anchorY);
    } else {
      const changingUnit = unit === 'px' || unit === 'percent';
      if (changingUnit ? pixels === (unit === 'px') : !anchorX && !anchorY) return;
      const rect = this.ctrl.root.querySelector('.story-editor-center .workspace-column__viewport')?.getBoundingClientRect();
      const width = rect?.width ?? 0, height = rect?.height ?? 0;
      if ((changingUnit || pixels) && (!width || !height)) return;
      const x = Number(layout.x), y = Number(layout.y);
      const valid = [layout.x, layout.y].every(value => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(String(value)))
        && [x, y].every(value => Number.isFinite(value) && (layout.anchor || value >= 0) && (pixels || Math.abs(value) <= 1));
      if (!valid) {
        this.state.error = '请先填写有效的定位坐标。';
        this.requestRefresh();
        return;
      }
      if (changingUnit) {
        editProperty(draft,node.id,[...path,'x'],pixels ? Math.min(1,Math.max(-1,x/width)) : x*width);
        editProperty(draft,node.id,[...path,'y'],pixels ? Math.min(1,Math.max(-1,y/height)) : y*height);
        if (unit === 'px') editProperty(draft,node.id,[...path,'unit'],unit);
        else removeProperty(draft,node.id,[...path,'unit']);
      } else {
        // When binding a legacy position, only the chosen axis moves to the new baseline.
        const align = layout.align === 'left' || layout.align === 'right' ? layout.align : 'center';
        const baseX = { left: 0, center: .5, right: 1 }[align];
        editProperty(draft,node.id,[...path,'x'],anchorX ? 0 : x-baseX*(pixels ? width : 1));
        editProperty(draft,node.id,[...path,'y'],anchorY ? 0 : y-.5*(pixels ? height : 1));
        removeProperty(draft,node.id,[...path,'align']);
        editProperty(draft,node.id,[...path,'anchor'],{x:anchorX ?? align,y:anchorY ?? 'center'});
      }
    }
    this.state.error = null;
    this.state.notice = null;
  }
  private parsePropertyPath(raw?:string):PropertyPath|null { return parsePropertyPath(raw); }
  private openGeneratedNodeIdPrompt(draftId: string, nodeId: string, optionId: string): void {
    const draft = currentDraft(this.state);
    if (!draft || draft.draftId !== draftId || !isGeneratedStoryNodeId(nodeId)) return;
    const suggestion = suggestStoryNodeId(draft, nodeId, optionId);
    if (!suggestion) return;
    this.openNodeIdPrompt(nodeId, suggestion);
  }
  private openCast(original: string): void {
    const base = currentDraft(this.state);
    const working = this.documentSession.readWorkingTarget();
    const guard = this.documentSession.authorViewGuard();
    if (!base || !guard() || working && working.kind !== 'story') return;
    const doc = working ? working.row.value as unknown as StoryDraft['document'] : base.document;
    const member = original ? doc.cast?.[original] : undefined;
    const uses = original ? castUsages(doc, original) : [];
    const ctx = this.editorContext(), e = ctx.escapeHtml;
    const sources = storySenders(ctx).filter(item => item.speaker);
    const input = (key:string, label:string, value = '') => neoLine(ctx, key, label, 'edit',
      `<input name="${key}" autocomplete="off" value="${e(value)}">`);
    const panel = openStoryEditorDialog(this.ctrl.modal, {
      title: original ? '编辑本篇角色' : '添加本篇角色', panelClass: 'story-editor-identity story-id-dialog',
      body: `<div class="neo-fields">
        ${input('key','角色 ID',original)}
        ${neoLine(ctx,'source','来源','edit',`<select name="source"><option value="">独立人物</option>
          ${member?.source && !sources.some(s => s.speaker === member.source) ? `<option disabled selected>${e(member.source)}</option>` : ''}
          ${sources.map(s => `<option value="${e(s.speaker!)}"${s.speaker === member?.source ? ' selected' : ''}>${e(s.label)} · ${e(s.speaker!)}</option>`).join('')}</select>`)}
        ${input('name','名称',member?.name)}${input('avatar','头像',member?.avatar)}
        ${neoLine(ctx,'concealed','隐藏身份','edit',`<input type="checkbox" name="concealed"${member?.concealed ? ' checked' : ''}>`)}
      </div><section class="story-id-review"><h3>引用节点</h3><div>${e(uses.join('、') || '暂无引用')}</div><div role="status"></div></section>`,
      footer: (original ? `<button class="mini-action mini-action--danger" data-modal-action="remove-cast"${uses.length ? ' disabled' : ''}>删除</button>` : '')
        + '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="save-cast">保存</button>',
      onAction: action => {
        if (!['save-cast','remove-cast'].includes(action)) return;
        try {
          if (!guard() || !this.isOpen() || this.state.storageBlocked || currentDraft(this.state) !== base
            || (working ? this.documentSession.readWorkingTarget()?.copy !== working.copy || working.hasPending('nodes') || working.hasPending('cast')
              : this.writeBlocked || this.state.readOnlyReason || this.documentSession.workingTargetSource())) throw new Error('请检查工作文件状态后重新打开。');
          const field = (name:string) => panel.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
          const key = field('key').value.trim(), name = field('name').value.trim(), avatar = field('avatar').value.trim();
          const source = field('source').value, concealed = field('concealed').checked;
          const remove = action === 'remove-cast';
          if (!remove && source && !sources.some(s => s.speaker === source)) throw new Error('请重新选择有效来源。');
          const next = changeCast(doc, original, key, remove ? undefined : {
            ...(name ? {name} : {}), ...(avatar ? {avatar} : {}), ...(source ? {source} : {}), ...(concealed ? {concealed} : {}),
          });
          if (working) {
            const edits = (['cast','nodes'] as const).filter(field => JSON.stringify(doc[field]) !== JSON.stringify(next[field]))
              .map(field => ({kind:'field' as const, table:'stories' as const, path:working.path, id:working.row.id, pointer:working.row.pointer, field, raw:JSON.stringify(next[field])}));
            if (edits.length) {
              const saved = this.documentSession.changeWorkingDefinitions(working.copies,working.copy.recordId,working.copy.revision,edits);
              void working.copies.flush(saved).catch(error => this.ctrl.toast.show(String(error),'error'));
            }
          }
          base.document = next;
          const sender = composer(this.state);
          if (original && sender.sender === 'cast:' + original) sender.sender = remove ? 'anonymous' : 'cast:' + key;
          if (!working) { base.dirty = true; this.documentSession.persist(); }
          this.ctrl.modal.close();
          this.requestRefresh();
        } catch (error) { panel.querySelector<HTMLElement>('[role="status"]')!.textContent = error instanceof Error ? error.message : String(error); }
      },
    });
  }
  private openNodeIdPrompt(nodeId: string, initialValue: string): void {
    const base = currentDraft(this.state);
    const working = this.documentSession.readWorkingTarget();
    const guard = this.documentSession.authorViewGuard();
    if (!base || !guard() || this.state.storageBlocked || (!working && (this.documentSession.workingTargetSource() || this.writeBlocked || this.state.readOnlyReason))) return;
    const ctx = this.editorContext();
    const panel = openStoryEditorDialog(this.ctrl.modal, {
      title: '更改节点 ID', panelClass: 'story-editor-identity story-id-dialog',
      body: `<div class="neo-fields">
        ${neoValue(ctx, 'id', '所属 Story ID', base.document.id, 'reference')}
        ${neoLine(ctx, 'nodeId', '节点 ID', 'edit', `<input data-story-generated-node-id value="${ctx.escapeHtml(initialValue)}" autocomplete="off" spellcheck="false" maxlength="64">`)}
      </div>
      <p class="story-id-help">节点 ID 用于定位播放进度。改名后，停在该节点的旧存档可能从剧情入口重新开始。</p>
      <section class="story-id-review"><h3>引用检查</h3><div role="status" data-story-generated-node-id-error></div></section>`,
      footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="rename-story-node-id">确认更改</button>',
      onAction: action => {
        if (action !== 'rename-story-node-id' || !validate()) return;
        const requested = input.value.trim();
        try {
          if (!guard() || !this.isOpen() || this.state.storageBlocked || currentDraft(this.state) !== base)
            throw new Error('当前剧情已变化，请重新打开。');
          if (working) {
            if (this.documentSession.readWorkingTarget()?.copy !== working.copy) throw new Error('工作文件已变化，请重新打开。');
            const plan = planNodeRename(working, base, this.state, nodeId, requested);
            const saved = this.documentSession.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, plan.edits);
            Object.assign(base, plan.draft);
            if (this.state.selectedNodeId === nodeId) this.state.selectedNodeId = requested;
            if (this.state.insertionBeforeNodeId === nodeId) this.state.insertionBeforeNodeId = requested;
            const editing = this.state.performanceEditing?.[base.draftId];
            if (editing) this.state.performanceEditing![base.draftId] = editing.map(id => id === nodeId ? requested : id);
            void working.copies.flush(saved).catch(error => this.ctrl.toast.show('工作文件保存失败：' + String(error), 'error'));
          } else {
            if (this.writeBlocked || this.state.readOnlyReason || !renameStoryNodeId(this.state, nodeId, requested))
              throw new Error('节点不可修改或新 ID 已被占用。');
            this.documentSession.persist();
          }
          this.state.error = null;
          this.ctrl.modal.close();
          this.requestRefresh();
        } catch (error) { block(error instanceof Error ? error.message : String(error)); }
      }
    });
    const input = panel.querySelector<HTMLInputElement>('[data-story-generated-node-id]')!;
    const status = panel.querySelector<HTMLElement>('[data-story-generated-node-id-error]')!;
    const confirm = panel.querySelector<HTMLButtonElement>('[data-modal-action="rename-story-node-id"]')!;
    const block = (message: string) => {
      status.dataset.state = 'blocked';
      status.textContent = message;
      confirm.disabled = true;
      return false;
    };
    let summary = '同步更新当前草稿中的清除节点展示引用。';
    if (working) {
      try {
        const { count } = planNodeRename(working, base, this.state, nodeId, nodeId);
        summary = `当前编辑副本中找到 ${count} 处清除节点展示引用，将同步更新。其他数据包不变。`;
      } catch (error) { block(error instanceof Error ? error.message : String(error)); return; }
    }
    const validate = () => {
      const id = input.value.trim();
      if (!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id)) return block('请以英文字母开头，最多 64 个字母、数字、下划线或连字符。');
      const nodes = working?.row.value.nodes ?? base.document.nodes;
      if (id !== nodeId && Array.isArray(nodes) && nodes.some(node => node.id === id)) return block('本篇剧情中已有同名节点。');
      status.dataset.state = 'ready';
      status.textContent = summary;
      confirm.disabled = id === nodeId;
      return !confirm.disabled;
    };
    input.addEventListener('input', validate);
    validate();
    input.select();
  }

  private revealInspectorFlag():void{this.flagInspector.reveal();}
  private clearFlagTableDrop(row:HTMLElement):void{this.flagInspector.clearFlagTableDrop(row);}
  private openFlagRename(slot:HTMLElement):void{this.flagInspector.openRename(slot);}

  private openChoiceOptionIdPrompt(button: HTMLElement): void {
    const draft = currentDraft(this.state);
    const working = this.documentSession.readWorkingTarget();
    const nodeId = button.dataset.storyNodeId;
    const optionIndex = Number(button.dataset.storyOptionIndex);
    const oldId = button.dataset.storyOptionId;
    if (!draft || !nodeId || !Number.isInteger(optionIndex) || !oldId) return;
    const ctx = this.editorContext();
    const panel = this.ctrl.modal.open({ appearance: 'editor', title: '更改选项 ID', width: 440,
      body: `<p>建议使用便于辨认的手写 ID。保存内容后若旧游标无法匹配，会从 StoryEntry 重新开始；发布后尽量不要改。</p><label class="editor-author-property">选项 ID<input data-story-option-id-input value="${ctx.escapeHtml(oldId)}" autocomplete="off"></label><p class="editor-author-error" data-story-option-id-error hidden></p>`,
      footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="rename-story-option-id">更改 ID</button>',
      onAction: action => {
        if (action !== 'rename-story-option-id' || currentDraft(this.state) !== draft) return;
        const input = panel.querySelector<HTMLInputElement>('[data-story-option-id-input]');
        const requested = input?.value.trim() ?? '';
        let renamed = false;
        if (working?.kind === 'story') {
          if (!button.isConnected || this.documentSession.readWorkingTarget()?.copy.recordId !== working.copy.recordId) return;
          const result = this.mutateWorkingNode((owner, node) => {
            renamed = renameStoryChoiceOptionId(owner, node.id, optionIndex, oldId, requested);
            return renamed;
          }, node => node.type === 'click' && node.id === nodeId);
          if (result === false) renamed = false;
        } else {
          renamed = !this.writeBlocked && renameStoryChoiceOptionId(draft, nodeId, optionIndex, oldId, requested);
        }
        if (!renamed) {
          const error = panel.querySelector<HTMLElement>('[data-story-option-id-error]');
          if (error) { error.textContent = '请输入合法且未被此 Choice 使用的选项 ID。'; error.hidden = false; }
          input?.focus();
          return;
        }
        this.state.error = null;
        this.ctrl.modal.close();
        this.requestRefresh();
      } });
    panel.querySelector<HTMLInputElement>('[data-story-option-id-input]')?.focus();
  }
  private closeThemeContentEdit(): void {
    const edit=this.state.themeContentEdit;if(!edit)return;this.ctrl.commands.themeContentEditor?.cancel(edit.session.sessionId);
    this.ctrl.activeEditorTheme()?.previewDefinition();
    this.state.themeContentEdit=undefined; this.ctrl.refreshTheme();
  }
  private themeContentNumbersValid(value:unknown,path:string[]=[]):string|undefined {
    if(Array.isArray(value)){for(let i=0;i<value.length;i++){const issue=this.themeContentNumbersValid(value[i],[...path,String(i)]);if(issue)return issue;}return;}
    if(!value||typeof value!=='object')return;
    for(const [key,child] of Object.entries(value as Record<string,unknown>)){
      if(['opacity','scale','rotation','width','height','x','y'].includes(key)&&child!==undefined&&(typeof child!=='number'||!Number.isFinite(child)))return `${[...path,key].join('.')} 必须是有效数字。`;
      const issue=this.themeContentNumbersValid(child,[...path,key]);if(issue)return issue;
    }
  }
  private async themeContentClick(target:HTMLElement):Promise<void> {
    const editor=this.ctrl.commands.themeContentEditor;
    if(target.dataset.storyThemeContentOpen){
      const kind=target.dataset.storyThemeContentOpen;const packRecordId=target.dataset.storyThemeContentPack??'';const contentId=target.dataset.storyThemeContentId??'';
      if(!editor||!packRecordId||!contentId){this.state.error='主题内容编辑服务不可用或目标包未选择。';return;}
      this.closeThemeContentEdit();
      let owner:import('../../arona-clicker/services/presentation/theme-content-editor-service').ThemeContentTarget['owner'];
      if(kind==='theme-def')try{owner=JSON.parse(target.dataset.storyThemeContentOwner??'') as typeof owner;}catch{this.state.error='ThemeDef 内容定位信息无效。';return;}
      if(kind!=='color-group'&&kind!=='theme-def'){this.state.error='不支持此主题内容类型。';return;}
      const result=editor.beginEdit({packRecordId,kind:kind as 'color-group'|'theme-def',contentId,...(owner?{owner}:{})});
      if(!result.ok){this.state.error=result.message;return;}
      this.state.themeContentEdit={session:result.value,draft:structuredClone(result.value.draft),previewing:false,rows:{}};this.state.error=null;return;
    }
    const edit=this.state.themeContentEdit;const action=target.dataset.themeContentAction;
    if(!edit||!action)return;
    if(action==='cancel'){this.closeThemeContentEdit();return;}
    if(action==='preview'||action==='save'){
      const invalid=this.themeContentNumbersValid(edit.draft);
      if(invalid){edit.error=invalid;return;}
      const result=action==='preview'?editor?.preview(edit.session.sessionId,edit.draft):await editor?.save(edit.session.sessionId,edit.draft);
      if(this.state.themeContentEdit!==edit)return;
      if(!result){edit.error='主题内容编辑服务不可用。';return;}
      if(!result.ok){edit.error=result.message;this.requestRefresh();return;}
      if(action==='preview'){
        edit.previewing=true;edit.error=undefined;
        const group=edit.session.target.kind==='color-group'?edit.draft as import('../../data-services/contracts/color').ColorGroupDef:undefined;
        const raw=group?{colorGroupId:group.id}:edit.draft as import('../../engine/types/theme').ThemeDef;
        this.ctrl.activeEditorTheme()?.previewDefinition(raw,group);

        this.ctrl.refreshTheme();return;
      }
      this.ctrl.activeEditorTheme()?.previewDefinition();
      this.state.themeContentEdit=undefined;this.state.notice='主题定义已保存到所选编辑态数据包。';this.ctrl.refreshTheme();this.requestRefresh();return;
    }
    const path=this.parsePropertyPath(target.dataset.themeContentPath);if(!path)return;
    const current=valueAt(edit.draft,path);
    if(action==='add-key'){
      const name=target.parentElement?.querySelector<HTMLInputElement>('[data-theme-content-key]')?.value.trim()??'';
      if(!name||['__proto__','constructor','prototype'].includes(name)||(current&&typeof current==='object'&&Object.prototype.hasOwnProperty.call(current,name))){edit.error='请输入未重复的合法键名。';return;}
      writeThemeContentValue(edit.draft,[...path,name],'');edit.error=undefined;return;
    }
    if(action==='add-slot'||action==='add-palette'||action==='copy-slot'){
      const theme=edit.draft as import('../../engine/types/theme').ThemeDef;
      const currentEntries=theme.paletteV2?.entries??[];
      if(currentEntries.length>=6){edit.error='色板最多六色。';return;}
      const index=Number(target.dataset.themeContentIndex);
      const slot=action==='copy-slot'&&currentEntries[index]?copyPaletteSlot(currentEntries[index]):createPaletteSlot('#ffffff',action==='add-slot'?'accent':undefined);
      theme.paletteV2={version:2,entries:[...currentEntries,slot]};edit.error=undefined;return;
    }
    if(action==='add-layer'){
      if(!Array.isArray(current))writeThemeContentValue(edit.draft,path,[]);
      const layers=valueAt(edit.draft,path) as unknown[];layers.push({id:`theme-layer-${crypto.randomUUID().replace(/-/g,'')}`,kind:'solid',value:'var(--bg)',...(path[0]==='presentation'?{region:'story'}:{})});edit.error=undefined;return;
    }
    if(action==='add-component'){
      if(!Array.isArray(current))writeThemeContentValue(edit.draft,path,[]);
      (valueAt(edit.draft,path) as unknown[]).push({id:`component-${crypto.randomUUID().replace(/-/g,'')}`,parent:'story',anchor:'center',size:{unit:'auto'}});edit.error=undefined;return;
    }
    const index=Number(target.dataset.themeContentIndex);
    if(action==='remove'&&target.dataset.themeContentIndex===undefined){writeThemeContentValue(edit.draft,path,undefined,true);edit.error=undefined;return;}
    if((action==='remove'||action==='up'||action==='down')&&Array.isArray(current)&&Number.isInteger(index)&&index>=0&&index<current.length){
      const key=JSON.stringify(path);const ids=edit.rows[key]??[];
      if(action==='remove'){current.splice(index,1);ids.splice(index,1);}
      else{const next=index+(action==='up'?-1:1);if(next<0||next>=current.length)return;[current[index],current[next]]=[current[next],current[index]];[ids[index],ids[next]]=[ids[next]!,ids[index]!];}
      edit.rows[key]=ids;edit.error=undefined;
    }
  }
  private editorScrollHost(panel: 'left' | 'center' | 'right'): HTMLElement | null {
    const selector = panel === 'left'
      ? '.story-editor-left .editor-explorer-pane:not([hidden]) .editor-directory-scroll-body'
      : `.story-editor-${panel} .workspace-column__body`;
    if (panel !== 'left' && editorLayout.state.neo) return this.ctrl.root.querySelector<HTMLElement>(selector + ' .neo-story');
    return this.ctrl.root.querySelector<HTMLElement>(selector);
  }

  private editorPanelVisible(panel: typeof editorPanels[number]): boolean {
    const shell = this.ctrl.root.querySelector<HTMLElement>('[data-editor-workspace]');
    return !shell || isEditorWorkspaceSlotVisible(shell, panel);
  }
  private editorScrollPosition(panel: typeof editorPanels[number]): number {
    const remembered = panel === 'left' ? this.explorer.scrollTop('story', this.sidebarScrollKey) : this.documentSession.activeBrowseInstance.state.scroll[panel];
    return (this.editorPanelVisible(panel) ? this.editorScrollHost(panel)?.scrollTop ?? remembered : remembered) ?? 0;
  }
  private setEditorScroll(panel: typeof editorPanels[number], position: number): void {
    if (panel === 'left') this.explorer.setScrollTop('story', this.sidebarScrollKey, position);
    else this.documentSession.activeBrowseInstance.state.scroll[panel] = position;
    const body = this.editorPanelVisible(panel) && this.editorScrollHost(panel);
    if (body) body.scrollTop = position;
  }
  private captureLayoutAnchors(): Partial<Record<typeof editorPanels[number], WorkspaceScrollPosition>> {
    const positions: Partial<Record<typeof editorPanels[number], WorkspaceScrollPosition>> = {};
    for (const panel of editorPanels) {
      const host = this.editorPanelVisible(panel) && this.editorScrollHost(panel);
      if (host) positions[panel] = captureWorkspaceScroll(host);
    }
    return positions;
  }

  private restoreLayoutAnchors(positions: ReturnType<StoryEditorController['captureLayoutAnchors']>,
    panels: readonly typeof editorPanels[number][]): void {
    for (const panel of panels) {
      const host = this.editorPanelVisible(panel) && this.editorScrollHost(panel);
      const position = positions[panel];
      if (host && position) restoreWorkspaceScroll(host, position);
    }
  }

  private captureEditorScroll(): Required<EditorScroll> {
    return { left: this.editorScrollPosition('left'), center: this.editorScrollPosition('center'), right: this.editorScrollPosition('right') };
  }
  private captureInstanceScroll(): StoryInstanceScroll {
    return { center: this.editorScrollPosition('center'), right: this.editorScrollPosition('right') };
  }
  private restoreEditorScroll(scroll: EditorScroll): void {
    for (const panel of editorPanels) {
      if (scroll[panel] !== undefined) this.setEditorScroll(panel, scroll[panel]);
    }
  }

  private previewHost():StoryPreviewHost{
    return {
      state:()=>this.state,historicalState:()=>this.projectionSession.historicalBrowse?.state,registry:()=>this.documentSession.registry,
      isOpen:()=>this.isOpen(),writable:()=>this.ctrl.workbench.authorFileView().canWrite(),finishInput:()=>this.inlineText.finish(),
      workingTarget:()=>this.documentSession.workingTargetSource(),workingEntryExists:()=>this.documentSession.readWorkingTarget()?.kind==='entry',prepareWorking:(copy,target)=>prepareStoryWorkingPreview({documents:this.documentSession,view:()=>this.ctrl.workbench.authorFileView(),runtime:()=>this.ctrl.workbenchContentRuntime,open:()=>this.isOpen(),recordError:()=>this.ctrl.toast.show('引擎已组织此稿，但无法记录可运行版本。','error')},copy,target),
      prototypeSource:draft=>this.documentSession.prototypePackSource(draft),packSource:id=>this.documentSession.packSource(id),
      runningPackId:mod=>this.documentSession.packQuery.getRunningStoryPackId?.(mod),
      startPrototype:(patch,target,source)=>source?this.ctrl.commands.createStoryAuthoringPreview(patch,target,source):this.ctrl.commands.createStoryAuthoringPreview(patch,target),
      closeEditorSurfaces:()=>{this.closeEditorDialog();this.closeSelectionNavi();this.requiredFlagDropdown.close();this.nodeMenu.close();},
      captureScroll:()=>this.captureEditorScroll(),
      restoreReturn:scroll=>{
        for(const panel of ['left','center','right'] as const)this.setEditorScroll(panel,scroll[panel]);
        const controls=[...this.ctrl.root.querySelectorAll<HTMLElement>('[data-authoring-action="preview"]:not([disabled])')];
        (controls.find(control=>control.dataset.editorKey===scroll.launchKey)??controls[0])?.focus({preventScroll:true});
      },
      refresh:()=>this.requestRefresh(),
    };
  }
  private closeAuthoringPreview():void{this.previewSession.close();}
  executeRibbonCommand(action:'preview'|'close-preview'|'restart-preview'|'check',target:HTMLElement):void{
    if(!this.isOpen())return;
    if(action==='restart-preview'){
      if(this.state.preview){this.previewSession.restart();this.requestRefresh();}
      return;
    }
    if(action==='check'){
      if(!this.state.preview)this.authoringFields.authoringClick(target);
      this.requestRefresh();
      return;
    }
    this.previewSession.execute(action,target);
  }
  private editStoryProperty(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
    const draft=currentDraft(this.state); const node=currentNode(this.state); const path=this.parsePropertyPath(target.dataset.storyPropertyPath);
    this.editStoryPropertyInDraft(target, draft, node, path);
  }
  private editStoryPropertyInDraft(target:HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement,draft:StoryDraft|undefined,node:StoryDraftNode|undefined,path?:PropertyPath|null):void {
    editStoryPropertyInDraft(target,draft,node,path);
  }
  private editWorkingTravelInput(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, eventType: string): boolean {
    const node = this.selectedWorkingNode(target);
    const path = this.parsePropertyPath(target.dataset.storyPropertyPath);
    if (!node || !path || !['transfer', 'moveToArea', 'moveToCharaspace'].includes(node.type)) return false;
    const property = JSON.stringify(path);
    if (property !== '["requiresFlag"]' && !(node.type === 'transfer' && ['["transfer","mode"]', '["transfer","storyId"]'].includes(property))
      && !(node.type === 'moveToArea' && property === '["areaId"]') && !(node.type === 'moveToCharaspace' && property === '["characterId"]')) return false;
    if (target instanceof HTMLSelectElement && (eventType !== 'change' || target.selectedOptions[0]?.disabled)) return true;
    return this.mutateWorkingNode((draft, fresh) => {
      this.editStoryPropertyInDraft(target, draft, fresh, path);
      return true;
    }, fresh => fresh.type === node.type) !== undefined;
  }
  private editWorkingInspectorInput(target:HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement,eventType:string):boolean {
    return this.propertyInspector.editWorkingInspectorInput(target,eventType);
  }
  private removeReadonlyProperty(element:HTMLElement):void{this.propertyInspector.removeReadonlyProperty(element);}
  private propertyAction(element:HTMLElement):void{this.propertyInspector.propertyAction(element);}
  /** Select the failing node and remember the field; `refresh` focuses it once the patched DOM exists. */
  private locateIssue(draft: NonNullable<ReturnType<typeof currentDraft>>, issuePath: string): void {
    const parsed=splitIssuePath(issuePath);
    if(!parsed)return;
    const node=draft.document.nodes[parsed.index]; if(!node)return;
    this.documentSession.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.documentSession.pendingInspectorScroll = undefined;
    this.state.selectedNodeId=node.id;
    if(parsed.path[0]==='appearance') this.state.nodeDesignerTab='appearance';
    else if(parsed.path[0]==='performance') this.state.nodeDesignerTab='performance';
    else if(node.type==='talklet'||node.type==='click') this.state.nodeDesignerTab='basic';
    this.pendingFocus=parsed.path.length?JSON.stringify(parsed.path):null;
  }
  private closeSelectionNavi(): void {
    this.linkedStoryInput?.close();
    const close = this.closeAuthorNavi;
    this.closeAuthorNavi = undefined;
    close?.();
    if (this.selectionNaviOpen) this.ctrl.modal.close();
  }
  private prepareReferenceControls(root: ParentNode): void {
    const readOnly = !this.documentSession.authorViewWritable;
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.projectionSession.authoringProjectIndex };
    const stories = storyReferenceDocuments(ctx, this.state);
    const entries = storyEntries(this.state, ctx.game.registry.storyEntries);
    const linked = root.querySelector('[data-linked-story-attachment]') ? this.readSelectedStoryReference(this.projectionSession.authoringProjectIndex) : undefined;
    prepareReferenceNavi(root, target => this.documentSession.hasTarget(target), {
      ctx, resolve: target => resolveStoryIdentity(target, stories, entries),
      linkedStoryDraft: this.linkedStoryInput?.current() ? this.linkedStoryInput.input : undefined,
      linkedStoryLabel: linked?.status === 'ready' ? linked.title : undefined,
      readOnly,
    });
    if (linked) prepareLinkedStoryAttachment(root, ctx, linked);
  }

  private readSelectedStoryReference(index: StoryDocumentProjection['authoringProjectIndex']): SelectedStoryReference {
    const working = this.documentSession.readWorkingTarget();
    if (working?.kind !== 'entry') return { status: 'pending', id: '' };
    const declaration = this.documentSession.authorFileView?.declaration;
    const historical = declaration?.mode !== 'current' && declaration;
    const value = historical ? declaration.value as { storyId?: unknown } | undefined : working.row.value;
    const raw = value?.storyId;
    const id = typeof raw === 'string' ? raw : '';
    if (!id) return { status: 'empty', id };
    if ((!historical && working.hasPending('storyId')) || !cachedWorkingProject(working.copy)) return { status: 'pending', id };
    const analysis = this.state.authorRelations;
    if (analysis) {
      const resolved = analysis.resolve({ kind: 'story', id }, working.copy.recordId);
      const recordId = resolved.target?.recordId;
      const definition = resolved.definition;
      if (!recordId || !definition || !('name' in definition)) return {
        status: resolved.issue === 'loading' ? 'pending' : resolved.issue ?? 'missing', id,
      };
      return { status: 'ready', id, recordId, title: definition.name, gradient: definition.cardGradient,
        token: JSON.stringify([this.documentSession.activeBrowseInstance.id, this.documentSession.authorFileView?.generation,
          working.copy.recordId, working.row.id, id, recordId]) };
    }
    const rows = this.entryActions.linkedStoryRows(working.copy.recordId, index, id) ?? [];
    const resolved = resolveReference(referenceFields.linkedStory, id, rows, Boolean(historical));
    const story = resolved.target;
    if (!story) return { status: resolved.status === 'ready' ? 'missing' : resolved.status, id };
    const copy = working.copies.get(story.source);
    if (story.path && (!copy || !cachedWorkingProject(copy))) return { status: 'pending', id };
    const token = JSON.stringify([this.documentSession.activeBrowseInstance.id, working.copy.recordId, working.row.id, working.path,
      working.copy.revision, id, story.source, story.path, story.occurrence, copy?.revision, this.documentSession.packQuery.getRunningPackRevision?.()]);
    return { status: 'ready', id, recordId: story.source, title: story.label,
      gradient: story.storySearch?.definition?.cardGradient, token };
  }

  private openSelectedStoryAttachment(button: HTMLButtonElement): void {
    const selection = this.readSelectedStoryReference(this.ctrl.authoringProjectIndex());
    if (selection.status !== 'ready' || selection.token !== button.dataset.linkedStoryTarget) {
      this.ctrl.toast.show('关联剧情已变化，请核对当前卡片后重试。', 'error');
      this.requestRefresh();
      return;
    }
    const target = { kind: 'story' as const, id: selection.id };
    const source = storyExplorerSourceValue({ kind:'pack', packId:selection.recordId });
    if (!this.advanced && this.state.sourceSelection === source && this.documentSession.hasTarget(target)) this.documentSession.browseTarget(target);
    else if (!(this.advanced ? this.ctrl.openAuthorDeclaration(selection.recordId, 'stories', selection.id)
      : this.openFromExplorer(target, source))) {
      this.ctrl.toast.show('当前无法打开已关联的剧情来源。', 'error');
    }
    this.requestRefresh();
  }

  private referenceNaviLive(field: ReferenceField): () => boolean {
    const canWrite = this.documentSession.authorViewGuard();
    const source = this.documentSession.workingTargetSource()?.copy;
    const index = this.ctrl.authoringProjectIndex();
    const target = this.state.target, nodeId = this.state.selectedNodeId;
    return () => canWrite() && Boolean(target) && this.isOpen() && source === this.documentSession.workingTargetSource()?.copy
      && index === this.ctrl.authoringProjectIndex() && field.isConnected && !field.disabled
      && !(field instanceof HTMLInputElement && field.readOnly)
      && (!this.writeBlocked || Boolean(this.selectedWorkingNode(field))
        || field.dataset.editorField?.startsWith('story-context-') && Boolean(this.editableWorkingStartContext())
        || (field.hasAttribute('data-working-entry-field') || field.dataset.valueScope === '$working-entry') && this.documentSession.readWorkingTarget()?.kind === 'entry')
      && this.state.target?.kind === target?.kind && this.state.target?.id === target?.id && this.state.selectedNodeId === nodeId;
  }

  private openContentNavi(field: ReferenceField, anchor: HTMLButtonElement): void {
    const live = this.referenceNaviLive(field);
    if (!live()) return;
    const query = this.linkedStoryInput?.field === field ? this.linkedStoryInput.input.value : '';
    this.requiredFlagDropdown.close();
    this.closeSelectionNavi();
    const kind = field.dataset.storyReference;
    if (kind === 'story' && field.dataset.workingEntryField === 'storyId') {
      this.openWorkingEntryStoryNavi(field, anchor, live, query);
      return;
    }
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.projectionSession.authoringProjectIndex };
    this.selectionNaviOpen = true;
    const fieldChoices = new Set(referenceChoices(field).filter(row => !row.disabled).map(row => row.value));
    const storyRows = kind === 'story' ? storyEntryReferenceRows(ctx, this.state, kind, [])
      : kind === 'entry' || kind === 'activeEntry' || kind === 'passiveEntry'
        ? storyEntryReferenceRows(ctx, this.state, kind, []).filter(row => fieldChoices.has(row.value)) : undefined;
    openReferenceNavi(this.ctrl.modal, ctx, field, {
      storyRows, directory:this.projectionSession.naviDirectory(ctx),scope:this.state.target?.recordId,
      close: () => {
        this.selectionNaviOpen = false;
        if (live() && !this.ctrl.workbench.transitionInProgress) {
          (anchor.isConnected && !anchor.disabled ? anchor : field).focus({ preventScroll: true });
        }
      },
      select: value => {
        if (!live()) { this.ctrl.modal.close(); return; }
        const fitsField = referenceChoices(field).some(row => row.value === value && !row.disabled);
        if (!fitsField && !(kind === 'story' && field instanceof HTMLInputElement && this.documentSession.storyKey(value))) return;
        this.ctrl.modal.close(); field.value = value;
        field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
      },
      navigate: source => {
        if (!live()) { this.ctrl.modal.close(); return; }
        this.ctrl.modal.close(); this.documentSession.browseTarget(source); this.requestRefresh();
      },
    });
  }
  private captureLinkedStoryNavi(field: ReferenceField, live: () => boolean) {
    const viewCurrent = this.ctrl.captureActiveWorkbenchView();
    const index = this.ctrl.authoringProjectIndex();
    const origin = this.documentSession.readWorkingTarget();
    if (origin?.kind !== 'entry') return;
    const currentValue = field.value;
    const rows = this.entryActions.linkedStoryRows(origin.copy.recordId, index) ?? [];
    const sourceCopies = new Map(rows.filter(row => row.inScope).map(row => [row.source, origin.copies.get(row.source)]));
    const current = () => {
      const working = this.documentSession.readWorkingTarget();
      if (live() && viewCurrent() && !this.state.storageBlocked && working?.kind === 'entry'
        && working.copy === origin.copy && working.path === origin.path && working.row.id === origin.row.id
        && field.value === currentValue && this.ctrl.authoringProjectIndex() === index) return working;
    };
    const select = (candidate: NaviRow) => {
      const working = current();
      if (!working || working.copies.get(candidate.source) !== sourceCopies.get(candidate.source)) {
        return '来源或编辑位置已变化，请关闭后重新选择。';
      }
      try {
        this.entryActions.writeWorkingEntryStory(working, candidate.value, candidate);
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    return { rows, sourceCopies, current, select };
  }

  private updateLinkedStoryInput(input: HTMLInputElement): void {
    if (this.linkedStoryInput?.input === input) { this.linkedStoryInput.update(); return; }
    const field = input.closest('[data-reference-control]')?.querySelector<ReferenceField>('[data-working-entry-field="storyId"]');
    if (!field) return;
    const live = this.referenceNaviLive(field);
    if (!live()) { input.value = input.defaultValue; return; }
    const snapshot = this.captureLinkedStoryNavi(field, live);
    if (!snapshot) { input.value = input.defaultValue; return; }
    this.requiredFlagDropdown.close();
    this.closeSelectionNavi();
    const combo = openLinkedStoryCombobox(input, snapshot.rows, snapshot.select, () => {
      if (this.linkedStoryInput?.input === input) this.linkedStoryInput = undefined;
    });
    this.linkedStoryInput = { ...combo, field, current: () => Boolean(snapshot.current()) };
  }

  private openWorkingEntryStoryNavi(field: ReferenceField, anchor: HTMLButtonElement, live: () => boolean, query: string): void {
    const snapshot = this.captureLinkedStoryNavi(field, live);
    if (!snapshot) return;
    const { rows, sourceCopies, select } = snapshot;
    const runtime = createUIContext(this.ctrl.game);
    const projections: StoryExplorerProjection[] = [{
      source: { kind: 'runtime' }, drafts: [], sourceOptions: [], runtimeScope: 'linked-story:runtime', available: true,
    }];
    for (const record of new Set(rows.filter(row => row.inScope && row.path).map(row => row.source))) {
      const copy = sourceCopies.get(record);
      const pack = this.documentSession.packSource(record);
      const project = copy && cachedWorkingProject(copy);
      if (pack && project) projections.push({
        source: { kind: 'pack', packId: record }, drafts: [], sourceOptions: [], runtimeScope: '', available: true,
        sourceRegistry: storyPackCatalog([storyDatapackFromProject(project, pack.modName)]),
      });
    }
    const directory = projections.flatMap(projection => {
      const registry = projection.sourceRegistry ?? runtime.game.registry;
      const authorPack = projection.source.kind === 'pack' ? projection.source.packId : undefined;
      return buildStoryExplorerNodes(runtime, projection, sidebarInitIds(runtime, projection), registry.storyDirectories, 'stories')
        .positions.map(node => {
          if (node.resource?.kind !== 'story') return node;
          const owner = registry.storyDirectoryContentOwner(node.resource.id, 'story');
          const record = authorPack ?? (owner && this.documentSession.packQuery.getRunningStoryPackId?.(owner));
          // Runtime directory positions aren't evidence for an author's current file placement.
          return { ...node, sourceKey: record && (authorPack || !sourceCopies.get(record)) ? record : undefined };
        });
    });
    const close = openLinkedStoryNavi(runtime, anchor, rows, directory, {
      query, select,
      close: () => {
        if (this.closeAuthorNavi !== close) return;
        this.closeAuthorNavi = undefined;
        if (anchor.isConnected && live()) anchor.focus({ preventScroll: true });
      },
    });
    this.closeAuthorNavi = close;
  }

  private openFlagNavi(input:HTMLInputElement,includeInternal:boolean):void{this.flagInspector.openNavi(input,includeInternal);}
  private confirmFlagImport(key:string):void{this.flagInspector.confirmImport(key);}

  private reviewRecoveryDraft(): void {
    if (this.ctrl.legacyAuthoringRetired) return;
    const draft = suspendedStoryDraft(this.state) ?? currentAuthoringDraft(this.state);
    if (!draft || !this.state.sourceSelection?.startsWith('draft:')) return;
    const snapshot = structuredClone(draft);
    const source = snapshot.packSource;
    const runtime = this.ctrl.workbenchContentRuntime;
    openLegacyDraftReview({modal:this.authorFiles.modal}, snapshot, source?.digest && runtime ? async () => {
      const packId = source.packRecordId;
      if (!this.documentSession.packSource(packId)) throw new Error('请先载入历史来源包。');
      const copy = runtime.workingCopies.get(packId);
      if (!copy) throw new Error('请先为历史来源包建立工作副本。');
      const catalog = this.documentSession.storyPackEntries().find(entry => (entry.packRecordId ?? entry.id) === packId);
      const record = this.documentSession.packQuery.getPackRecord?.(packId);
      if (!record || record.editingMode !== 'editing' || catalog?.contentDigest !== source.digest) {
        throw new Error('找不到与历史草稿相同的来源版本，请保留原文并人工比对。');
      }
      if (Object.keys(snapshot.structuredInputs ?? {}).length || Object.keys(snapshot.editorState?.rawInputs ?? {}).length
        || Object.keys(snapshot.localFlagInputs ?? {}).length) throw new Error('草稿仍有需要人工比对的字段原文。');
      const target: StoryEditorTarget = snapshot.entryOnly ? { kind: 'entry', id: snapshot.entryOnly } : { kind: 'story', id: snapshot.document.id };
      const compiled = compileStoryAuthoring({ ...this.state, target, prototypeDocument: undefined,
        suspendedDraftId: undefined, drafts: [snapshot] }, item => item === snapshot);
      if (!compiled.ok) throw new Error(compiled.message);
      const rows = STORY_AUTHORING_TABLES.flatMap(table => {
        const changes = new Map<string, WorkingDefinition | undefined>();
        for (const id of compiled.patch.removed?.[table] ?? []) changes.set(id, undefined);
        for (const value of compiled.patch[table]) changes.set(value.id, { ...value });
        return [...changes].map(([id, value]) => {
          const original = record.datapack[table]?.find(row => row.id === id);
          if (!original && !id.startsWith(`${record.manifest.modName}:`)) throw new Error(`请在所属包中比对 ${id}。`);
          return { table, id, value, original };
        });
      });
      if (!rows.length) throw new Error('未发现可导入的定义，请人工比对原文。');
      const next = restoreWorkingDefinitions(runtime.workingCopies, copy, rows);
      await runtime.workingCopies.flush(next);
      return next === copy ? '工作副本已有这些内容。' : `已保存到工作副本 r${next.revision}，返回游戏时应用。`;
    } : undefined);
  }

  private copyRecovery(trigger: HTMLElement): void {
    const draft = currentAuthoringDraft(this.state);
    if (!draft || this.state.storageBlocked || !this.state.sourceSelection?.startsWith('draft:')) return;
    const packs = storyEditingMods(this.ctrl.game);
    const e = this.editorContext().escapeHtml;
    this.closeEditorDialog();
    this.editorDialog = openStoryEditorDialog(this.ctrl.modal, {
      title: '另存正文', panelClass: 'story-editor-identity',
      body: `<p>复制正文到新的 Story。原草稿和关联入口会保留在原来源。</p>
        <label class="editor-author-property">目标编辑态包<select data-recovery-pack>${packs.map(pack =>
          `<option value="${e(pack.packRecordId ?? pack.id)}">${e(pack.name)} · ${e(pack.version)}</option>`).join('')}</select></label>
        <label class="editor-author-property">新 Story ID<input data-recovery-story-id placeholder="mod:story:name"></label>
        <p class="editor-author-error" data-recovery-error role="status"></p>`,
      footer: `<button type="button" class="modal-cancel" data-modal-action="cancel">取消</button><button type="button" class="mini-action" data-modal-action="copy-recovery"${packs.length ? '' : ' disabled'}>核对并建立副本</button>`,
      onClose: () => { this.editorDialog = undefined; },
      onAction: action => {
        if (action === 'cancel') { this.closeEditorDialog(); return; }
        if (action !== 'copy-recovery' || currentAuthoringDraft(this.state) !== draft) return;
        const panel = this.editorDialog;
        const packId = panel?.querySelector<HTMLSelectElement>('[data-recovery-pack]')?.value ?? '';
        const id = panel?.querySelector<HTMLInputElement>('[data-recovery-story-id]')?.value.trim() ?? '';
        try {
          const { record } = storyEditingMod(this.ctrl.game, packId);
          if (!id.startsWith(`${record.manifest.modName}:story:`)) throw new Error('新 Story ID 必须使用所选包的 Mod ID。');
          const candidate = createStoryEditorState();
          const used = new Set([...knownModStoryIds(this.ctrl.game, record.manifest.modName), ...this.state.drafts.map(item => item.document.id),
            ...(this.state.parkedDrafts ?? []).map(item => item.document.id)]);
          if (!copyStoryIdentity(candidate, draft, id, used)) throw new Error('请填写尚未使用的完整 Story ID。');
          const copy = currentDraft(candidate)!;
          const projected = storyDefinitionFromDraft(copy);
          if (!projected.ok) throw new Error(projected.message);
          const checked = this.ctrl.commands.validateStoryAuthoring({ ...emptyStoryAuthoring(), stories: [projected.story] }, packId);
          if (!checked.ok) throw new Error(checked.message);
          if (!this.save(false, false)) throw new Error(this.state.error ?? '无法保留原草稿。');
          this.documentSession.selectSource(`pack:${packId}`);
          copy.targetPackId = packId; copy.packSource = this.documentSession.packSource(packId);
          this.state.drafts.push(copy);
          this.documentSession.browseTarget({ kind: 'story', id });
          this.requestRefresh();
        } catch (error) {
          const message = panel?.querySelector('[data-recovery-error]');
          if (message) message.textContent = error instanceof Error ? error.message : String(error);
        }
      },
    }, trigger);
  }

  private openCardGradient(trigger: HTMLElement): void {
    const target = this.state.target;
    if (target && this.documentSession.workingTargetSource()) {
      const working = this.documentSession.readWorkingTarget();
      if (!working || working.kind !== target.kind || this.state.storageBlocked || !this.documentSession.authorViewWritable || working.hasPending('cardGradient')) return;
      const { copy, row, path, copies } = working;
      const original = isStoryCardGradient(row.value.cardGradient) ? row.value.cardGradient : undefined;
      const current = this.documentSession.authorViewGuard();
      const entryType = target.kind === 'entry' ? (row.table === 'activeStories' ? 'active' : 'passive') : undefined;
      this.closeEditorDialog();
      this.editorDialog = openStoryCardGradientDialog(this.ctrl.modal, this.editorContext(), trigger, target,
        trigger.querySelector('strong')?.textContent ?? target.id, original, entryType, gradient => {
          if (current() && trigger.isConnected) trigger.setAttribute('style', storyCardStyle(target.kind, target.id, gradient));
        }, gradient => {
          const live = this.documentSession.readWorkingTarget();
          if (!current() || !this.isOpen() || this.state.storageBlocked || live?.copy !== copy || live.path !== path
            || live.kind !== target.kind || live.row.table !== row.table || live.row.id !== row.id || live.hasPending('cardGradient')) return false;
          if (gradient?.start === original?.start && gradient?.end === original?.end) return true;
          try {
            const next = this.documentSession.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [{
              kind: 'field', path, table: row.table, id: row.id, pointer: row.pointer, field: 'cardGradient',
              raw: JSON.stringify(gradient ?? null), unset: !gradient, expected: { original: JSON.stringify(row.value.cardGradient) },
            }]);
            void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
            this.requestRefresh();
            return true;
          } catch { return false; }
        }, () => { this.editorDialog = undefined; });
      return;
    }
    const draft = currentAuthoringDraft(this.state);
    if (!target || !draft || this.writeBlocked || this.state.readOnlyReason) return;
    const { kind, id } = target;
    const entry = kind === 'entry' ? storyEntries(this.state, this.documentSession.registry.storyEntries).get(id) : undefined;
    if (kind === 'entry' && !entry) return;
    const original = kind === 'story' ? draft.document.cardGradient : entry?.cardGradient;
    const name = trigger.querySelector('strong')?.textContent ?? id;
    const scope = kind === 'story' ? '$document' : '$authoring';
    this.closeEditorDialog();
    this.editorDialog = openStoryCardGradientDialog(this.ctrl.modal, this.editorContext(), trigger, target, name, original, storyEntryType(entry), gradient => {
      const style = storyCardStyle(kind, id, gradient);
      for (const card of this.ctrl.root.querySelectorAll<HTMLElement>('[data-story-target-kind][data-story-target-id]')) {
        if (card.dataset.storyTargetKind === kind && card.dataset.storyTargetId === id) card.setAttribute('style', style);
      }
    }, gradient => {
      if (!this.isOpen() || this.state.target?.kind !== kind || this.state.target.id !== id
        || currentAuthoringDraft(this.state) !== draft || this.writeBlocked || this.state.readOnlyReason) return false;
      if (gradient?.start === original?.start && gradient?.end === original?.end) return true;
      let path: ValuePath = ['cardGradient'];
      if (kind === 'entry') {
        const table = entry?.activation.kind === 'active' ? 'activeStories' : 'passiveStories';
        const index = draft.authoring?.[table].findIndex(row => row.id === id) ?? -1;
        if (index === -1) return false;
        path = [table, index, 'cardGradient'];
      }
      if (!writeStructuredValue(draft, scope, path, gradient, gradient === undefined)) return false;
      if (editorLayout.state.neo) this.documentSession.persist();
      this.requestRefresh();
      return true;
    }, () => { this.editorDialog = undefined; });
  }

  private closeEditorDialog(): void {
    if (this.editorDialog?.isConnected) this.ctrl.modal.close();
    this.editorDialog = undefined;
  }

  private editChoiceCondition(trigger:HTMLButtonElement):void{
    const identity=(working:ReturnType<StoryDocumentSession['readWorkingTarget']>)=>working?{recordId:working.copy.recordId,path:working.path,rowId:working.row.id,revision:working.copy.revision}:undefined;
    const panel=editChoiceCondition({
      state:this.state,modal:this.ctrl.modal,context:()=>({...this.editorContext(),authoringProjectIndex:this.projectionSession.authoringProjectIndex}),
      directory:ctx=>this.projectionSession.naviDirectory(ctx),browseReference:(kind,row)=>this.browseConditionReference(kind,row),
      writeBlocked:()=>this.writeBlocked,canWrite:()=>this.documentSession.authorViewWritable&&!this.state.storageBlocked,isOpen:()=>this.isOpen(),
      selection:element=>{
        const working=this.documentSession.readWorkingTarget();
        const neoNode=element.closest<HTMLElement>('[data-neo-fields]')?.dataset.neoFields;
        const nodes=working?.row.value.nodes;
        const matches=element.hasAttribute('data-neo-choice-condition')&&neoNode===this.state.selectedNodeId&&working?.kind==='story'&&!working.hasPending('nodes')&&Array.isArray(nodes)
          ? nodes.filter((node):node is StoryDraftNode=>valueAt(node,['id'])===neoNode):[];
        return {working:identity(working),fileNode:matches.length===1?matches[0]:this.selectedWorkingNode(element,working)};
      },
      currentWorking:()=>identity(this.documentSession.readWorkingTarget()),
      mutateWorkingNode:(mutate,accepts,options)=>this.mutateWorkingNode(mutate,accepts,options),
      refresh:()=>this.requestRefresh(),beforeRemove:element=>this.ctrl.popovers.dismissBeforeRootMutation(element),
      onClose:()=>{this.editorDialog=undefined;},
    },trigger);
    if(panel)this.editorDialog=panel;
  }

  private action(action: string, trigger?: HTMLElement): void {
    if (!this.documentSession.authorViewWritable) return;
    if (action === 'history-back' || action === 'history-forward') { this.documentSession.browseHistory(action === 'history-back' ? -1 : 1); return; }
    if (action === 'toggle-prototype') { this.togglePrototype(); return; }
    if (action === 'open-story-materials') {
      const runtime = this.ctrl.workbenchContentRuntime;
      const working = this.documentSession.readWorkingTarget();
      if (!runtime || working?.kind !== 'story' || !runtime.workingCopies.isAuthorView(working.copy.recordId)) return;
      const id = working.copy.recordId;
      const revision = this.documentSession.packQuery.getRunningPackRevision?.();
      openPackWorkingFile(this.authorFiles, runtime, id, working.path, () => this.isOpen()
        && this.state.target?.id === working.id && runtimePackAvailable(this.documentSession.packQuery, id, revision));
      return;
    }
    if (action === 'remove-working-story') { this.identityActions.reviewWorkingStoryFile(false, trigger); return; }
    if (action === 'reset-draft') { this.confirmResetDraft(); return; }
    if (action === 'add-working-talklet' || action === 'add-working-click') {
      this.insertWorkingDialogue(action === 'add-working-talklet' ? 'talklet' : 'click');
      return;
    }
    const workingAction = action.slice('add-working-'.length);
    if (action.startsWith('add-working-') && (workingAction === 'operation' || workingAction === 'transfer'
      || workingAction === 'moveToArea' || workingAction === 'moveToCharaspace')) {
      this.insertWorkingAction(workingAction);
      return;
    }
    if ((action === 'up' || action === 'down' || action === 'delete-node') && this.editWorkingNodeOrder(action)) return;
    if (this.writeBlocked && !['info', 'new', 'save', 'rename-id'].includes(action)) return;
    if (action === 'save-to-runtime') { this.saveToRuntime(); return; }
    if (['new', 'delete-node', 'up', 'down', 'send', 'click', 'operation', 'transfer', 'moveToArea', 'moveToCharaspace'].includes(action)) this.state.notice = null;
    if (action === 'new') {
      this.identityActions.createStoryInMod();
    } else if (action === 'rename-id') this.identityActions.changeStoryId(trigger);
    else if (action === 'save') {
      if (this.documentSession.workingTargetSource()) void this.saveWorkingDocument();
      else if (this.ctrl.legacyAuthoringRetired) this.state.error = '请打开声明所属的工作文件后再保存。';
      else this.save(true, false);
    }
    else if (action === 'choose-sender') {
      if (this.advanced) this.revealWorkspaceLeft();
      this.explorerState.auxiliaryTool = 'senders';
    }
    else if (action === 'info' || action === 'rename') {
      this.closeThemeContentEdit();
      this.documentSession.rememberInspectorScroll();
      this.state.selectedNodeId = null;
      this.state.inspectorView = 'story';
      this.focusName = action === 'rename';
      if (action === 'rename') {
        this.state.storyInspectorTab = 'overview';
        if (this.advanced) {
          this.setWorkspaceView('three');
        }
      }
      this.documentSession.restoreInspectorScroll();
    }
    else if (action === 'delete-node') deleteNode(this.state);
    else if (action === 'up' || action === 'down') moveNode(this.state, action === 'up' ? -1 : 1);
    else if (action === 'send' || action === 'click' || action === 'operation' || action === 'transfer' || action === 'moveToArea' || action === 'moveToCharaspace') {
      const added = appendNode(this.state, action === 'send' ? 'text' : action, this.currentSenders());
      if (added) { this.state.inspectorView = 'node'; this.revealNodeId = added.id; }
    } else if (action === 'delete-draft') this.confirmDelete();
  }

  private get draftWithPrototype(): StoryDraft | undefined {
    const state = this.state;
    const draft = suspendedStoryDraft(state) ?? currentAuthoringDraft(state);
    return draft && (draft.dirty || draft.persisted) && draft.sourceId && this.documentSession.registry.stories.has(draft.sourceId) ? draft : undefined;
  }

  private reopenPrototypeTarget(target: StoryEditorTarget, storyId: string, prototypeRegistry?: typeof this.documentSession.registry): void {
    const state = this.state;
    const currentRegistry = state.sourceRegistry;
    if (prototypeRegistry) state.sourceRegistry = prototypeRegistry;
    try {
      const next = target.kind === 'entry' && this.documentSession.hasTarget(target) ? target : { kind: 'story' as const, id: storyId };
      if (this.documentSession.hasTarget(next)) this.documentSession.selectBrowseTarget(next);
    } finally { state.sourceRegistry = currentRegistry; }
    this.requestRefresh();
  }

  private togglePrototype(): void {
    const state = this.state;
    const draft = suspendedStoryDraft(state) ?? this.draftWithPrototype;
    const target = state.target;
    if (!draft?.sourceId || !target || !this.save(false, false)) return;
    const suspend = !state.suspendedDraftId;
    state.error = null;
    state.target = null;
    state.suspendedDraftId = suspend ? draft.draftId : undefined;
    state.prototypeDocument = undefined;
    this.documentSession.syncSource(true);
    if (suspend && !this.documentSession.registry.stories.has(draft.sourceId)) {
      state.suspendedDraftId = undefined;
      this.documentSession.syncSource(true);
      this.reopenPrototypeTarget(target, draft.document.id);
      state.error = '当前来源无法读取原型，草稿仍保留。';
      return;
    }
    if (!suspend && !state.drafts.includes(draft)) {
      state.sourceSelection = `draft:${draft.draftId}`;
      this.documentSession.syncSource(true);
    }
    this.reopenPrototypeTarget(target, suspend ? draft.sourceId : draft.document.id);
  }

  private confirmResetDraft(): void {
    const draft = this.draftWithPrototype;
    const target = this.state.target;
    if (!draft?.sourceId || !target || this.state.storageBlocked) return;
    this.ctrl.modal.open({ appearance: 'editor', title: '从原型重置草稿', body: '<p>丢弃这份本地草稿及其关联 Entry 修改，重新读取原型吗？</p>',
      footer: '<button class="modal-close">取消</button><button class="mini-action mini-action--danger" data-modal-action="reset-story-draft">重置草稿</button>',
      onAction: action => {
        if (action !== 'reset-story-draft' || this.draftWithPrototype !== draft) return;
        const state = this.state;
        const prototypeSource = this.documentSession.prototypePackSource(draft);
        const prototypeRegistry = prototypeSource ? this.documentSession.readScopedSource(prototypeSource)?.sourceRegistry : this.documentSession.registry;
        if (!prototypeRegistry?.stories.has(draft.sourceId!)) {
          state.error = '当前来源无法读取原型，草稿仍保留。';
          this.ctrl.modal.close();
          this.requestRefresh();
          return;
        }
        const sourceSelection = state.sourceSelection?.startsWith('draft:')
          ? (draft.packSource && this.documentSession.packSource(draft.packSource.packRecordId) ? `pack:${draft.packSource.packRecordId}` : undefined)
          : state.sourceSelection;
        const candidate = { ...state, sourceSelection, target: null, suspendedDraftId: undefined, prototypeDocument: undefined,
          drafts: state.drafts.filter(item => item !== draft), parkedDrafts: state.parkedDrafts?.filter(item => item !== draft) };
        if (this.documentSession.persist(candidate, true)) {
          Object.assign(state, candidate);
          state.targetPackId = undefined;
          delete state.composers[draft.draftId];
          this.documentSession.syncSource(true);
          for (const record of this.browseInstances.snapshot().instances) {
            if (record.providerKey !== storyWorkType || record.id === this.browseInstances.activeId) continue;
            const { document, snapshot } = (record as StoryBrowseInstance).state;
            if (document?.draftId !== draft.draftId) continue;
            const source = snapshot.sourceSelection?.startsWith('draft:') ? sourceSelection : snapshot.sourceSelection;
            const owner = this.documentSession.registry.storyDirectoryContentOwner(document.target.id, document.target.kind);
            const packId = source?.startsWith('pack:') ? source.slice(5) : owner && runtimePackId(this.documentSession.packQuery, owner);
            snapshot.sourceSelection = source;
            snapshot.suspendedDraftId = undefined;
            document.draftId = undefined;
            document.packId = packId;
            if (document.target.kind === 'story') document.target = { kind: 'story', id: draft.sourceId! };
            this.browseInstances.update(record.id, storyBrowseIdentity(document.target, source ?? '', packId));
          }
          this.reopenPrototypeTarget(target, draft.sourceId!, prototypeRegistry);
          state.notice = '草稿已从原型重置。';
        } else state.error = candidate.error;
        this.ctrl.modal.close();
        this.requestRefresh();
      } });
  }

  private confirmDelete(): void {
    const draft = currentDraft(this.state);
    if (!draft || !draft.persisted && !draft.dirty) return;
    this.ctrl.modal.open({ appearance: 'editor', title: '删除草稿', body: '<p>删除这份本地草稿？已注册的来源 Story 会保留。</p>',
      footer: '<button class="modal-close">取消</button><button class="mini-action mini-action--danger" data-modal-action="delete-story-draft">删除草稿</button>',
      onAction: action => {
        if (action !== 'delete-story-draft' || this.writeBlocked || currentDraft(this.state) !== draft) return;
        const drafts = this.state.drafts;
        this.state.drafts = drafts.filter(item => item !== draft);
        if (!this.documentSession.persist(this.state, true)) { this.state.drafts = drafts; this.ctrl.modal.close(); this.requestRefresh(); return; }
        delete this.state.composers[draft.draftId];
        this.state.target = null;
        this.state.selectedNodeId = null;
        this.state.insertionBeforeNodeId = null;
        if (draft.sourceId) this.documentSession.selectDocument(`source:${draft.sourceId}`);
        this.ctrl.modal.close();
        this.requestRefresh();
      } });
  }
}
