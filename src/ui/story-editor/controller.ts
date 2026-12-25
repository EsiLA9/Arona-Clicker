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
import { AuthorStoryAnalysisSession } from './author-story-analysis-session';
import { StoryFlagInspector } from './flag-inspector';
import { StoryPropertyInspector, parsePropertyPath, acceptsWorkingInspectorProperty, editStoryPropertyInDraft, editChoiceCondition } from './property-inspector';

import { planWorkingNodeOrder, planWorkingNodeMutation } from './working-node-commands';
import { createDirectoryReferenceProjection } from './directory-reference-projection';
import { StoryPreviewSession, type StoryPreviewHost } from './preview-session';

import { bindDirectoryMount } from './directory-mount';
import { copyPaletteSlot, createPaletteSlot } from '../../engine/theme-next/palette-document';
import { referenceFields, resolveReference } from '../workspace/author-reference';

import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import { authorViewSaveLabel, type AuthorViewSaveResult } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';

import { type NaviRow } from '../workspace/author-navi';
import { openLinkedStoryCombobox } from './linked-story-combobox';
import { prepareLinkedStoryAttachment, type SelectedStoryReference } from './linked-story-attachment';
import { openLinkedStoryNavi } from './linked-story-navi';
import { searchStorySubject, storySearchToken, type StorySearchSubject } from '../workspace/story-search';
import type { StoryDef } from '../../data-services/contracts/story';
import { storyDraftContains, storyRecoveryItems } from './recovery-tree';
import { editorRecoveryNodes, type EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import { openPackWorkingFile, openPackWorkingFiles } from '../workspace/pack-working-files';
import type { AuthorFileVersionTarget, AuthorFileView } from '../workspace/author-file-versions';
import { bindAuthorConflictControls } from '../workspace/author-save-conflicts';
import { runtimePackAvailable, runtimePackId } from '../workspace/runtime-pack-source';

import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, STORY_AUTHORING_TABLES, validateStoryAuthoringShape } from '../../data-services/authoring/story-authoring';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../../data-services/authoring/story-definition-projection';
import { storyDirectoryReferences } from '../../data-services/authoring/story-directory-references';
import type { StoryDirectoryDocument } from '../../arona-clicker/contracts/story/story-directory-view';
import { knownModStoryIds, storyEditingMod, storyEditingMods } from './identity';

import { StoryNodeContextMenu } from './node-context-menu';
import { openStoryEditorDialog } from './editor-dialog';
import { openStoryCardGradientDialog } from './card-gradient-dialog';
import { storyCardStyle } from './target-view';
import { isActiveEditingPack, openActiveEditingPackPicker } from '../components/shared/active-editing-pack-picker';
import { openStoryCatalogDialog, type CatalogDialogMemory } from './catalog-dialog';
import { createStoryDirectoryManagement } from './directory-management';
import { createStoryDirectoryManagementState, restoreDirectoryPreview, type StoryDirectoryArchiveTarget, type StoryDirectoryManagementState, type StoryDirectoryResourceRef } from './directory-management-state';
import { createStoryDirectoryBrowseSeed, directoryBrowseStateIsDirty, storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, type StoryDirectoryBrowseState } from './directory-instance';

import { conditionReferenceChoices } from './condition-reference-navi';
import { isWorkingReferenceNamespace, storyReferenceDocuments } from './property-options';
import { resolveStoryIdentity } from '../components/story/story-identity';

import { openReferenceNavi, prepareReferenceNavi, referenceChoices, type ReferenceField } from './reference-navi';
import { hydrateStoryAuthoring, structuredKey, writeStructuredValue, compileStoryAuthoring, copyStoryIdentity } from './authoring-model';

import { storyRelationsForView } from './relations-model';
import { type AuthorStoryAnalysis } from './author-story-analysis';

import { RequiredFlagDropdown, requiredFlagOptions } from './required-flag-dropdown';
import { StoryInlineTextEditor } from './inline-text';

import { currentAuthoringDraft, storyEditorTargetKey, storyEntries, suspendedStoryDraft, type StoryDraft, type StoryEditorState, type StoryEditorTarget } from './model';

import { workingPoolLinks } from './working-pool-editor';

import { storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';

import { storyReferenceOptions } from './property-options';

import { openLegacyDraftReview, workingDefinitionButton } from '../workspace/pack-working-definitions';
import { changeWorkingDefinitions, retainedDefinitionFields, restoreWorkingDefinitions, workingDefinitionFiles, workingEntityFiles, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { StoryDirectoryDef, StoryEntryDirectoryPlacement } from '../../data-services/contracts/story-directory';
import { valueAt, type ValuePath } from './structured-value';
import type { StoryAuthoringPreviewTarget } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { StoryEditorHost } from './host';

import type { UIContext } from '../runtime/context';
import { createUIContext, createNextUIContext } from '../runtime/context';
import { appendNode, composer, createStoryEditorState, createStoryTalklet, currentDraft, currentNode, deleteNode, isGeneratedStoryNodeId, moveNode, renameStoryChoiceOptionId, renameStoryNodeId, selectStory, storyDefinitionFromDraft, suggestStoryNodeId, type StoryDraftNode } from './model';
import { StoryDraftPersistence } from './persistence';

import { cachedWorkingProject, readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { PackCatalogEntry, PackCatalogRecord } from '../../arona-clicker/contracts/runtime/runtime';

import { createStoryExplorerState, parseStoryExplorerSource, storyDatapackFromProject, storyExplorerSourceValue, storyPackCatalog, storyPackSource, storySourceGame, type StoryExplorerProjection } from './pack-source';
import { createStoryDirectoryBusinessProjection, createStoryEditorBusinessColumns, describeStoryEditorExplorer, storyEditorBusinessChrome, storySenders } from './view';
import { editorLayout, editorWorkspaceViewAttributes, isEditorWorkspaceSlotVisible, setEditorWorkspaceView, type EditorWorkspaceView } from '../workspace/editor-workspace';
import { createStoryBrowseInstanceSeed, createStoryTargetBrowseSeed, storyBrowseIdentity, editorPanels, storyEditorEdges, storyWorkType, type EditorScroll, type StoryBrowseInstance, type StoryBrowseInstanceState, type StoryInstanceScroll } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { type EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import { buildStoryExplorerNodes, editorDirectoryContentOwner, sidebarInitIds } from './sidebar-tree';
import { refreshEditorDirectoryScrollbars } from '../workspace/editor-directory-scroll';
import { editorExplorerScroll, refreshEditorExplorerColumn, type EditorExplorerProvider } from '../workspace/editor-explorer-column';
import { storyEditorSceneTarget } from './scene-view';
import { patchEditorDOM } from '../workspace/editor-dom';
import { captureWorkspaceScroll, restoreWorkspaceScroll, type WorkspaceScrollPosition } from '../interaction/workspace-scroll';

import { editProperty, removeProperty } from './property-model';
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
  private readonly entryActions=this.createEntryActions();
  private createEntryActions():StoryEntryActions {
    const c=this;
    return new StoryEntryActions({get documents(){return c.documentSession;},game:c.ctrl.game,workbench:c.ctrl.workbench,runtime:()=>c.ctrl.workbenchContentRuntime,
      modal:c.ctrl.modal,toast:c.ctrl.toast,popovers:c.ctrl.popovers,context:()=>c.editorContext(),index:()=>c.authoringProjectIndex,projectIndex:()=>c.ctrl.authoringProjectIndex(),open:()=>c.isOpen(),writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),
      get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;},reviewChange:(...args)=>c.reviewWorkingDeclaration(...args)});
  }
  private reviewWorkingDeclaration(...args:Parameters<typeof reviewWorkingDeclarationChange> extends [unknown,...infer Rest]?Rest:never):void{
    const c=this;reviewWorkingDeclarationChange({documents:c.documentSession,modal:c.ctrl.modal,get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;}},...args);
  }
  private readonly identityActions=this.createIdentityActions();
  private createIdentityActions():StoryIdentityActions {
    const c=this;
    return new StoryIdentityActions({get documents(){return c.documentSession;},game:c.ctrl.game,commands:c.ctrl.commands,root:c.ctrl.root,runtime:()=>c.ctrl.workbenchContentRuntime,
      modal:c.ctrl.modal,toast:c.ctrl.toast,context:()=>c.editorContext(),open:()=>c.isOpen(),writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),
      get dialog(){return c.editorDialog;},set dialog(value){c.editorDialog=value;},reviewChange:(...args)=>c.reviewWorkingDeclaration(...args),browse:(...args)=>c.openBrowseTarget(...args),
      closePreview:()=>c.closeAuthoringPreview(),closeDialog:()=>c.closeEditorDialog(),closeTheme:()=>c.closeThemeContentEdit(),closeNavi:()=>c.closeSelectionNavi(),closeFlags:()=>c.requiredFlagDropdown.close()});
  }
  private readonly authoringFields=this.createAuthoringFields();
  private createAuthoringFields():StoryAuthoringFields{
    const c=this;
    return new StoryAuthoringFields({get documents(){return c.documentSession;},game:c.ctrl.game,commands:c.ctrl.commands,runtime:()=>c.ctrl.workbenchContentRuntime,
      get preview(){return c.previewSession;},writeBlocked:()=>c.writeBlocked,refresh:()=>c.requestRefresh(),get entry(){return c.entryActions;},get identity(){return c.identityActions;},
      editCatalog:(trigger,draft)=>c.editEntryCatalog(trigger,draft),closePreview:()=>c.closeAuthoringPreview(),closeTheme:()=>c.closeThemeContentEdit(),mutateNode:(...args)=>c.mutateWorkingNode(...args)});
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
      refresh:()=>c.requestRefresh(),refreshSourceProjection:()=>c.refreshWorkingSourceProjection(),
    });
  }

  readonly documentSession=this.createDocumentSession();
  get state(){return this.documentSession.state;}
  readonly explorerState = createStoryExplorerState();
  private get browseInstances() { return this.ctrl.browseInstances; }
  private get explorer() { return this.ctrl.workbench.explorer; }
  private storyExplorerCatalog?: { key: string; copy?: PackWorkingCopy; project?: ReturnType<typeof cachedWorkingProject>;
    projection?: ReturnType<StoryDocumentSession['readScopedSource']> };
  private cachedExplorerProjection?: StoryExplorerProjection;
  private authoringProjectIndex?: AuthoringProjectIndex;
  private readonly recoveryMetadata = new Map<string, { digest: string; datapack: Pick<PackCatalogRecord['datapack'],
    'inits' | 'storyDirectories' | 'activeStories' | 'passiveStories'> }>();
  private disposed = false;
  private readonly catalogMemory: CatalogDialogMemory = { expanded: new Set(), treeScroll: 0 };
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
    state:this.state,context:()=>({...this.editorContext(),authoringProjectIndex:this.authoringProjectIndex}),
    mutateWorkingNode:(mutate,accepts,options)=>this.mutateWorkingNode(mutate,accepts,options),
  });
  private readonly previewSession = new StoryPreviewSession(this.previewHost());
  private pendingDirectoryReveal = false;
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
  private refreshWorkingSourceProjection(): void {
    this.storyExplorerCatalog = undefined;
    if (this.documentSession.packQuery.isPackInteractionBlocked?.()) return;
    if (this.isOpen()) {
      this.documentSession.syncSource(true);
      this.requestRefresh();
    } else if (!this.disposed && this.ctrl.browseInstances.active?.providerKey === storyDirectoryBrowseProviderKey) {
      this.ctrl.render();
    }
  }
  private editorContext(): UIContext {
    const game=this.editorGame;
    if (!this.ctrl.nextTheme) return createUIContext(game);
    const themed=this.ctrl.themedContext();
    return themed.next ? createNextUIContext(game,themed.next.input,undefined,undefined,undefined,themed.next.root.recipe,themed.next.cache) : themed;
  }
  private get editorGame() { return storySourceGame(this.ctrl.game, { ...this.state, authoringProjectIndex: this.authoringProjectIndex }); }
  private get advanced() { return editorLayout.state.mode === 'advanced'; }
  private get explorerSnapshot() { return this.explorer.snapshot('story'); }
  private queryChannel(): string { return this.explorerState.auxiliaryTool === 'senders' ? 'senders' : !this.advanced && this.explorer.filter('story', 'kind') === 'entries' ? 'entries' : 'stories'; }
  directoryExplorerSourceKey(): string { return this.explorerSnapshot.reveal?.sourceKey ?? storyExplorerSourceValue(this.explorerState.source); }
  explorerSourceForNavigation(): string { return storyExplorerSourceValue(this.explorerState.source); }
  restoreExplorerSourceForNavigation(value: string): void {
    const source = parseStoryExplorerSource(value);
    if (source) this.explorerState.source = source;
  }
  directoryRootResource(initId = this.ctrl.game.state.activeInit): StoryDirectoryResourceRef {
    return { sourceKey: this.directoryExplorerSourceKey(), initId, logicalDirectoryKey: '' };
  }
  directoryArchiveRequest(): { resource: StoryDirectoryResourceRef; target: StoryDirectoryArchiveTarget } | undefined {
    const target = this.state.target;
    const draft = currentAuthoringDraft(this.state);
    const selection = this.state.sourceSelection ?? '';
    if (!target) return undefined;
    const packId = selection.startsWith('pack:') ? selection.slice(5) : !selection ? draft?.targetPackId : undefined;
    const copy = packId && this.documentSession.packSource(packId) ? this.ctrl.workbenchContentRuntime?.workingCopies.get(packId) : undefined;
    const pack = copy ? this.documentSession.packQuery.getPackRecord?.(copy.recordId) : undefined;
    if (copy && pack?.editingMode === 'editing' && !this.state.suspendedDraftId) {
      try {
        const files = workingDefinitionFiles(copy, target.kind === 'story' ? ['stories'] : ['activeStories', 'passiveStories']);
        const matches = files.flatMap(file => file.rows.filter(row => row.id === target.id));
        if (matches.length !== 1) return undefined;
        const definition = matches[0].value;
        const inits = Array.isArray(definition.availableInits) ? definition.availableInits : [];
        const initId = (target.kind === 'story' ? definition.initId : inits[0]) || this.ctrl.game.state.activeInit;
        if (typeof initId !== 'string') return undefined;
        const placements = Array.isArray(definition.directoryPlacements) ? definition.directoryPlacements as StoryEntryDirectoryPlacement[] : [];
        const directoryId = target.kind === 'story' ? definition.directoryId : placements.find(item => item.initId === initId)?.directoryId;
        const sourceKey = `pack:${copy.recordId}`;
        const modName = pack.manifest.modName;
        return { resource: { sourceKey, initId, logicalDirectoryKey: typeof directoryId === 'string' ? directoryId : '', ownerModName: modName },
          target: { ...target, sourceKey, targetPackId: copy.recordId, modName, initId } };
      } catch { return undefined; }
    }
    if (!draft || this.state.storageBlocked || this.state.readOnlyReason || this.writeBlocked) return undefined;
    const sourceProjection = this.syncStoryExplorerSource(parseStoryExplorerSource(selection) ?? { kind: 'runtime' });
    const document = target.kind === 'story' ? draft.document
      : storyEntries({ drafts: sourceProjection.drafts }, sourceProjection.sourceRegistry?.storyEntries ?? this.documentSession.registry.storyEntries).get(target.id);
    if (!document) return undefined;
    const initId = target.kind === 'story'
      ? (document as StoryDraft['document']).initId ?? this.ctrl.game.state.activeInit
      : ((document as StoryEntryDef).availableInits[0] ?? this.ctrl.game.state.activeInit);
    const logicalDirectoryKey = target.kind === 'story'
      ? (document as StoryDraft['document']).directoryId ?? ''
      : (document as StoryEntryDef).directoryPlacements?.find(row => row.initId === initId)?.directoryId ?? '';
    const modName = this.documentSession.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const packSource = draft.packSource;
    return {
      resource: { sourceKey: this.directoryExplorerSourceKey(), initId, logicalDirectoryKey, ownerModName: modName },
      target: { kind: target.kind, id: target.id, sourceKey: selection, draftId: draft.draftId,
        targetPackId: draft.targetPackId, modName, initId, expectedDigest: packSource?.digest },
    };
  }
  createDirectoryBrowseSeed(resource: StoryDirectoryResourceRef, archiveTarget?: StoryDirectoryArchiveTarget) {
    const normalized = parseStoryExplorerSource(resource.sourceKey) ?? { kind: 'runtime' as const };
    const sourceProjection = this.syncStoryExplorerSource(normalized);
    if (!sourceProjection.available) return undefined;
    const packId = normalized.kind === 'pack' && this.documentSession.packSource(normalized.packId)?.packRecordId === normalized.packId
      ? normalized.packId : !resource.sourceKey && resource.ownerModName ? this.documentSession.packQuery.getRunningStoryPackId?.(resource.ownerModName) : undefined;
    const packSource = packId ? this.documentSession.packSource(packId) : undefined;
    const writeBinding = packSource && storyEditingMods(this.ctrl.game).some(pack => (pack.packRecordId ?? pack.id) === packId)
      ? { packRecordId: packId!, modName: packSource.modName, expectedDigest: packSource.digest, purpose: 'directory' as const }
      : undefined;
    const management = createStoryDirectoryManagementState({ resource: { ...resource }, writeBinding, archiveTarget });
    const title = this.buildDirectoryManagement(management).title();
    restoreDirectoryPreview(management);
    return createStoryDirectoryBrowseSeed({ management }, title);
  }
  private readonly historicalDirectoryViews = new WeakMap<StoryDirectoryBrowseState, {
    generation: number; state: StoryDirectoryManagementState;
  }>();

  prepareDirectoryProjection(ctx: UIContext, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>) {
    const state = instance.state.management;
    const management = this.buildDirectoryManagement(state);
    const target = this.directoryFileVersionTarget(instance, management) ?? null;
    return { target, project: (view?: AuthorFileView) => this.directoryBusinessProjection(ctx, instance, management, target, view) };
  }

  private directoryBusinessProjection(ctx: UIContext, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    management: ReturnType<StoryEditorController['buildDirectoryManagement']>, fileVersions: AuthorFileVersionTarget | null,
    fileView?: AuthorFileView): EditorWorkbenchBusinessProjection {
    const state = instance.state.management;
    const bindingKey = [instance.id,state.writeBinding?.packRecordId ?? ''].join(':');
    const declaration = fileView?.declaration;
    const historical = fileView && declaration && declaration.mode !== 'current' ? {
      view:fileView, definition:declaration.value as StoryDirectoryDef | undefined, definitionId:declaration.key.id, modName:declaration.key.mod,
    } : undefined;
    let read = management;
    if (historical) {
      let display = this.historicalDirectoryViews.get(instance.state);
      if (!display || display.generation !== historical.view.generation) {
        const origin = historical.definition;
        const key = origin?.hierarchyString ? storyHierarchyNodeId(origin.hierarchyString) : historical.definitionId;
        display = { generation:historical.view.generation, state:createStoryDirectoryManagementState({
          resource:{ ...state.resource, initId:origin?.initId ?? state.resource.initId, logicalDirectoryKey:key },
          navigation:{ tab:state.navigation.tab, selectedDesignId:historical.definitionId },
        }) };
        this.historicalDirectoryViews.set(instance.state, display);
      }
      read = this.buildDirectoryManagement(display.state, historical);
    } else this.historicalDirectoryViews.delete(instance.state);
    const projection = {
      ...createStoryDirectoryBusinessProjection(ctx, read, bindingKey,
        root => this.bindDirectoryInstance(root, instance, fileView, historical ? read : undefined)),
      fileVersions,
    };
    if (historical) return projection;
    const packId = state.writeBinding?.packRecordId;
    const edit = packId && runtimePackAvailable(this.documentSession.packQuery, packId)
      ? workingDefinitionButton(ctx, packId, 'storyDirectories', management.selectedOwnedDefinition()?.id) : '';
    return edit ? { ...projection, columns: projection.columns.map(column => column.slot === 'right'
      ? { ...column, content: `${edit}${column.content}` } : column) } : projection;
  }
  directoryFileVersionTarget(instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    projected?: ReturnType<StoryEditorController['buildDirectoryManagement']>): AuthorFileVersionTarget | undefined {
    const runtime = this.ctrl.workbenchContentRuntime;
    const { management, unavailable } = instance.state;
    const binding = management.writeBinding;
    const copy = binding && runtime?.workingCopies.get(binding.packRecordId);
    const revision = this.documentSession.packQuery.getRunningPackRevision?.();
    if (!runtime || !copy || !binding || unavailable || !runtimePackAvailable(this.documentSession.packQuery, copy.recordId, revision)) return;
    try {
      const selected = (projected ?? this.buildDirectoryManagement(management)).selectedOwnedDefinition()?.id;
      if (!selected) return;
      const { selectedDirectoryKey, selectedDesignId } = management.navigation;
      const same = () => management.writeBinding === binding
        && management.navigation.selectedDirectoryKey === selectedDirectoryKey && management.navigation.selectedDesignId === selectedDesignId
        && runtimePackAvailable(this.documentSession.packQuery, copy.recordId, revision);
      const matches = workingEntityFiles(copy, ['storyDirectories'], selected)
        .flatMap(file => file.rows.filter(row => row.id === selected).map(row => ({path:file.path, value:row.value})));
      if (matches.length !== 1) return;
      const mod = this.documentSession.packQuery.getRunningPackSources?.().find(pack => pack.packRecordId === copy.recordId)?.modName;
      const contentId = contentIdForDeclaration(mod, { table:'storyDirectories', key:selected, value:matches[0].value });
      if (!contentId) return;
      return { runtime, copy, path:matches[0].path, contentId, contentValue:matches[0].value, isCurrent:same,
        declarationRestoreBlocked: () => directoryBrowseStateIsDirty(management) ? '请先处理目录页尚未提交的输入或预览。' : undefined,
        replacementBlocked: () => directoryBrowseStateIsDirty(management) ? '请先处理目录页未提交的输入或预览。' : undefined,
        // Directory saves normally persist immediately after their accepted working-file mutation.
        onChanged: next => { void runtime.workingCopies.flush(next).catch(error =>
          this.ctrl.toast.show('目录工作文件保存失败：' + String(error), 'error')); } };
    } catch { return; }
  }

  private bindDirectoryInstance(root: HTMLElement, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    fileView?: AuthorFileView, readOnlyDirectory?: ReturnType<StoryEditorController['buildDirectoryManagement']>): () => void {
    const state=instance.state.management;
    const active=()=>this.browseInstances.activeId===instance.id;
    return bindDirectoryMount(root,state,{
      appRoot:this.ctrl.root,active,revision:()=>this.documentSession.packQuery.getRunningPackRevision?.(),
      blocked:()=>!!this.documentSession.packQuery.isPackInteractionBlocked?.(),packAvailable:(id,revision)=>runtimePackAvailable(this.documentSession.packQuery,id,revision),
      fileGeneration:()=>this.ctrl.workbench.authorFileView().generation,directory:state=>this.buildDirectoryManagement(state),
      subscribe:(id,notify)=>this.ctrl.workbenchContentRuntime?.workingCopies.subscribe(id,notify)??(()=>{}),
      prepareFiles:(id,current,after)=>{
        const runtime=this.ctrl.workbenchContentRuntime;
        if(!runtime||!current())return;
        if(runtime.workingCopies.owns(id)){after();return;}
        openPackWorkingFiles(this.authorFiles,runtime,id,()=>{this.ctrl.modal.close();if(active()&&current()){after();this.ctrl.render();}},current);
      },
      packSource:id=>this.documentSession.packSource(id),activeEditing:(id,mod)=>isActiveEditingPack(this.documentSession.packQuery,id,mod),
      pickEditablePack:(trigger,owner,select)=>{
        this.closeEditorDialog();
        this.editorDialog=openActiveEditingPackPicker(this.ctrl.modal,{catalog:this.documentSession.packQuery,escapeHtml:this.editorContext().escapeHtml,
          trigger,accept:pack=>!owner||pack.modName===owner,onClose:()=>{this.editorDialog=undefined;},onSelect:select});
      },
      dispatch:request=>this.ctrl.dispatchEditorResource(request),syncIdentity:()=>this.syncDirectoryBrowseIdentity(instance),
      openDirectory:resource=>this.ctrl.openStoryDirectoryResource(resource),
      openDocument:(kind,id,source)=>this.openDirectoryDocumentReference(kind,id,source),
      toast:(text,level)=>this.ctrl.toast.show(text,level),render:()=>this.ctrl.render(),
      refreshHistorical:()=>this.ctrl.refreshWorkbenchFileView(),dismiss:node=>this.ctrl.popovers.dismissBeforeRootMutation(node),
    },fileView,readOnlyDirectory);
  }

  openDirectoryDocumentReference(kind: 'story' | 'entry', id: string, sourceKey: string): boolean {
    return this.openFromExplorer({ kind, id }, sourceKey);
  }

  private syncDirectoryBrowseIdentity(instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>): void {
    const state = instance.state;
    const resourceKey = storyDirectoryResourceKey(state.management.resource);
    if (resourceKey === instance.resourceKey && resourceKey === instance.reuseKey) return;
    const collision = this.browseInstances.findReusable(storyDirectoryBrowseProviderKey, resourceKey);
    if (collision && collision.id !== instance.id) {
      state.unavailable = { reason: '目录身份已被另一个打开的实例占用；当前工作状态已保留，请处理冲突后再继续。' };
      this.ctrl.toast.show(state.unavailable.reason, 'error');
      return;
    }
    const title = this.buildDirectoryManagement(state.management).title();
    const updated = this.browseInstances.update(instance.id, { resourceKey, reuseKey: resourceKey,
      presentation: { ...instance.presentation, title, kind: 'directory', typeLabel: '目录' } });
    if (!updated.ok) {
      state.unavailable = { reason: updated.message };
      this.ctrl.toast.show(updated.message, 'error');
    }
  }
  explorerProvider(ctx: UIContext): EditorExplorerProvider {
    const home = '<button type="button" class="mini-action" data-editor-workspace-action="story-home">打开故事首页</button>';
    return {
      pending: {tools:home,className:'story-editor-column story-editor-left'},
      describe: () => {
        const active = this.browseInstances.active;
        const hintedSource = parseStoryExplorerSource(this.directoryExplorerSourceKey());
        const source = hintedSource?.kind === 'draft' && this.advanced ? this.explorerState.source : hintedSource ?? this.explorerState.source;
        const description = describeStoryEditorExplorer(ctx, this.state, this.explorerState, this.syncStoryExplorerSource(source), this.explorerSnapshot,
          this.isOpen() && active?.providerKey === storyWorkType,
          active?.providerKey === storyWorkType || active?.providerKey === storyDirectoryBrowseProviderKey
            ? this.activeRecoveryIdentity()?.resourceKey ?? active.resourceKey : undefined,
          this.advanced ? editorRecoveryNodes(this.recoveryItems()).map(node => node.resource ? { ...node,
            filterValues: { ...node.filterValues, kind: node.resource.kind === 'story' ? 'stories' : 'entries' } } : node) : []);
        return { ...description, panes: description.panes.map(pane => !pane.hidden ? {
          ...pane, tools: home + (pane.tools ?? ''),
        } : pane) };
      },
      changeControl: (control, value) => this.changeExplorerControl(control, value),
      searchChanged: () => this.clearStorySearchHit(),
      bindActions: root => this.bindExplorerAuthorActions(root),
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
        if (currentDraft(this.state) && storySenders(this.editorContext()).some(item => item.id === sender)) {
          composer(this.state).sender = sender;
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

  prepareWorkbenchPresentation(): void {
    this.authoringProjectIndex = this.ctrl.authoringProjectIndex();
    if (this.state.target) this.documentSession.syncBrowseInstanceIdentity();
  }

  private readonly authorStoryAnalysisSession = new AuthorStoryAnalysisSession({
    session:recordId=>{
      const runtime=this.ctrl.workbenchContentRuntime,session=runtime?.getAuthorContentSession?.();
      return runtime&&session&&runtime.workingCopies.isAuthorView(recordId)&&this.documentSession.packSource(recordId)?session:undefined;
    },generation:()=>this.documentSession.packQuery.getRunningPackRevision?.(),
    working:()=>this.ctrl.authorStoryWorkingProjects(),running:()=>this.documentSession.packQuery.getRunningPackSources?.()??[],
    editable:()=>{const runtime=this.ctrl.workbenchContentRuntime,catalog=this.documentSession.packQuery.getPackCatalog?.();
      return id=>runtime?.workingCopies.isAuthorView(id)||catalog?.entries.some(entry=>(entry.packRecordId??entry.id)===id&&entry.editingMode==='editing');},
    fixed:(row,dependencies)=>this.documentSession.packQuery.getStoryPackSources?.(this.documentSession.packSource(row.packRecordId)??{packRecordId:row.packRecordId,modName:row.modName,label:row.name,dependencies},'prototype').datapacks.find(data=>(data.modName??'base')===row.modName),
    live:()=>this.isOpen()&&!this.disposed,refresh:()=>this.ctrl.refreshWorkbenchFileView(),
  });
  authorRelations(recordId:string):AuthorStoryAnalysis|undefined {return this.authorStoryAnalysisSession.read(recordId);}
  releaseAuthorAnalysis():void {this.authorStoryAnalysisSession.release();this.state.authorRelations=undefined;}
  refreshAuthorAnalysis(recordId?:string):boolean {return this.authorStoryAnalysisSession.invalidate(recordId);}
  private historicalBrowse?: { generation: number; state: StoryEditorState };

  businessProjection(ctx: UIContext, versionView?: AuthorFileView): EditorWorkbenchBusinessProjection {
    this.documentSession.authorFileView = versionView;
    const declaration = versionView?.declaration;
    const historical = !this.state.preview && declaration && declaration.mode !== 'current' ? declaration : undefined;
    let rendered = this.state;
    if (historical && versionView) {
      this.inlineText.park();
      if (this.historicalBrowse?.generation !== versionView.generation) {
        const state = createStoryEditorState();
        state.historical = state.storageBlocked = true;
        state.readOnlyReason = '历史版本只读';
        state.target = this.state.target;
        state.sourceSelection = this.state.sourceSelection;
        state.entryEditorTab = this.state.entryEditorTab;
        state.storyInspectorTab = this.state.storyInspectorTab;
        state.inspectorView = this.state.inspectorView;
        state.selectedNodeId = this.state.selectedNodeId;
        this.historicalBrowse = { generation: versionView.generation, state };
      }
      rendered = this.historicalBrowse.state;
      rendered.error = declaration?.unavailable?.message ?? this.state.error;
    } else if (!this.state.preview) this.historicalBrowse = undefined;
    ctx = { ...ctx, authoringProjectIndex: this.authoringProjectIndex, historicalAuthorFile: historical ? versionView : undefined };
    const instances = this.browseInstances.snapshot();
    const sourceCopy = this.documentSession.workingTargetSource();
    const working = this.documentSession.readWorkingTarget(sourceCopy);
    rendered.authorRelations = this.state.authorRelations = sourceCopy && !this.state.preview
      ? this.authorRelations(sourceCopy.copy.recordId) : undefined;
    const workingSave = !historical && sourceCopy && this.documentSession.saveLease(sourceCopy)?.lease.state(sourceCopy.copy);
    const selected = historical?.value;
    const fields = historical ? selected && typeof selected === 'object' && !Array.isArray(selected)
      ? selected as Record<string, unknown> : undefined : working?.row.value;
    const draft = currentAuthoringDraft(this.state);
    const projection = sourceCopy?.kind === 'story' && fields
      ? projectStoryDefinition(fields, undefined, { allowEmptyButtonText: true }) : undefined;
    const workingNodes = Array.isArray(fields?.nodes) ? fields.nodes : [];
    const workingIssues = sourceCopy?.kind === 'story' ? [
      ...ordinaryClickButtonTextIssues(fields),
      ...(projection && !projection.ok ? projection.issues.map(issue => {
        const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
        const node = Number.isInteger(index) ? workingNodes[index] as { id?: unknown } | undefined : undefined;
        return { ...issue, ...(typeof node?.id === 'string' ? { nodeId: node.id } : {}) };
      }) : []),
    ] : undefined;
    const poolContext = working?.kind === 'entry'
      ? this.state.entryPoolContext?.entryId === working.id ? this.state.entryPoolContext : this.state.entryPoolContext = { entryId: working.id, poolKeys: [] }
      : undefined;
    const pools = !historical && working && poolContext
      ? workingPoolLinks(this.authoringProjectIndex, working.copies, working.id, poolContext.poolKeys, this.state.storageBlocked) : [];
    const view = sourceCopy && { pools, name: typeof fields?.name === 'string' ? fields.name : sourceCopy.id,
      publicDescription: typeof fields?.publicDescription === 'string' ? fields.publicDescription : undefined,
      openingTitle: typeof fields?.openingTitle === 'string' ? fields.openingTitle : undefined,
      saveLabel: workingSave ? authorViewSaveLabel(workingSave) : undefined,
      triggerCondition: sourceCopy.kind === 'entry' ? fields?.triggerCondition : undefined,
      triggerConditionLocked: Boolean(working?.hasPending('triggerCondition')),
      entry: sourceCopy.kind === 'entry' ? fields : undefined,
      entryInputs: !historical && working?.kind === 'entry' ? working.copy.fieldInputs?.filter(input => input.table === working.row.table
        && input.path === working.path && input.id === working.row.id) : undefined,
      issues: workingIssues,
      // Authoring must retain incomplete physical nodes that runtime projection intentionally omits.
      document: projection?.ok ? { ...projection.story, nodes: structuredClone(workingNodes) as StoryDraft['document']['nodes'] }
        : sourceCopy?.kind === 'story' && fields && Array.isArray(fields.nodes) ? structuredClone(fields) as StoryDraft['document'] : undefined,
      located: Boolean(historical ? fields : working), entityFile: Boolean(working?.copy.entityFileMod),
      bodyLocked: Boolean(historical || working?.hasPending('nodes')),
      startContextLocked: Boolean(historical || working?.hasPending('startContext')),
      deleteLocked: Boolean(historical || working?.hasPending('stages')) };
    if (historical && rendered.selectedNodeId && !view?.document?.nodes.some(node => node.id === rendered.selectedNodeId)) {
      rendered.selectedNodeId = null;
      rendered.inspectorView = 'story';
    }
    const projectedColumns = createStoryEditorBusinessColumns(ctx, rendered, view).map(column => ({ ...column,
      bindingKey: column.slot === 'right' && sourceCopy ? `${column.bindingKey}:working:${sourceCopy.copy.recordId}:${sourceCopy.kind}:${sourceCopy.id}` : column.bindingKey,
      onBack: column.key === 'editor-inspector' ? () => {
        if (historical) rendered.inspectorView = 'story'; else this.action('info');
        this.requestRefresh();
      } : column.onBack,
      bind: (root: HTMLElement) => {
        if (historical && versionView) return this.bindReadOnlyDocument(root, versionView, rendered, view?.document);
        const dispose = this.bind(root, this.state.preview && declaration?.mode !== 'current'
          ? () => Boolean(this.state.preview) : this.documentSession.authorViewGuard());
        const fileBinding = sourceCopy?.copy.entityFileMod && column.slot === 'center' ? new AbortController() : undefined;
        if (fileBinding && sourceCopy) {
          const revision = this.documentSession.packQuery.getRunningPackRevision?.();
          const canWrite = this.documentSession.authorViewGuard();
          bindAuthorConflictControls(root, sourceCopy.copies, sourceCopy.copy.recordId, fileBinding.signal,
            () => canWrite() && runtimePackAvailable(this.documentSession.packQuery, sourceCopy.copy.recordId, revision));
        }
        const editsInColumn = column.slot === (sourceCopy?.kind === 'entry' ? 'center' : 'right');
        const unsubscribe = editsInColumn && sourceCopy?.copies.subscribe(sourceCopy.copy.recordId, () => {
          if (root.isConnected && this.isOpen()) this.requestRefresh();
        });
        return () => { fileBinding?.abort(); if (unsubscribe) unsubscribe(); dispose?.(); };
      },
    }));
    const previewLeft = this.state.preview ? projectedColumns.find(column => column.slot === 'left') : undefined;
    const cursor = this.isOpen() ? this.documentSession.activeBrowseInstance.state.storySearch : undefined;
    const visibleHit = !historical && !this.state.preview && cursor && this.explorer.query('story', cursor.channel).trim() === cursor.query
      && this.storySearchScope() === cursor.scope ? cursor : undefined;
    const target = this.state.target;
    const source = this.state.sourceSelection;
    const packId = source?.startsWith('pack:') ? source.slice(5) : target && !source ? draft?.targetPackId : undefined;
    const edit = !historical && target && packId ? workingDefinitionButton(ctx, packId,
      target.kind === 'story' ? 'stories' : 'entry', draft?.sourceId && target.kind === 'story' ? draft.sourceId : target.id) : '';
    const organization = !historical && target?.kind === 'story' && packId && runtimePackAvailable(this.documentSession.packQuery, packId)
      && this.ctrl.workbenchContentRuntime?.workingCopies.isAuthorView(packId)
      ? '<button type="button" class="mini-action" data-editor-action="open-story-materials">资料关联</button>' : '';
    return { columns: projectedColumns.filter(column => column !== previewLeft).map(column => column.slot === 'center' && !previewLeft
      ? { ...column, ...(edit || organization ? { footer: `${edit}${organization}${column.footer ?? ''}` } : {}),
        ...(visibleHit ? { content: `<p class="editor-author-hint" data-editor-key="current-story-search" data-story-search-current role="status"
          ${visibleHit.hit.nodeId ? `data-story-search-node="${ctx.escapeHtml(visibleHit.hit.nodeId)}"` : ''}>命中 ${visibleHit.index + 1} / ${visibleHit.total}
          · ${ctx.escapeHtml(visibleHit.hit.excerpt)}</p>${column.content ?? ''}` } : {}) } : column),
      ...(previewLeft ? { temporaryLeftColumn: { column: previewLeft } } : {}),
      ...storyEditorBusinessChrome(ctx, rendered, instances, view) };
  }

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
    if (entryTab && ['basic','rewards','gates'].includes(entryTab) && state.target?.kind==='entry') {
      if (state !== this.state) {
        state.entryEditorTab = entryTab as NonNullable<StoryEditorState['entryEditorTab']>;
        return true;
      }
      if (entryTab !== state.entryEditorTab) this.closeEditorDialog();
      const body=this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      const scrolls=this.documentSession.entryTabScroll.get(state.target.id)??{};
      scrolls[state.entryEditorTab??'basic']=body?.scrollTop??0;
      this.documentSession.entryTabScroll.set(state.target.id,scrolls);
      state.entryEditorTab=entryTab as NonNullable<StoryEditorState['entryEditorTab']>;
      this.documentSession.entryTabs.set(state.target.id,state.entryEditorTab);
      this.documentSession.pendingEntryScroll=scrolls[state.entryEditorTab]??0;
    } else if (inspectorTab && ['overview','relations','flags','tools'].includes(inspectorTab)) {
      if (state === this.state) this.documentSession.rememberInspectorScroll();
      state.inspectorView = 'story';
      state.storyInspectorTab = inspectorTab as StoryEditorState['storyInspectorTab'];
      if (state === this.state) this.documentSession.restoreInspectorScroll();
    } else return false;
    return true;
  }

  private handleSceneCard(root: HTMLElement, event: MouseEvent): void {
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-scene-card') : null;
    if (!card || !root.contains(card) || !card.isConnected || !this.isOpen()) return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    // Use the scene actually displayed, including a historical start or move.
    const { sceneKind, sceneId } = card.dataset;
    if (!sceneId) return;
    const target = storyEditorSceneTarget({ ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex },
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
    const active = () => this.historicalBrowse?.state === state && this.documentSession.authorFileView?.generation === view.generation
      && this.documentSession.authorFileView.declaration?.choice === view.declaration?.choice && this.isOpen() && !this.state.preview;
    const abort = new AbortController();
    const browseOnly = (event: Event) => {
      if (!active() || !(event.target instanceof Element) || !root.contains(event.target)) return;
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

  private editWorkingNodeOrder(action: 'up' | 'down' | 'delete-node' | { nodeId: string; before: string | null }): boolean {
    const source = this.documentSession.workingTargetSource();
    if (source?.kind !== 'story') return false;
    if (this.state.storageBlocked) return true;
    const working = this.documentSession.readWorkingTarget(source);
    if (!working || working.hasPending('nodes') || action === 'delete-node' && working.hasPending('stages')) return true;
    const { copies, copy, path, row } = working;
    const plan=planWorkingNodeOrder({path,row},this.state.selectedNodeId,action);
    if(!plan)return true;
    const {changes,nodeId,following}=plan;
    try {
      const next = this.documentSession.changeWorkingDefinitions(copies, copy.recordId, copy.revision, changes);
      if (action === 'delete-node') {
        if (this.state.insertionBeforeNodeId === nodeId) {
          this.state.insertionBeforeNodeId = following;
        }
        this.state.selectedNodeId = null;
        this.state.inspectorView = 'story';
      } else if (typeof action === 'object') {
        this.state.insertionBeforeNodeId = action.before;
        this.state.selectedNodeId = action.nodeId;
        this.state.inspectorView = 'node';
      }
      void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  private insertWorkingDialogue(kind: 'talklet' | 'click'): void {
    const working = this.documentSession.readWorkingTarget();
    if (!working || working.kind !== 'story' || this.state.storageBlocked || working.hasPending('nodes') || working.hasPending('stages')) return;
    const { copy, copies, path, row } = working;
    const nodes = row.value.nodes;
    const stages = row.value.stages;
    if (!Array.isArray(nodes) || !stages || typeof stages !== 'object' || Array.isArray(stages)) return;
    const before = this.state.insertionBeforeNodeId;
    const index = before === null ? nodes.length : nodes.findIndex(node => valueAt(node, ['id']) === before);
    if (index < 0) {
      this.ctrl.toast.show('插入位置已变化，请重新选择。', 'error');
      return;
    }
    const sender = storySenders(this.editorContext()).find(item => item.id === composer(this.state).sender)
      ?? { id: 'narrator', label: '旁白' };
    const suffix = crypto.randomUUID().replace(/-/g, '');
    const id = `${kind}_${suffix}`;
    const stageId = `stage_${suffix}`;
    const node = kind === 'talklet' ? createStoryTalklet(id, stageId, '', sender)
      : { id, stageId, type: 'click', interaction: { kind: 'button', text: '继续' } };
    const address = { kind: 'field', table: row.table, path, id: row.id } as const;
    try {
      const next = this.documentSession.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [
        { ...address, field: 'nodes', raw: JSON.stringify([...nodes.slice(0, index), node, ...nodes.slice(index)]) },
        { ...address, field: 'stages', raw: JSON.stringify({ ...stages, [stageId]: { advance: kind === 'click' ? 'input' : 'auto' } }) },
      ]);
      this.state.selectedNodeId = id;
      this.state.inspectorView = 'node';
      this.revealNodeId = id;
      if (this.advanced) this.setWorkspaceView('three');
      void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
  }
  private insertWorkingAction(kind: 'operation' | 'transfer' | 'moveToArea' | 'moveToCharaspace'): void {
    const working = this.documentSession.readWorkingTarget();
    if (!working || working.kind !== 'story' || this.state.storageBlocked || working.hasPending('nodes')) return;
    const nodes = working.row.value.nodes;
    if (!Array.isArray(nodes)) return;
    const before = this.state.insertionBeforeNodeId;
    const index = before === null ? nodes.length : nodes.findIndex(node => valueAt(node, ['id']) === before);
    if (index < 0) { this.ctrl.toast.show('插入位置已变化，请重新选择。', 'error'); return; }
    const id = `${kind}_${crypto.randomUUID().replace(/-/g, '')}`;
    const node = kind === 'operation' ? { id, type: kind, action: { kind: 'state', effects: [] } }
      : kind === 'transfer' ? { id, type: kind, transfer: { mode: 'goto', storyId: '' } }
        : kind === 'moveToArea' ? { id, type: kind, areaId: '' } : { id, type: kind, characterId: '' };
    try {
      const next = this.documentSession.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, [{ kind: 'field',
        table: 'stories', path: working.path, id: working.row.id, pointer: working.row.pointer, field: 'nodes',
        raw: JSON.stringify([...nodes.slice(0, index), node, ...nodes.slice(index)]) }]);
      this.state.selectedNodeId = id;
      this.state.inspectorView = 'node';
      this.revealNodeId = id;
      if (this.advanced) this.setWorkspaceView('three');
      this.requestRefresh();
      void working.copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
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
    const entry = this.documentSession.packQuery.getPackCatalog?.().entries.find(item => (item.packRecordId ?? item.id) === packId);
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

  private readRecoveryMetadata(draft: StoryDraft, record: PackCatalogEntry | undefined) {
    const digest = draft.packSource?.digest;
    if (!draft.packSource || !digest || digest !== record?.contentDigest) return undefined;
    const packId = draft.packSource.packRecordId;
    const cached = this.recoveryMetadata.get(packId);
    if (cached?.digest === digest) return cached.datapack;
    const source = this.documentSession.packQuery.getPackRecord?.(packId)?.datapack;
    if (!source) return undefined;
    const { inits, storyDirectories, activeStories, passiveStories } = source;
    const datapack = { inits, storyDirectories, activeStories, passiveStories };
    this.recoveryMetadata.set(packId, { digest, datapack });
    return datapack;
  }

  recoveryItems(): EditorRecoveryItem[] {
    if (this.ctrl.legacyAuthoringRetired) return [];
    if (!this.documentSession.hasRuntimePackSources) return [];
    this.documentSession.loadDraftPersistence();
    const bank = new Map([...(this.state.parkedDrafts ?? []), ...this.state.drafts]
      .filter(draft => draft.persisted || draft.dirty).map(draft => [draft.draftId, draft]));
    if (!bank.size) { this.recoveryMetadata.clear(); return []; }
    const entries = new Map(this.documentSession.packQuery.getPackCatalog?.().entries.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const registry = this.ctrl.game.registry;
    const items: EditorRecoveryItem[] = [];
    const projectedPacks = new Set<string>();
    for (const draft of bank.values()) {
      const packId = draft.packSource?.packRecordId ?? draft.targetPackId;
      const entry = packId ? entries.get(packId) : undefined;
      const mod = draft.packSource?.modName ?? entry?.modName;
      const loaded = mod && runtimePackId(this.documentSession.packQuery, mod) === packId;
      if (loaded && this.documentSession.draftMatchesRecord(draft, entry)) continue;
      if (packId) projectedPacks.add(packId);
      const packLabel = entry ? storyPackSource(entry).label : draft.packSource?.label ?? packId ?? '来源不明';
      const metadata = loaded ? this.readRecoveryMetadata(draft, entry) : undefined;
      items.push(...storyRecoveryItems(draft, { group: packId && !loaded ? 'unloaded' : 'other', packId, packLabel }, {
        initName: id => (loaded && registry.initOwnerOf?.(id) === mod ? registry.inits.get(id)?.name : undefined)
          || metadata?.inits.find(init => init.id === id)?.name || id,
        directoryPath: (id, initId) => {
          const directory = registry.storyDirectories.get(id);
          const row = metadata?.storyDirectories?.find(item => item.id === id)
            ?? (loaded && directory?.modName === mod ? directory?.definition : undefined);
          return row?.initId === initId ? row?.hierarchyString : undefined;
        },
        sourceEntry: metadata ? id => metadata.activeStories.find(row => row.id === id) ?? metadata.passiveStories.find(row => row.id === id) : undefined,
      }));
    }
    for (const packId of this.recoveryMetadata.keys()) if (!projectedPacks.has(packId)) this.recoveryMetadata.delete(packId);
    return items;
  }

  private syncStoryExplorerSource(source = this.explorerState.source): StoryExplorerProjection {
    this.documentSession.loadDraftPersistence();
    this.authoringProjectIndex = this.ctrl.authoringProjectIndex();
    const bank = [...this.state.drafts, ...(this.state.parkedDrafts ?? [])];
    const catalog = this.documentSession.packQuery.getPackCatalog?.();
    const loaded = this.documentSession.storyPackEntries();
    const packs = new Map(loaded.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const sourceOptions: StoryExplorerProjection['sourceOptions'][number][] = loaded.map(entry => {
      const id = entry.packRecordId ?? entry.id;
      const temporary = entry.temporary ?? !catalog?.panes?.some(pane => pane.runtimePackRecordId === id);
      return { value: `pack:${id}`, group: 'packs' as const,
        label: `${storyPackSource(entry).label} · ${temporary ? '临时载入' : '已应用'}` };
    });
    if (!this.advanced) {
      for (const draft of bank) {
        if ((!draft.dirty && !draft.persisted) || this.documentSession.draftMatchesRecord(draft, packs.get(draft.packSource?.packRecordId ?? ''))) continue;
        sourceOptions.push({ value: `draft:${draft.draftId}`, group: 'drafts',
          label: `${draft.document.name || draft.document.id} · ${draft.packSource?.label ?? draft.document.id}` });
      }
    }

    const pack = source.kind === 'pack' ? packs.get(source.packId) : undefined;
    const recovery = source.kind === 'draft' ? bank.find(draft => draft.draftId === source.draftId && (draft.dirty || draft.persisted)) : undefined;
    const available = source.kind === 'runtime' || Boolean(pack) || Boolean(recovery);
    if (!available) sourceOptions.push({ value: storyExplorerSourceValue(source), group: source.kind === 'pack' ? 'packs' : 'drafts',
      label: source.kind === 'pack' ? `不可用数据包 · ${source.packId}` : `不可用草稿 · ${source.draftId}` });
    const selectedPackSource = pack ? storyPackSource(pack) : recovery?.packSource;
    const copy = selectedPackSource && this.ctrl.workbenchContentRuntime?.workingCopies.get(selectedPackSource.packRecordId);
    const project = copy && cachedWorkingProject(copy);
    const catalogSignature = JSON.stringify(loaded.map(entry => [entry.packRecordId ?? entry.id, entry.contentDigest]));
    const key = JSON.stringify([storyExplorerSourceValue(source), selectedPackSource?.digest, copy?.revision, catalogSignature, this.documentSession.packQuery.getRunningPackRevision?.(),
      bank.map(draft => [draft.draftId, draft.dirty, draft.persisted, draft.packSource?.digest])]);
    if (source.kind === 'runtime') this.storyExplorerCatalog = undefined;
    else if (available && (this.storyExplorerCatalog?.key !== key || this.storyExplorerCatalog?.copy !== copy
      || this.storyExplorerCatalog?.project !== project)) this.storyExplorerCatalog = {
      key, copy, project, projection: selectedPackSource ? this.documentSession.readScopedSource(selectedPackSource, 'effective') : undefined,
    };
    const live = this.ctrl.game.registry;
    const drafts = !available ? [] : recovery ? [recovery] : bank.filter(draft => {
      if (!this.documentSession.hasRuntimePackSources) return source.kind === 'runtime';
      if (!draft.dirty && !draft.persisted) return false;
      const packId = draft.packSource?.packRecordId;
      if (!packId || draft.draftId === this.state.suspendedDraftId || !this.documentSession.draftMatchesRecord(draft, packs.get(packId))) return false;
      if (source.kind === 'pack') return source.packId === packId;
      const id = draft.entryOnly ?? draft.sourceId ?? draft.document.id;
      const owner = live.storyDirectoryContentOwner(id, draft.entryOnly ? 'entry' : 'story');
      return !owner || runtimePackId(this.documentSession.packQuery, owner) === packId;
    });
    const projection = !available || source.kind === 'runtime' ? undefined : this.storyExplorerCatalog?.projection;
    const dependencyHints = source.kind === 'pack' ? this.documentSession.packQuery.getPackCatalog?.().dependencies
      .filter(item => item.packId === source.packId && item.status !== 'enabled') ?? [] : [];
    const referenceIssues = (this.authoringProjectIndex?.referenceDiagnostics() ?? []).filter(item =>
      (source.kind !== 'pack' || item.recordId === source.packId)
      && (item.reference.status !== 'missing' || isWorkingReferenceNamespace({ authoringProjectIndex: this.authoringProjectIndex }, item.reference.value)
        || !item.reference.targetKinds?.some(kind => this.ctrl.game.hasRuntimeDefinition(kind, item.reference.value))));
    const duplicateDefinitions = source.kind === 'pack'
      ? (this.authoringProjectIndex?.search('') ?? []).filter(item => item.recordId === source.packId && item.declaration.state === 'duplicate') : [];
    const authoringDiagnostics = [
      ...dependencyHints.map(item => `${item.dependency}：${item.status === 'missing' ? '依赖包缺失' : '依赖包未启用'}`),
      ...referenceIssues.map(item => `${item.declaration.record.source.path}：${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} 的 ${item.reference.relation} 引用为 ${item.reference.status}`),
      ...duplicateDefinitions.map(item => `${item.declaration.record.source.path}：${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} ID 重复`),
    ];
    const sourceWarning = !available ? source.kind === 'pack'
      ? '该目录数据包来源已卸载。请重新载入该包，或切换到其他来源。'
      : '该目录草稿来源已不存在。请选择可用的目录来源。'
      : [projection?.sourceWarning, ...authoringDiagnostics].filter(Boolean).join('；') || undefined;
    this.cachedExplorerProjection = { source, sourceOptions, drafts,
      sourceRegistry: projection?.sourceRegistry, sourcePics: projection?.sourcePics, sourceWarning,
      authoringProjectIndex: this.authoringProjectIndex,
      sourceMod: pack?.modName ?? recovery?.packSource?.modName,
      runtimeScope: 'runtime', available };
    return this.cachedExplorerProjection;
  }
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
    const projection = this.syncStoryExplorerSource(normalized);
    if (this.canOpenFromExplorer(target, projection)) return this.storyBrowseSeed(target, source, projection);
  }
  private canOpenFromExplorer(target: StoryEditorTarget, projection: StoryExplorerProjection): boolean {
    if (!projection.available || this.documentSession.packQuery.isPackInteractionBlocked?.()) return false;
    if (projection.source.kind === 'draft') return projection.drafts.some(draft => storyDraftContains(draft, target));
    const registry = projection.sourceRegistry ?? this.ctrl.game.registry;
    if (projection.source.kind === 'pack') {
      const packId = projection.source.packId;
      if (this.ctrl.workbenchContentRuntime?.workingCopies.owns(packId)) {
        const index = projection.authoringProjectIndex;
        const table = target.kind === 'story' ? 'stories' : target.table ?? 'storyEntries';
        if (index) return index.resolve({ recordId: packId, table, key: target.id }).kind === 'unique';
      }
      const owner = registry.storyDirectoryContentOwner(target.id, target.kind);
      if (!projection.sourceRegistry && owner && runtimePackId(this.documentSession.packQuery, owner) !== packId) return false;
    }
    if (target.kind === 'story') return registry.stories.has(target.id)
      || projection.drafts.some(draft => !draft.entryOnly && draft.document.id === target.id);
    return storyEntries({ drafts: projection.drafts }, registry.storyEntries).has(target.id)
      || projection.drafts.some(draft => draft.entryOnly === target.id);
  }
  openFromExplorer(target: StoryEditorTarget, source = storyExplorerSourceValue(this.explorerState.source)): boolean {
    const normalizedSource = parseStoryExplorerSource(source);
    if (!normalizedSource) return false;
    const projection = this.syncStoryExplorerSource(normalizedSource);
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
    const projection = this.syncStoryExplorerSource(normalized);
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
    projection = this.syncStoryExplorerSource(parseStoryExplorerSource(source) ?? this.explorerState.source)): ReturnType<typeof createStoryTargetBrowseSeed> {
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
    return createStoryTargetBrowseSeed(this.state, documentSource, target, {
      resourceKey: storyBrowseIdentity(target, source, resourcePackId).resourceKey,
      reuseKey: matchedDraft && (matchedDraft.dirty || matchedDraft.persisted)
        ? storyBrowseIdentity(target, `draft:${matchedDraft.draftId}`).reuseKey
        : storyBrowseIdentity(target, documentSource, documentPackId).reuseKey,
    }, { name, packId: documentPackId, draftId: recovery?.draftId ?? matchedDraft?.draftId,
      entryType: target.kind === 'entry' ? storyEntryType(storyEntries(projection, registry.storyEntries).get(target.id)) : undefined });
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
      () => this.save(false, false),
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
    this.syncStoryExplorerSource();
    if (enteringWorkbench) this.ctrl.workbench.activeExplorerType = 'story';
    this.ctrl.render();
    if (this.browseInstances.active?.target?.view === 'blank') this.ctrl.workbench.saveDescriptions();
  }
  save(manual = false,refresh = true):boolean{return this.documentSession.save(manual,refresh);}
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
    if (!this.save(false, false)) return false;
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
    if (!duplicate && sameSource && this.state.target?.kind === target.kind && this.state.target.id === target.id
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
    this.syncStoryExplorerSource();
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
    const oldBinding = current?.querySelector<HTMLElement>('.story-editor-center')?.dataset.columnBinding;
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
    if (current && oldBinding !== host.querySelector<HTMLElement>('.story-editor-center')?.dataset.columnBinding) {
      this.setEditorScroll('center', 0);
      this.setEditorScroll('right', 0);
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
    if (!this.state.preview && this.pendingDirectoryReveal) {
      this.pendingDirectoryReveal = false;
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
      const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      if (body) body.scrollTop = this.documentSession.pendingEntryScroll;
      this.documentSession.pendingEntryScroll = undefined;
    }
    if (this.revealNodeId) {
      const nodeId = this.revealNodeId;
      const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      const node = [...(body?.querySelectorAll<HTMLElement>('[data-editor-node]') ?? [])].find(item => item.dataset.editorNode === nodeId);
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
    if (control === 'view' && (value === 'directory' || value === 'senders')) {
      this.explorerState.auxiliaryTool = value === 'senders' ? 'senders' : undefined;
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
    return this.regionBindings.bind(root,{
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
  private openNodeIdPrompt(nodeId: string, initialValue: string): void {
    const draftId = currentDraft(this.state)?.draftId;
    if (!draftId) return;
    const ctx = this.editorContext();
    const panel = this.ctrl.modal.open({ appearance: 'editor', title: '更改节点 ID', width: 440,
      body: `<p>建议使用便于辨认的手写 ID。ID 会定位已保存的播放游标；改名后旧游标将从 StoryEntry 重新开始。发布内容后尽量不要再改。</p><label class="editor-author-property">节点 ID<input data-story-generated-node-id value="${ctx.escapeHtml(initialValue)}" autocomplete="off"></label><p class="editor-author-error" data-story-generated-node-id-error hidden></p>`,
      footer: '<button type="button" class="modal-close">保留当前 ID</button><button type="button" class="primary-button" data-modal-action="rename-story-node-id">更改 ID</button>',
      onAction: action => {
        if (action !== 'rename-story-node-id' || currentDraft(this.state)?.draftId !== draftId) return;
        const input = panel.querySelector<HTMLInputElement>('[data-story-generated-node-id]');
        const requested = input?.value.trim() ?? '';
        if (!renameStoryNodeId(this.state, nodeId, requested)) {
          const error = panel.querySelector<HTMLElement>('[data-story-generated-node-id-error]');
          if (error) { error.textContent = '请输入合法且未被使用的节点 ID（字母开头，最多 64 个字母、数字、下划线或连字符）。'; error.hidden = false; }
          input?.focus();
          return;
        }
        this.state.error = null;
        this.ctrl.modal.close();
        this.requestRefresh();
      } });
    panel.querySelector<HTMLInputElement>('[data-story-generated-node-id]')?.focus();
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
    this.ctrl.activeEditorTheme()?.previewContent();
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
        if(!this.ctrl.nextTheme)this.ctrl.activeEditorTheme()?.previewContent(this.ctrl.game.colorSystem.runtimeTheme());
        this.ctrl.refreshTheme();return;
      }
      this.ctrl.activeEditorTheme()?.previewContent();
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
      state:()=>this.state,historicalState:()=>this.historicalBrowse?.state,registry:()=>this.documentSession.registry,
      isOpen:()=>this.isOpen(),writable:()=>this.documentSession.authorViewWritable,finishInput:()=>this.inlineText.finish(),
      workingTarget:()=>this.documentSession.workingTargetSource(),workingEntryExists:()=>this.documentSession.readWorkingTarget()?.kind==='entry',prepareWorking:(copy,target)=>this.prepareWorkingPreview(copy,target),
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
      visual:()=>this.ctrl.nextTheme?'next':'legacy',refresh:()=>this.requestRefresh(),
    };
  }

  /** Source owner supplies the frozen-content request and a revision/session lease;
   * StoryPreviewSession alone owns pending execution and resource publication. */
  private prepareWorkingPreview(copy:PackWorkingCopy,target:StoryAuthoringPreviewTarget){
    const canWrite=this.documentSession.authorViewGuard(),version=this.documentSession.authorFileView;
    const canPreview=()=>canWrite()||Boolean(version?.declaration?.choice
      &&version.generation===this.documentSession.authorFileView?.generation&&version.declaration.choice===this.documentSession.authorFileView.declaration?.choice);
    if(!canPreview())return;
    const runtime=this.ctrl.workbenchContentRuntime;
    if(!runtime)return;
    const browse=this.documentSession.activeBrowseInstance,source=this.documentSession.readWorkingTarget(),authorSession=runtime.workingCopies.workingStamp(copy);
    const sameView=()=>{
      if(!canPreview()||!this.isOpen()||this.documentSession.activeBrowseInstance.id!==browse.id||this.documentSession.activeBrowseInstance.state!==browse.state)return false;
      const live=this.documentSession.workingTargetSource();
      if(!live||live.copy.recordId!==copy.recordId||live.id!==source?.id||live.kind!==source?.kind)return false;
      const session=runtime.workingCopies.workingStamp(live.copy);
      return session?.recordEpoch===authorSession?.recordEpoch&&session?.sessionId===authorSession?.sessionId;
    };
    return {sameView,start:(current:()=>boolean)=>runtime.createWorkingStoryAuthoringPreview(copy,target,source&&{
      path:source.path,kind:source.kind,id:source.id,current,
      onRecordError:()=>this.ctrl.toast.show('引擎已组织此稿，但无法记录可运行版本。','error'),
    })};
  }
  private closeAuthoringPreview():void{this.previewSession.close();}
  executePreviewCommand(action:'preview'|'close-preview',target:HTMLElement):void{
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
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const stories = storyReferenceDocuments(ctx, this.state);
    const entries = storyEntries(this.state, ctx.game.registry.storyEntries);
    const linked = root.querySelector('[data-linked-story-attachment]') ? this.readSelectedStoryReference(this.authoringProjectIndex) : undefined;
    prepareReferenceNavi(root, target => this.documentSession.hasTarget(target), {
      ctx, resolve: target => resolveStoryIdentity(target, stories, entries),
      linkedStoryDraft: this.linkedStoryInput?.current() ? this.linkedStoryInput.input : undefined,
      linkedStoryLabel: linked?.status === 'ready' ? linked.title : undefined,
      readOnly,
    });
    if (linked) prepareLinkedStoryAttachment(root, ctx, linked);
  }

  private readSelectedStoryReference(index: StoryEditorController['authoringProjectIndex']): SelectedStoryReference {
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
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    this.selectionNaviOpen = true;
    const fieldChoices = new Set(referenceChoices(field).filter(row => !row.disabled).map(row => row.value));
    const storyRows = kind === 'story' ? conditionReferenceChoices(ctx, this.state, kind, [])
      : kind === 'entry' || kind === 'activeEntry' || kind === 'passiveEntry'
        ? conditionReferenceChoices(ctx, this.state, kind, []).filter(row => fieldChoices.has(row.value)) : undefined;
    openReferenceNavi(this.ctrl.modal, ctx, field, {
      storyRows,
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
      const catalog = this.documentSession.packQuery.getPackCatalog?.().entries.find(entry => (entry.packRecordId ?? entry.id) === packId);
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
      this.requestRefresh();
      return true;
    }, () => { this.editorDialog = undefined; });
  }

  private closeEditorDialog(): void {
    if (this.editorDialog?.isConnected) this.ctrl.modal.close();
    this.editorDialog = undefined;
  }

  private directoryReferences(packId: string, id: string, automatic: boolean) {
    const own = this.documentSession.packSource(packId)?.modName;
    const refs=createDirectoryReferenceProjection(this.state.sourceSelection??'');
    const add=refs.add;
    for (const draft of [...this.state.drafts, ...(this.state.parkedDrafts ?? [])]) {
      if (automatic && (draft.packSource?.modName ?? draft.document.id.split(':')[0]) === own) continue;
      const parked = !this.state.drafts.includes(draft);
      add(storyDirectoryReferences(id, {
        stories: draft.entryOnly ? [] : [draft.document], activeStories: draft.authoring?.activeStories ?? [], passiveStories: draft.authoring?.passiveStories ?? [],
      }), parked ? `draft:${draft.draftId}` : undefined, '草稿');
    }
    for (const entry of this.documentSession.storyPackEntries()) {
      const recordId = entry.packRecordId ?? entry.id;
      if (recordId === packId ? automatic : entry.modName === own) continue;
      const copy = this.ctrl.workbenchContentRuntime?.workingCopies.get(recordId);
      const project = copy && cachedWorkingProject(copy);
      if (copy && !project) void readWorkingProject(copy).then(() => this.ctrl.render(), () => {});
      if (project?.status === 'complete') {
        add(storyDirectoryReferences(id, project.datapack), `pack:${recordId}`, `${entry.name} · ${entry.version}`);
        continue;
      }
      if (this.ctrl.workbenchContentRuntime?.workingCopies.isAuthorView(recordId)) {
        if (project) add(storyDirectoryReferences(id, storyDatapackFromProject(project, entry.modName)),
          `pack:${recordId}`, `${entry.name} · ${entry.version}`);
        continue;
      }
      const root = this.documentSession.packQuery.getPackRecord?.(recordId)?.datapack
        ?? this.documentSession.packQuery.getStoryPackSources?.(storyPackSource(entry)).datapacks.at(-1);
      if (root?.modName === entry.modName) add(storyDirectoryReferences(id, root), `pack:${recordId}`, `${entry.name} · ${entry.version}`);
    }
    const registry = this.documentSession.registry;
    add(storyDirectoryReferences(id, {
      storyDirectories: [...registry.storyDirectories.values()].filter(row => row.modName !== own).map(row => row.definition),
      stories: [...registry.stories.values()].filter(row => registry.storyDirectoryContentOwner(row.id, 'story') !== own),
      activeStories: [...registry.activeStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
      passiveStories: [...registry.passiveStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
    }));
    return refs.values();
  }

  private saveWorkingDirectory(copies: RuntimeWorkingCopyPort, packId: string,
    updates: readonly StoryDirectoryDef[], remove: boolean, creationPath?: string): void {
    const copy = copies.get(packId);
    if (!copy) throw new Error('目录来源的工作副本不可用。');
    const files = workingDefinitionFiles(copy, ['storyDirectories']);
    if (!updates.length || new Set(updates.map(row => row.id)).size !== updates.length) throw new Error('目录提交需使用唯一的定义 ID。');
    const edits: WorkingDefinitionChange[] = updates.map(update => {
      const matches = files.filter(file => file.rows.some(row => row.id === update.id));
      if (matches.length > 1) throw new Error(`无法唯一定位目录 ${update.id}。`);
      const present = matches[0];
      if (present) {
        if (creationPath !== undefined) throw new Error(`已有同 ID 的目录 ${update.id}。`);
        const old = present.rows.find(row => row.id === update.id)!.value;
        if (!remove && (old.initId !== update.initId || old.characterId !== update.characterId)) throw new Error('目录身份和 Init 在建立后固定。');
        return remove ? { kind: 'remove', path: present.path, table: 'storyDirectories', id: update.id }
          : { kind: 'replace', path: present.path, table: 'storyDirectories', id: update.id, value: { ...update } };
      }
      if (!remove && copy.entityFileMod) return { kind: 'add', path: '', table: 'storyDirectories', id: update.id, value: { ...update } };
      const targets = files.filter(file => Array.isArray(file.document.storyDirectories));
      const candidates = targets.length ? targets : copy.source === 'generated' ? files : [];
      const target = creationPath !== undefined ? candidates.find(file => file.path === creationPath)
        : candidates.length === 1 ? candidates[0] : undefined;
      if (remove || !target) throw new Error(`无法确定 ${update.id} 的目录文件。`);
      return { kind: 'add', path: target.path, table: 'storyDirectories', id: update.id, value: { ...update } };
    });
    const next = this.documentSession.changeWorkingDefinitions(copies, packId, copy.revision, edits);
    void copies.flush(next).catch(error => this.ctrl.toast.show(`目录工作文件保存失败：${String(error)}`, 'error'));
  }

  private placeWorkingDocument(copies: RuntimeWorkingCopyPort, packId: string, kind: 'story' | 'entry', id: string,
    initId: string, placement: Omit<StoryEntryDirectoryPlacement, 'initId'> | undefined): string | undefined {
    try {
      const copy = copies.get(packId);
      if (!copy) throw new Error('归档目标的工作副本不可用。');
      const files = workingDefinitionFiles(copy, kind === 'story' ? ['stories'] : ['activeStories', 'passiveStories']);
      const locations = files.flatMap(file => file.rows.filter(row => row.id === id).map(row => ({ ...row, path: file.path })));
      if (locations.length !== 1) throw new Error(`无法唯一定位归档目标 ${id}。`);
      const { path, table, value } = locations[0];
      const next = { ...value };
      if (kind === 'story') {
        delete next.directoryId;
        delete next.hierarchyString;
        if (placement) {
          if (initId) next.initId = initId;
          if (placement.directoryId) next.directoryId = placement.directoryId;
          if (placement.hierarchyString) next.hierarchyString = placement.hierarchyString;
        }
      } else {
        if (!Array.isArray(value.availableInits) || value.availableInits.length && !value.availableInits.includes(initId)) {
          throw new Error('此入口不适用于该世界线。');
        }
        if (value.directoryPlacements !== undefined && !Array.isArray(value.directoryPlacements)) throw new Error('归档字段格式无效。');
        const placements = (value.directoryPlacements as StoryEntryDirectoryPlacement[] | undefined)?.filter(row => row.initId !== initId) ?? [];
        if (placement) placements.push({ initId, ...placement });
        if (placements.length) next.directoryPlacements = placements;
        else delete next.directoryPlacements;
      }
      const changed = this.documentSession.changeWorkingDefinitions(copies, packId, copy.revision, retainedDefinitionFields({ path, table, id }, value, next));
      void copies.flush(changed).catch(error => this.ctrl.toast.show(`归档工作文件保存失败：${String(error)}`, 'error'));
      this.ctrl.toast.show('归档位置已写入工作文件。');
    } catch (error) { return error instanceof Error ? error.message : String(error); }
  }

  private buildDirectoryManagement(state: StoryDirectoryManagementState, historical?: Parameters<typeof createStoryDirectoryManagement>[2]) {
    const resource = state.resource;
    const source = parseStoryExplorerSource(resource.sourceKey) ?? { kind: 'runtime' as const };
    const sourceProjection = this.syncStoryExplorerSource(source);
    const archiveSource = state.archiveTarget && state.archiveTarget.sourceKey !== resource.sourceKey
      ? parseStoryExplorerSource(state.archiveTarget.sourceKey) : undefined;
    const archiveProjection = archiveSource ? this.syncStoryExplorerSource(archiveSource) : sourceProjection;
    const sourceGame=storySourceGame(this.ctrl.game,sourceProjection);
    const input=this.ctrl.nextTheme?this.ctrl.themedContext().next?.input:undefined;
    const ctx=input?createNextUIContext(sourceGame,input):createUIContext(sourceGame);
    const registry = ctx.game.registry;
    const directoryDrafts = [...new Map([...sourceProjection.drafts, ...archiveProjection.drafts].map(draft => [draft.draftId, draft])).values()];
    const archiveRegistry = archiveProjection.sourceRegistry ?? registry;
    const entryRegistry = new Map([...registry.storyEntries, ...archiveRegistry.storyEntries]);
    const entries = new Map(storyEntries({ drafts: directoryDrafts }, entryRegistry));
    const targetRef = state.archiveTarget;
    const id = targetRef?.id;
    const stories = new Map<string, StoryDirectoryDocument>([...registry.stories, ...archiveRegistry.stories]);
    for (const item of directoryDrafts) {
      if (item.sourceId && item.sourceId !== item.document.id) stories.delete(item.sourceId);
      if (!item.entryOnly || !stories.has(item.document.id)) stories.set(item.document.id, item.document);
    }
    const modName = targetRef?.modName ?? (id ? registry.storyDirectoryContentOwner(id, targetRef?.kind) ?? id.split(':')[0] : undefined);
    const selection = resource.sourceKey;
    const binding = state.writeBinding;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const workingCopyId = binding && this.documentSession.packSource(binding.packRecordId) && copies?.owns(binding.packRecordId)
      ? binding.packRecordId : undefined;
    const directoryFiles = () => {
      const copy = workingCopyId && copies?.get(workingCopyId);
      return copy ? workingDefinitionFiles(copy, ['storyDirectories']) : [];
    };
    const directoryCopy = workingCopyId && copies?.get(workingCopyId);
    const archiveCopy = targetRef?.targetPackId && this.documentSession.packSource(targetRef.targetPackId) && copies?.get(targetRef.targetPackId);
    const ownerOf = (copy: PackWorkingCopy) => JSON.stringify([copy.recordId, copy.sourceVersion,
      copies?.authorSnapshot(copy.recordId)?.root?.recordEpoch]);
    const directoryOwner = directoryCopy ? ownerOf(directoryCopy) : undefined;
    const archiveOwner = archiveCopy ? ownerOf(archiveCopy) : undefined;
    let workingIssue: string | undefined;
    if (workingCopyId) {
      try { directoryFiles(); } catch (error) { workingIssue = error instanceof Error ? error.message : String(error); }
    }
    for (const copy of new Set([directoryCopy, archiveCopy])) {
      if (!copy) continue;
      try {
        const files = workingDefinitionFiles(copy, ['stories', 'activeStories', 'passiveStories']);
        const original = this.documentSession.packQuery.getPackRecord?.(copy.recordId)?.datapack;
        for (const row of original?.stories ?? []) stories.delete(row.id);
        for (const row of [...(original?.activeStories ?? []), ...(original?.passiveStories ?? [])]) entries.delete(row.id);
        for (const { rows } of files) for (const row of rows) {
          if (row.table === 'stories' && typeof row.value.name === 'string') stories.set(row.id, row.value as unknown as StoryDirectoryDocument);
          else if ((row.table === 'activeStories' || row.table === 'passiveStories') && typeof row.value.storyId === 'string'
            && Array.isArray(row.value.availableInits) && row.value.activation && typeof row.value.activation === 'object') {
            entries.set(row.id, row.value as unknown as StoryEntryDef);
          }
        }
      } catch (error) { workingIssue = error instanceof Error ? error.message : String(error); }
    }
    const packSource = binding && this.documentSession.packSource(binding.packRecordId);
    const creatingPackDirectory = binding?.purpose === 'new-directory';
    const sourceLabel = packSource
      ? `${packSource.label}${creatingPackDirectory || !selection ? ' · 目录资料保存后需应用到当前游戏' : ''}`
      : sourceProjection.sourceOptions.find(item => item.value === selection)?.label ?? '当前游戏';
    return createStoryDirectoryManagement(ctx, {
      state, stories, entries, directoryOwner, archiveOwner,
      canCreateWorkingDirectory: Boolean(copies),
      setupPacks: copies ? [...new Set([binding?.packRecordId, targetRef?.targetPackId])]
        .filter((id): id is string => Boolean(id && this.documentSession.packSource(id) && !copies.owns(id))) : [],
      defaultEntityFiles: Boolean(directoryCopy && directoryCopy.entityFileMod),
      directoryCreationFiles: directoryCopy && !directoryCopy.entityFileMod && !workingIssue ? directoryFiles()
        .filter(file => directoryCopy.source === 'generated' || Array.isArray(file.document.storyDirectories)).map(file => file.path) : undefined,
      appliedCatalog: () => this.ctrl.game.registry,
      sourceMod: sourceProjection.sourceMod,
      initIds: sidebarInitIds(ctx, sourceProjection), contentOwner: editorDirectoryContentOwner(ctx, sourceProjection),
      sourceLabel: workingIssue ?? sourceLabel,
      workingDirectories: workingCopyId && !workingIssue ? () => directoryFiles().flatMap(file => file.rows.flatMap(row =>
        typeof row.value.initId === 'string' ? [row.value as unknown as StoryDirectoryDef] : [])) : undefined,
      writeField: workingCopyId && copies && !workingIssue ? (id, field, value) => {
        try {
          const copy = copies.get(workingCopyId);
          const matches = directoryFiles().filter(file => file.rows.some(row => row.id === id));
          if (!copy || matches.length !== 1) throw new Error(`无法唯一定位目录 ${id}。`);
          if (field === 'acceptExternalEntries' && value === false
            && matches[0].rows.find(row => row.id === id)?.value.acceptExternalEntries === true
            && this.directoryReferences(workingCopyId, id, true).some(reference => reference.kind === 'entry')) {
            throw new Error('目录仍有外部 Entry 引用，请先调整归档。');
          }
          const next = this.documentSession.changeWorkingDefinitions(copies, workingCopyId, copy.revision, [
            { kind: 'field', path: matches[0].path, table: 'storyDirectories', id, field,
              raw: value === undefined ? '' : String(value), asText: typeof value === 'string', unset: value === undefined },
          ]);
          void copies.flush(next).catch(error => this.ctrl.toast.show(`目录工作文件保存失败：${String(error)}`, 'error'));
          return { ok: true, message: '资料已写入工作文件，待返回游戏应用。' };
        } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
      } : undefined,
      references: (packId, node) => this.directoryReferences(packId, node.id, node.source === 'AutoCreated'),
      save: workingCopyId && copies && !workingIssue ? (packId, directory, remove, creationPath) => {
        if (packId !== workingCopyId) return { ok: false, message: '当前目录工作副本来源已变化。' };
        try {
          this.saveWorkingDirectory(copies, packId, 'id' in directory ? [directory] : directory, Boolean(remove), creationPath);
          this.pendingDirectoryReveal = true;
          return { ok: true, message: '目录已写入工作文件，正在保存。返回游戏时应用。' };
        } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
      } : undefined,
      place: (initId, placement) => {
        if (placement?.order !== undefined && !Number.isFinite(placement.order)) return '请填写有效的顺序。';
        if (!id || !targetRef?.targetPackId || !copies?.owns(targetRef.targetPackId)) return '请先建立归档目标的工作副本。';
        return this.placeWorkingDocument(copies, targetRef.targetPackId, targetRef.kind, id, initId, placement);
      },
    }, historical);
  }

  private editEntryCatalog(trigger: HTMLElement, draft: StoryDraft): void {
    const table = trigger.dataset.authoringCatalog;
    if (table !== 'activeStories' && table !== 'passiveStories') return;
    const index = Number(trigger.dataset.authoringIndex);
    const entry = draft.authoring?.[table][index];
    if (!entry || this.state.target?.kind !== 'entry' || this.state.target.id !== entry.id) return;
    const scope = '$authoring';
    const path = [table, index, 'catalog'];
    const pendingOrderKey = structuredKey(draft, scope, [...path, 'order']);
    const signature = JSON.stringify(entry.catalog);
    const entries = storyEntries(this.state, this.documentSession.registry.storyEntries);
    const editTargets = this.catalogEditTargets(entries);
    const originalCatalogs = new Map([...entries].map(([id, row]) => [id, JSON.stringify(row.catalog)]));
    const draftNames = new Map(this.state.drafts.map(item => [item.document.id, item.document.name]));
    const ctx = this.editorContext();
    this.closeEditorDialog();
    this.editorDialog = openStoryCatalogDialog(this.ctrl.modal, ctx, trigger, {
      entry,
      entries,
      storyName: id => draftNames.get(id) ?? ctx.game.registry.stories.get(id)?.name,
      canEdit: row => editTargets.has(row.id),
      memory: this.catalogMemory,
      pendingOrder: draft.structuredInputs?.[pendingOrderKey]?.text,
      beforeRemove: element => this.ctrl.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: (value, orders) => {
        if (!this.isOpen() || this.writeBlocked || this.state.target?.kind !== 'entry' || this.state.target.id !== entry.id
          || currentAuthoringDraft(this.state) !== draft || draft.authoring?.[table][index] !== entry
          || JSON.stringify(entry.catalog) !== signature) return '目录位置已变化，请关闭后重新打开。';
        const live = storyEntries(this.state, this.documentSession.registry.storyEntries);
        const changes = new Map<string, StoryEntryDef['catalog']>();
        if (JSON.stringify(value) !== signature || editTargets.has(entry.id) && draft.structuredInputs?.[pendingOrderKey]) changes.set(entry.id, value);
        for (const [id, order] of orders) {
          const peer = live.get(id);
          if (!peer?.catalog || JSON.stringify(peer.catalog) !== originalCatalogs.get(id)) return '同级条目的目录位置已变化，请重新打开。';
          if (peer.catalog.order === order) continue;
          const catalog = { ...peer.catalog };
          if (order === undefined) delete catalog.order;
          else catalog.order = order;
          changes.set(id, catalog);
        }
        if (!changes.size) return;
        const liveTargets = this.catalogEditTargets(new Map([...live].filter(([id]) => changes.has(id))));
        const candidate = { ...this.state, drafts: [...this.state.drafts] };
        const writes: { owner: StoryDraft; row: StoryEntryDef; catalog: StoryEntryDef['catalog']; packId: string; path: ValuePath }[] = [];
        try {
          for (const [id, catalog] of changes) {
            const pack = liveTargets.get(id);
            const peer = live.get(id);
            if (!pack || pack.packRecordId !== editTargets.get(id)?.packRecordId || !peer) return '条目所属 Mod 已不再可编辑，请重新打开。';
            const ownerTable = peer.activation.kind === 'active' ? 'activeStories' : 'passiveStories';
            const owners = candidate.drafts.filter(item => item.authoring?.[ownerTable].some(row => row.id === id));
            if (owners.length > 1) return '条目在多个草稿中存在，请先处理冲突。';
            let owner: StoryDraft | undefined = owners[0];
            if (!owner) {
              const source = this.documentSession.registry.stories.get(peer.storyId) ?? pack.datapack.stories.find(story => story.id === peer.storyId);
              if (!source || !selectStory(candidate, `source:${peer.storyId}`, new Map([[source.id, source]]))) return '找不到条目所属 Story。';
              owner = currentDraft(candidate);
              if (!owner) return '找不到条目所属草稿。';
              if (this.state.drafts.includes(owner)) {
                const position = candidate.drafts.indexOf(owner);
                owner = { ...owner };
                candidate.drafts[position] = owner;
              }
              hydrateStoryAuthoring(owner, this.documentSession.registry);
            }
            const rowIndex = owner.authoring?.[ownerTable].findIndex(row => row.id === id) ?? -1;
            const row = owner.authoring?.[ownerTable][rowIndex];
            if (!row) return '找不到条目所属草稿。';
            if (this.state.sourceOptions && !owner.packSource) {
              owner.packSource = this.documentSession.packSource(pack.packRecordId);
              owner.targetPackId = pack.packRecordId;
            }
            const checked = { ...row };
            if (catalog) checked.catalog = catalog;
            else delete checked.catalog;
            validateStoryAuthoringShape({ ...emptyStoryAuthoring(), [ownerTable]: [checked] }, true);
            writes.push({ owner, row, catalog, packId: pack.packRecordId, path: [ownerTable, rowIndex, 'catalog'] });
          }
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        }
        for (const write of writes) {
          if (write.catalog) write.row.catalog = write.catalog;
          else delete write.row.catalog;
          write.owner.targetPackId ??= write.packId;
          write.owner.dirty = true;
          const key = structuredKey(write.owner, scope, write.path);
          for (const input of Object.keys(write.owner.structuredInputs ?? {})) {
            if (input === key || input.startsWith(key.slice(0, -1) + ',')) delete write.owner.structuredInputs![input];
          }
        }
        this.state.drafts = candidate.drafts;
        this.requestRefresh();
      },
    });
  }

  private catalogEditTargets(entries: ReadonlyMap<string, StoryEntryDef>) {
    const packs = storyEditingMods(this.ctrl.game).flatMap(pack => {
      try {
        const { record } = storyEditingMod(this.ctrl.game, pack.packRecordId ?? pack.id);
        return [{ record, stories: new Set(record.datapack.stories.map(story => story.id)),
          entries: new Set([...(record.datapack.activeStories ?? []), ...(record.datapack.passiveStories ?? [])].map(row => row.id)) }];
      } catch {
        return [];
      }
    });
    const owners = new Map(this.state.drafts.flatMap(draft =>
      [...(draft.authoring?.activeStories ?? []), ...(draft.authoring?.passiveStories ?? [])].map(row => [row.id, draft] as const)));
    const targets = new Map<string, (typeof packs)[number]['record']>();
    for (const [id, row] of entries) {
      const owner = owners.get(id);
      const matches = packs.filter(pack => {
        if (this.state.sourceOptions && pack.record.packRecordId !== currentAuthoringDraft(this.state)?.targetPackId) return false;
        if (owner?.targetPackId && owner.targetPackId !== pack.record.packRecordId) return false;
        const mod = pack.record.manifest.modName;
        const ownsStory = pack.stories.has(row.storyId)
          || owner?.targetPackId === pack.record.packRecordId && row.storyId.startsWith(`${mod}:`);
        return (this.state.sourceOptions && pack.entries.has(id)) || ownsStory && (pack.entries.has(id) || owner?.document.id === row.storyId && id.startsWith(`${mod}:`));
      });
      if (matches.length === 1) targets.set(id, matches[0].record);
    }
    return targets;
  }

  private editChoiceCondition(trigger:HTMLButtonElement):void{
    const identity=(working:ReturnType<StoryDocumentSession['readWorkingTarget']>)=>working?{recordId:working.copy.recordId,path:working.path,rowId:working.row.id}:undefined;
    const panel=editChoiceCondition({
      state:this.state,modal:this.ctrl.modal,context:()=>({...this.editorContext(),authoringProjectIndex:this.authoringProjectIndex}),
      writeBlocked:()=>this.writeBlocked,isOpen:()=>this.isOpen(),
      selection:element=>{const working=this.documentSession.readWorkingTarget();return {working:identity(working),fileNode:this.selectedWorkingNode(element,working)};},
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
      const added = appendNode(this.state, action === 'send' ? 'text' : action, storySenders(this.editorContext()));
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
