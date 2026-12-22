import { copyPaletteSlot, createPaletteSlot, paintFromLabel } from '../../engine/theme-next/palette-document';
import { referenceFields, resolveReference } from '../workspace/author-reference';
import { previewCommand } from './document-actions';
import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import { AuthorViewSave, authorViewSaveLabel, type AuthorViewSaveResult } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';
import { applyContentChange, planContentChange, type ContentChangePlan } from '../../data-services/authoring/content-change-plan';
import type { ContentQuery } from '../../data-services/authoring/content-query';
import { storyNaviRows, type NaviRow } from '../workspace/author-navi';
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
import { editorDirectoryClick, setEditorDirectoryExpanded } from '../workspace/editor-directory';
import { currentRelatedFlagCatalog, currentStoryFlagCatalog } from './flag-catalog-view';
import { changeEntryActivation, defaultEntryActivation, type EntryActivation } from './entry-activation';
import { storyEntryType, type ActiveStoryEntry, type PassiveStoryEntry, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, STORY_AUTHORING_TABLES, validateStoryAuthoringShape } from '../../data-services/authoring/story-authoring';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../../data-services/authoring/story-definition-projection';
import { storyDirectoryReferences, type StoryDirectoryReference } from '../../data-services/authoring/story-directory-references';
import type { StoryDirectoryDocument } from '../../arona-clicker/content/story/story-directory';
import { acceptEditorStoryRename, knownModStoryIds, planEditorStoryRename, storyEditingMod, storyEditingMods } from './identity';
import { bindFlagTableNode, canBindFlagTableNode } from './flag-table-binding';
import { copyStoryNode, pasteStoryNode, type StoryNodeClipboard } from './node-clipboard';
import { StoryNodeContextMenu } from './node-context-menu';
import { openStoryEditorDialog } from './editor-dialog';
import { openStoryCardGradientDialog } from './card-gradient-dialog';
import { storyCardStyle } from './target-view';
import { isActiveEditingPack, openActiveEditingPackPicker } from '../components/shared/active-editing-pack-picker';
import { openStoryCatalogDialog, type CatalogDialogMemory } from './catalog-dialog';
import { createStoryDirectoryManagement } from './directory-management';
import { createStoryDirectoryManagementState, restoreDirectoryPreview, type StoryDirectoryArchiveTarget, type StoryDirectoryManagementState, type StoryDirectoryResourceRef } from './directory-management-state';
import { createStoryDirectoryBrowseSeed, directoryBrowseStateIsDirty, storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, type StoryDirectoryBrowseState } from './directory-instance';
import { openConditionTreeDialog } from './condition-tree-dialog';
import { conditionReferenceChoices } from './condition-reference-navi';
import { isWorkingReferenceNamespace, storyReferenceDocuments } from './property-options';
import { resolveStoryIdentity } from '../components/story/story-identity';
import { entryConditionField, STORY_CONDITION_TARGETS } from './condition-fields';
import { openReferenceNavi, prepareReferenceNavi, referenceChoices, type ReferenceField } from './reference-navi';
import { hydrateStoryAuthoring, storyEntryDigest, structuredKey, structuredRoot, editStructuredValue, writeStructuredValue, constructStructuredValue, compileStoryAuthoring, copyStoryIdentity, addStoryAuthoringRow } from './authoring-model';
import { ENTRY_FIELD_SEEDS } from './authoring-view';
import { storyRelationsForView, relationEntry, storyRelationTarget } from './relations-model';
import { buildAuthorStoryAnalysis, type AuthorStoryAnalysis, type AuthorStorySource, type AuthorStorySelection } from './author-story-analysis';
import { buildStoryFlagCatalog, flagImportKey, renameStoryCatalogFlag, storyFlagNames, storyFlagRenameUses } from './flag-catalog';
import { openLocalFlagNavi } from './local-flag-navi';
import { RequiredFlagDropdown, requiredFlagOptions } from './required-flag-dropdown';
import { StoryInlineTextEditor } from './inline-text';
import { parseLocalFlagInput } from './flag-fields';
import { currentAuthoringDraft, storyEditorTargetKey, storyEntries, storyPreviewEntries, suspendedStoryDraft, type StoryDraft, type StoryEditorState, type StoryEditorTarget, type StoryEditorVisit } from './model';
import { entryOutcomeReferenceIssue, entryOutcomeRow, isEntryOutcomeField } from './working-entry-outcomes';
import { locateWorkingPool, openWorkingPoolDialog, poolCycle, workingPoolKey, workingPoolLinks, workingPoolOptions, type WorkingPoolAddress } from './working-pool-editor';
import { workingEntryReferenceBlockers } from './working-entry-commands';
import { parseEntityId } from '../../engine/core/entity-id';
import { workingEntryInput } from './working-entry-fields';
import { storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';
import { formatProjectDiagnostic } from '../../data-services/datapack/project-source';
import { validateStoryEntryActivation } from '../../data-services/validation/story-entry';
import { storyReferenceOptions } from './property-options';
import { openWorkingListDialog } from '../workspace/working-list-controls';
import { openLegacyDraftReview, workingDefinitionButton } from '../workspace/pack-working-definitions';
import { changeWorkingDefinitions, retainedDefinitionFields, restoreWorkingDefinitions, workingDefinitionFiles, workingEntityFiles, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { StoryDirectoryDef, StoryEntryDirectoryPlacement } from '../../data-services/contracts/story-directory';
import { presetValue, readStructuredInput, setValueAt, valueAt, type ValuePath } from './structured-value';
import type { StoryAuthoringPatch, StoryAuthoringPreview, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryPreviewDecision } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { UIController } from '../controller/controller';
import type { PanelState } from '../components/shared/app-shell';
import type { UIContext } from '../runtime/context';
import { createUIContext, createNextUIContext } from '../runtime/context';
import { createThemedUIContext } from '../controller/controller-theme';
import { appendNode, bindStoryNodeToChoiceOption, bindStoryNodeToFlagReader, canBindStoryNodeToChoiceOption, canBindStoryNodeToFlagReader, composer, createStoryEditorState, createStoryTalklet, currentDraft, currentNode, deleteNode, editNode, editNodeFlag, isGeneratedStoryNodeId, moveNode, moveNodeToInsertionPoint, newStory, renameStory, renameStoryChoiceOptionId, renameStoryLocalFlag, renameStoryNodeId, selectStory, setInsertionPoint, storyDefinitionFromDraft, suggestStoryNodeId, unbindStoryNodeFromChoiceOption, type StoryDraftDocument, type StoryDraftNode } from './model';
import { StoryDraftPersistence } from './persistence';
import { ImageStore } from '../../data-services/assets/image-store';
import { PicService } from '../../data-services/assets/pic-service';
import { cachedWorkingProject, readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { PackCatalogEntry, PackCatalogReadModel, PackCatalogRecord, StoryPackSource } from '../../arona-clicker/contracts/runtime/runtime';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import { createStoryExplorerState, parseStoryExplorerSource, runningStoryPacks, storyDatapackFromProject, storyExplorerSourceValue, storyPackCatalog, storyPackSource, storySourceGame,
  type StoryPackEntry, type StoryExplorerProjection } from './pack-source';
import { createStoryDirectoryBusinessProjection, createStoryEditorBusinessColumns, describeStoryEditorExplorer, storyEditorBusinessChrome, storyEditorDocumentName, storySenders } from './view';
import { editorLayout, editorWorkspaceViewAttributes, isEditorWorkspaceSlotVisible, setEditorWorkspaceView, type EditorWorkspaceView } from '../workspace/editor-workspace';
import { captureStoryBrowseInstanceState, captureStoryInstanceState, restoreStoryBrowseInstanceState, restoreStoryInstanceState, createEmptyStoryBrowseInstance, createStoryBrowseInstanceSeed, createStoryTargetBrowseSeed, storyBrowseIdentity, storyBrowseInstancePresentation, editorPanels, storyEditorEdges, storyWorkType, type EditorScroll, type StoryBrowseInstance, type StoryBrowseInstanceState, type StoryInstanceScroll } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { type EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import { buildStoryExplorerNodes, editorDirectoryContentOwner, sidebarInitIds } from './sidebar-tree';
import { refreshEditorDirectoryScrollbars } from '../workspace/editor-directory-scroll';
import { editorExplorerScroll, refreshEditorExplorerColumn, type EditorExplorerProvider } from '../workspace/editor-explorer-column';
import { storyEditorSceneTarget } from './scene-view';
import { patchEditorDOM } from '../workspace/editor-dom';
import { captureWorkspaceScroll, restoreWorkspaceScroll, type WorkspaceScrollPosition } from '../interaction/workspace-scroll';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';
import { hasStoryNodeOverlay } from './property-fields';
import { addRow, editProperty, editStoryNodeBody, moveRowBy, readProperty, removeProperty, removeRow, selectBranch, selectDiscriminant, selectLiteralKind, selectNodeType, selectThemeScope, storyNodeBodyPath, toggleOptional, rowIdAt } from './property-model';
import type { Discriminator, PropertyPath } from './property-model';

const DISCRIMINATORS: readonly string[] = ['kind', 'command', 'op', 'entryType', 'mode', 'valueKind', 'type', 'entityKind'];
const STORY_EDITOR_DRAG_TYPE = 'application/x-acprogram-story-editor';
type StoryEditorDragItem = { version: 1; draftId: string; nodeId: string } &
  ({ kind: 'story-node' } | { kind: 'story-flag'; flagName: string; optionId?: string });
function readStoryDragItem(event: DragEvent): StoryEditorDragItem | undefined {
  const raw = event.dataTransfer?.getData(STORY_EDITOR_DRAG_TYPE);
  if (!raw) return;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return;
    const item = value as Partial<StoryEditorDragItem>;
    return item.version === 1 && typeof item.draftId === 'string' && typeof item.nodeId === 'string'
      && (item.kind === 'story-node' || item.kind === 'story-flag' && typeof item.flagName === 'string' && (item.optionId === undefined || typeof item.optionId === 'string'))
      ? item as StoryEditorDragItem : undefined;
  } catch { return; }
}
function hasFlowFlag(node: StoryDraftNode, flagName: string, optionId?: string): boolean {
  if (optionId === undefined) return node.requiresFlag === flagName;
  if (node.type !== 'click' || node.interaction.kind !== 'choice') return false;
  const option = node.interaction.options?.find(option => option.id === optionId);
  return option?.requiresFlag === flagName || Array.isArray(option?.marks) && option.marks.includes(flagName);
}
function storyDropAnchor(target: Element | null, clientY: number, nodes: readonly { id: string }[]): string | null | undefined {
  const dropTarget = target?.closest<HTMLElement>('[data-story-drop-target]');
  if (dropTarget?.dataset.storyDropTarget === 'insertion-point') {
    if (dropTarget.hasAttribute('data-story-insertion-end')) return null;
    return dropTarget.dataset.storyInsertionBefore;
  }
  if (dropTarget?.dataset.storyDropTarget === 'story-node') {
    const nodeId = dropTarget.dataset.editorNode;
    const index = nodes.findIndex(node => node.id === nodeId);
    if (index < 0) return undefined;
    const rect = dropTarget.getBoundingClientRect();
    return clientY < rect.top + rect.height / 2 ? nodeId! : nodes[index + 1]?.id ?? null;
  }
  return undefined;
}
function workingDropAnchor(flow: HTMLElement, event: DragEvent): string | null | undefined {
  const nodes = [...flow.querySelectorAll<HTMLElement>(':scope > [data-editor-node]')].map(node => ({ id: node.dataset.editorNode! }));
  return storyDropAnchor(event.target instanceof Element ? event.target : null, event.clientY, nodes);
}
interface ChoiceFlagDropTarget { choiceNodeId: string; optionIndex: number; optionId: string }
function choiceFlagDropTarget(target: Element | null): ChoiceFlagDropTarget | undefined {
  const card = target?.closest<HTMLElement>('[data-story-drop-target="choice-flag"]');
  if (!card) return;
  const optionIndex = Number(card.dataset.storyOptionIndex);
  const choiceNodeId = card.dataset.storyChoiceNode;
  const optionId = card.dataset.storyOptionId;
  return choiceNodeId && optionId && Number.isInteger(optionIndex) && optionIndex >= 0 ? { choiceNodeId, optionIndex, optionId } : undefined;
}
function storyFlagBindingDrop(target: Element | null, item: StoryEditorDragItem) {
  const element = target?.closest<HTMLElement>(item.kind === 'story-flag' ? '[data-editor-node]' : '[data-story-drop-target="story-flag-reader"]');
  const flagName = item.kind === 'story-flag' ? item.flagName : element?.dataset.storyFlagName;
  const nodeId = item.kind === 'story-flag' ? element?.dataset.editorNode : item.nodeId;
  return element && flagName && nodeId ? { element, flagName, nodeId } : undefined;
}
function clearStoryFlagDropStates(flow: HTMLElement): void {
  for (const element of flow.querySelectorAll<HTMLElement>('[data-story-flag-drop-status]')) delete element.dataset.storyFlagDropStatus;
}

function flagTableDropTarget(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element && !target.closest('.story-editor-flag-details')
    ? target.closest<HTMLElement>('[data-story-drop-target="story-flag-table"]')
    : null;
}
function highlightStoryDropAnchor(flow: HTMLElement, beforeNodeId: string | null): void {
  for (const slot of flow.querySelectorAll<HTMLElement>('[data-story-drop-target="insertion-point"]')) {
    const active = beforeNodeId === null ? slot.hasAttribute('data-story-insertion-end') : slot.dataset.storyInsertionBefore === beforeNodeId;
    slot.classList.toggle('is-drop-target', active);
  }
}
function writeThemeContentValue(root: unknown,path: readonly (string|number)[],value: unknown,remove=false): boolean {
  if(!path.length||path.some(part=>typeof part==='string'&&['__proto__','constructor','prototype'].includes(part)))return false;
  let current=root as Record<string|number,unknown>;
  for(let i=0;i<path.length-1;i++){
    const key=path[i]!;let child=current[key];
    if(!child||typeof child!=='object'){child=typeof path[i+1]==='number'?[]:{};Object.defineProperty(current,key,{value:child,writable:true,enumerable:true,configurable:true});}
    current=child as Record<string|number,unknown>;
  }
  const key=path.at(-1)!;if(Array.isArray(current)&&typeof key==='number'){if(remove)current.splice(key,1);else current[key]=value;return true;}
  if(typeof key==='string'){if(remove)delete current[key];else Object.defineProperty(current,key,{value,writable:true,enumerable:true,configurable:true});return true;}
  return false;
}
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
  readonly state = createStoryEditorState();
  readonly explorerState = createStoryExplorerState();
  private get browseInstances() { return this.ctrl.browseInstances; }
  private get explorer() { return this.ctrl.workbench.explorer; }
  private activatingBrowseInstance?: StoryBrowseInstance;
  private restoreInstanceScroll?: StoryInstanceScroll;
  private storyExplorerCatalog?: { key: string; copy?: PackWorkingCopy; project?: ReturnType<typeof cachedWorkingProject>;
    projection?: ReturnType<StoryEditorController['readScopedSource']> };
  private projectedWorkingCopy?: PackWorkingCopy;
  private projectedWorkingProject?: ReturnType<typeof cachedWorkingProject>;
  private workingSave?: { readonly session: object; readonly owner: StoryBrowseInstanceState; readonly key: string;
    readonly lease: AuthorViewSave; readonly release: () => void };
  private readonly workingActions = new WeakMap<StoryBrowseInstanceState, { readonly key: string; readonly copy: PackWorkingCopy }>();
  private readonly workingInputGeneration = new WeakMap<StoryBrowseInstanceState, number>();
  private workingSourceSubscription?: { packRecordId: string; unsubscribe: () => void };
  private readonly lastGoodWorkingStoryCatalog = new Map<string, ReturnType<typeof storyPackCatalog>>();
  private cachedExplorerProjection?: StoryExplorerProjection;
  private authoringProjectIndex?: AuthoringProjectIndex;
  private readonly recoveryMetadata = new Map<string, { digest: string; datapack: Pick<PackCatalogRecord['datapack'],
    'inits' | 'storyDirectories' | 'activeStories' | 'passiveStories'> }>();
  private loaded = false;
  private disposed = false;
  private draggingItem: StoryEditorDragItem | null = null;
  private get activeBrowseInstance(): StoryBrowseInstance {
    const active = this.browseInstances.active;
    if (!active || active.providerKey !== storyWorkType) throw new Error('The active browse instance is not a Story instance.');
    return active as StoryBrowseInstance;
  }
  private get browseStateOwner(): StoryBrowseInstance {
    if (this.activatingBrowseInstance) return this.activatingBrowseInstance;
    const active = this.browseInstances.active;
    if (active?.providerKey === storyWorkType) return active as StoryBrowseInstance;
    const remembered = this.browseInstances.lastActive(storyWorkType);
    if (remembered?.providerKey === storyWorkType) return remembered as StoryBrowseInstance;
    throw new Error('No Story browse state is available.');
  }
  private get inspectorScroll() { return this.browseStateOwner.state.inspectorScroll; }
  private get inspectorTabs() { return this.browseStateOwner.state.inspectorTabs; }
  private get sourceVisits() { return this.browseStateOwner.state.sourceVisits; }
  private get entryTabScroll() { return this.browseStateOwner.state.entryTabScroll; }
  private get entryTabs() { return this.browseStateOwner.state.entryTabs; }
  private readonly catalogMemory: CatalogDialogMemory = { expanded: new Set(), treeScroll: 0 };
  private pendingInspectorScroll?: number;
  private pendingEntryScroll?: number;
  private nodeClipboard?: StoryNodeClipboard;
  private readonly nodeMenu = new StoryNodeContextMenu();
  private overlayDrag?: { working: ReturnType<StoryEditorController['workingTargetSource']>; initial: string; moved: boolean; pointerId: number; draftId: string; nodeId: string; path: PropertyPath; overlay: HTMLElement; canvas: HTMLElement; pixels: boolean; x: number; y: number; baseX: number; baseY: number; offsetX: number; offsetY: number };
  private revealNodeId: string | null = null;
  private pendingFlagReveal?: { storyId: string; name: string; kind: string; renamed?: { scope: string; open: boolean } };
  private focusName = false;
  private focusWorkspaceMode = false;
  /** Node-relative property path JSON to focus after the next refresh; set by issue location. */
  private pendingFocus?: string | null;
  private preview?: StoryAuthoringPreview;
  private previewLaunch?: { patch: StoryAuthoringPatch; target: StoryAuthoringPreviewTarget; source?: StoryPackSource }
    | { copy: PackWorkingCopy; target: StoryAuthoringPreviewTarget };
  private pendingWorkingPreview?: symbol;
  private previewTimer?: ReturnType<typeof setInterval>;
  private previewSignature = '';
  private previewReturnScroll?: Record<'left' | 'center' | 'right', number> & { launchKey?: string };
  private pendingVisit?: StoryEditorVisit;
  private pendingDirectoryReveal = false;
  private selectionNaviOpen = false;
  private closeAuthorNavi?: () => void;
  private linkedStoryInput?: ReturnType<typeof openLinkedStoryCombobox> & { field: ReferenceField; current(): boolean };
  private editorDialog?: HTMLElement;
  private readonly requiredFlagDropdown: RequiredFlagDropdown;
  private readonly inlineText: StoryInlineTextEditor;
  private liveRegistry?: ContentCatalogQueryPort;
  private livePackRevision?: number;
  private packCatalogSignature?: string;
  private readonly unbindWorkspace: () => void;
  constructor(private readonly ctrl: UIController, readonly persistence = new StoryDraftPersistence()) {
    this.unbindWorkspace = this.bindWorkspace();
    this.inlineText = new StoryInlineTextEditor(ctrl.root, ctrl.game, () => this.isOpen() ? currentDraft(this.state) : undefined,
      () => this.writeBlocked, nodeId => {
        if (nodeId !== this.state.selectedNodeId) this.closeThemeContentEdit();
        this.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.pendingInspectorScroll = undefined;
        this.state.selectedNodeId = nodeId;
      }, () => this.requestRefresh());
    this.requiredFlagDropdown = new RequiredFlagDropdown(ctrl.root,
      () => this.isOpen() ? JSON.stringify([this.state.target,this.state.selectedNodeId]) : '',
      () => requiredFlagOptions(this.state,storyRelationsForView(this.editorContext(), this.state)));
  }

  private get packQuery() { return this.ctrl.host.packs; }
  private storyPackEntries(): StoryPackEntry[] {
    return runningStoryPacks(this.packQuery, this.packQuery.getPackCatalog?.());
  }
  private observeWorkingSource(packRecordId: string): void {
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    if (this.disposed || !this.ctrl.workbench.session || !copies?.owns(packRecordId)) return;
    if (this.workingSourceSubscription?.packRecordId === packRecordId) return;
    this.releaseWorkingSource(false);
    const subscription = { packRecordId, unsubscribe: copies.subscribe(packRecordId, () => {
      if (this.workingSourceSubscription === subscription) this.refreshWorkingSourceProjection();
    }) };
    this.workingSourceSubscription = subscription;
  }
  releaseWorkingSource(alsoReleaseSave = true): void {
    if (alsoReleaseSave) this.releaseWorkingSave();
    const subscription = this.workingSourceSubscription;
    this.workingSourceSubscription = undefined;
    subscription?.unsubscribe();
  }
  private refreshWorkingSourceProjection(): void {
    this.storyExplorerCatalog = undefined;
    if (this.packQuery.isPackInteractionBlocked?.()) return;
    if (this.isOpen()) {
      this.syncSource(true);
      this.requestRefresh();
    } else if (!this.disposed && this.ctrl.browseInstances.active?.providerKey === storyDirectoryBrowseProviderKey) {
      this.ctrl.render();
    }
  }
  private get hasRuntimePackSources(): boolean {
    const query = this.packQuery;
    return Boolean((query.getRunningPackId || query.getRunningStoryPackId) && query.getStoryPackSources);
  }
  private get registry() { return this.state.sourceRegistry ?? this.ctrl.game.registry; }
  private editorContext(): UIContext {
    const game=this.editorGame;
    if (!this.ctrl.nextTheme) return createUIContext(game);
    const themed=createThemedUIContext(this.ctrl);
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
    const copy = packId && this.packSource(packId) ? this.ctrl.workbenchContentRuntime?.workingCopies.get(packId) : undefined;
    const pack = copy ? this.packQuery.getPackRecord?.(copy.recordId) : undefined;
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
      : storyEntries({ drafts: sourceProjection.drafts }, sourceProjection.sourceRegistry?.storyEntries ?? this.registry.storyEntries).get(target.id);
    if (!document) return undefined;
    const initId = target.kind === 'story'
      ? (document as StoryDraft['document']).initId ?? this.ctrl.game.state.activeInit
      : ((document as StoryEntryDef).availableInits[0] ?? this.ctrl.game.state.activeInit);
    const logicalDirectoryKey = target.kind === 'story'
      ? (document as StoryDraft['document']).directoryId ?? ''
      : (document as StoryEntryDef).directoryPlacements?.find(row => row.initId === initId)?.directoryId ?? '';
    const modName = this.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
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
    const packId = normalized.kind === 'pack' && this.packSource(normalized.packId)?.packRecordId === normalized.packId
      ? normalized.packId : !resource.sourceKey && resource.ownerModName ? this.packQuery.getRunningStoryPackId?.(resource.ownerModName) : undefined;
    const packSource = packId ? this.packSource(packId) : undefined;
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
    const edit = packId && runtimePackAvailable(this.packQuery, packId)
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
    const revision = this.packQuery.getRunningPackRevision?.();
    if (!runtime || !copy || !binding || unavailable || !runtimePackAvailable(this.packQuery, copy.recordId, revision)) return;
    try {
      const selected = (projected ?? this.buildDirectoryManagement(management)).selectedOwnedDefinition()?.id;
      if (!selected) return;
      const { selectedDirectoryKey, selectedDesignId } = management.navigation;
      const same = () => management.writeBinding === binding
        && management.navigation.selectedDirectoryKey === selectedDirectoryKey && management.navigation.selectedDesignId === selectedDesignId
        && runtimePackAvailable(this.packQuery, copy.recordId, revision);
      const matches = workingEntityFiles(copy, ['storyDirectories'], selected)
        .flatMap(file => file.rows.filter(row => row.id === selected).map(row => ({path:file.path, value:row.value})));
      if (matches.length !== 1) return;
      const mod = this.packQuery.getRunningPackSources?.().find(pack => pack.packRecordId === copy.recordId)?.modName;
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
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const managementState = instance.state.management;
    const revision = this.packQuery.getRunningPackRevision?.();
    const current = () => !abort.signal.aborted && (fileView?.canWrite() ?? true) && this.browseInstances.activeId === instance.id
      && !this.packQuery.isPackInteractionBlocked?.() && this.packQuery.getRunningPackRevision?.() === revision
      && (!managementState.resource.sourceKey.startsWith('pack:')
        || runtimePackAvailable(this.packQuery, managementState.resource.sourceKey.slice(5), revision));
    const currentDirectory = () => readOnlyDirectory ?? this.buildDirectoryManagement(managementState);
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const previewPackIds = new Set([managementState.writeBinding?.packRecordId, managementState.archiveTarget?.targetPackId]);
    const unsubscribers = copies ? [...previewPackIds].flatMap(packId => packId ? [copies.subscribe(packId, () => {
      if (current()) this.ctrl.render();
    })] : []) : [];
    const prepareDirectoryFiles = (packId: string, after: () => void) => {
      const runtime = this.ctrl.workbenchContentRuntime;
      if (!runtime || !current() || !runtimePackAvailable(this.packQuery, packId, revision)) return;
      if (runtime.workingCopies.owns(packId)) { after(); return; }
      openPackWorkingFiles(this.ctrl, runtime, packId, () => {
        this.ctrl.modal.close();
        if (this.browseInstances.activeId === instance.id) { after(); this.ctrl.render(); }
      }, () => current() && runtimePackAvailable(this.packQuery, packId, revision));
    };
    root.addEventListener('click', event => {
      if (!root.isConnected || this.browseInstances.activeId !== instance.id
        || fileView && this.ctrl.workbench.authorFileView().generation !== fileView.generation) return;
      const element = event.target instanceof Element ? event.target : null;
      const treeRoot = element?.closest<HTMLElement>('[data-directory-explorer]');
      if (treeRoot && root.contains(treeRoot)) {
        const directory = currentDirectory();
        const scope = treeRoot.dataset.directoryExplorer;
        const handled = editorDirectoryClick(treeRoot, event, row =>
          directory.treePositions(scope).find(position => position.placementKey === row.dataset.editorPlacementKey), {
          expand: (placementKey, toggle, open) => {
            if (scope === 'contents') directory.fold(placementKey, open);
            setEditorDirectoryExpanded(toggle, open);
          },
          select: placementKey => {
            for (const row of treeRoot.querySelectorAll<HTMLElement>('[data-editor-placement-select]')) {
              row.setAttribute('aria-pressed', String(row.dataset.editorPlacementKey === placementKey));
            }
          },
          open: request => this.ctrl.dispatchEditorResource(request),
          onCommand: () => { this.syncDirectoryBrowseIdentity(instance); this.ctrl.render(); },
        });
        if (handled) return;
      }
      const reference = element?.closest<HTMLButtonElement>('[data-directory-reference-kind]');
      if (reference && root.contains(reference)) {
        event.preventDefault();
        event.stopPropagation();
        const kind = reference.dataset.directoryReferenceKind;
        const id = reference.dataset.directoryReferenceId;
        const sourceKey = reference.dataset.directoryReferenceSource ?? managementState.resource.sourceKey;
        const opened = kind === 'directory' && id
          ? this.ctrl.openStoryDirectoryResource({ sourceKey, initId: reference.dataset.directoryReferenceInit ?? managementState.resource.initId,
              logicalDirectoryKey: id, ownerModName: reference.dataset.directoryReferenceOwner ?? id.split(':')[0] })
          : (kind === 'story' || kind === 'entry') && id
            ? this.openDirectoryDocumentReference(kind, id, sourceKey)
            : false;
        if (!opened) this.ctrl.toast.show('关联资源无法打开；当前目录工作状态已保留。', 'error');
        return;
      }
      const action = element?.closest<HTMLButtonElement>('[data-directory-setup-pack], [data-directory-create], [data-directory-action], [data-column-action^="directory-tab:"]');
      if (!action || !root.contains(action) || action.disabled) return;
      if (readOnlyDirectory) {
        const browse = action.dataset.directoryAction ?? action.dataset.columnAction?.slice('directory-'.length);
        if (!browse || !(/^tab:|^candidate:/.test(browse) || browse === 'view-design')) return;
        event.preventDefault(); event.stopPropagation();
        readOnlyDirectory.action(browse, root);
        this.ctrl.refreshWorkbenchFileView();
        return;
      }
      if (!current()) return;
      event.preventDefault();
      event.stopPropagation();
      const focusSnapshot = captureFocusWithin(this.ctrl.root);
      const focusedField = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement
        ? document.activeElement : undefined;
      const selection = focusedField && 'selectionStart' in focusedField
        ? [focusedField.selectionStart, focusedField.selectionEnd] as const : undefined;
      if (action.dataset.directoryAction === 'reload-latest') {
        const binding = managementState.writeBinding;
        const latest = binding && this.packSource(binding.packRecordId);
        if (!binding || !latest || !isActiveEditingPack(this.packQuery, binding.packRecordId, binding.modName)) {
          this.ctrl.toast.show('原编辑态包已不可用；输入仍保留在此目录实例中。', 'error');
          return;
        }
        if (!window.confirm('重新载入会丢弃此目录实例的未保存输入，并采用当前编辑态包版本。继续吗？')) return;
        managementState.writeBinding = { ...binding, expectedDigest: latest.digest };
        managementState.working = { editingDesign: false, values: new Map(), moving: false, moveQuery: '',
          moveParent: undefined, sorting: undefined, removing: false, status: '已载入编辑态包的最新版本。' };
        this.ctrl.render();
        return;
      }
      const setupPack = action.dataset.directorySetupPack;
      if (setupPack && (setupPack === managementState.writeBinding?.packRecordId
        || setupPack === managementState.archiveTarget?.targetPackId)) {
        prepareDirectoryFiles(setupPack, () => {});
        return;
      }
      const creation = action.dataset.directoryCreate;
      if (creation) {
        const owner = action.dataset.directoryCreateOwner;
        this.closeEditorDialog();
        this.editorDialog = openActiveEditingPackPicker(this.ctrl.modal, {
          catalog: this.packQuery, escapeHtml: this.editorContext().escapeHtml,
          trigger: action, accept: pack => !owner || pack.modName === owner,
          onClose: () => { this.editorDialog = undefined; },
          onSelect: packId => {
            if (this.browseInstances.activeId !== instance.id) return;
            const pack = this.packSource(packId);
            if (!pack || !isActiveEditingPack(this.packQuery, packId, pack.modName)) {
              managementState.working.status = '该包已不在当前活跃的编辑态中，目录修改仍保留。';
              this.ctrl.render();
              return;
            }
            managementState.writeBinding = { packRecordId: packId, modName: pack.modName,
              expectedDigest: pack.digest, purpose: 'new-directory' };
            prepareDirectoryFiles(packId, () => {
              this.buildDirectoryManagement(managementState).action(creation, root);
              this.ctrl.render();
            });
          },
        });
        return;
      }
      currentDirectory().action(action.dataset.directoryAction ?? action.dataset.columnAction?.slice('directory-'.length) ?? '', root);
      this.syncDirectoryBrowseIdentity(instance);
      this.ctrl.render();
      restoreFocusWithin(this.ctrl.root, focusSnapshot);
      if (selection && document.activeElement instanceof HTMLInputElement || selection && document.activeElement instanceof HTMLTextAreaElement) {
        const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement;
        active.setSelectionRange(selection[0], selection[1]);
      }
    }, options);
    root.addEventListener('input', event => {
      if (!current()) return;
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
        || !field.hasAttribute('data-directory-field')) return;
      const directory = currentDirectory();
      const update = directory.input(field);
      const status = root.querySelector<HTMLElement>('[data-editor-key="directory-status"]');
      if (status && status.textContent !== directory.status() && !directory.hasWriteConflict()) {
        status.textContent = directory.status();
        status.hidden = !directory.status();
      }
      if (update === 'preview') {
        const preview = root.querySelector<HTMLElement>('[data-directory-preview]');
        if (preview) {
          const next = preview.cloneNode(false) as HTMLElement;
          next.innerHTML = directory.renderPreview();
          patchEditorDOM(preview, next, removed => this.ctrl.popovers.dismissBeforeRootMutation(removed));
        }
      } else if (update === 'region') {
        const current = root.querySelector<HTMLElement>('[data-editor-key="directory-details"]');
        if (current) {
          const next = current.cloneNode(false) as HTMLElement;
          next.innerHTML = directory.renderDetails();
          patchEditorDOM(current, next, removed => this.ctrl.popovers.dismissBeforeRootMutation(removed));
        }
      }
    }, options);
    root.addEventListener('change', event => {
      if (!current()) return;
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
        || !field.hasAttribute('data-directory-field')) return;
      currentDirectory().input(field);
    }, options);
    return () => { abort.abort(); unsubscribers.forEach(unsubscribe => unsubscribe()); };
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
      if (!this.isOpen() || !this.authorViewWritable || !(event.target instanceof Element)) return;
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
    if (this.state.target) this.syncBrowseInstanceIdentity();
  }

  private authorAnalysis?: { recordId: string; generation?: number; inputs: readonly AuthorStorySource[];
    selections: readonly AuthorStorySelection[]; value: AuthorStoryAnalysis };
  private analysisWatch?: { session: object; dispose: () => void };

  authorRelations(recordId: string): AuthorStoryAnalysis | undefined {
    const runtime = this.ctrl.workbenchContentRuntime;
    const session = runtime?.getAuthorContentSession?.();
    if (!runtime || !session || !runtime.workingCopies.isAuthorView(recordId)) return;
    const pack = this.packSource(recordId);
    if (!pack) return;
    if (this.analysisWatch?.session !== session) {
      this.analysisWatch?.dispose();
      this.analysisWatch = { session, dispose: session.subscribeChanges(() => this.refreshAuthorAnalysis()) };
    }
    const selections = session.selections();
    const generation = this.packQuery.getRunningPackRevision?.();
    const previous = this.authorAnalysis;
    const working = this.ctrl.authorStoryWorkingProjects();
    const running = this.packQuery.getRunningPackSources?.() ?? [];
    const catalog = this.packQuery.getPackCatalog?.();
    const sources = new Map<string, typeof running[number]>();
    const visit = (id?: string) => {
      const row = running.find(pack => pack.packRecordId === id);
      if (!row || sources.has(row.packRecordId)) return;
      sources.set(row.packRecordId, row);
      for (const mod of working.get(row.packRecordId)?.project?.manifest?.dependencies ?? row.dependencies ?? []) visit(running.find(item => item.modName === mod)?.packRecordId);
    };
    // Observe all editable project sources for reverse references, plus their legal dependencies.
    visit(recordId);
    const isEditable = (id: string) => runtime.workingCopies.isAuthorView(id) || catalog?.entries.some(entry =>
      (entry.packRecordId ?? entry.id) === id && entry.editingMode === 'editing');
    for (const item of running) if (isEditable(item.packRecordId)) visit(item.packRecordId);
    visit(running.find(item => item.modName === 'base')?.packRecordId);
    const inputs: AuthorStorySource[] = [...sources.values()].map(row => {
      const { packRecordId: id, modName: mod, name: label } = row;
      const dependencies = working.get(id)?.project?.manifest?.dependencies ?? row.dependencies ?? [];
      const base = { recordId: id, mod, label, dependencies, revision: 0 };
      if (isEditable(id)) {
        const cache = working.get(id);
        const restoring = session.restoration(id);
        // Source preference restoration is authoritative. Do not publish any current rows until it settles.
        if (restoring) return { ...base, issue: restoring.kind === 'loading' ? 'loading' : 'invalid' };
        return { ...base, revision: cache?.copy.revision ?? 0, project: cache?.project,
          issue: cache?.error
            || cache?.project?.status === 'incomplete' ? 'invalid' : !cache?.project ? 'loading' : undefined };
      }
      const cached = previous?.generation === generation ? previous?.inputs.find(input => input.recordId === id) : undefined;
      if (cached?.project) return cached;
      const fixed = this.packQuery.getStoryPackSources?.(this.packSource(id) ?? { packRecordId: id, modName: mod, label, dependencies }, 'prototype')
        .datapacks.find(data => (data.modName ?? 'base') === mod);
      if (!fixed) return { ...base, issue: 'invalid' };
      // Immutable non-author packs have no working files. Adapt just their declared Story/Entry rows to the shared resolver.
      const definitions = (['stories', 'activeStories', 'passiveStories'] as const).flatMap(table =>
        fixed[table].map((value, ordinal) => ({ table, key: value.id, value, ordinal,
          occurrenceId: `${table}/${ordinal}`, source: { path: 'content.json', documentPointer: `/${table}/${ordinal}` } })));
      return { ...base, project: { status: 'complete', project: id, packageRef: 'published:' + id, datapack: fixed,
        definitions, diagnostics: [], files: [], manifest: { modName: mod, name: label, version: row.version, dependencies: [...dependencies] } } };
    });
    if (previous?.recordId === recordId && previous.generation === generation && previous.inputs.length === inputs.length
      && previous.selections.length === selections.length && previous.selections.every((value, i) => value === selections[i])
      && previous.inputs.every((old, i) => old.recordId === inputs[i].recordId && old.project === inputs[i].project
        && old.revision === inputs[i].revision && old.issue === inputs[i].issue)) return previous.value;
    const value = buildAuthorStoryAnalysis(recordId, inputs, selections);
    this.authorAnalysis = { recordId, generation, inputs, selections, value };
    return value;
  }

  releaseAuthorAnalysis(): void {
    this.analysisWatch?.dispose();
    this.analysisWatch = undefined;
    this.authorAnalysis = undefined;
    this.state.authorRelations = undefined;
  }

  private queuedAuthorAnalysis = false;
  refreshAuthorAnalysis(recordId?: string): boolean {
    if (!this.isOpen() || !this.authorAnalysis || recordId && !this.authorAnalysis.inputs.some(row => row.recordId === recordId)) return false;
    if (!this.queuedAuthorAnalysis) {
      this.queuedAuthorAnalysis = true;
      const watch = this.analysisWatch;
      queueMicrotask(() => {
        this.queuedAuthorAnalysis = false;
        if (!this.isOpen() || this.disposed || !this.authorAnalysis || watch !== this.analysisWatch) return;
        const before = this.authorAnalysis.value;
        if (this.authorRelations(this.authorAnalysis.recordId) !== before) this.ctrl.refreshWorkbenchFileView();
      });
    }
    return true;
  }

  private authorFileView?: AuthorFileView;
  private historicalBrowse?: { generation: number; state: StoryEditorState };

  private get authorViewWritable(): boolean { return this.authorFileView?.canWrite() ?? true; }

  private authorViewGuard(): () => boolean {
    const generation = this.authorFileView?.generation;
    return () => this.authorFileView?.generation === generation && this.authorViewWritable;
  }

  businessProjection(ctx: UIContext, versionView?: AuthorFileView): EditorWorkbenchBusinessProjection {
    this.authorFileView = versionView;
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
    const sourceCopy = this.workingTargetSource();
    const working = this.readWorkingTarget(sourceCopy);
    rendered.authorRelations = this.state.authorRelations = sourceCopy && !this.state.preview
      ? this.authorRelations(sourceCopy.copy.recordId) : undefined;
    const workingSave = !historical && sourceCopy && this.saveLease(sourceCopy)?.lease.state(sourceCopy.copy);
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
          ? () => Boolean(this.state.preview) : this.authorViewGuard());
        const fileBinding = sourceCopy?.copy.entityFileMod && column.slot === 'center' ? new AbortController() : undefined;
        if (fileBinding && sourceCopy) {
          const revision = this.packQuery.getRunningPackRevision?.();
          const canWrite = this.authorViewGuard();
          bindAuthorConflictControls(root, sourceCopy.copies, sourceCopy.copy.recordId, fileBinding.signal,
            () => canWrite() && runtimePackAvailable(this.packQuery, sourceCopy.copy.recordId, revision));
        }
        const editsInColumn = column.slot === (sourceCopy?.kind === 'entry' ? 'center' : 'right');
        const unsubscribe = editsInColumn && sourceCopy?.copies.subscribe(sourceCopy.copy.recordId, () => {
          if (root.isConnected && this.isOpen()) this.requestRefresh();
        });
        return () => { fileBinding?.abort(); if (unsubscribe) unsubscribe(); dispose?.(); };
      },
    }));
    const previewLeft = this.state.preview ? projectedColumns.find(column => column.slot === 'left') : undefined;
    const cursor = this.isOpen() ? this.activeBrowseInstance.state.storySearch : undefined;
    const visibleHit = !historical && !this.state.preview && cursor && this.explorer.query('story', cursor.channel).trim() === cursor.query
      && this.storySearchScope() === cursor.scope ? cursor : undefined;
    const target = this.state.target;
    const source = this.state.sourceSelection;
    const packId = source?.startsWith('pack:') ? source.slice(5) : target && !source ? draft?.targetPackId : undefined;
    const edit = !historical && target && packId ? workingDefinitionButton(ctx, packId,
      target.kind === 'story' ? 'stories' : 'entry', draft?.sourceId && target.kind === 'story' ? draft.sourceId : target.id) : '';
    const organization = !historical && target?.kind === 'story' && packId && runtimePackAvailable(this.packQuery, packId)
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
        const key = this.storyKey(storyLink.dataset.editorStoryTarget ?? '');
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
        if (state === this.state) this.rememberInspectorScroll();
        state.inspectorView = 'story';
        state.storyInspectorTab = 'flags';
        if (state === this.state) this.restoreInspectorScroll();
        this.pendingFlagReveal = { storyId: state.target.id, name, kind: 'local' };
      }
      return true;
    }
    const element = event.target.closest<HTMLElement>('[data-editor-entry-target],[data-column-action]');
    if (!element || !root.contains(element)) return false;
    if (element.dataset.editorEntryTarget) {
      const target = { kind: 'entry' as const, id: element.dataset.editorEntryTarget };
      if (element.dataset.editorTargetSource) this.openFromExplorer(target, element.dataset.editorTargetSource);
      else if (this.advanced || this.browseInstances.active?.target?.view === 'blank') this.openBrowseTarget(target);
      else this.browseTarget(target);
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
      const scrolls=this.entryTabScroll.get(state.target.id)??{};
      scrolls[state.entryEditorTab??'basic']=body?.scrollTop??0;
      this.entryTabScroll.set(state.target.id,scrolls);
      state.entryEditorTab=entryTab as NonNullable<StoryEditorState['entryEditorTab']>;
      this.entryTabs.set(state.target.id,state.entryEditorTab);
      this.pendingEntryScroll=scrolls[state.entryEditorTab]??0;
    } else if (inspectorTab && ['overview','relations','flags','tools'].includes(inspectorTab)) {
      if (state === this.state) this.rememberInspectorScroll();
      state.inspectorView = 'story';
      state.storyInspectorTab = inspectorTab as StoryEditorState['storyInspectorTab'];
      if (state === this.state) this.restoreInspectorScroll();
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
    const active = () => this.historicalBrowse?.state === state && this.authorFileView?.generation === view.generation
      && this.authorFileView.declaration?.choice === view.declaration?.choice && this.isOpen() && !this.state.preview;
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

  private workingTargetSource() {
    const target = this.state.target;
    const selection = this.state.sourceSelection ?? '';
    if (!target || this.state.suspendedDraftId || selection.startsWith('draft:')) return undefined;
    const packId = selection.startsWith('pack:') ? selection.slice(5) : currentAuthoringDraft(this.state)?.targetPackId;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const copy = packId && runtimePackAvailable(this.packQuery, packId) ? copies?.get(packId) : undefined;
    return copies && copy ? { copies, copy, ...target } : undefined;
  }

  private changeWorkingDefinitions(...args: Parameters<typeof changeWorkingDefinitions>): PackWorkingCopy {
    if (this.isOpen() && !this.authorViewWritable) throw new Error('历史版本只读，未修改工作文件。');
    const [copies, record] = args;
    const previous = copies.get(record);
    const source = this.isOpen() ? this.workingTargetSource() : undefined;
    const owner = source?.copy.recordId === record ? this.activeBrowseInstance.state : undefined;
    const next = changeWorkingDefinitions(...args);
    if (next !== previous && owner && source) this.workingActions.set(owner,
      { key: this.workingSaveKey(source), copy: next });
    return next;
  }

  private workingSaveKey(source: NonNullable<ReturnType<StoryEditorController['workingTargetSource']>>): string {
    return JSON.stringify([source.copy.recordId, source.kind === 'entry' ? source.table ?? source.kind : source.kind, source.id, this.packQuery.getRunningPackRevision?.()]);
  }

  private releaseWorkingSave(): void {
    const old = this.workingSave;
    this.workingSave = undefined;
    old?.lease.dispose();
    old?.release();
  }

  private saveLease(source: NonNullable<ReturnType<StoryEditorController['workingTargetSource']>>) {
    const session = this.ctrl.workbench.session;
    if (!session || !this.isOpen()) return;
    const owner = this.activeBrowseInstance.state;
    const key = this.workingSaveKey(source);
    const current = this.workingSave;
    if (current?.session === session && current.owner === owner && current.key === key) return current;
    this.releaseWorkingSave();
    const next = { session, owner, key, lease: new AuthorViewSave(source.copies),
      release: source.copies.subscribePersistence(source.copy.recordId, copy => {
        if (this.workingSave !== next || this.ctrl.workbench.session !== session || !this.isOpen()
          || this.activeBrowseInstance.state !== owner) return;
        const active = this.workingTargetSource();
        if (active?.copy === copy && this.workingSaveKey(active) === key) this.requestRefresh();
      }) };
    this.workingSave = next;
    return next;
  }

  /** File authoring and local legacy recovery are different operations. */
  async saveWorkingDocument(): Promise<AuthorViewSaveResult | undefined> {
    if (!this.authorViewWritable) return;
    const canWrite = this.authorViewGuard();
    this.inlineText.finish();
    const source = this.workingTargetSource();
    const binding = source && this.saveLease(source);
    if (!source || !binding || !this.readWorkingTarget(source)) return;
    const generation = this.workingInputGeneration.get(binding.owner);
    const observer = {
      current: () => {
        const active = this.workingTargetSource();
        return canWrite() && this.workingSave === binding && this.ctrl.workbench.session === binding.session && this.isOpen()
          && this.activeBrowseInstance.state === binding.owner && this.workingInputGeneration.get(binding.owner) === generation
          && active?.copy === source.copy && this.workingSaveKey(active) === binding.key;
      },
      publish: () => this.requestRefresh(),
    };
    const state = binding.lease.state(source.copy);
    return state.kind === 'failed' || state.kind === 'checking'
      ? binding.lease.retry(source.copy, observer) : binding.lease.save(source.copy, observer);
  }

  workingClosePlan(instance: StoryBrowseInstance): AuthorWorkbenchClosePlan | undefined {
    const session = this.ctrl.workbench.session;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const active = this.isOpen() && this.activeBrowseInstance.state === instance.state;
    const source = active ? this.workingTargetSource() : undefined;
    const target = source ? this.state.target : instance.state.document?.target;
    const selected = instance.state.snapshot.sourceSelection;
    const packId = source?.copy.recordId ?? (selected?.startsWith('pack:') ? selected.slice(5) : instance.state.document?.packId);
    const copy = packId && copies?.get(packId);
    const accepted = this.workingActions.get(instance.state);
    if (!session || !copies || !target || !packId || !copy || !accepted || !copies.isDirty(packId)
      || accepted.key !== this.workingSaveKey({ copies, copy, ...target })
      || (copies.savedRevision(packId) ?? -1) >= accepted.copy.revision) return;
    const lease = new AuthorViewSave(copies);
    let flight: Promise<AuthorViewSaveResult> | undefined;
    let waitingCopy: PackWorkingCopy | undefined;
    const resourceKey = instance.resourceKey;
    const same = () => {
      const view = this.browseInstances.get(instance.id);
      return this.ctrl.workbench.session === session && view?.state === instance.state && view.resourceKey === resourceKey;
    };
    return {
      // Active file fields submit each author edit into the shared copy. Legacy
      // inline edits are not the file-backed authority and are cleaned by their existing leave path.
      localInput: false,
      cancelWait: () => lease.dispose(),
      save: async (observer): Promise<AuthorViewSaveResult> => {
        const copy = waitingCopy ?? accepted.copy;
        if (!same()) throw new Error('原作者文件会话已变化，请重新打开。');
        if (!flight && copies.get(packId) !== copy) return { kind: 'fenced', copy, retryable: false,
          message: '此页受理后同包又产生了更新的工作稿。请先使用普通保存处理当前版本，或保留工作稿并关闭。' };
        if (flight) {
          if (lease.state(copy).kind === 'checking') void lease.retry(copy, observer);
          return flight;
        }
        if (!this.readWorkingTarget({ copies, copy, ...target })) throw new Error('当前声明已移动、缺失或不唯一，请重新打开。');
        waitingCopy = copy;
        const inputGeneration = this.workingInputGeneration.get(instance.state);
        const current = () => same() && observer.current() && copies.get(packId) === copy
          && this.workingInputGeneration.get(instance.state) === inputGeneration;
        const scoped = { current, publish: observer.publish };
        const state = lease.state(copy);
        const requested = state.kind === 'failed' || state.kind === 'checking' ? lease.retry(copy, scoped) : lease.save(copy, scoped);
        const pending = requested.then<AuthorViewSaveResult>(result => result.kind === 'saved' && !current()
          ? { kind: 'fenced', copy, retryable: false, message: '较早修订已保存，较新的输入仍在。请重新保存后再关闭。' } : result)
          .finally(() => { flight = undefined; waitingCopy = undefined; });
        flight = pending;
        return pending;
      },
    };
  }

  workingFileVersionTarget(): AuthorFileVersionTarget | undefined {
    if (!this.isOpen() || this.state.storageBlocked || this.state.preview) return;
    const runtime = this.ctrl.workbenchContentRuntime;
    const working = this.readWorkingTarget();
    if (!runtime || !working) return;
    const owner = this.activeBrowseInstance.state;
    const session = this.ctrl.workbench.session;
    const key = this.workingSaveKey(working);
    const selection = this.state.sourceSelection;
    const revision = this.packQuery.getRunningPackRevision?.();
    const generation = this.workingInputGeneration.get(owner);
    const same = () => this.ctrl.workbench.session === session && this.isOpen() && this.activeBrowseInstance.state === owner
      && !this.state.storageBlocked && !this.state.preview && this.state.target?.id === working.id
      && this.state.target.kind === working.kind && this.state.sourceSelection === selection
      && runtimePackAvailable(this.packQuery, working.copy.recordId, revision);
    const mod = this.packQuery.getRunningPackSources?.().find(pack => pack.packRecordId === working.copy.recordId)?.modName;
    const contentId = contentIdForDeclaration(mod, { table:working.row.table, key:working.id, value:working.row.value });
    if (!contentId) return;
    return { runtime, copy: working.copy, path: working.path, isCurrent: same, contentId, contentValue: working.row.value,
      historyBlocked: () => this.inlineText.composing ? '请先完成当前输入法组字，再查看历史版本。' : undefined,
      replacementBlocked: () => this.inlineText.editing || this.workingInputGeneration.get(owner) !== generation ? '请先结束或处理此页正在编辑的输入。' : undefined,
      onChanged: next => {
        if (same()) this.workingActions.set(owner, { key, copy: next });
        this.requestRefresh();
      } };
  }

  private readWorkingTarget(source = this.workingTargetSource()) {
    if (!source) return undefined;
    try {
      const files = workingEntityFiles(source.copy, source.kind === 'story' ? ['stories'] : source.table ? [source.table] : ['activeStories', 'passiveStories'], source.id);
      const matches = files.flatMap(file => file.rows.filter(row => row.id === source.id).map(row => ({ path: file.path, row })));
      if (matches.length === 1) {
        const { path, row } = matches[0];
        const hasPending = (field: string) => source.copy.fieldInputs?.some(input =>
          input.path === path && input.table === row.table && input.id === row.id && input.field === field);
        return { ...source, path, row, hasPending };
      }
    } catch { /* The file editor reports syntax errors and remains the editing surface. */ }
    return undefined;
  }

  private selectedWorkingNode(target: Element, working = this.readWorkingTarget()): StoryDraftNode | undefined {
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
    const working = this.readWorkingTarget();
    if (working?.kind === 'story' && !this.state.storageBlocked && !working.hasPending('startContext')) return working;
  }

  private editWorkingStartContext(target: HTMLSelectElement): boolean {
    const field = target.dataset.editorField;
    if (!this.workingTargetSource() || !['story-context-type', 'story-context-area', 'story-context-character'].includes(field ?? '')) return false;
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
      const next = this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [
        { kind: 'field', path, table: row.table, id: row.id, pointer: row.pointer, field: 'startContext', raw: JSON.stringify(value) },
      ]);
      void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  private acceptsWorkingInspectorProperty(target: HTMLElement, node: StoryDraftNode): boolean {
    if (node.type === 'operation') return true;
    const path = this.parsePropertyPath(target.dataset.storyPropertyPath ?? target.dataset.storyBranchPath ?? target.dataset.storyOptionalPath
      ?? target.dataset.storyRowPath ?? target.dataset.storyPath ?? target.dataset.valuePath);
    if (node.type === 'talklet') return target.dataset.editorField === 'sender'
      || path?.[0] === 'appearance' || path?.[0] === 'performance'
      || path?.[0] === 'content' && path[1] !== 'text';
    return node.type === 'click' && (path?.[0] === 'interaction' || path?.[0] === 'requiresFlag'
      || path?.[0] === 'appearance' && path[1] === 'style' || path?.[0] === 'performance' && path[1] === 'layout');
  }

  private mutateWorkingNode(mutate: (draft: StoryDraft, node: StoryDraftNode, state: StoryEditorState) => boolean,
    accepts: (node: StoryDraftNode) => boolean,
    { nodeId = this.state.selectedNodeId, fileOnly = false }: { nodeId?: string | null; fileOnly?: boolean } = {}): boolean | undefined {
    const source = this.workingTargetSource();
    const base = currentDraft(this.state);
    if (!source || source.kind !== 'story' || !base || !nodeId) return undefined;
    const working = this.readWorkingTarget(source);
    if (!working || working.row.table !== 'stories' || !Array.isArray(working.row.value.nodes)) return undefined;
    const matches = working.row.value.nodes.filter((node): node is StoryDraftNode => valueAt(node, ['id']) === nodeId);
    if (matches.length !== 1 || !accepts(matches[0])) return undefined;
    if (this.state.storageBlocked || working.hasPending('nodes')) {
      this.ctrl.toast.show('节点列表有待修正的文件输入，请先处理该输入。', 'error');
      return true;
    }
    const draft = structuredClone(base);
    draft.document = structuredClone(working.row.value) as StoryDraft['document'];
    if (fileOnly) draft.editorState = undefined;
    const proxy = { ...this.state, drafts: this.state.drafts.map(item => item.draftId === base.draftId ? draft : item),
      prototypeDocument: this.state.prototypeDocument?.draftId === base.draftId ? draft : this.state.prototypeDocument };
    try {
      const node = draft.document.nodes.find(item => item.id === nodeId)!;
      mutate(draft, node, proxy);
      const edits: WorkingDefinitionChange[] = [];
      for (const field of ['nodes', 'stages'] as const) if (JSON.stringify(working.row.value[field]) !== JSON.stringify(draft.document[field])) {
        if (working.hasPending(field)) throw new Error('节点或阶段有待修正的文件输入，请先处理该输入。');
        edits.push({ kind: 'field', table: 'stories', path: working.path, id: working.row.id, pointer: working.row.pointer,
          field, raw: JSON.stringify(draft.document[field]) });
      }
      if (edits.length) {
        const next = this.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, edits);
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
    const source = this.workingTargetSource();
    if (source?.kind !== 'story') return false;
    if (this.state.storageBlocked) return true;
    const working = this.readWorkingTarget(source);
    if (!working || working.hasPending('nodes') || action === 'delete-node' && working.hasPending('stages')) return true;
    const { copies, copy, path, row } = working;
    const stored = row.value.nodes;
    if (!Array.isArray(stored)) return true;
    const nodes: unknown[] = [...stored];
    const nodeId = typeof action === 'object' ? action.nodeId : this.state.selectedNodeId;
    const index = nodeId ? nodes.findIndex(node => valueAt(node, ['id']) === nodeId) : -1;
    if (index < 0 || nodes.filter(node => valueAt(node, ['id']) === nodeId).length !== 1) return true;
    const address = { kind: 'field', table: row.table, path, id: row.id } as const;
    const changes: WorkingDefinitionChange[] = [];
    if (action === 'delete-node') {
      const [removed] = nodes.splice(index, 1);
      const stage = valueAt(removed, ['stageId']);
      const stages = row.value.stages;
      if (typeof stage === 'string' && stages && typeof stages === 'object' && !Array.isArray(stages)
        && Object.prototype.hasOwnProperty.call(stages, stage) && !nodes.some(node => valueAt(node, ['stageId']) === stage)) {
        const nextStages = { ...stages } as Record<string, unknown>;
        delete nextStages[stage];
        changes.push({ ...address, field: 'stages', raw: JSON.stringify(nextStages) });
      }
    } else if (typeof action === 'object') {
      if (action.before === nodeId) return true;
      const [moving] = nodes.splice(index, 1);
      const destination = action.before === null ? nodes.length : nodes.findIndex(node => valueAt(node, ['id']) === action.before);
      if (destination < 0) return true;
      nodes.splice(destination, 0, moving);
    } else {
      const destination = index + (action === 'up' ? -1 : 1);
      if (destination < 0 || destination >= nodes.length) return true;
      [nodes[index], nodes[destination]] = [nodes[destination], nodes[index]];
    }
    changes.push({ ...address, field: 'nodes', raw: JSON.stringify(nodes) });
    try {
      const next = this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, changes);
      if (action === 'delete-node') {
        if (this.state.insertionBeforeNodeId === nodeId) {
          const following = valueAt(nodes[index], ['id']);
          this.state.insertionBeforeNodeId = typeof following === 'string' ? following : null;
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
    const working = this.readWorkingTarget();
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
      const next = this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [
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
    const working = this.readWorkingTarget();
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
      const next = this.changeWorkingDefinitions(working.copies, working.copy.recordId, working.copy.revision, [{ kind: 'field',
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
    if (this.preview) { this.closeAuthoringPreview(); this.requestRefresh(); }
    else this.close();
  }
  private clearExplorerReveal(): void { this.explorer.clearReveal('story'); }
  private get writeBlocked() {
    if (!this.authorViewWritable) return true;
    const draft = currentAuthoringDraft(this.state);
    return this.state.storageBlocked || Boolean(this.state.suspendedDraftId || draft && !this.draftSaveAllowed(draft));
  }

  private packSource(id: string): StoryDraft['packSource'] {
    const entry = this.storyPackEntries().find(pack => (pack.packRecordId ?? pack.id) === id);
    return entry && storyPackSource(entry);
  }

  private draftSaveAllowed(draft: StoryDraft): boolean {
    if (this.packQuery.isPackInteractionBlocked?.()) return false;
    if (this.workingCopyOwnsDraft(draft)) return false;
    if (!this.state.sourceOptions) return true;
    const source = draft.packSource;
    if (source && this.state.parkedDrafts?.some(other => other.draftId !== draft.draftId && (other.dirty || other.persisted)
      && (other.packSource?.packRecordId ?? other.targetPackId) === source.packRecordId && other.entryOnly === draft.entryOnly
      && (other.sourceId ?? other.document.id) === (draft.sourceId ?? draft.document.id))) return false;
    if (!source || draft.targetPackId !== source.packRecordId || this.state.sourceSelection?.startsWith('draft:')) return false;
    if (runtimePackId(this.packQuery, source.modName) !== source.packRecordId) return false;
    const pack = this.packQuery.getPackCatalog?.().entries.find(item => (item.packRecordId ?? item.id) === source.packRecordId);
    return Boolean(pack?.editingMode === 'editing' && (!source.digest || source.digest === pack.contentDigest)
      && (!this.state.sourceSelection || this.state.sourceSelection === `pack:${source.packRecordId}`));
  }

  private workingCopyOwnsDraft(draft: StoryDraft): boolean {
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    return [draft.targetPackId, draft.packSource?.packRecordId].some(id => id !== undefined && copies?.owns(id));
  }

  private persist(state = this.state, force = false): boolean {
    if (this.ctrl.legacyAuthoringRetired) return true;
    return this.persistence.save(state, force, draft => this.workingCopyOwnsDraft(draft) ? 'read-only' : this.draftSaveAllowed(draft));
  }

  private loadDraftPersistence(): void {
    if (this.loaded) return;
    if (!this.ctrl.legacyAuthoringRetired) this.persistence.load(this.state);
    this.loaded = true;
  }

  private refreshPackSource(packId: string, previousDigest?: string, source = this.packSource(packId)): void {
    if (!source) return;
    for (const draft of [...this.state.drafts, ...(this.state.parkedDrafts ?? [])]) {
      if (draft.packSource?.packRecordId !== packId || draft.packSource.digest !== previousDigest) continue;
      draft.packSource = source;
      if (draft.persisted) draft.dirty = true;
    }
    if (this.isOpen()) this.syncSource(true);
  }

  reconcilePackConfiguration(): void {
    if (this.isOpen()) this.syncSource(true);
  }

  reconcilePackMetadata(packId: string, previousDigest: string | undefined): void {
    const entry = this.packQuery.getPackCatalog?.().entries.find(item => (item.packRecordId ?? item.id) === packId);
    if (!entry) return;
    const source = storyPackSource(entry);
    this.refreshPackSource(packId, previousDigest, source);
    for (const instance of this.browseInstances.snapshot().instances) {
      if (instance.providerKey !== storyDirectoryBrowseProviderKey) continue;
      const directory = instance.state as StoryDirectoryBrowseState;
      const binding = directory.management.writeBinding;
      if (binding?.packRecordId === packId && binding.expectedDigest === previousDigest) {
        directory.management.writeBinding = { ...binding, expectedDigest: source.digest };
      }
    }
  }

  private draftInLoadedSource(draft: StoryDraft, source: StoryDraft['packSource'], editable: boolean): boolean {
    return Boolean(source && draft.packSource?.packRecordId === source.packRecordId
      && (!draft.dirty && !draft.persisted || editable && draft.targetPackId === source.packRecordId
        && !this.ctrl.workbenchContentRuntime?.workingCopies.owns(source.packRecordId))
      && (!draft.packSource.digest || draft.packSource.digest === source.digest));
  }

  private readScopedSource(source: StoryPackSource, view: 'prototype' | 'effective' = 'prototype') {
    const revision = this.packQuery.getRunningPackRevision?.();
    if (!runtimePackAvailable(this.packQuery, source.packRecordId, revision)) return undefined;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const copy = view === 'effective' ? copies?.get(source.packRecordId) : undefined;
    if (copy) {
      const project = cachedWorkingProject(copy);
      const authorOwned = copies?.isAuthorView(copy.recordId);
      const fallbackCatalog = () => authorOwned ? storyPackCatalog([]) : this.lastGoodWorkingStoryCatalog.get(copy.recordId)
        ?? storyPackCatalog(this.packQuery.getPackRecord?.(copy.recordId)?.datapack
          ? [this.packQuery.getPackRecord(copy.recordId)!.datapack] : []);
      if (!project) {
        const session = this.ctrl.workbench.session;
        const instance = this.activatingBrowseInstance?.id ?? this.browseInstances.activeId;
        const current = () => !this.disposed && session && this.ctrl.workbench.session === session
          && this.browseInstances.activeId === instance && runtimePackAvailable(this.packQuery, source.packRecordId, revision)
          && this.ctrl.workbenchContentRuntime?.workingCopies.get(copy.recordId) === copy;
        void readWorkingProject(copy).then(() => {
          if (!current()) return;
          this.refreshWorkingSourceProjection();
        }, error => {
          if (!current()) return;
          this.state.sourceWarning = error instanceof Error ? error.message : String(error);
          this.requestRefresh();
        });
        return { sourceRegistry: fallbackCatalog(), sourcePics: new PicService(new Map(), new ImageStore()),
          sourceWarning: '正在读取当前工作文件。' };
      }
      if (project.status !== 'complete') return { sourceRegistry: authorOwned
        ? storyPackCatalog([storyDatapackFromProject(project, source.modName)]) : fallbackCatalog(),
        sourcePics: new PicService(new Map(), new ImageStore()),
        sourceWarning: project.diagnostics.map(formatProjectDiagnostic).join('；') || '工作文件不完整。' };
      const sourceRegistry = storyPackCatalog([project.datapack]);
      this.lastGoodWorkingStoryCatalog.set(copy.recordId, sourceRegistry);
      const sourcePics = new PicService(sourceRegistry.pics, new ImageStore());
      return { sourceRegistry, sourcePics, sourceWarning: undefined };
    }
    const resolved = this.packQuery.getStoryPackSources?.(source, view);
    const sourceRegistry = storyPackCatalog(resolved?.datapacks ?? []);
    const sourcePics = new PicService(sourceRegistry.pics, new ImageStore());
    for (const pack of resolved?.images ?? []) sourcePics.register(pack.manifest.modName, pack.images);
    return { sourceRegistry, sourcePics, sourceWarning: resolved?.issues.join(' ') || undefined };
  }

  private draftMatchesRecord(draft: StoryDraft, entry: StoryPackEntry | undefined): boolean {
    return Boolean(entry && this.draftInLoadedSource(draft, storyPackSource(entry), entry.editingMode === 'editing'));
  }

  private readRecoveryMetadata(draft: StoryDraft, record: PackCatalogEntry | undefined) {
    const digest = draft.packSource?.digest;
    if (!draft.packSource || !digest || digest !== record?.contentDigest) return undefined;
    const packId = draft.packSource.packRecordId;
    const cached = this.recoveryMetadata.get(packId);
    if (cached?.digest === digest) return cached.datapack;
    const source = this.packQuery.getPackRecord?.(packId)?.datapack;
    if (!source) return undefined;
    const { inits, storyDirectories, activeStories, passiveStories } = source;
    const datapack = { inits, storyDirectories, activeStories, passiveStories };
    this.recoveryMetadata.set(packId, { digest, datapack });
    return datapack;
  }

  recoveryItems(): EditorRecoveryItem[] {
    if (this.ctrl.legacyAuthoringRetired) return [];
    if (!this.hasRuntimePackSources) return [];
    this.loadDraftPersistence();
    const bank = new Map([...(this.state.parkedDrafts ?? []), ...this.state.drafts]
      .filter(draft => draft.persisted || draft.dirty).map(draft => [draft.draftId, draft]));
    if (!bank.size) { this.recoveryMetadata.clear(); return []; }
    const entries = new Map(this.packQuery.getPackCatalog?.().entries.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const registry = this.ctrl.game.registry;
    const items: EditorRecoveryItem[] = [];
    const projectedPacks = new Set<string>();
    for (const draft of bank.values()) {
      const packId = draft.packSource?.packRecordId ?? draft.targetPackId;
      const entry = packId ? entries.get(packId) : undefined;
      const mod = draft.packSource?.modName ?? entry?.modName;
      const loaded = mod && runtimePackId(this.packQuery, mod) === packId;
      if (loaded && this.draftMatchesRecord(draft, entry)) continue;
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
    this.loadDraftPersistence();
    this.authoringProjectIndex = this.ctrl.authoringProjectIndex();
    const bank = [...this.state.drafts, ...(this.state.parkedDrafts ?? [])];
    const catalog = this.packQuery.getPackCatalog?.();
    const loaded = this.storyPackEntries();
    const packs = new Map(loaded.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const sourceOptions: StoryExplorerProjection['sourceOptions'][number][] = loaded.map(entry => {
      const id = entry.packRecordId ?? entry.id;
      const temporary = entry.temporary ?? !catalog?.panes?.some(pane => pane.runtimePackRecordId === id);
      return { value: `pack:${id}`, group: 'packs' as const,
        label: `${storyPackSource(entry).label} · ${temporary ? '临时载入' : '已应用'}` };
    });
    if (!this.advanced) {
      for (const draft of bank) {
        if ((!draft.dirty && !draft.persisted) || this.draftMatchesRecord(draft, packs.get(draft.packSource?.packRecordId ?? ''))) continue;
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
    const key = JSON.stringify([storyExplorerSourceValue(source), selectedPackSource?.digest, copy?.revision, catalogSignature, this.packQuery.getRunningPackRevision?.(),
      bank.map(draft => [draft.draftId, draft.dirty, draft.persisted, draft.packSource?.digest])]);
    if (source.kind === 'runtime') this.storyExplorerCatalog = undefined;
    else if (available && (this.storyExplorerCatalog?.key !== key || this.storyExplorerCatalog?.copy !== copy
      || this.storyExplorerCatalog?.project !== project)) this.storyExplorerCatalog = {
      key, copy, project, projection: selectedPackSource ? this.readScopedSource(selectedPackSource, 'effective') : undefined,
    };
    const live = this.ctrl.game.registry;
    const drafts = !available ? [] : recovery ? [recovery] : bank.filter(draft => {
      if (!this.hasRuntimePackSources) return source.kind === 'runtime';
      if (!draft.dirty && !draft.persisted) return false;
      const packId = draft.packSource?.packRecordId;
      if (!packId || draft.draftId === this.state.suspendedDraftId || !this.draftMatchesRecord(draft, packs.get(packId))) return false;
      if (source.kind === 'pack') return source.packId === packId;
      const id = draft.entryOnly ?? draft.sourceId ?? draft.document.id;
      const owner = live.storyDirectoryContentOwner(id, draft.entryOnly ? 'entry' : 'story');
      return !owner || runtimePackId(this.packQuery, owner) === packId;
    });
    const projection = !available || source.kind === 'runtime' ? undefined : this.storyExplorerCatalog?.projection;
    const dependencyHints = source.kind === 'pack' ? this.packQuery.getPackCatalog?.().dependencies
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

  private syncSource(force = false): void {
    const query = this.packQuery;
    if (!this.hasRuntimePackSources) return;
    const catalog = query.getPackCatalog?.();
    const loaded = this.storyPackEntries();
    const sources = new Map(loaded.map(entry => {
      const source = storyPackSource(entry);
      return [source.packRecordId, source] as const;
    }));
    const editing = new Set(loaded.filter(entry => entry.editingMode === 'editing').map(entry => entry.packRecordId ?? entry.id));
    const state = this.state;
    let selection = state.sourceSelection ?? '';
    const bank = [...state.drafts, ...(state.parkedDrafts ?? [])];
    const selectedDraft = selection.startsWith('draft:') ? bank.find(draft => draft.draftId === selection.slice(6)) : undefined;
    if (this.advanced && selectedDraft?.packSource && this.draftInLoadedSource(selectedDraft,
      sources.get(selectedDraft.packSource.packRecordId), editing.has(selectedDraft.packSource.packRecordId))) {
      selection = `pack:${selectedDraft.packSource.packRecordId}`;
      state.sourceSelection = selection;
      force = true;
    }
    const previous = currentAuthoringDraft(state);
    const recovery = selection.startsWith('draft:') ? bank.find(draft => draft.draftId === selection.slice(6)) : undefined;
    const suspended = bank.find(draft => draft.draftId === state.suspendedDraftId);
    if (!suspended) { state.suspendedDraftId = undefined; state.prototypeDocument = undefined; }
    const selected = selection.startsWith('pack:') ? sources.get(selection.slice(5)) : undefined;
    const live = this.ctrl.game.registry;
    const revision = query.getRunningPackRevision?.();
    const liveChanged = this.liveRegistry !== live || this.livePackRevision !== revision;
    this.liveRegistry = live;
    this.livePackRevision = revision;
    const signature = JSON.stringify(loaded.map(item => [item.packRecordId ?? item.id, item.contentDigest]));
    const catalogChanged = this.packCatalogSignature !== signature;
    this.packCatalogSignature = signature;
    state.sourceMod = selected?.modName;
    if (liveChanged) {
      if (this.preview) this.closeAuthoringPreview();
      this.sourceVisits.delete('');
      if (!selection) { state.visits = []; state.visitIndex = -1; }
    }
    state.sourceOptions = loaded.map(item => {
      const id = item.packRecordId ?? item.id;
      const temporary = item.temporary ?? !catalog?.panes?.some(pane => pane.runtimePackRecordId === id);
      const status = temporary ? '临时载入' : '已应用';
      return { value: `pack:${id}`, group: 'packs', label: `${sources.get(id)!.label} · ${status}` };
    });
    // The immutable working file snapshot and its parsed projection can each change
    // without a Runtime adoption or a new packaged digest.
    const scoped = (suspended && this.prototypePackSource(suspended)) ?? selected ?? recovery?.packSource;
    const copy = !suspended && scoped ? this.ctrl.workbenchContentRuntime?.workingCopies.get(scoped.packRecordId) : undefined;
    const project = copy && cachedWorkingProject(copy);
    const sourceChanged = copy !== this.projectedWorkingCopy || project !== this.projectedWorkingProject;
    this.projectedWorkingCopy = copy;
    this.projectedWorkingProject = project;
    if (copy) this.observeWorkingSource(copy.recordId);
    else this.releaseWorkingSource();
    if (force || liveChanged || catalogChanged || sourceChanged) {
      // A legacy recovery without provenance resolves references against the live index.
      const projection = scoped ? this.readScopedSource(scoped, suspended ? 'prototype' : 'effective') : undefined;
      state.sourceRegistry = projection?.sourceRegistry;
      state.sourcePics = projection?.sourcePics;
      state.sourceWarning = projection?.sourceWarning;
    }
    const active: StoryDraft[] = [], parked: StoryDraft[] = [];
    for (const draft of bank) {
      if (draft === suspended) { parked.push(draft); continue; }
      if (!draft.packSource && draft.targetPackId) {
        const source = sources.get(draft.targetPackId);
        const record = source && query.getPackRecord?.(source.packRecordId);
        if (record?.editingMode === 'editing' && (draft.sourceId
          ? record.datapack.stories.some(row => row.id === draft.sourceId)
          : draft.document.id.startsWith(`${source!.modName}:`))) draft.packSource = source;
      }
      const source = draft.packSource;
      const current = source && sources.get(source.packRecordId);
      const inSource = source && this.draftInLoadedSource(draft, current, editing.has(source.packRecordId)) && (selected
        ? selected.packRecordId === source.packRecordId
        : !selection && runtimePackId(query, source.modName) === source.packRecordId);
      const originalPresent = draft.entryOnly ? this.registry.storyEntries.has(draft.entryOnly)
        : this.registry.stories.has(draft.sourceId ?? draft.document.id);
      const viewing = !draft.dirty && !draft.persisted && !liveChanged && !catalogChanged && !force && draft.viewSource === selection;
      const missingFromSelectedFiles = selected && draft.viewSource === selection && (draft.entryOnly
        ? !this.registry.storyEntries.has(draft.entryOnly) : !this.registry.stories.has(draft.sourceId ?? draft.document.id));
      if (recovery === draft || inSource && (draft.dirty || draft.persisted || originalPresent) || viewing || missingFromSelectedFiles) active.push(draft);
      else if (draft.persisted || draft.dirty) parked.push(draft);
    }
    // A missing reference projection while a new immutable revision parses is
    // not a missing document. Check the exact file only when we would drop this view.
    if (previous && !suspended && !active.includes(previous) && state.target && copy && selected && this.readWorkingTarget()) {
      active.push(previous);
      const parkedIndex = parked.indexOf(previous);
      if (parkedIndex !== -1) parked.splice(parkedIndex, 1);
    }
    state.drafts = active;
    state.parkedDrafts = parked;
    const recoverable = this.advanced ? bank.filter(draft => (draft.dirty || draft.persisted)
      && !this.draftInLoadedSource(draft, sources.get(draft.packSource?.packRecordId ?? ''), editing.has(draft.packSource?.packRecordId ?? ''))) : parked;
    for (const draft of new Set([...recoverable, ...(recovery ? [recovery] : [])])) {
      state.sourceOptions.push({ value: `draft:${draft.draftId}`, group: 'drafts',
        label: `${draft.document.name || draft.document.id} · ${draft.packSource?.label ?? draft.document.id}` });
    }
    if (previous && !suspended && !active.includes(previous)) {
      if (!this.preparingManagedBrowse) {
        this.closeAuthoringPreview();
        this.closeEditorDialog(); this.closeSelectionNavi(); this.closeThemeContentEdit();
      }
      if (parked.includes(previous)) {
        state.sourceSelection = `draft:${previous.draftId}`;
        state.visits = []; state.visitIndex = -1;
        this.syncSource(true);
        return;
      }
      if (state.target) {
        const instance = this.browseStateOwner;
        instance.state.snapshot = captureStoryInstanceState(state);
        instance.state.scroll = this.captureInstanceScroll();
        instance.state.document = { target: state.target, draftId: previous.draftId, packId: previous.packSource?.packRecordId,
          name: state.target.kind === 'story' ? previous.document.name : state.target.id };
        instance.state.unavailable = true;
      }
      state.target = null; state.selectedNodeId = null; state.insertionBeforeNodeId = null;
    }
    if (selection.startsWith('pack:') && !selected) {
      state.sourceSelection = undefined; state.targetPackId = undefined;
      state.visits = []; state.visitIndex = -1;
      this.syncSource(true);
      state.sourceWarning = '原数据包来源已卸载，已切回当前游戏。';
      return;
    }
    const draft = currentAuthoringDraft(state);
    const source = draft?.packSource;
    const pack = source && catalog?.entries.find(entry => (entry.packRecordId ?? entry.id) === source.packRecordId);
    if (suspended && state.target && (force || liveChanged || catalogChanged || !state.prototypeDocument)) {
      this.readPrototypeDocument(suspended.sourceId ?? suspended.document.id);
    }
    state.readOnlyReason = suspended ? '正在查看原型，草稿已暂停。' : draft?.viewSource === selection && state.target
      && (state.target.kind === 'story' ? !this.registry.stories.has(draft.sourceId ?? state.target.id)
        : !this.registry.storyEntries.has(state.target.id))
      ? '资源已从当前工作文件删除；此标签保留原文，写入已阻断。' : recovery
      ? recovery.packSource
        ? runtimePackId(query, recovery.packSource.modName) !== recovery.packSource.packRecordId
          ? `草稿已保留，暂时无法保存。原来源为 ${recovery.packSource.label}。请在数据包管理中载入对应的编辑态 Mod。`
          : `草稿已保留，暂时无法保存。${pack?.editingMode === 'editing' ? '已加载记录的内容与草稿来源不一致。' : '已加载记录当前只读。'} 原来源为 ${recovery.packSource.label}。`
        : '草稿已保留，暂时无法保存。该草稿缺少数据包来源记录，引用按当前游戏内容解析。'
      : draft?.targetPackId && this.ctrl.workbenchContentRuntime?.workingCopies.owns(draft.targetPackId)
        ? '请通过「编辑定义字段」修改该包的工作文件。'
        : draft && !this.draftSaveAllowed(draft) ? '当前内容可查阅和试播。请在数据包管理中载入对应的编辑态 Mod 后编辑。' : undefined;
    state.canApplySource = Boolean(!suspended && draft && this.draftSaveAllowed(draft) && pack && runtimePackId(query, pack.modName) === source?.packRecordId);
  }

  private selectSource(selection: string): void {
    if (selection === (this.state.sourceSelection ?? '')) return;
    if (selection.startsWith('pack:') && !this.packSource(selection.slice(5))) {
      this.state.sourceWarning = '该数据包未载入。请先在数据包管理中应用。';
      this.requestRefresh();
      return;
    }
    if (!this.save(false, false)) return;
    this.closeAuthoringPreview(); this.closeEditorDialog(); this.closeSelectionNavi(); this.closeThemeContentEdit();
    this.requiredFlagDropdown.close(); this.nodeMenu.close();
    const state = this.state;
    const previous = currentAuthoringDraft(state);
    this.rememberVisit();
    this.sourceVisits.set(state.sourceSelection ?? '', { visits: state.visits, index: state.visitIndex });
    const history = this.sourceVisits.get(selection);
    state.sourceSelection = selection || undefined;
    state.suspendedDraftId = undefined; state.prototypeDocument = undefined;
    state.targetPackId = selection.startsWith('pack:') ? selection.slice(5) : undefined;
    state.target = null; state.selectedNodeId = null; state.insertionBeforeNodeId = null;
    state.visits = history?.visits ?? []; state.visitIndex = history?.index ?? -1;
    if (!this.advanced) {
      this.explorer.clearFilters('story', ['init'], ['stories', 'entries']);
    }
    this.syncSource(true);
    const draft = state.drafts.find(item => selection === `draft:${item.draftId}` || item === previous
      || item.entryOnly === previous?.entryOnly && item.document.id === previous?.document.id);
    if (draft) {
      state.target = draft.entryOnly ? { kind: 'entry', id: draft.entryOnly } : { kind: 'story', id: draft.document.id };
      this.pushVisit(); this.syncSource();
    } else {
      const last = state.visits[state.visitIndex]?.target;
      if (last && this.hasTarget(last)) this.browseTarget(last, state.visitIndex);
      else if (previous && this.registry.stories.has(previous.document.id)) this.browseTarget({ kind: 'story', id: previous.document.id });
    }
    if (state.target) this.syncBrowseInstanceIdentity();
    this.requestRefresh();
  }

  private selectDocument(key: string): boolean {
    if (this.state.suspendedDraftId) {
      const sourceId = key.startsWith('source:') ? key.slice(7) : key;
      if (!this.readPrototypeDocument(sourceId)) return false;
      this.state.target = { kind: 'story', id: sourceId };
      this.state.selectedNodeId = null; this.state.insertionBeforeNodeId = null;
      return true;
    }
    if (!selectStory(this.state, key, this.registry.stories)) return false;
    const draft = currentDraft(this.state)!;
    if (this.state.sourceOptions && !draft.packSource && !this.state.sourceSelection?.startsWith('draft:')) {
      const mod = this.registry.storyDirectoryContentOwner(draft.document.id, 'story') ?? draft.document.id.split(':')[0];
      this.bindDraftSource(draft, mod);
    }
    return true;
  }

  private readPrototypeDocument(storyId: string): boolean {
    const view = createStoryEditorState();
    if (!selectStory(view, `source:${storyId}`, this.registry.stories)) {
      this.state.prototypeDocument = undefined;
      return false;
    }
    const document = currentDraft(view)!;
    document.draftId = `prototype:${storyId}`;
    hydrateStoryAuthoring(document, this.registry);
    this.state.prototypeDocument = document;
    return true;
  }

  private bindDraftSource(draft: StoryDraft, mod?: string): void {
    const scope = this.state.sourceSelection;
    const selected = scope?.startsWith('pack:') ? this.packSource(scope.slice(5)) : undefined;
    const id = mod && (scope ? selected?.modName === mod ? selected.packRecordId : undefined : this.packQuery.getRunningStoryPackId?.(mod));
    if (id) {
      draft.packSource = this.packSource(id);
      const pack = this.packQuery.getPackCatalog?.().entries.find(item => (item.packRecordId ?? item.id) === id);
      if (pack?.editingMode === 'editing') draft.targetPackId = id;
    } else draft.viewSource = scope ?? '';
  }

  private selectEntryDocument(entry: StoryEntryDef): boolean {
    if (this.state.suspendedDraftId) return this.readPrototypeDocument(entry.storyId);
    const drafts = this.state.drafts;
    if (drafts.some(draft => draft.entryOnly === entry.id)) return true;
    const entryMod = this.registry.storyDirectoryContentOwner(entry.id);
    const existing = drafts.some(draft => [...(draft.authoring?.activeStories ?? []), ...(draft.authoring?.passiveStories ?? [])].some(row => row.id === entry.id));
    if (existing && (!this.state.sourceOptions || !entryMod)) return true;
    const storyMod = this.registry.storyDirectoryContentOwner(entry.storyId, 'story');
    const key = this.storyKey(entry.storyId);
    if (this.state.sourceOptions && (!key || entryMod && entryMod !== storyMod)) {
      const table = this.registry.activeStories.has(entry.id) ? 'activeStories' : 'passiveStories';
      const prototype = this.registry.stories.get(entry.storyId);
      const draft: StoryDraft = {
        draftId: crypto.randomUUID(), sourceId: prototype?.id ?? null, entryOnly: entry.id,
        document: prototype ? structuredClone({ ...prototype, nodes: [...prototype.nodes] }) : { id: entry.storyId, name: entry.storyId, nodes: [], stages: {} },
        authoring: { ...emptyStoryAuthoring(), [table]: [structuredClone(entry)] },
        dirty: false, persisted: false, savedAt: null,
      };
      this.bindDraftSource(draft, entryMod);
      for (const pool of this.registry.passivePools.values()) if (draft.targetPackId && pool.id.startsWith(`${entryMod}:`) && pool.children.some(child => child.id === entry.id)) {
        draft.authoring!.passivePools.push(structuredClone(pool));
      }
      drafts.push(draft);
      return true;
    }
    const linked = key && this.selectDocument(key) ? currentDraft(this.state) : undefined;
    if (!linked) return false;
    hydrateStoryAuthoring(linked, this.registry);
    const active = this.registry.activeStories.get(entry.id);
    const passive = this.registry.passiveStories.get(entry.id);
    if (active || passive) {
      const table = active ? linked.authoring!.activeStories : linked.authoring!.passiveStories;
      if (!table.some(row => row.id === entry.id)) {
        if (active) linked.authoring!.activeStories.push(structuredClone(active));
        else if (passive) linked.authoring!.passiveStories.push(structuredClone(passive));
        if (linked.entryBaseline) linked.entryBaseline[entry.id] = storyEntryDigest(entry);
      }
    }
    return true;
  }

  private inspectorScrollKey(): string { return JSON.stringify([this.state.target,this.state.storyInspectorTab]); }
  private rememberInspectorScroll(): void {
    if (this.state.target?.kind !== 'story' || this.state.inspectorView !== 'story' && currentNode(this.state)) return;
    this.inspectorTabs.set(this.state.target.id,this.state.storyInspectorTab);
    const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-right .workspace-column__body');
    if (body) this.inspectorScroll.set(this.inspectorScrollKey(),this.pendingInspectorScroll ?? this.editorScrollPosition('right'));
  }
  private restoreInspectorScroll(): void { this.pendingInspectorScroll = this.inspectorScroll.get(this.inspectorScrollKey()) ?? 0; }
  private storyKey(storyId: string): string | undefined {
    return this.state.drafts.find(draft => !draft.entryOnly && draft.document.id === storyId)?.draftId
      ?? (this.registry.stories.has(storyId) ? `source:${storyId}` : undefined);
  }
  private captureVisit(): StoryEditorVisit | undefined {
    const target = this.state.target;
    if (!target) return;
    return { target: { ...target }, selectedNodeId: this.state.selectedNodeId, insertionBeforeNodeId: this.state.insertionBeforeNodeId,
      centerScroll: this.editorScrollPosition('center'),
      rightScroll: this.pendingInspectorScroll ?? this.editorScrollPosition('right') };
  }
  private rememberVisit(): void {
    const visit = this.captureVisit();
    if (!visit) return;
    if (this.state.visitIndex >= 0) this.state.visits[this.state.visitIndex] = visit;
    else { this.state.visits.push(visit); this.state.visitIndex = this.state.visits.length - 1; }
  }
  private pushVisit(): void {
    const visit = this.captureVisit();
    if (!visit) return;
    visit.centerScroll = visit.rightScroll = 0;
    this.state.visits.splice(this.state.visitIndex + 1);
    this.state.visits.push(visit);
    if (this.state.visits.length > 50) this.state.visits.shift();
    this.state.visitIndex = this.state.visits.length - 1;
  }
  private browseStory(key: string, openInstance = false): void {
    const id = this.state.drafts.find(draft => draft.draftId === key)?.document.id ?? (key.startsWith('source:') ? key.slice(7) : undefined);
    if (!id) return;
    const target = { kind: 'story' as const, id };
    if (openInstance) this.openBrowseTarget(target);
    else this.browseTarget(target);
  }
  private hasTarget(target: StoryEditorTarget): boolean {
    return target.kind === 'story' ? !!this.storyKey(target.id) : storyEntries(this.state, this.registry.storyEntries).has(target.id)
      || this.state.drafts.some(draft => draft.entryOnly === target.id);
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
    if (!projection.available || this.packQuery.isPackInteractionBlocked?.()) return false;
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
      if (!projection.sourceRegistry && owner && runtimePackId(this.packQuery, owner) !== packId) return false;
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
    const copy = this.workingTargetSource()?.copy;
    const filters = this.explorerSnapshot.filters;
    return JSON.stringify([this.browseInstances.active?.resourceKey, this.state.sourceSelection, this.packQuery.getRunningPackRevision?.(),
      copy?.recordId, copy?.revision, filters.category, filters.kind, filters.init, filters.storySearchView]);
  }

  private clearStorySearchHit(): void {
    if (this.isOpen() && this.activeBrowseInstance.state.storySearch) {
      this.activeBrowseInstance.state.storySearch = undefined;
      this.requestRefresh();
    }
  }

  private selectStorySearchHit(target: StoryEditorTarget, source: string, projection: StoryExplorerProjection, resourceKey: string,
    search: NonNullable<EditorResourceOpenRequest['search']>, same: boolean): void {
    if (!this.isOpen() || this.state.preview) return;
    const active = this.activeBrowseInstance.state;
    const registry = projection.sourceRegistry ?? this.ctrl.game.registry;
    const working = this.workingTargetSource();
    const row = working && this.readWorkingTarget(working);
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
      this.rememberInspectorScroll();
      this.pendingInspectorScroll = undefined;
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
    const { resourcePackId, documentPackId, documentSource, recovery } = this.storyBrowseSource(target, source, registry);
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

  private storyBrowseSource(target: StoryEditorTarget, source: string, registry: typeof this.registry) {
    const bank = [...this.state.drafts, ...(this.state.parkedDrafts ?? [])];
    const owner = registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const selectedRecovery = source.startsWith('draft:') ? bank.find(item => item.draftId === source.slice(6)) : undefined;
    const packScope = source.startsWith('pack:') ? source.slice(5) : selectedRecovery?.packSource?.packRecordId ?? selectedRecovery?.targetPackId;
    const resourcePackId = source.startsWith('draft:') ? packScope : packScope ?? runtimePackId(this.packQuery, owner);
    const recovery = selectedRecovery && storyDraftContains(selectedRecovery, target) ? selectedRecovery : undefined;
    return { resourcePackId, documentSource: source, documentPackId: resourcePackId, recovery };
  }
  private browseTarget(target: StoryEditorTarget, historyIndex?: number): void {
    if (!this.hasTarget(target)) return;
    if (historyIndex === undefined && this.state.target?.kind === target.kind && this.state.target.id === target.id) return;
    if (!this.save(false, false)) return;
    const state = this.state;
    const selection = state.sourceSelection ?? '';
    const nextSource = this.storyBrowseSource(target, selection, this.registry).documentSource || undefined;
    if (state.suspendedDraftId || nextSource !== state.sourceSelection) {
      this.rememberVisit();
      state.target = null;
      state.suspendedDraftId = undefined; state.prototypeDocument = undefined;
      state.sourceSelection = nextSource;
      state.targetPackId = nextSource?.startsWith('pack:') ? nextSource.slice(5) : undefined;
      this.syncSource(true);
    }
    this.selectBrowseTarget(target, historyIndex);
  }
  private selectBrowseTarget(target: StoryEditorTarget, historyIndex?: number): void {
    const keepFlagInspector = this.state.storyInspectorTab === 'flags' && (this.state.inspectorView === 'story' || !currentNode(this.state));
    this.nodeMenu.close(); this.closeSelectionNavi();
    this.closeEditorDialog();
    this.requiredFlagDropdown.close();
    this.rememberInspectorScroll();
    this.rememberVisit();
    if(this.state.target?.kind==='entry'){
      const body=this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      const scrolls=this.entryTabScroll.get(this.state.target.id)??{};
      scrolls[this.state.entryEditorTab??'basic']=body?.scrollTop??0;
      this.entryTabScroll.set(this.state.target.id,scrolls);
      this.entryTabs.set(this.state.target.id,this.state.entryEditorTab??'basic');
    }
    const visit = historyIndex === undefined
      ? [...this.state.visits].reverse().find(visit => visit.target.kind === target.kind && visit.target.id === target.id)
      : this.state.visits[historyIndex];
    this.closeAuthoringPreview(); this.previewReturnScroll = undefined; this.closeThemeContentEdit();
    if (target.kind === 'story') {
      if (!this.selectDocument(this.storyKey(target.id)!)) return;
      this.state.targetPackId = currentDraft(this.state)?.targetPackId ?? this.state.targetPackId;
    } else {
      const entry = storyEntries(this.state, this.registry.storyEntries).get(target.id);
      if (entry && !this.selectEntryDocument(entry)) return;
      this.state.target = { ...target };
      this.state.selectedNodeId = null;
      this.state.insertionBeforeNodeId = null;
      this.state.entryEditorTab=this.entryTabs.get(target.id)??'basic';
      this.pendingEntryScroll=this.entryTabScroll.get(target.id)?.[this.state.entryEditorTab]??0;
    }
    this.revealNodeId = null; this.pendingFocus = undefined; this.focusName = false;
    if (visit && target.kind === 'story') {
      const nodes = currentDraft(this.state)!.document.nodes;
      this.state.selectedNodeId = nodes.some(node => node.id === visit.selectedNodeId) ? visit.selectedNodeId : null;
      this.state.insertionBeforeNodeId = nodes.some(node => node.id === visit.insertionBeforeNodeId) ? visit.insertionBeforeNodeId : null;
    }
    this.state.inspectorView = keepFlagInspector ? 'story' : this.state.selectedNodeId ? 'node' : 'story';
    if (target.kind === 'story') this.state.storyInspectorTab = keepFlagInspector ? 'flags' : this.inspectorTabs.get(target.id) ?? 'overview';
    this.pendingInspectorScroll = undefined;
    if (historyIndex !== undefined) this.state.visitIndex = historyIndex;
    else this.pushVisit();
    this.pendingVisit = visit;
    if (!this.advanced) this.explorerState.auxiliaryTool = undefined;
    if (keepFlagInspector && target.kind === 'story') this.restoreInspectorScroll();
    this.browseStateOwner.state.unavailable = false;
    this.state.notice = null;
    this.syncBrowseInstanceIdentity();
  }
  private browseHistory(direction: -1 | 1): void {
    for (let index = this.state.visitIndex + direction; index >= 0 && index < this.state.visits.length; index += direction) {
      const target = this.state.visits[index].target;
      if (this.hasTarget(target)) { this.browseTarget(target, index); return; }
    }
  }

  private preparingManagedBrowse = false;

  private bindBrowseInputs(owner?: StoryBrowseInstanceState): void {
    this.state.composers = owner?.composers ?? Object.create(null);
    this.state.performanceEditing = owner?.performanceEditing;
  }

  prepareManagedBrowseActivation(instance: import('../workspace/browse-instance-manager').BrowseInstance<EditorBrowseInstanceState>, allowUnavailable = true): (() => void) | undefined {
    if (instance.providerKey !== storyWorkType) return undefined;
    const current = this.browseInstances.lastActive(storyWorkType) as StoryBrowseInstance | undefined;
    let previous: ReturnType<typeof captureStoryInstanceState>;
    let candidate: ReturnType<typeof captureStoryBrowseInstanceState>;
    try {
      previous = captureStoryInstanceState(this.state);
      candidate = captureStoryBrowseInstanceState((instance as StoryBrowseInstance).state);
    } catch { return undefined; }
    this.preparingManagedBrowse = true;
    try {
      if (!this.restoreBrowseInstance(instance as StoryBrowseInstance, allowUnavailable)) return undefined;
    } finally { this.preparingManagedBrowse = false; }
    return () => {
      restoreStoryInstanceState(this.state, previous);
      restoreStoryBrowseInstanceState((instance as StoryBrowseInstance).state, candidate);
      this.bindBrowseInputs(current?.state);
      this.preparingManagedBrowse = true;
      try { this.syncSource(true); } catch { /* Keep the pre-activation Story state available. */ }
      finally { this.preparingManagedBrowse = false; }
      this.requestRefresh();
    };
  }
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
      () => this.releaseWorkingSave(),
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
    this.loadDraftPersistence();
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
          return this.restoreBrowseInstance(candidate as StoryBrowseInstance, true)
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
    this.ctrl.panelState.storyEditor = this.state;
    this.bindBrowseInputs(this.activeBrowseInstance.state);
    this.syncSource(true);
    this.syncStoryExplorerSource();
    if (enteringWorkbench) this.ctrl.workbench.activeExplorerType = 'story';
    this.ctrl.render();
    if (this.browseInstances.active?.target?.view === 'blank') this.ctrl.workbench.saveDescriptions();
  }
  save(manual = false, refresh = true): boolean {
    this.inlineText.finish();
    if (!this.loaded) return true;
    // The public file-save entry is asynchronous; this synchronous method is
    // only for the legacy in-page recovery draft and transition preparation.
    if (manual && this.ctrl.legacyAuthoringRetired) return false;
    const draft = currentAuthoringDraft(this.state);
    if (manual && (this.state.suspendedDraftId || draft && !this.draftSaveAllowed(draft))) {
      this.persist();
      this.state.error = this.state.error ?? this.state.readOnlyReason ?? '当前内容无法保存，请打开对应编辑态 Mod。';
      if (refresh && this.isOpen()) this.requestRefresh();
      return false;
    }
    if (manual && draft && !draft.persisted) draft.dirty = true;
    const saved = this.persist();
    if (refresh && this.isOpen()) this.requestRefresh();
    return saved;
  }
  saveToRuntime(): boolean {
    const draft = currentDraft(this.state);
    if (!draft || this.writeBlocked) return false;
    if (draft.renamedFromId && draft.renamedFromId !== draft.document.id && this.registry.stories.has(draft.renamedFromId)) {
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
    this.rememberBrowseInstance();
    return true;
  }

  activateWorkbenchWorkingSource(): void {
    if (this.isOpen()) this.syncSource();
  }

  commitWorkbenchLeave(): void {
    const working = this.workingTargetSource();
    if (!working || !this.isOpen() || this.workingSave?.owner !== this.activeBrowseInstance.state
      || this.workingSave.key !== this.workingSaveKey(working)) this.releaseWorkingSave();
    this.closeAuthoringPreview(); this.previewReturnScroll = undefined;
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

  private rememberBrowseInstance(): void {
    const active = this.activeBrowseInstance;
    const { state } = this;
    if (active.state.unavailable && !state.target) return;
    this.rememberVisit();
    this.rememberInspectorScroll();
    active.state.snapshot = captureStoryInstanceState(state);
    active.state.scroll = this.captureInstanceScroll();
    const draft = currentAuthoringDraft(state);
    const suspended = suspendedStoryDraft(state);
    active.state.document = state.target ? {
      target: { ...state.target }, name: storyEditorDocumentName(this.editorContext(), state) ?? state.target.id,
      packId: (suspended ?? draft)?.packSource?.packRecordId, draftId: (suspended ?? draft)?.draftId,
    } : undefined;
    active.state.unavailable = false;
    if (state.target) this.syncBrowseInstanceIdentity();
  }

  private syncBrowseInstanceIdentity(): void {
    const instance = this.browseStateOwner;
    if (!this.browseInstances.get(instance.id)) return;
    const target = this.state.target;
    if (!target) return;
    const draft = suspendedStoryDraft(this.state) ?? currentAuthoringDraft(this.state);
    const source = this.state.sourceSelection ?? '';
    const owner = this.ctrl.game.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const packId = source.startsWith('pack:') ? source.slice(5)
      : draft?.packSource?.packRecordId ?? runtimePackId(this.packQuery, owner);
    const identity = storyBrowseIdentity(target, source, packId);
    const name = target.kind === 'story'
      ? (this.state.prototypeDocument ?? draft)?.document.name ?? this.registry.stories.get(target.id)?.name ?? target.id : target.id;
    const current = this.browseInstances.get(instance.id);
    if (draft && (draft.dirty || draft.persisted)) identity.reuseKey = storyBrowseIdentity(target, `draft:${draft.draftId}`).reuseKey;
    const authoring = (this.state.prototypeDocument ?? currentAuthoringDraft(this.state))?.authoring;
    const entry = target.kind === 'entry' ? authoring?.activeStories.find(row => row.id === target.id)
      ?? authoring?.passiveStories.find(row => row.id === target.id) ?? this.registry.storyEntries.get(target.id) : undefined;
    const presentation = storyBrowseInstancePresentation(name, target, storyEntryType(entry));
    if (current?.resourceKey === identity.resourceKey && current.reuseKey === identity.reuseKey
      && current.presentation.title === name && current.presentation.kind === target.kind && current.presentation.icon === presentation.icon) return;
    const updated = this.browseInstances.update(instance.id, {
      ...identity,
      ...(current?.target?.view === 'blank' ? { target: undefined } : {}),
      presentation,
    });
    if (!updated.ok) throw new Error(updated.message);
    if ((current?.resourceKey !== identity.resourceKey || current?.target?.view === 'blank')
      && !this.ctrl.workbench.transitionInProgress) this.ctrl.workbench.saveDescriptions();
  }

  private restoreBrowseInstance(next: StoryBrowseInstance, allowUnavailable: boolean): boolean {
    if (this.state.preview) return false;
    const current = this.browseInstances.lastActive(storyWorkType) as StoryBrowseInstance | undefined;
    let previous: ReturnType<typeof captureStoryInstanceState>;
    let nextPrevious: ReturnType<typeof captureStoryBrowseInstanceState>;
    try { previous = captureStoryInstanceState(this.state); }
    catch { return false; }
    try { nextPrevious = captureStoryBrowseInstanceState(next.state); }
    catch { return false; }
    try {
      if (this.browseInstances.active?.providerKey === storyWorkType) this.rememberBrowseInstance();
      this.activatingBrowseInstance = next;
      if (!this.preparingManagedBrowse) {
        this.nodeMenu.close();
        this.closeSelectionNavi();
        this.closeEditorDialog();
        this.requiredFlagDropdown.close();
        this.closeThemeContentEdit();
      }
      this.pendingVisit = undefined;
      this.pendingEntryScroll = undefined;
      this.pendingInspectorScroll = undefined;
      this.explorer.takeFocusRequest('story');
      this.pendingFlagReveal = undefined;
      this.revealNodeId = null;
      this.pendingFocus = undefined;
      this.focusName = false;
      const { state } = this;
      const previousSource = state.sourceSelection;
      const snapshot = next.state.snapshot;
      restoreStoryInstanceState(state, snapshot);
      this.bindBrowseInputs(next.state);
      state.target = null;
      state.entryPoolContext = undefined;
      this.syncSource(state.sourceSelection !== previousSource);

      const document = next.state.document;
      if (document) {
        const cached = [...state.drafts, ...(state.parkedDrafts ?? [])].find(draft => draft.draftId === document.draftId);
        const target = cached && document.target.kind === 'story'
          ? { kind: 'story' as const, id: state.suspendedDraftId ? cached.sourceId ?? cached.document.id : cached.document.id } : document.target;
        const owner = this.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
        if (cached && cached.draftId !== state.suspendedDraftId && state.parkedDrafts?.includes(cached)) {
          state.sourceSelection = `draft:${cached.draftId}`;
          state.targetPackId = undefined;
          this.syncSource(true);
        }
        const restoredDraftSource = cached?.packSource && snapshot.sourceSelection === `draft:${cached.draftId}`
          && state.sourceSelection === `pack:${cached.packSource.packRecordId}`;
        const sourceScopeAvailable = restoredDraftSource || state.sourceSelection === snapshot.sourceSelection
          && (snapshot.sourceSelection?.startsWith('pack:')
            ? !document.packId || snapshot.sourceSelection.slice(5) === document.packId
            : !document.packId || runtimePackId(this.packQuery, owner) === document.packId);
        const available = sourceScopeAvailable
          || Boolean(cached && state.sourceSelection === `draft:${cached.draftId}` && state.drafts.includes(cached));
        if (available && (cached && state.sourceSelection === `draft:${cached.draftId}`
          ? storyDraftContains(cached, target) : this.hasTarget(target))) {
          if (target.kind === 'story') {
            const key = this.storyKey(target.id);
            if (!key || !this.selectDocument(key)) throw new Error('The Story target could not be restored.');
          } else {
            const entry = storyEntries(state, this.registry.storyEntries).get(target.id);
            if (entry && !this.selectEntryDocument(entry)) throw new Error('The Entry target could not be restored.');
            state.target = target;
          }
        }
        next.state.unavailable = !state.target;
        if (next.state.unavailable) {
          if (!allowUnavailable) throw new Error('The requested Story resource is unavailable.');
          state.notice = '此实例的内容或来源不可用。载入原资料后可再次选择该实例。';
        } else {
          state.visits = captureStoryInstanceState(snapshot).visits;
          state.visitIndex = snapshot.visitIndex;
          if (target.id !== document.target.id) {
            state.visits = state.visits.map(visit => visit.target.kind === document.target.kind && visit.target.id === document.target.id
              ? { ...visit, target } : visit);
            document.target = target;
          }
          const nodes = currentDraft(state)?.document.nodes ?? [];
          state.selectedNodeId = nodes.some(node => node.id === snapshot.selectedNodeId) ? snapshot.selectedNodeId : null;
          state.insertionBeforeNodeId = nodes.some(node => node.id === snapshot.insertionBeforeNodeId) ? snapshot.insertionBeforeNodeId : null;
          this.syncSource();
        }
      }
      this.restoreInstanceScroll = { ...next.state.scroll };
      if (state.target && this.browseInstances.get(next.id)) this.syncBrowseInstanceIdentity();
      return true;
    } catch {
      this.activatingBrowseInstance = undefined;
      restoreStoryInstanceState(this.state, previous);
      restoreStoryBrowseInstanceState(next.state, nextPrevious);
      this.bindBrowseInputs(current?.state);
      try { this.syncSource(true); } catch { /* Keep the prior usable session if source refresh also fails. */ }
      this.requestRefresh();
      return false;
    } finally {
      this.activatingBrowseInstance = undefined;
    }
  }


  private openBrowseTarget(target: StoryEditorTarget, duplicate = false, source = this.state.sourceSelection ?? ''): void {
    if (this.browseInstances.active?.target?.view === 'blank') {
      this.ctrl.openManagedStoryDocument(this.storyBrowseSeed(target, source), duplicate);
      return;
    }
    if (!this.advanced) {
      const seed = this.storyBrowseSeed(target, source);
      const selection = seed.state.snapshot.sourceSelection ?? '';
      if (selection !== (this.state.sourceSelection ?? '')) this.selectSource(selection);
      if (selection !== (this.state.sourceSelection ?? '')) return;
      this.browseTarget(target);
      return;
    }
    const seed = this.storyBrowseSeed(target, source);
    const sameSource = (seed.state.snapshot.sourceSelection ?? '') === (this.state.sourceSelection ?? '');
    if (sameSource && !this.hasTarget(target) && !(target.kind === 'entry' && target.table)) return;
    if (!sameSource && source.startsWith('pack:') && !this.packSource(source.slice(5))) return;
    const current = this.activeBrowseInstance;
    if (!duplicate && sameSource && this.state.target?.kind === target.kind && this.state.target.id === target.id
      && (target.kind === 'story' || this.state.target.kind === 'entry' && this.state.target.table === target.table)) return;
    const reusable = duplicate ? undefined : this.browseInstances.findReusable(storyWorkType, seed.reuseKey);
    if (!duplicate && !this.state.target && sameSource && !reusable && !(target.kind === 'entry' && target.table)) {
      this.browseTarget(target);
      return;
    }
    this.ctrl.openManagedStoryDocument(seed, duplicate, !this.state.target && !current.state.document ? current.id : undefined);
  }

  clearClosedView(): void {
    this.releaseWorkingSave();
    this.bindBrowseInputs();
    this.state.target = null;
    this.state.visits = [];
    this.state.visitIndex = -1;
    this.state.selectedNodeId = null;
    this.state.insertionBeforeNodeId = null;
  }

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
        const state = this.activeBrowseInstance.state;
        state.scroll = this.captureInstanceScroll();
        this.viewAnchors.set(state, { ...this.viewAnchors.get(state), ...this.captureLayoutAnchors() });
        editorExplorerScroll(this.ctrl.columns.node('editor-workbench/editor-explorer'), 'capture');
      },
      onViewChange: (view: EditorWorkspaceView) => {
        editorExplorerScroll(this.ctrl.columns.node('editor-workbench/editor-explorer'), 'restore');
        const state = this.activeBrowseInstance.state;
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
        } else if (element.dataset.authoringAction) this.authoringClick(element);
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
    this.syncSource();
    this.syncStoryExplorerSource();
    if (this.state.target) this.activeBrowseInstance.state.unavailable = false;
    const draft = currentDraft(this.state);
    if (draft) hydrateStoryAuthoring(draft, this.registry);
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
    if (layoutScroll) this.restoreLayoutAnchors(layoutScroll, this.restoreInstanceScroll ? ['left'] : editorPanels);
    for (const select of shell.querySelectorAll<HTMLSelectElement>('[data-authoring-preview-entry], [data-entry-replay-policy]')) {
      const selected = select.querySelector<HTMLOptionElement>('option[selected]');
      if (selected && select.value !== selected.value) select.value = selected.value;
    }
    if (this.state.preview && followPreview) {
      const body = this.ctrl.root.querySelector<HTMLElement>('[data-preview-stream]');
      if (body) body.scrollTop = body.scrollHeight;
    }
    if (!this.state.preview && this.previewReturnScroll) {
      for (const panel of ['left', 'center', 'right'] as const) {
        this.setEditorScroll(panel, this.previewReturnScroll[panel]);
      }
      const launchKey = this.previewReturnScroll.launchKey;
      this.previewReturnScroll = undefined;
      const controls = [...this.ctrl.root.querySelectorAll<HTMLElement>('[data-authoring-action="preview"]:not([disabled])')];
      (controls.find(control => control.dataset.editorKey === launchKey) ?? controls[0])?.focus({ preventScroll: true });
    }
    if (this.pendingVisit) {
      for (const panel of ['center', 'right'] as const) {
        this.setEditorScroll(panel, this.pendingVisit[`${panel}Scroll`]);
      }
      this.pendingVisit = undefined;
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
    if (this.pendingInspectorScroll !== undefined) {
      this.setEditorScroll('right', this.pendingInspectorScroll);
      this.pendingInspectorScroll = undefined;
    }
    if (this.pendingFlagReveal) this.revealInspectorFlag();
    if (this.pendingEntryScroll !== undefined) {
      const body = this.ctrl.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      if (body) body.scrollTop = this.pendingEntryScroll;
      this.pendingEntryScroll = undefined;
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
    if (this.restoreInstanceScroll) {
      this.restoreEditorScroll(this.restoreInstanceScroll);
      this.restoreInstanceScroll = undefined;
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

  bind(root: HTMLElement, canWrite = () => this.authorViewWritable): () => void {
    this.inlineText.prepare(root);
    this.prepareReferenceControls(root);
    const writeFence = new AbortController();
    for (const type of ['click', 'input', 'change', 'keydown', 'contextmenu', 'dblclick', 'auxclick', 'dragstart', 'dragover', 'drop']) {
      root.addEventListener(type, event => {
        if (canWrite()) return;
        event.preventDefault(); event.stopImmediatePropagation();
      }, { capture: true, signal: writeFence.signal });
    }
    const select = (event: Event): void => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      if (!target || !root.contains(target)) return;
      if (event.type === 'contextmenu') event.preventDefault();
      this.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.pendingInspectorScroll = undefined;
      const selected=target.dataset.editorNode??null;if(selected!==this.state.selectedNodeId)this.closeThemeContentEdit();this.state.selectedNodeId = selected;
      this.requestRefresh();
    };
    const contextMenu = (event: MouseEvent): void => {
      const element = event.target instanceof Element ? event.target : null;
      if (!element || element.closest('input, textarea, select, [contenteditable]')) return;
      const gap = element.closest<HTMLElement>('[data-story-insertion-before], [data-story-insertion-end]');
      const node = element.closest<HTMLElement>('[data-editor-node]');
      const anchor = gap ?? node;
      const draft = currentDraft(this.state), targetId = this.state.target?.id;
      if (!anchor || !root.contains(anchor) || !draft || this.state.target?.kind !== 'story') return;
      event.preventDefault();
      const live = () => this.isOpen() && anchor.isConnected && currentDraft(this.state) === draft && this.state.target?.kind === 'story' && this.state.target.id === targetId;
      if (gap) {
        const before = gap.hasAttribute('data-story-insertion-end') ? null : gap.dataset.storyInsertionBefore!;
        if (!setInsertionPoint(this.state,before)) return;
        this.requestRefresh();
        this.nodeMenu.open(anchor,event.clientX,event.clientY,'粘贴',!this.nodeClipboard || this.writeBlocked,() => {
          if (!live() || !this.nodeClipboard) return;
          const pasted = pasteStoryNode(this.state,this.nodeClipboard,before);
          if (!pasted) return;
          this.state.inspectorView = 'node'; this.state.error = null; this.state.notice = `已粘贴节点 ${pasted.id}`; this.requestRefresh();
        });
      } else {
        select(event);
        const nodeId = node!.dataset.editorNode!;
        this.nodeMenu.open(anchor,event.clientX,event.clientY,'复制',false,() => {
          if (!live()) return;
          const copied = copyStoryNode(draft,nodeId);
          if (!copied) return;
          this.nodeClipboard = copied; this.state.notice = `已复制节点 ${nodeId}`; this.requestRefresh();
        });
      }
    };
    const click = (event: Event): void => {
      if (this.browseDocumentClick(root, event, this.state)) {
        this.requestRefresh(); return;
      }
      if (event.target instanceof Element && event.target.closest('[data-story-working-entry-default]')) {
        const title = root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]');
        if (title && !title.readOnly) {
          title.value = '';
          title.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return;
      }
      const menu = this.ctrl.root.querySelector<HTMLDetailsElement>('.story-editor-sidebar-ops[open]');
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
      const intent = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-action], [data-column-action], [data-authoring-action], [data-editor-directory]') : null;
      if (intent?.dataset.editorAction === 'open-pack-manager') {
        if (this.beforeLeave()) { this.ctrl.navigateToService('datapack'); this.ctrl.render(); }
        return;
      }
      if (intent?.dataset.editorAction === 'copy-recovery') { this.copyRecovery(intent); return; }
      if (intent?.dataset.editorAction === 'review-recovery') { this.reviewRecoveryDraft(); return; }
      if (intent?.dataset.editorAction === 'recover-source') {
        const source = currentAuthoringDraft(this.state)?.packSource;
        const editable = source && storyEditingMods(this.ctrl.game).some(pack => (pack.packRecordId ?? pack.id) === source.packRecordId);
        const current = editable && source ? this.packSource(source.packRecordId) : undefined;
        if (current && source?.digest && current.digest !== source.digest) {
          this.state.error = '原编辑包已有其他改动，草稿仍保留。可在包库查看新版本，或将正文另存。';
          this.requestRefresh();
        } else if (current) this.selectSource(`pack:${current.packRecordId}`);
        else if (this.beforeLeave()) { this.ctrl.navigateToService('datapack'); this.ctrl.render(); }
        return;
      }
      const guardedInspector = event.target instanceof Element ? event.target.closest<HTMLElement>(
        '[data-story-row-action], [data-story-init-branch], [data-story-init-condition], [data-story-init-object], [data-story-init-value], [data-story-remove-readonly], [data-story-rename-node-id], [data-story-rename-option-id], [data-story-choice-flag-unbind], [data-story-flag-import], [data-story-theme-content-open], [data-theme-content-action], [data-column-action^="story-editor-node-type:"]') : null;
      if (guardedInspector && this.writeBlocked) {
        const workingNode = this.selectedWorkingNode(guardedInspector);
        if (!workingNode || !(this.acceptsWorkingInspectorProperty(guardedInspector, workingNode)
          || guardedInspector.dataset.columnAction?.startsWith('story-editor-node-type:')
          || workingNode.type === 'click' && guardedInspector.matches('[data-story-rename-option-id], [data-story-choice-flag-unbind]'))) return;
      }
      const previewControl = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-preview-confirm], [data-preview-toggle]') : null;
      if (previewControl && root.contains(previewControl)) {
        const view = this.state.preview;
        const pending = view?.decisions.pending;
        if (!view || !pending || !this.preview) return;
        if (previewControl.hasAttribute('data-preview-confirm')) {
          const id = previewControl.closest<HTMLElement>('[data-preview-check]')?.dataset.previewCheck;
          if (id === pending.id) this.updateAuthoringPreview(this.preview.decide(id, view.selections ?? {}).message);
        } else {
          view.collapsedCheck = previewControl.dataset.previewToggle === 'collapse' ? pending.id : undefined;
          this.requestRefresh();
        }
        return;
      }
      const referenceNavi = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-reference-navi]') : null;
      if (referenceNavi && root.contains(referenceNavi)) {
        event.preventDefault();
        const field = referenceNavi.closest('[data-reference-control]')?.querySelector<ReferenceField>('[data-story-reference]');
        if (!referenceNavi.disabled && field) this.openContentNavi(field, referenceNavi);
        return;
      }
      const flagNavi = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-local-flag-navi]') : null;
      if (flagNavi && root.contains(flagNavi)) {
        event.preventDefault();
        const input = flagNavi.closest('label')?.querySelector<HTMLInputElement>('input');
        if (!flagNavi.disabled && input && !input.disabled && !input.readOnly) this.openFlagNavi(input,flagNavi.hasAttribute('data-local-flag-internal'));
        return;
      }
      const flagImport = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-flag-import]') : null;
      if (flagImport && root.contains(flagImport)) {
        if (!flagImport.disabled) this.confirmFlagImport(flagImport.dataset.storyFlagImport ?? '');
        return;
      }
      const flagRename = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-flag-rename], [data-story-flag-rename-cancel]') : null;
      if (flagRename && root.contains(flagRename)) {
        const slot = flagRename.closest<HTMLElement>('[data-story-flag-rename-slot]');
        if (slot && flagRename.hasAttribute('data-story-flag-rename-cancel')) {
          slot.querySelector('form')?.remove();
          slot.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
        } else if (slot) this.openFlagRename(slot);
        return;
      }
      const cardEditor = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-card-edit]') : null;
      if (cardEditor && root.contains(cardEditor)) {
        this.openCardGradient(cardEditor);
        return;
      }
      const designerTarget=event.target instanceof Element?event.target.closest<HTMLElement>('[data-column-action^="story-editor-designer:"], [data-story-reset-design], [data-story-display-target]'):null;
      if(designerTarget&&root.contains(designerTarget)&&!(designerTarget instanceof HTMLButtonElement&&designerTarget.disabled)) {
        const draft=currentDraft(this.state),node=currentNode(this.state);
        const group = designerTarget.dataset.storyResetDesign;
        if (group === 'appearance' || group === 'performance') {
          const reset = (owner: StoryDraft, selected: StoryDraftNode) => {
            removeProperty(owner, selected.id, [group]);
            const prefix = `${selected.id}|[${JSON.stringify(group)}`;
            for (const bucket of [owner.editorState?.branches, owner.editorState?.optionals, owner.editorState?.optionalPaths,
              owner.editorState?.optionalBranches, owner.editorState?.rawInputs]) {
              if (bucket) for (const key of Object.keys(bucket)) if (key.startsWith(prefix)) delete bucket[key];
            }
            return true;
          };
          if (this.mutateWorkingNode(reset, node => node.type === 'talklet' || node.type === 'click', { fileOnly: true }) === undefined
            && draft && node && !this.writeBlocked) reset(draft, node);
        } else if(designerTarget.dataset.storyDisplayTarget) {
          this.browseTarget({kind:'story',id:designerTarget.dataset.storyDisplayTarget});this.state.selectedNodeId=designerTarget.dataset.storyDisplayNode??null;this.state.inspectorView='node';
        } else {const page=designerTarget.dataset.columnAction?.slice('story-editor-designer:'.length);if(page==='basic'||page==='appearance'||page==='performance')this.state.nodeDesignerTab=page;}
        this.requestRefresh();return;
      }
      const contentTarget=event.target instanceof Element?event.target.closest<HTMLElement>('[data-story-theme-content-open], [data-theme-content-action]'):null;
      if(contentTarget&&root.contains(contentTarget)&&!(contentTarget instanceof HTMLButtonElement&&contentTarget.disabled)){this.themeContentClick(contentTarget);this.requestRefresh();return;}
      const performanceToggle=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-story-performance-toggle]'):null;
      if(performanceToggle&&root.contains(performanceToggle)) {
        const draft=currentDraft(this.state),id=performanceToggle.dataset.storyPerformanceToggle;
        const document = this.workingCanvasDocument();
        const node = document?.nodes.find(node => node.id === id);
        if (draft && node && !performanceToggle.disabled && hasStoryNodeOverlay(node)) {
          const sessions=this.state.performanceEditing??={};
          const editing=sessions[draft.draftId]??[];
          if(editing.includes(node.id)) {
            sessions[draft.draftId]=editing.filter(id=>id!==node.id);
            this.requestRefresh();
          } else {
            sessions[draft.draftId]=[...editing,node.id];
            if(node.type==='talklet'||node.type==='click') this.state.nodeDesignerTab='performance';
            select(event);
          }
        }
        return;
      }
      const positionTool = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-position-x], [data-story-position-y], [data-story-position-unit]') : null;
      if (positionTool && root.contains(positionTool)) {
        if (!positionTool.disabled) this.applyPositionTool(positionTool);
        return;
      }
      const overlayPreset=event.target instanceof Element?event.target.closest<HTMLElement>('[data-story-overlay-preset]'):null;
      if(overlayPreset&&root.contains(overlayPreset)&&!(overlayPreset instanceof HTMLButtonElement&&overlayPreset.disabled)){
        const placements:Record<string,readonly[number,number,'left'|'center'|'right']>={'top-left':[.08,.9,'left'],'top-center':[.5,.9,'center'],'top-right':[.92,.9,'right'],'bottom-left':[.08,.1,'left'],'bottom-center':[.5,.1,'center'],'bottom-right':[.92,.1,'right']};
        const placement=placements[overlayPreset.dataset.storyOverlayPreset??''];
        const apply=(draft:StoryDraft,node:StoryDraftNode)=>{const path=this.parsePropertyPath(overlayPreset.dataset.storyOverlayPath);if(path&&placement){editProperty(draft,node.id,[...path,'x'],placement[0]);editProperty(draft,node.id,[...path,'y'],placement[1]);editProperty(draft,node.id,[...path,'align'],placement[2]);return true;}return false;};
        if(this.mutateWorkingOperation(apply)===undefined){const draft=currentDraft(this.state);const node=currentNode(this.state);if(draft&&node)apply(draft,node);}
        this.requestRefresh();return;
      }
      const themeTarget = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-theme-add], [data-story-theme-remove], [data-story-theme-add-key], [data-story-theme-add-palette], [data-story-theme-add-background]') : null;
      if (themeTarget && root.contains(themeTarget) && !(themeTarget instanceof HTMLButtonElement && themeTarget.disabled)) {
        const apply=(draft:StoryDraft,node:StoryDraftNode)=>{
          const path=this.parsePropertyPath(themeTarget.dataset.storyThemeAdd ?? themeTarget.dataset.storyThemeRemove ?? themeTarget.dataset.storyThemeAddKey ?? themeTarget.dataset.storyThemeAddPalette ?? themeTarget.dataset.storyThemeAddBackground);
          if(path&&themeTarget.dataset.storyThemeAdd) {editProperty(draft,node.id,path,themeTarget.dataset.storyThemeValue ?? '');return true;}
          else if(path&&themeTarget.dataset.storyThemeRemove) {removeProperty(draft,node.id,path);return true;}
          else if(path&&themeTarget.dataset.storyThemeAddKey) {
            const name=themeTarget.parentElement?.querySelector<HTMLInputElement>('[data-story-theme-key]')?.value.trim() ?? '';
            if(!name||['__proto__','constructor','prototype'].includes(name)||readProperty(draft,node.id,[...path,name])!==undefined) this.state.error='请输入未重复的合法键名。';
            else { editProperty(draft,node.id,[...path,name],''); this.state.error=null; }
            return true;
          } else if(path&&themeTarget.dataset.storyThemeAddPalette) {
            const theme=valueAt(node,path.slice(0,-1)) as {colorGroupId?:string;palette?:unknown[]} | undefined;
            const group=theme?.colorGroupId?this.registry.colorGroups.get(theme.colorGroupId):undefined;
            const inherited=group?.slots.map(slot=>slot.color).slice(0,6) ?? [];
            const colors=readProperty(draft,node.id,path);
            if(!Array.isArray(colors)) editProperty(draft,node.id,path,inherited);
            else addRow(draft,node.id,path,inherited[colors.length] ?? inherited.at(-1) ?? '');
            return true;
          } else if(path&&themeTarget.dataset.storyThemeAddBackground) {
            if(!Array.isArray(readProperty(draft,node.id,path))) editProperty(draft,node.id,path,[]);
            addRow(draft,node.id,path,{id:`story-bg-${crypto.randomUUID().replace(/-/g,'')}`,kind:'solid',value:'var(--bg)'});
            return true;
          }
          return false;
        };
        if(this.mutateWorkingOperation(apply)===undefined){const draft=currentDraft(this.state);const node=currentNode(this.state);if(draft&&node)apply(draft,node);}
        this.requestRefresh(); return;
      }
      const conditionTrigger = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-entry-condition]') : null;
      if (conditionTrigger && root.contains(conditionTrigger)) {
        if (!conditionTrigger.disabled) this.editEntryCondition(conditionTrigger);
        return;
      }
      const fileCondition = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-working-condition="triggerCondition"]') : null;
      if (fileCondition && !fileCondition.disabled && root.contains(fileCondition)) {
        this.editWorkingEntryTrigger(fileCondition);
        return;
      }
      const entryAction = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-entry-action], [data-working-entry-create]') : null;
      if (entryAction && !entryAction.disabled && root.contains(entryAction)) {
        if (entryAction.dataset.workingEntryCreate) this.reviewWorkingEntryCreation(entryAction);
        else this.reviewWorkingEntryIdentity(entryAction);
        return;
      }
      const poolAction = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-pool-action]') : null;
      if (poolAction && root.contains(poolAction)) {
        if (!poolAction.disabled) this.editWorkingPool(poolAction);
        return;
      }
      const rewardList = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-working-list^="completionReward."], [data-working-list^="entry:"], [data-working-entry-condition]') : null;
      if (rewardList && !rewardList.disabled && root.contains(rewardList)) {
        this.editWorkingEntryOutcomeDialog(rewardList);
        return;
      }
      const choiceCondition = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-choice-condition]') : null;
      if (choiceCondition && root.contains(choiceCondition)) {
        if (!choiceCondition.disabled) this.editChoiceCondition(choiceCondition);
        return;
      }
      const authorTarget = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-value-action], [data-authoring-add], [data-authoring-init-rewards], [data-authoring-add-condition-reward], [data-authoring-copy], [data-authoring-catalog], [data-authoring-action], [data-authoring-preview-option]') : null;
      if (authorTarget && root.contains(authorTarget)) { this.authoringClick(authorTarget); this.requestRefresh(); return; }
      const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-resource-provider], [data-story-insertion-before], [data-story-insertion-end], [data-editor-action], [data-editor-entry-target], [data-editor-sender], [data-column-action^="story-editor-entry-tab:"], [data-column-action^="story-editor-inspector-tab:"], [data-column-action^="story-editor-sidebar:"], [data-column-action^="story-editor-node-type:"], [data-story-row-action], [data-story-init-branch], [data-story-init-condition], [data-story-init-object], [data-story-init-value], [data-story-remove-readonly], [data-story-rename-node-id], [data-story-rename-option-id], [data-story-choice-flag-unbind]') : null;
      if (!element || !root.contains(element) || element instanceof HTMLButtonElement && element.disabled) { select(event); return; }
      if (element.hasAttribute('data-editor-resource-provider')) return;
      if (element.hasAttribute('data-story-insertion-before') || element.hasAttribute('data-story-insertion-end')) {
        const beforeNodeId = element.hasAttribute('data-story-insertion-end') ? null : element.dataset.storyInsertionBefore ?? null;
        if (element.closest('[data-story-working-order]')) {
          this.state.insertionBeforeNodeId = beforeNodeId;
          this.requestRefresh();
        } else if (setInsertionPoint(this.state, beforeNodeId)) this.requestRefresh();
        return;
      }
      const sender = element.dataset.editorSender;
      const nodeTypeTab = element.dataset.columnAction?.slice('story-editor-node-type:'.length);
      if (element.dataset.storyRenameNodeId) this.openNodeIdPrompt(element.dataset.storyRenameNodeId, element.dataset.storyRenameNodeId);
      else if (element.hasAttribute('data-story-rename-option-id')) this.openChoiceOptionIdPrompt(element);
      else if (element.hasAttribute('data-story-choice-flag-unbind')) {
        const draft=currentDraft(this.state); const optionIndex=Number(element.dataset.storyOptionIndex);
        const choiceNodeId=element.dataset.storyChoiceNode, optionId=element.dataset.storyOptionId;
        const flagName=element.dataset.storyFlagName, targetNodeId=element.dataset.storyNodeId;
        let removed = false;
        if (Number.isInteger(optionIndex) && choiceNodeId && optionId && flagName && targetNodeId) {
          const unbind = (owner: StoryDraft) => {
            removed = unbindStoryNodeFromChoiceOption(owner, choiceNodeId, optionIndex, optionId, flagName, targetNodeId);
            return removed;
          };
          if (this.mutateWorkingNode(unbind, node => node.type === 'click' && node.id === choiceNodeId) === undefined && draft) unbind(draft);
        }
        this.state.error=removed?null:'该局部标记关联已变化，请刷新后重试。';
      }
      else if (nodeTypeTab && ['talklet', 'click', 'operation', 'transfer', 'moveToArea', 'moveToCharaspace'].includes(nodeTypeTab)) {
        const working = this.mutateWorkingNode((draft, node) => {
          const changed = selectNodeType(draft, node.id, nodeTypeTab as import('./property-model').StoryNodeType);
          if (changed && node.type !== nodeTypeTab) {
            this.state.nodeDesignerTab = 'basic';
            if (nodeTypeTab === 'transfer' || nodeTypeTab === 'moveToArea' || nodeTypeTab === 'moveToCharaspace') {
              removeProperty(draft, node.id, ['appearance']);
              removeProperty(draft, node.id, ['performance']);
              if (nodeTypeTab === 'transfer' && !readProperty(draft, node.id, ['transfer'])) {
                editProperty(draft, node.id, ['transfer'], { mode: 'goto', storyId: '' });
              }
            }
          }
          return changed;
        }, () => true);
        if (working === undefined) {
          const draft = currentDraft(this.state);
          const node = currentNode(this.state);
          if (draft && node && selectNodeType(draft, node.id, nodeTypeTab as import('./property-model').StoryNodeType)) {
          const next = currentNode(this.state);
          if (next?.type !== node.type) {
            this.state.nodeDesignerTab = 'basic';
            if (this.state.performanceEditing && (!next || !hasStoryNodeOverlay(next) || next.type === 'operation' || node.type === 'operation')) {
              this.state.performanceEditing[draft.draftId] = this.state.performanceEditing[draft.draftId]?.filter(id => id !== node.id) ?? [];
            }
          }
          }
        }
      }
      if (sender) {
        const draft = currentDraft(this.state);
        if (draft && storySenders(this.editorContext()).some(item => item.id === sender)) composer(this.state).sender = sender;
      } else if (element.hasAttribute('data-story-remove-readonly')) this.removeReadonlyProperty(element);
      else if (element.dataset.storyRowAction || element.dataset.storyConditionAdd || element.dataset.storyInitBranch || element.dataset.storyInitCondition || element.dataset.storyInitObject !== undefined || element.dataset.storyInitValue) this.propertyAction(element);
      else {
        element.closest('details.story-editor-sidebar-ops')?.removeAttribute('open');
        this.action(element.dataset.editorAction ?? '', element);
      }
      this.requestRefresh();
    };
    const input = (event: Event): void => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      if (target instanceof HTMLInputElement && target.hasAttribute('data-linked-story-query')) {
        if (event.type === 'input' && !(event instanceof InputEvent && event.isComposing)) this.updateLinkedStoryInput(target);
        return;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-working-sender')) {
        composer(this.state).sender = target.value;
        return;
      }
      const field = target.dataset.storyWorkingField;
      const nodeId = target.hasAttribute('data-story-working-node-body') ? target.dataset.storyBodyNode : undefined;
      if (nodeId || field === 'name' || field === 'publicDescription' || field === 'openingTitle') {
        if (this.isOpen()) {
          const owner = this.activeBrowseInstance.state;
          this.workingInputGeneration.set(owner, (this.workingInputGeneration.get(owner) ?? 0) + 1);
        }
        const working = this.readWorkingTarget();
        if (!working || this.state.storageBlocked) return;
        const { copies, copy, path, row } = working;
        if (field === 'name' && row.table !== 'stories' || field === 'openingTitle' && row.table === 'stories') return;
        try {
          const address = { kind: 'field', table: row.table, path, id: row.id } as const;
          let change: WorkingDefinitionChange;
          if (nodeId) {
            if (row.table !== 'stories' || nodeId !== this.state.selectedNodeId || !Array.isArray(row.value.nodes)) return;
            if (working.hasPending('nodes')) {
              throw new Error('节点列表有待修正的文件输入，请先处理该输入。');
            }
            const nodes: unknown[] = structuredClone(row.value.nodes);
            const matches = nodes.filter(node => valueAt(node, ['id']) === nodeId);
            const bodyPath = storyNodeBodyPath(matches[0]);
            if (matches.length !== 1 || !bodyPath || JSON.stringify(bodyPath) !== target.dataset.storyPropertyPath
              || !setValueAt(matches[0], bodyPath, target.value, !target.value && bodyPath.at(-1) === 'buttonText')) {
              throw new Error('工作文件中的节点已变化，请刷新后重试。');
            }
            change = { ...address, field: 'nodes', raw: JSON.stringify(nodes) };
          } else {
            if (!field) return;
            change = { ...address, field, raw: target.value, asText: true,
              unset: field === 'openingTitle' && target.value === '' };
          }
          this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [change]);
        } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
        return;
      }
      if (target.hasAttribute('data-editor-source')) {
        if (!this.advanced) this.selectSource(target.value);
        return;
      }
      if (target.dataset.previewDecision !== undefined) {
        const view = this.state.preview;
        const id = target.closest<HTMLElement>('[data-preview-check]')?.dataset.previewCheck;
        if (view && id && view.decisions.pending?.id === id && ['actual', 'pass', 'fail'].includes(target.value)) {
          (view.selections ??= Object.create(null))[target.dataset.previewDecision] = target.value as StoryPreviewDecision;
        }
        return;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-authoring-preview-entry')) {
        const draft = currentAuthoringDraft(this.state);
        if (draft) (this.state.previewEntryByDraft ??= new Map()).set(draft.draftId, target.value);
        this.requestRefresh();
        return;
      }
      if(target.hasAttribute('data-theme-content-path')){
        const edit=this.state.themeContentEdit;const path=this.parsePropertyPath(target.dataset.themeContentPath);if(!edit||!path)return;
        let value:unknown=target.value;
        if(target.dataset.themeContentKind==='paint'){
          if(!target.value.trim()&&path[0]==='roleColors'){writeThemeContentValue(edit.draft,path,undefined,true);edit.error=undefined;this.requestRefresh();return;}
          value=paintFromLabel(target.value.trim());
        }else if(target.dataset.themeContentKind==='boolean')value=target.value==='true';
        else if(target.dataset.themeContentKind==='number'&&target.value.trim()&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(target.value)&&Number.isFinite(Number(target.value)))value=Number(target.value);
        writeThemeContentValue(edit.draft,path,value);edit.error=undefined;this.requestRefresh();return;
      }
      if (target instanceof HTMLSelectElement && event.type === 'change' && this.editWorkingStartContext(target)) { this.requestRefresh(); return; }
      if (target.dataset.valueScope === '$working-entry') {
        if (this.editWorkingEntryOutcomeControl(target)) this.requestRefresh();
        return;
      }
      if (target.hasAttribute('data-working-entry-field')) {
        this.editWorkingEntryInput(target, event.type);
        this.requestRefresh();
        return;
      }
      if (this.editWorkingInspectorInput(target, event.type)) { this.requestRefresh(); return; }
      if (this.editWorkingTravelInput(target, event.type)) { this.requestRefresh(); return; }
      if (this.writeBlocked) return;
      const draft = currentDraft(this.state); const node = currentNode(this.state);
      if (this.authoringInput(target, event.type)) { this.requestRefresh(); return; }
      if (draft && target.hasAttribute('data-story-body-node')) {
        const nodeId = target.dataset.storyBodyNode;
        if (nodeId && node?.id === nodeId) editStoryNodeBody(draft, nodeId, target.value);
        this.requestRefresh(); return;
      }
      const senders = storySenders(this.editorContext());
      if (target.hasAttribute('data-editor-composer-text')) composer(this.state).text = target.value;
      else if (target.dataset.editorField === 'name') renameStory(this.state, target.value);
      else if (draft && target.dataset.editorField === 'story-context-type' && event.type === 'change') {
        const previous = draft.document.startContext;
        draft.document = { ...draft.document, startContext: target.value === 'chara'
          ? { type: 'chara', characterId: previous?.type === 'chara' ? previous.characterId : '' }
          : { type: 'area', areaId: previous?.type === 'area' ? previous.areaId : '' } };
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-init' && event.type === 'change') {
        if (target.value && !this.registry.inits.has(target.value)) return;
        if ((draft.document.initId ?? '') === target.value) return;
        const { initId, directoryId, ...document } = draft.document;
        draft.document = target.value ? { ...document, initId: target.value } : document;
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-context-area' && event.type === 'change') {
        draft.document = { ...draft.document, startContext: { type: 'area', areaId: target.value } };
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-context-character' && event.type === 'change') {
        draft.document = { ...draft.document, startContext: { type: 'chara', characterId: target.value } };
        draft.dirty = true;
      }
      else if (target.dataset.editorField === 'text' || target.dataset.editorField === 'sender') editNode(this.state, target.dataset.editorField, target.value, senders);
      else if (target.dataset.editorField === 'local-flag-name') {
        if (event.type !== 'change') return;
        const action = node?.type === 'operation' && node.action?.kind === 'localFlag' ? node.action : undefined;
        if (!draft || !node || !action) return;
        if (action.name) {
          const result = renameStoryLocalFlag(draft, action.name, target.value.trim());
          this.state.error = result.ok ? null : result.reason;
        } else {
          this.state.error = editNodeFlag(this.state, 'local-flag-name', target.value.trim()) ? null : '标记名称不能为空。';
        }
      }
      else if (target.dataset.editorField && ['requires-flag', 'local-flag-op', 'local-flag-type', 'local-flag-value'].includes(target.dataset.editorField)) editNodeFlag(this.state, target.dataset.editorField, target.value);
      else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-theme-scope-path')) {
        const path = this.parsePropertyPath(target.dataset.storyThemeScopePath);
        if (draft && node && path && (target.value === 'ephemeral' || target.value === 'area' || target.value === 'student')) selectThemeScope(draft, node.id, path, target.value);
      } else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-branch-path')) {
        const path = this.parsePropertyPath(target.dataset.storyBranchPath);
        const field = target.dataset.storyBranchField;
        if (draft && node && path) {
          if (DISCRIMINATORS.includes(field ?? '')) selectDiscriminant(draft, node.id, path, field as Discriminator, target.value);
          else selectBranch(draft, node.id, path, target.value);
        }
      } else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-literal-kind-path')) {
        const path = this.parsePropertyPath(target.dataset.storyLiteralKindPath);
        if (!draft || !node || !path || event.type !== 'change') return;
        if (target.value === 'string' || target.value === 'number' || target.value === 'boolean') selectLiteralKind(draft, node.id, path, target.value);
        else if (target.value) constructStructuredValue(draft, node.id, path, target.value);
      } else if (target instanceof HTMLInputElement && target.hasAttribute('data-story-optional-path')) {
        const path = this.parsePropertyPath(target.dataset.storyOptionalPath);
        if (draft && node && path) toggleOptional(draft, node.id, path, target.checked);
      } else if (target.hasAttribute('data-story-property-path')) this.editStoryProperty(target);
      else return;
      if (target.dataset.editorField) this.state.notice = null;
      this.requestRefresh();
    };
    const dragStart = (event: DragEvent): void => {
      if(event.target instanceof Element&&event.target.closest('[data-story-performance-toggle], [data-story-overlay-canvas]')) {event.preventDefault();return;}
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      const draft = currentDraft(this.state);
      if (!target || !root.contains(target) || !event.dataTransfer) { event.preventDefault(); return; }
      const nodeId = target.dataset.editorNode ?? '';
      const flag = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-drop-target="story-flag-reader"]') : null;
      const working = target.closest('[data-story-working-order]');
      if (working) {
        const instance = this.browseInstances.activeId;
        if (!instance || !nodeId || flag) { event.preventDefault(); return; }
        const item: StoryEditorDragItem = { version: 1, kind: 'story-node', draftId: instance, nodeId };
        this.draggingItem = item;
        event.dataTransfer.setData(STORY_EDITOR_DRAG_TYPE, JSON.stringify(item));
        event.dataTransfer.effectAllowed = 'move';
        target.classList.add('is-dragging');
        return;
      }
      const node = draft?.document.nodes.find(node => node.id === nodeId);
      if (!draft || !node || this.writeBlocked) { event.preventDefault(); return; }
      const flagName = flag?.dataset.storyFlagName;
      const optionId = flag?.closest<HTMLElement>('[data-story-option-id]')?.dataset.storyOptionId;
      const origin = { version: 1 as const, draftId: draft.draftId, nodeId };
      if (flagName && !hasFlowFlag(node, flagName, optionId)) { event.preventDefault(); return; }
      const item: StoryEditorDragItem = flagName
        ? { ...origin, kind: 'story-flag', flagName, optionId }
        : { ...origin, kind: 'story-node' };
      this.draggingItem = item;
      event.dataTransfer.setData(STORY_EDITOR_DRAG_TYPE, JSON.stringify(item));
      event.dataTransfer.effectAllowed = 'copyMove';
      (flag ?? target).classList.add('is-dragging');
    };
    const dragOver = (event: DragEvent): void => {
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && root.contains(flagRow)) {
        const draft = currentDraft(this.state), item = this.draggingItem;
        if (!draft || this.state.target?.kind !== 'story' || this.writeBlocked || item?.kind !== 'story-node' || item.draftId !== draft.draftId || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
        for (const row of root.querySelectorAll<HTMLElement>('[data-story-drop-target="story-flag-table"]')) if (row !== flagRow) this.clearFlagTableDrop(row);
        const plan = flagRow.dataset.storyFlagKind === 'local' ? canBindFlagTableNode(draft,currentRelatedFlagCatalog(this.editorContext(),this.state),flagRow.dataset.storyFlagName!,flagRow.dataset.storyFlagScope!,item.nodeId) : {ok:false as const};
        flagRow.classList.toggle('is-drop-target',plan.ok); flagRow.classList.toggle('is-drop-invalid',!plan.ok);
        const status = plan.ok ? plan.changed ? '可绑定' : '已绑定' : '不可绑定';
        flagRow.dataset.storyFlagDropStatus = status;
        flagRow.querySelector('summary')?.setAttribute('data-drop-label', status);
        event.preventDefault(); event.dataTransfer.dropEffect = plan.ok ? 'move' : 'none'; return;
      }
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      const draft = currentDraft(this.state);
      const item = this.draggingItem;
      if (flow?.hasAttribute('data-story-working-order')) {
        if (item?.kind !== 'story-node' || item.draftId !== this.browseInstances.activeId || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
        const anchor = workingDropAnchor(flow, event);
        if (anchor === undefined || anchor === item.nodeId) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        highlightStoryDropAnchor(flow, anchor);
        return;
      }
      if (!flow || !draft || this.writeBlocked || !item || draft.draftId !== item.draftId
        || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
      clearStoryFlagDropStates(flow);
      const element = event.target instanceof Element ? event.target : null;
      const binding = storyFlagBindingDrop(element, item);
      if (binding) {
        const plan = canBindStoryNodeToFlagReader(draft, binding.flagName, binding.nodeId);
        highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
        binding.element.dataset.storyFlagDropStatus = plan.ok ? plan.changed ? '可绑定' : '已绑定' : '不可绑定';
        event.preventDefault();
        event.dataTransfer.dropEffect = plan.ok ? 'copy' : 'none';
        return;
      }
      if (item.kind !== 'story-node') return;
      const choiceTarget = choiceFlagDropTarget(element);
      const option = element?.closest<HTMLElement>('[data-story-drop-target="choice-flag"]');
      if (choiceTarget && option) {
        const plan = canBindStoryNodeToChoiceOption(draft, choiceTarget.choiceNodeId, choiceTarget.optionIndex, choiceTarget.optionId, item.nodeId);
        highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
        option.dataset.storyFlagDropStatus = plan.ok ? plan.created ? '可绑定' : '已绑定' : '不可绑定';
        event.preventDefault();
        event.dataTransfer.dropEffect = plan.ok ? 'copy' : 'none';
        return;
      }
      const anchor = storyDropAnchor(element, event.clientY, draft.document.nodes);
      if (anchor === undefined || anchor === item.nodeId) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      highlightStoryDropAnchor(flow, anchor);
    };
    const dragLeave = (event: DragEvent): void => {
      const binding = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-flag-drop-status]') : null;
      if (binding && !(event.relatedTarget instanceof Node && binding.contains(event.relatedTarget))) delete binding.dataset.storyFlagDropStatus;
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && flagTableDropTarget(event.relatedTarget) !== flagRow) this.clearFlagTableDrop(flagRow);
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      if (!flow || event.relatedTarget instanceof Node && flow.contains(event.relatedTarget)) return;
      clearStoryFlagDropStates(flow);
      highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
    };
    const drop = (event: DragEvent): void => {
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && root.contains(flagRow)) {
        const draft = currentDraft(this.state), item = readStoryDragItem(event);
        if (!draft || this.state.target?.kind !== 'story' || this.writeBlocked || item?.kind !== 'story-node' || item.draftId !== draft.draftId) return;
        event.preventDefault();
        const result = flagRow.dataset.storyFlagKind === 'local' ? bindFlagTableNode(draft,currentRelatedFlagCatalog(this.editorContext(),this.state),flagRow.dataset.storyFlagName!,flagRow.dataset.storyFlagScope!,item.nodeId) : {ok:false,reason:'全局标记不能作为节点的局部执行条件。'};
        this.state.error = result.ok ? null : result.reason;
        this.state.inspectorView = 'story'; this.state.storyInspectorTab = 'flags';
        this.clearFlagTableDrop(flagRow);
        this.requestRefresh(); return;
      }
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      const draft = currentDraft(this.state);
      const item = readStoryDragItem(event);
      if (flow?.hasAttribute('data-story-working-order')) {
        if (item?.kind !== 'story-node' || item.draftId !== this.browseInstances.activeId) return;
        const anchor = workingDropAnchor(flow, event);
        if (anchor === undefined || anchor === item.nodeId) return;
        event.preventDefault();
        this.editWorkingNodeOrder({ nodeId: item.nodeId, before: anchor });
        this.requestRefresh();
        highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
        return;
      }
      if (!flow || !draft || this.writeBlocked || !item || item.draftId !== draft.draftId) return;
      const source = draft.document.nodes.find(node => node.id === item.nodeId);
      if (!source || item.kind === 'story-flag' && !hasFlowFlag(source, item.flagName, item.optionId)) return;
      const element = event.target instanceof Element ? event.target : null;
      const binding = storyFlagBindingDrop(element, item);
      if (binding) {
        event.preventDefault();
        const result = bindStoryNodeToFlagReader(this.state, binding.flagName, binding.nodeId);
        if (!result.ok) this.state.error = result.reason;
        else this.state.error = null;
        this.requestRefresh();
        clearStoryFlagDropStates(flow);
        highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
        return;
      }
      if (item.kind !== 'story-node') return;
      const choiceTarget = choiceFlagDropTarget(element);
      if (choiceTarget) {
        event.preventDefault();
        const result = bindStoryNodeToChoiceOption(this.state, choiceTarget.choiceNodeId, choiceTarget.optionIndex, choiceTarget.optionId, item.nodeId);
        if (!result.ok) {
          this.state.error = result.reason;
          this.requestRefresh();
        } else {
          this.state.error = null;
          this.requestRefresh();
          if (result.created && isGeneratedStoryNodeId(item.nodeId)) this.openGeneratedNodeIdPrompt(draft.draftId, item.nodeId, choiceTarget.optionId);
        }
        clearStoryFlagDropStates(flow);
        highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
        return;
      }
      const anchor = storyDropAnchor(event.target instanceof Element ? event.target : null, event.clientY, draft.document.nodes);
      if (anchor === undefined || anchor === item.nodeId) return;
      event.preventDefault();
      if (moveNodeToInsertionPoint(this.state, item.nodeId, anchor)) this.requestRefresh();
      highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId);
    };
    const dragEnd = (): void => {
      for (const row of root.querySelectorAll<HTMLElement>('[data-story-drop-target="story-flag-table"]')) this.clearFlagTableDrop(row);
      this.draggingItem = null;
      const flow = root.matches('.story-editor-flow') ? root : root.querySelector<HTMLElement>('.story-editor-flow');
      for (const target of flow?.querySelectorAll('.is-dragging') ?? []) target.classList.remove('is-dragging');
      if (flow) { clearStoryFlagDropStates(flow); highlightStoryDropAnchor(flow, this.state.insertionBeforeNodeId); }
    };
    const overlayPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-chat-text]') : null;
      const canvas = target?.closest<HTMLElement>('[data-story-overlay-canvas]'); const draft = currentDraft(this.state);
      const node = this.workingCanvasDocument()?.nodes.find(node => node.id === canvas?.dataset.storyOverlayNode);
      const path = this.parsePropertyPath(canvas?.dataset.storyOverlayPath);
      if (!target || !canvas || !draft || canvas.dataset.storyOverlayDraft!==draft.draftId || !node || !path || !root.contains(canvas)) return;
      const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const positionX = target.style.getPropertyValue('--story-overlay-x');
      const pixels = positionX.endsWith('px');
      const x = Number.parseFloat(positionX) / (pixels ? 1 : 100);
      const y = Number.parseFloat(target.style.getPropertyValue('--story-overlay-y')) / (pixels ? 1 : 100);
      const baseX = (Number.parseFloat(target.style.getPropertyValue('--story-overlay-base-x')) || 0) / 100;
      const baseY = (Number.parseFloat(target.style.getPropertyValue('--story-overlay-base-y')) || 0) / 100;
      const pointX = Math.min(1, Math.max(0, baseX + (pixels ? x/rect.width : x)));
      const pointY = Math.min(1, Math.max(0, baseY + (pixels ? y/rect.height : y)));
      this.overlayDrag = { working: this.workingTargetSource(), initial: JSON.stringify(valueAt(node, path)), moved: false, pointerId: event.pointerId, draftId: draft.draftId, nodeId: node.id, path, overlay: target, canvas, pixels, x, y, baseX, baseY,
        offsetX:(event.clientX-rect.left)/rect.width-pointX,
        offsetY:(rect.bottom-event.clientY)/rect.height-pointY };
      canvas.setPointerCapture(event.pointerId); target.classList.add('is-positioning'); event.preventDefault();
    };
    const overlayPointerMove = (event: PointerEvent): void => {
      const drag = this.overlayDrag; if (!drag || drag.pointerId !== event.pointerId) return;
      const rect = drag.canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
      if(!drag.canvas.isConnected||currentDraft(this.state)?.draftId!==drag.draftId) {this.overlayDrag=undefined;return;}
      const pointX = Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width-drag.offsetX));
      const pointY = Math.min(1,Math.max(0,(rect.bottom-event.clientY)/rect.height-drag.offsetY));
      drag.moved = true;
      drag.x = (pointX - drag.baseX) * (drag.pixels ? rect.width : 1);
      drag.y = (pointY - drag.baseY) * (drag.pixels ? rect.height : 1);
      drag.overlay.style.setProperty('--story-overlay-x', drag.pixels ? `${drag.x}px` : `${drag.x*100}%`);
      drag.overlay.style.setProperty('--story-overlay-y', drag.pixels ? `${drag.y}px` : `${drag.y*100}%`);
      event.preventDefault();
    };
    const overlayPointerEnd = (event: PointerEvent): void => {
      const drag = this.overlayDrag; if (!drag || drag.pointerId !== event.pointerId) return;
      this.overlayDrag = undefined; drag.overlay.classList.remove('is-positioning');
      if(drag.canvas.hasPointerCapture?.(event.pointerId))drag.canvas.releasePointerCapture(event.pointerId);
      const draft = currentDraft(this.state);
      if (!draft || draft.draftId !== drag.draftId || !drag.canvas.isConnected) return;
      const source = this.workingTargetSource();
      if (event.type === 'pointercancel' || !drag.moved || source?.id !== drag.working?.id
        || source?.copy.recordId !== drag.working?.copy.recordId) { this.requestRefresh(); return; }
      const apply = (owner: StoryDraft, node: StoryDraftNode) => {
        if (JSON.stringify(valueAt(node, drag.path)) !== drag.initial) return false;
        editProperty(owner, node.id, [...drag.path, 'x'], drag.x);
        editProperty(owner, node.id, [...drag.path, 'y'], drag.y);
        return true;
      };
      if (source) this.mutateWorkingNode(apply, node => hasStoryNodeOverlay(node), { nodeId: drag.nodeId, fileOnly: true });
      else if (!this.writeBlocked) {
        const node = draft.document.nodes.find(node => node.id === drag.nodeId);
        if (node) apply(draft, node);
      }
      this.state.notice = null; this.requestRefresh();
    };
    const nodeKeydown = (event: KeyboardEvent): void => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      if (!target || !root.contains(target) || event.target !== target) return;
      event.preventDefault();
      this.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.pendingInspectorScroll = undefined;
      const selected=target.dataset.editorNode??null;if(selected!==this.state.selectedNodeId)this.closeThemeContentEdit();this.state.selectedNodeId = selected;
      this.requestRefresh();
    };
    const doubleClick = (event: MouseEvent) => this.handleSceneCard(root, event);
    const linkedStoryComposition = (event: CompositionEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')) this.updateLinkedStoryInput(field);
    };
    const linkedStoryFocus = (event: FocusEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')
        && this.linkedStoryInput?.input !== field) field.select();
    };
    root.addEventListener('compositionend', linkedStoryComposition);
    root.addEventListener('focusin', linkedStoryFocus);
    root.addEventListener('dblclick', doubleClick);
    root.addEventListener('auxclick', doubleClick);
    root.addEventListener('click', click);
    root.addEventListener('contextmenu', contextMenu);
    root.addEventListener('input', input);
    root.addEventListener('change', input);
    root.addEventListener('dragstart', dragStart);
    root.addEventListener('dragover', dragOver);
    root.addEventListener('dragleave', dragLeave);
    root.addEventListener('drop', drop);
    root.addEventListener('dragend', dragEnd);
    root.addEventListener('pointerdown', overlayPointerDown);
    root.addEventListener('pointermove', overlayPointerMove);
    root.addEventListener('pointerup', overlayPointerEnd);
    root.addEventListener('pointercancel', overlayPointerEnd);
    root.addEventListener('keydown', nodeKeydown);
    return () => {
      writeFence.abort();
      root.removeEventListener('compositionend', linkedStoryComposition);
      root.removeEventListener('focusin', linkedStoryFocus);
      root.removeEventListener('dblclick', doubleClick);
      root.removeEventListener('auxclick', doubleClick);
      root.removeEventListener('click', click); root.removeEventListener('contextmenu', contextMenu);
      this.nodeMenu.close();
      root.removeEventListener('input', input); root.removeEventListener('change', input);
      root.removeEventListener('dragstart', dragStart); root.removeEventListener('dragover', dragOver);
      root.removeEventListener('dragleave', dragLeave); root.removeEventListener('drop', drop); root.removeEventListener('dragend', dragEnd);
      root.removeEventListener('pointerdown', overlayPointerDown); root.removeEventListener('pointermove', overlayPointerMove);
      root.removeEventListener('pointerup', overlayPointerEnd); root.removeEventListener('pointercancel', overlayPointerEnd);
      root.removeEventListener('keydown', nodeKeydown);
    };
  }
  private workingCanvasDocument(): StoryDraft['document'] | undefined {
    if (!this.workingTargetSource()) return this.writeBlocked ? undefined : currentDraft(this.state)?.document;
    const working = this.readWorkingTarget();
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
  private parsePropertyPath(raw?: string): PropertyPath | null {
    if (!raw) return null;
    try { const value: unknown = JSON.parse(raw); return Array.isArray(value) && value.every(part => typeof part === 'string' || typeof part === 'number') ? value as PropertyPath : null; }
    catch { return null; }
  }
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
  private revealInspectorFlag(): void {
    const flag = this.pendingFlagReveal;
    this.pendingFlagReveal = undefined;
    if (!flag || this.state.target?.kind !== 'story' || this.state.target.id !== flag.storyId) return;
    const body = this.editorScrollHost('right');
    if (!body) return;
    const rows = [...body.querySelectorAll<HTMLDetailsElement>('.story-editor-flag-item')].filter(row =>
      row.dataset.storyFlagName === flag.name && row.dataset.storyFlagKind === flag.kind
      && (flag.renamed ? row.dataset.storyFlagScope === flag.renamed.scope
        : [...row.querySelectorAll<HTMLElement>('[data-editor-story-target]')].some(card => card.dataset.editorStoryTarget === flag.storyId)));
    for (const row of rows) row.open = flag.renamed?.open ?? true;
    if (flag.renamed) {
      rows[0]?.parentElement?.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
      return;
    }
    const summary = rows[0]?.querySelector('summary');
    if (!summary) return;
    const bounds = body.getBoundingClientRect(), heading = summary.getBoundingClientRect();
    if (heading.top < bounds.top || heading.bottom > bounds.bottom) body.scrollTop += heading.top - bounds.top;
  }

  private clearFlagTableDrop(row: HTMLElement): void {
    row.classList.remove('is-drop-target', 'is-drop-invalid');
    delete row.dataset.storyFlagDropStatus;
    row.querySelector('summary')?.removeAttribute('data-drop-label');
  }

  private openFlagRename(slot: HTMLElement): void {
    const owner = currentDraft(this.state);
    const row = slot.parentElement?.querySelector<HTMLDetailsElement>('.story-editor-flag-item');
    if (!owner || !row || this.writeBlocked) return;
    const { storyFlagName: name, storyFlagKind: kind, storyFlagScope: scope } = row.dataset;
    if (!name || !kind || !scope) return;
    const ctx = this.editorContext();
    const catalog = () => currentRelatedFlagCatalog(this.editorContext(), this.state);
    const { locations, external } = storyFlagRenameUses(catalog(), owner.document.id, kind, name, scope);
    if (!locations.length) return;
    for (const form of this.ctrl.root.querySelectorAll('.story-editor-flag-rename-form')) form.remove();
    const externalCount = new Set(external.map(use => JSON.stringify(use.source))).size;
    const form = document.createElement('form');
    form.className = 'story-editor-flag-rename-form';
    form.innerHTML = `<label class="editor-author-property">新 Flag ID<input data-story-flag-rename-input value="${ctx.escapeHtml(name)}" autocomplete="off"></label>
      <p>将更新本篇 ${locations.length} 处。${externalCount ? `已发现 ${externalCount} 个外部 Story／Entry 仍引用旧名。` : '查阅范围外可能还有引用。'}外部引用可能因此失效。</p>
      <p class="editor-author-error" role="alert" hidden></p>
      <div><button type="button" class="mini-action" data-story-flag-rename-cancel>取消</button><button type="submit" class="mini-action">确认重命名</button></div>`;
    const input = form.querySelector('input')!;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (this.state.target?.kind !== 'story' || this.state.target.id !== owner.document.id || currentDraft(this.state) !== owner || this.writeBlocked) return;
      const next = input.value.trim();
      const error = renameStoryCatalogFlag(owner, catalog(), kind, name, scope, next);
      if (error) {
        const message = form.querySelector<HTMLElement>('[role="alert"]')!;
        message.textContent = error; message.hidden = false; input.focus();
        return;
      }
      form.remove();
      if (next === name) {
        slot.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
        return;
      }
      this.state.error = null;
      this.pendingFlagReveal = { storyId: owner.document.id, name: next, kind, renamed: { scope, open: row.open } };
      this.requestRefresh();
    });
    form.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        form.querySelector<HTMLButtonElement>('[data-story-flag-rename-cancel]')?.click();
      }
    });
    slot.append(form);
    input.focus(); input.select();
  }

  private openChoiceOptionIdPrompt(button: HTMLElement): void {
    const draft = currentDraft(this.state);
    const working = this.readWorkingTarget();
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
          if (!button.isConnected || this.readWorkingTarget()?.copy.recordId !== working.copy.recordId) return;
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
    const remembered = panel === 'left' ? this.explorer.scrollTop('story', this.sidebarScrollKey) : this.activeBrowseInstance.state.scroll[panel];
    return (this.editorPanelVisible(panel) ? this.editorScrollHost(panel)?.scrollTop ?? remembered : remembered) ?? 0;
  }
  private setEditorScroll(panel: typeof editorPanels[number], position: number): void {
    if (panel === 'left') this.explorer.setScrollTop('story', this.sidebarScrollKey, position);
    else this.activeBrowseInstance.state.scroll[panel] = position;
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

  private closeAuthoringPreview(): void {
    if (this.previewTimer) clearInterval(this.previewTimer);
    this.previewTimer = undefined; this.preview?.close(); this.preview = undefined; this.previewLaunch = undefined;
    this.state.preview = undefined; this.previewSignature = ''; this.pendingWorkingPreview = undefined;
  }
  private startAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, trigger?: HTMLElement, source?: StoryPackSource): void {
    const result = source ? this.ctrl.commands.createStoryAuthoringPreview(patch, target, source) : this.ctrl.commands.createStoryAuthoringPreview(patch, target);
    this.showAuthoringPreview(result, { patch, target, source }, trigger);
  }

  private async startWorkingAuthoringPreview(copy: PackWorkingCopy, target: StoryAuthoringPreviewTarget, trigger?: HTMLElement): Promise<void> {
    const canWrite = this.authorViewGuard();
    const version = this.authorFileView;
    const canPreview = () => canWrite() || Boolean(version?.declaration?.choice
      && version.generation === this.authorFileView?.generation
      && version.declaration.choice === this.authorFileView.declaration?.choice);
    if (!canPreview()) return;
    const runtime = this.ctrl.workbenchContentRuntime;
    if (!runtime || this.pendingWorkingPreview) return;
    const browse = this.activeBrowseInstance;
    const source = this.readWorkingTarget();
    const authorSession = runtime.workingCopies.workingStamp(copy);
    const launch = { copy, target };
    const pending = this.pendingWorkingPreview = Symbol();
    const sameView = () => {
      if (!canPreview() || !this.isOpen() || this.activeBrowseInstance.id !== browse.id
        || this.activeBrowseInstance.state !== browse.state) return false;
      const live = this.workingTargetSource();
      if (!live || live.copy.recordId !== copy.recordId || live.id !== source?.id || live.kind !== source?.kind) return false;
      const session = runtime.workingCopies.workingStamp(live.copy);
      return session?.recordEpoch === authorSession?.recordEpoch && session?.sessionId === authorSession?.sessionId;
    };
    // The Runtime owns the frozen input. New edits to that same declaration do not
    // invalidate the already requested sandbox, but another tab, source or session does.
    const current = () => sameView() && (this.pendingWorkingPreview === pending || this.previewLaunch === launch);
    const result = await runtime.createWorkingStoryAuthoringPreview(copy, target, source && {
      path: source.path, kind: source.kind, id: source.id, current,
      onRecordError: () => this.ctrl.toast.show('引擎已组织此稿，但无法记录可运行版本。', 'error'),
    });
    if (this.pendingWorkingPreview !== pending) {
      if (result.ok) result.preview.close();
      return;
    }
    this.pendingWorkingPreview = undefined;
    if (!sameView()) {
      if (result.ok) result.preview.close();
      return;
    }
    this.showAuthoringPreview(result, launch, trigger);
    this.requestRefresh();
  }

  private showAuthoringPreview(result: StoryAuthoringPreviewResult, launch: NonNullable<StoryEditorController['previewLaunch']>, trigger?: HTMLElement): void {
    if (!result.ok) {
      if (this.preview) this.updateAuthoringPreview(result.message);
      else this.state.error = result.message;
      return;
    }
    this.closeAuthoringPreview();
    if (trigger) {
      this.closeEditorDialog(); this.closeSelectionNavi(); this.requiredFlagDropdown.close(); this.nodeMenu.close();
      this.previewReturnScroll = {
        ...this.captureEditorScroll(),
        launchKey: trigger.dataset.editorKey,
      };
    }
    this.previewLaunch = launch;
    this.preview = result.preview;
    this.updateAuthoringPreview(result.preparationNotice);
    this.previewTimer = setInterval(() => this.updateAuthoringPreview(), 200);
  }
  private updateAuthoringPreview(error = this.state.preview?.error): void {
    if (!this.preview) return;
    if (!this.isOpen()) { this.closeAuthoringPreview(); return; }
    const playback = this.preview.getView(); const story = this.preview.getStory(); const projection = this.preview.getProjection(this.ctrl.nextTheme?'next':'legacy');
    const decisions = this.preview.getDecisions();
    const send = this.preview.getSendState();
    const signature = JSON.stringify([playback?.replayId, playback?.revision, playback?.phase, playback?.banner?.title, story, projection, send,
      decisions.pending?.id, decisions.history.length, decisions.route.length, decisions.message, error]);
    if (signature === this.previewSignature) return;
    const previous = this.state.preview;
    const sameCheck = previous?.decisions.pending?.id === decisions.pending?.id;
    this.previewSignature = signature;
    this.state.preview = { playback, story, projection, decisions, send, error,
      ...(sameCheck ? { selections: previous?.selections, collapsedCheck: previous?.collapsedCheck } : {}) };
    this.requestRefresh();
  }
  private authoringInput(target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, eventType: string): boolean {
    const draft = currentAuthoringDraft(this.state);
    if (!draft) return false;
    if (target.dataset.entryActivationPart) {
      if(eventType!=='change') return true;
      const table=target.dataset.entryTable as 'activeStories'|'passiveStories',row=draft.authoring?.[table][Number(target.dataset.entryIndex)];
      if(!row)return true;
      const part=target.dataset.entryActivationPart,previous=row.activation;
      let next:EntryActivation;
      if(part==='kind') next=defaultEntryActivation(target.value as EntryActivation['kind']);
      else if(part==='fallback'&&previous.kind==='active') next={kind:'active',...(target.value==='none'?{}:{fallback:target.value==='current-area'?{kind:'current-area'}:{kind:'fixed-area',areaId:this.ctrl.game.state.currentAreaId ?? ''}})};
      else if(part==='when'&&previous.kind==='affection') next={...previous,when:target.value==='level'?{kind:'level',level:1}:{kind:'after-story',storyId:draft.document.id}};
      else return true;
      target.value=part==='kind'?previous.kind:part==='when'&&previous.kind==='affection'?previous.when.kind:previous.kind==='active'?previous.fallback?.kind ?? 'none':'';
      this.reviewEntryActivation(draft,next,row);return true;
    }
    if (target.hasAttribute('data-authoring-copy-id')) { this.state.copyStoryId = target.value; return true; }
    if (target.hasAttribute('data-authoring-target')) {
      const bound=currentAuthoringDraft(this.state)?.targetPackId;
      if (bound && target.value!==bound) {this.state.error='此 Story 已归属指定编辑态 Mod；跨 Mod 请另存为新身份。';return true;}
      if(this.state.targetPackId!==target.value)this.closeThemeContentEdit();this.state.targetPackId = target.value; return true;
    }
    if (target.hasAttribute('data-authoring-field')) {
      if (eventType === 'change' && ENTRY_FIELD_SEEDS[target.value]) {
        const path = [target.dataset.authoringField!, Number(target.dataset.authoringIndex), target.value];
        writeStructuredValue(draft,'$authoring',path,structuredClone(ENTRY_FIELD_SEEDS[target.value].value));
      }
      return true;
    }
    const scope = target.dataset.valueScope; const path = this.parsePropertyPath(target.dataset.valuePath);
    if (scope === undefined || !path) return false;
    if (target.hasAttribute('data-public-description')) {
      const text = target.value;
      const key = structuredKey(draft, scope, path);
      if (text.trim()) editStructuredValue(draft, scope, path, 'string', text);
      else {
        writeStructuredValue(draft, scope, path, undefined, true);
        draft.structuredInputs ??= {};
        draft.structuredInputs[key] = { text };
      }
    } else if (target.hasAttribute('data-value-type')) {
      if (eventType === 'change') constructStructuredValue(draft,scope,path,target.value);
    } else if (target.hasAttribute('data-entry-replay-policy') && target.value === '') {
      if (eventType === 'change') writeStructuredValue(draft, scope, path, undefined, true);
    } else if (target.hasAttribute('data-value-input')) {
      editStructuredValue(draft,scope,path,target.dataset.valueInput!,target.value);
      if (this.state.target?.kind === 'entry' && scope === '$authoring' && path.length === 3 && (path[0] === 'activeStories' || path[0] === 'passiveStories') && path[2] === 'id') {
        this.state.target = { kind: 'entry', id: String(valueAt(draft.authoring, path)) };
        if (draft.entryOnly) draft.entryOnly = this.state.target.id;
      }
    }
    else if (target.hasAttribute('data-value-key')) {
      draft.structuredInputs ??= {}; draft.structuredInputs[structuredKey(draft,scope,path) + ':new-key'] = { text: target.value };
    }
    return true;
  }
  private reviewEntryActivation(draft: import('./model').StoryDraft, next: EntryActivation, entry?: StoryEntryDef): void {
    const e=this.editorContext().escapeHtml;
    const previous=entry ? JSON.stringify(entry.activation) : undefined;
    const describe=(value:EntryActivation):string=>value.kind==='active'?`主动接取；${value.fallback?.kind==='fixed-area'?`接取地区 ${value.fallback.areaId}`:value.fallback?'当前地区兜底':'不兜底投放'}`:value.kind==='random'?`随机抽取；基础权重 ${value.weight}；${value.repeatable?'可重复触发':'单次触发'}；冷却 ${value.cooldownFrames ?? 0} 帧`:`角色阶段；${value.when.kind==='level'?`好感等级 ${value.when.level}`:`前置故事 ${value.when.storyId}`}；冷却 ${value.cooldownFrames ?? 0} 帧`;
    this.ctrl.modal.open({appearance:'editor',title:entry?'更改激活配置':'新建好感／角色阶段入口',width:560,
      body:`${entry?`<p>确认替换当前激活配置？</p><p>当前：${e(describe(entry.activation))}</p><p>替换为：${e(describe(next))}</p>${next.kind==='active'?'<p>当前被动播放限制和完结后的对话暂停配置也将移除。</p>':''}`:''}${next.kind==='affection'?`<label>归属角色<select data-entry-activation-owner><option value="">选择角色</option>${[...this.registry.characterVariants.values()].map(role=>`<option value="${e(role.id)}"${entry?.owner===role.id?' selected':''}>${e(role.displayName)} · ${e(role.id)}</option>`).join('')}</select></label>`:''}<p class="editor-author-error" data-entry-activation-error hidden></p>`,
      footer:'<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="confirm-entry-activation">确认</button>',
      onAction:action=>{
        if(action!=='confirm-entry-activation'||currentAuthoringDraft(this.state)!==draft||this.writeBlocked)return;
        try{
          const owner=next.kind==='affection'?document.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value:entry?.owner;
          if(next.kind==='affection'&&(!owner||!this.registry.characterVariants.has(owner)))throw new Error('请选择归属角色。');
          const candidate=structuredClone(draft);
          if(entry){
            if(JSON.stringify(entry.activation)!==previous)throw new Error('当前激活配置已变化，请关闭后重新核对。');
            if(next.kind!=='random'&&[...this.registry.passivePools.values()].some(pool=>pool.children.some(child=>child.id===entry.id)&&!draft.authoring?.passivePools.some(row=>row.id===pool.id)))throw new Error('请先从关联抽取池中移除此 Entry。');
            changeEntryActivation(candidate,entry.id,next,owner);
          }else addStoryAuthoringRow(candidate,'passiveStories',owner);
          const pending={...this.state,drafts:this.state.drafts.map(row=>row===draft?candidate:row)};
          if(!this.persist(pending))throw new Error(pending.error ?? '草稿保存失败，原配置已保留。');
          Object.assign(draft,candidate);
          this.state.error=null;
          this.ctrl.modal.close();this.requestRefresh();
        }catch(error){const node=document.querySelector<HTMLElement>('[data-entry-activation-error]');if(node){node.textContent=error instanceof Error?error.message:String(error);node.hidden=false;}}
      }});
  }
  executePreviewCommand(action: 'preview' | 'close-preview', target: HTMLElement): void {
    if (!this.isOpen()) return;
    if (action === 'close-preview') {
      if (this.state.preview) this.closeAuthoringPreview();
    } else {
      const state = this.historicalBrowse?.state ?? this.state;
      const entry = state.target?.kind === 'entry' && (this.readWorkingTarget()?.kind === 'entry'
        || storyEntries(state, this.registry.storyEntries).has(state.target.id));
      const status = previewCommand(state, entry, Boolean(this.workingTargetSource()));
      if (!status.visible || status.disabledReason || this.preview) return;
      this.runPreview(target);
    }
    this.requestRefresh();
  }

  private runPreview(target: HTMLElement): void {
    if (this.preview) return;
    const draft = currentAuthoringDraft(this.state);
    if (this.authorViewWritable) this.inlineText.finish();
    this.state.error = null;
    const working = this.workingTargetSource();
    if (working?.kind === 'entry') {
      void this.startWorkingAuthoringPreview(working.copy, working.id, target);
      return;
    }
    if (working?.kind === 'story') {
      const entryId = this.authorViewWritable && draft
        ? storyPreviewEntries(this.state, draft, this.registry.storyEntries).entryId : undefined;
      void this.startWorkingAuthoringPreview(working.copy, entryId || { storyId: working.id }, target);
      return;
    }
    if (!draft || !this.authorViewWritable) return;
    hydrateStoryAuthoring(draft, this.registry);
    const compiled = compileStoryAuthoring(this.state.suspendedDraftId ? { ...this.state, drafts: [draft] } : this.state);
    if (!compiled.ok) { this.state.error = compiled.message; return; }
    const entryId = this.state.target?.kind === 'entry' ? this.state.target.id
      : storyPreviewEntries(this.state, draft, this.registry.storyEntries).entryId;
    const selection = this.state.sourceSelection;
    const suspended = suspendedStoryDraft(this.state);
    const source = suspended ? this.prototypePackSource(suspended)
      : selection?.startsWith('pack:') ? this.packSource(selection.slice(5))
        : selection?.startsWith('draft:') ? draft.packSource : undefined;
    if ((selection?.startsWith('pack:') && !source) || (draft.packSource && this.packQuery.getRunningStoryPackId?.(draft.packSource.modName) !== draft.packSource.packRecordId)) {
      this.state.error = '试播来源当前未载入，请先在数据包管理中应用所需版本。';
      return;
    }
    this.startAuthoringPreview(compiled.patch, entryId || { storyId: draft.document.id }, target, source);
    return;
  }

  private authoringClick(target: HTMLElement): void {
    if (target.hasAttribute('data-authoring-preview-option') || target.dataset.authoringAction === 'advance') {
      const result = this.preview?.advance(target.dataset.authoringPreviewOption, target.dataset.previewToken);
      if (result) this.updateAuthoringPreview(result.message);
      return;
    }
    if (target.dataset.authoringAction === 'restart-preview') {
      const launch = this.previewLaunch;
      if (launch && 'copy' in launch) void this.startWorkingAuthoringPreview(launch.copy, launch.target);
      else if (launch) this.startAuthoringPreview(launch.patch, launch.target, undefined, launch.source);
      return;
    }
    if (target.dataset.valueScope === '$working-entry') { this.editWorkingEntryOutcomeControl(target); return; }
    if (target.hasAttribute('data-value-action') && this.applyWorkingNodeValueAction(target)) return;
    const draft = currentAuthoringDraft(this.state); if (!draft) return;
    const fileCopyAction = target.hasAttribute('data-authoring-copy') && Boolean(draft.targetPackId
      && this.ctrl.workbenchContentRuntime?.workingCopies.owns(draft.targetPackId));
    if (this.writeBlocked && !fileCopyAction) return;
    hydrateStoryAuthoring(draft,this.registry);
    this.state.error = null; this.state.notice = null;
    try {
      const add = target.dataset.authoringAdd;
      if(target.hasAttribute('data-authoring-init-rewards')){
        const id=this.state.target?.kind==='entry'?this.state.target.id:undefined;
        const table=draft.authoring!.activeStories.some(item=>item.id===id)?'activeStories':'passiveStories';
        const index=draft.authoring![table].findIndex(item=>item.id===id);
        if(index<0)throw new Error('Entry 已不存在。');
        writeStructuredValue(draft,'$authoring',[table,index,'completionReward'],{first:[],repeat:[]});
        return;
      }
      if(target.hasAttribute('data-authoring-add-condition-reward')){
        const id=this.state.target?.kind==='entry'?this.state.target.id:undefined;
        const table=draft.authoring!.activeStories.some(item=>item.id===id)?'activeStories':'passiveStories';
        const index=draft.authoring![table].findIndex(item=>item.id===id);
        if(index<0)throw new Error('Entry 已不存在。');
        const rows=(draft.authoring![table][index] as StoryEntryDef).conditionalRewards??[];
        writeStructuredValue(draft,'$authoring',[table,index,'conditionalRewards'],[...rows,{condition:{type:'AND',conditions:[]},effects:[]}]);
        structuredKey(draft,'$authoring',[table,index,'conditionalRewards',rows.length]);
        return;
      }
      if(add==='affection'){this.reviewEntryActivation(draft,defaultEntryActivation('affection'));return;}
      if (add === 'activeStories' || add === 'passiveStories' || add === 'passivePools') {
        const entry=this.state.target?.kind==='entry'?storyEntries(this.state,this.registry.storyEntries).get(this.state.target.id):undefined;
        if(add==='passivePools'&&entry&&entry.activation.kind!=='random')throw new Error('只有随机入口可以加入抽取池。');
        addStoryAuthoringRow(draft,add);
        if(add==='passivePools'&&entry)draft.authoring!.passivePools.at(-1)!.children.push({id:entry.id,weight:1});
        return;
      }
      if (target.hasAttribute('data-authoring-copy')) {
        const id = this.state.copyStoryId?.trim() ?? '';
        if (draft.packSource && !id.startsWith(`${draft.packSource.modName}:story:`)) throw new Error('请输入当前编辑态 Mod 下的新 Story ID。');
        if (!copyStoryIdentity(this.state,draft,id,new Set(this.registry.stories.keys()))) throw new Error('请输入尚未使用的完整 Story ID：mod:story:name。');
        if (draft.packSource) {
          const copy = currentDraft(this.state)!;
          copy.packSource = draft.packSource;
          copy.targetPackId = draft.targetPackId;
          if (draft.targetPackId && this.ctrl.workbenchContentRuntime?.workingCopies.owns(draft.targetPackId)) {
            const projected = storyDefinitionFromDraft(copy);
            if (!projected.ok) throw new Error(projected.message);
            const sourceLocations = workingDefinitionFiles(this.ctrl.workbenchContentRuntime!.workingCopies.get(draft.targetPackId)!, ['stories'])
              .filter(file => file.rows.some(row => row.id === (draft.sourceId ?? draft.document.id)));
            if (sourceLocations.length !== 1) throw new Error('无法唯一确定副本所属 Story 文件。');
            this.addWorkingStoryDeclaration(draft.targetPackId, projected.story as unknown as WorkingDefinition, sourceLocations[0].path,
              () => {
                this.state.drafts = this.state.drafts.filter(item => item !== copy);
                this.state.parkedDrafts = this.state.parkedDrafts?.filter(item => item !== copy);
                this.state.sourceSelection = `pack:${draft.targetPackId}`;
                this.state.targetPackId = draft.targetPackId;
              });
            this.closeAuthoringPreview();
            return;
          }
        }
        this.closeAuthoringPreview(); return;
      }
      if (target.dataset.authoringCatalog) {
        this.editEntryCatalog(target, draft);
        return;
      }
      const action = target.dataset.valueAction;
      if (action) {
        const scope = target.dataset.valueScope!; const path = this.parsePropertyPath(target.dataset.valuePath); if (!path) return;
        const current = valueAt(structuredRoot(draft,scope),path);
        if (action === 'remove') {
          if (scope === '$authoring' && path.length === 2 && typeof path[0] === 'string' && ['activeStories','passiveStories','passivePools'].includes(path[0]) && current && typeof current === 'object' && 'id' in current) {
            draft.authoring!.removed ??= {}; const table = path[0] as 'activeStories' | 'passiveStories' | 'passivePools';
            (draft.authoring!.removed[table] ??= []).push(String(current.id));
          }
          const key = structuredKey(draft,scope,path);
          for (const input of Object.keys(draft.structuredInputs ?? {})) if (input === key || input.startsWith(key.slice(0,-1)+',')) delete draft.structuredInputs![input];
          writeStructuredValue(draft,scope,path,undefined,true);
          if (!draft.entryOnly && scope === '$authoring' && path.length === 2 && (path[0] === 'activeStories' || path[0] === 'passiveStories') && this.state.target?.kind === 'entry') this.browseTarget({ kind: 'story', id: draft.document.id });
        } else if (action === 'up' || action === 'down') {
          const parentPath = path.slice(0,-1); const parent = valueAt(structuredRoot(draft,scope),parentPath); const from = Number(path[path.length-1]); const to = from + (action === 'up' ? -1 : 1);
          if (Array.isArray(parent) && to >= 0 && to < parent.length) {
            if (!scope.startsWith('$')) moveRowBy(draft,scope,parentPath,rowIdAt(draft,scope,parentPath,from)!,action === 'up' ? -1 : 1);
            else {
              const key = structuredKey(draft,scope,parentPath); const next = [...parent]; [next[from],next[to]]=[next[to],next[from]];
              const ids = draft.structuredRows?.[key]; if(ids) [ids[from],ids[to]]=[ids[to],ids[from]];
              writeStructuredValue(draft,scope,parentPath,next);
            }
          }
        } else if (action === 'add') {
          const key = draft.structuredInputs?.[structuredKey(draft,scope,path)+':new-key']?.text.trim() ?? '';
          if (Array.isArray(current)) writeStructuredValue(draft,scope,[...path,current.length],'');
          else if (current && typeof current === 'object' && key && !Object.prototype.hasOwnProperty.call(current,key)) {
            if (!writeStructuredValue(draft,scope,[...path,key],'')) throw new Error('字段名称非法。');
          } else throw new Error('请输入未重复的字段名称。');
        }
        return;
      }
      const kind = target.dataset.authoringAction;
      const ownerPackId = draft.targetPackId;
      const previousDigest = draft.packSource?.digest;
      const compiled = compileStoryAuthoring(this.state, this.state.sourceOptions
        ? item => item.targetPackId === ownerPackId && this.draftSaveAllowed(item) : undefined);
      if (!compiled.ok) throw new Error(compiled.message);
      if (kind==='apply' && draft.renamedFromId && draft.renamedFromId!==draft.document.id && this.registry.stories.has(draft.renamedFromId)) throw new Error('此 Story 已在 Mod 中更改 ID，请先重新载入该 Mod。');
      if (kind==='pack') {
        const id=draft.targetPackId ?? this.state.targetPackId;
        if (!id) throw new Error('请选择允许编辑的目标包。');
        const {record}=storyEditingMod(this.ctrl.game,id);
        if (!draft.sourceId && record.datapack.stories?.some(story=>story.id===draft.document.id)) throw new Error('目标 Mod 已出现同名 Story，请更改 ID，避免覆盖。');
        this.state.targetPackId=id;
      }
      if (ownerPackId && this.state.sourceOptions && kind !== 'copy') {
        const pack = storyEditingMod(this.ctrl.game, ownerPackId).record;
        for (const table of STORY_AUTHORING_TABLES) {
          const rows = compiled.patch[table] as { id: string }[];
          for (let index = rows.length - 1; index >= 0; index--) {
            const row = rows[index];
            const existing = this.registry[table].get(row.id);
            if ((pack.datapack[table] ?? []).some(item => item.id === row.id) || !existing && row.id.startsWith(`${pack.manifest.modName}:`)) continue;
            if (JSON.stringify(existing) !== JSON.stringify(row)) throw new Error(`${row.id} 属于其他 Mod，请打开其编辑态记录。`);
            rows.splice(index, 1);
          }
        }
      }
      const hasDirectoryPlacement = compiled.patch.stories.some(story => story.directoryId || story.hierarchyString)
        || [...compiled.patch.activeStories, ...compiled.patch.passiveStories].some(entry => entry.directoryPlacements?.length);
      const result = kind === 'check' ? this.ctrl.commands.validateStoryAuthoring(compiled.patch, this.state.sourceOptions || hasDirectoryPlacement ? ownerPackId : undefined)
        : kind === 'apply' ? this.ctrl.commands.applyStoryAuthoring(compiled.patch, ownerPackId)
        : kind === 'pack' && this.state.targetPackId && this.ctrl.commands.saveStoryAuthoringToPack ? this.ctrl.commands.saveStoryAuthoringToPack(this.state.targetPackId,compiled.patch)
        : { ok: false, message: '请选择允许编辑的目标包。' };
      if (!result.ok) throw new Error(result.message);
      if (kind==='pack') for (const item of this.state.drafts) if (!item.entryOnly && compiled.patch.stories.some(story=>story.id===item.document.id)) {
        item.targetPackId=this.state.targetPackId;item.sourceId ??= item.document.id;item.dirty=true;
        if (this.state.sourceOptions && item.targetPackId) item.packSource = this.packSource(item.targetPackId);
      }
      if (kind === 'pack' && this.state.sourceOptions && ownerPackId) this.refreshPackSource(ownerPackId, previousDigest);
      this.save(false,false); this.state.notice = result.message;
    } catch (error) { this.state.error = error instanceof Error ? error.message : String(error); }
  }
  private applyWorkingNodeValueAction(target: HTMLElement): boolean {
    let handled = false;
    this.mutateWorkingNode(draft => {
      const scope = target.dataset.valueScope;
      const path = this.parsePropertyPath(target.dataset.valuePath);
      const action = target.dataset.valueAction;
      if (!scope || scope !== this.state.selectedNodeId || !path || !action) return false;
      const root = structuredRoot(draft, scope);
      const current = valueAt(root, path);
      if (action === 'remove') writeStructuredValue(draft, scope, path, undefined, true);
      else if (action === 'up' || action === 'down') {
        const parentPath = path.slice(0, -1); const parent = valueAt(root, parentPath);
        const from = Number(path.at(-1)); const to = from + (action === 'up' ? -1 : 1);
        if (Array.isArray(parent) && Number.isInteger(from) && to >= 0 && to < parent.length) {
          const next = [...parent]; [next[from], next[to]] = [next[to], next[from]];
          const key = structuredKey(draft, scope, parentPath); const ids = draft.structuredRows?.[key];
          if (ids) [ids[from], ids[to]] = [ids[to]!, ids[from]!];
          writeStructuredValue(draft, scope, parentPath, next);
        }
      } else if (action === 'add') {
        if (Array.isArray(current)) writeStructuredValue(draft, scope, [...path, current.length], '');
        else {
          const key = structuredKey(draft, scope, path);
          const name = draft.structuredInputs?.[`${key}:new-key`]?.text.trim() ?? '';
          if (!name || ['__proto__', 'constructor', 'prototype'].includes(name) || valueAt(current, [name]) !== undefined) {
            this.state.error = '请输入未重复的合法键名。';
          } else writeStructuredValue(draft, scope, [...path, name], '');
        }
      }
      handled = true;
      return true;
    }, node => this.acceptsWorkingInspectorProperty(target, node));
    if (handled) { this.requestRefresh(); return true; }
    return false;
  }
  private editStoryProperty(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
    const draft=currentDraft(this.state); const node=currentNode(this.state); const path=this.parsePropertyPath(target.dataset.storyPropertyPath);
    this.editStoryPropertyInDraft(target, draft, node, path);
  }
  private editStoryPropertyInDraft(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, draft: StoryDraft | undefined,
    node: StoryDraftNode | undefined, path = this.parsePropertyPath(target.dataset.storyPropertyPath)): void {
    if(!draft||!node||!path)return;
    if (target.hasAttribute('data-story-omit-empty') && target.value === '') {
      removeProperty(draft,node.id,path);
      const parentPath=path.slice(0,-1), parent=readProperty(draft,node.id,parentPath);
      if (parent && typeof parent==='object' && !Array.isArray(parent) && Object.keys(parent).length===0) removeProperty(draft,node.id,parentPath);
      return;
    }
    if (!target.value && (path[0] === 'appearance' || path[0] === 'performance') && target instanceof HTMLSelectElement) {
      removeProperty(draft, node.id, path);
      const parentPath = path.slice(0, -1);
      const parent = readProperty(draft, node.id, parentPath);
      if (parent && typeof parent === 'object' && Object.keys(parent).length === 0) removeProperty(draft, node.id, parentPath);
      return;
    }
    if (path[path.length - 1] === 'displayName' && !target.value.trim()) { removeProperty(draft, node.id, path); return; }
    if (path[path.length - 1] === 'requiresFlag' && !target.value.trim()) { removeProperty(draft, node.id, path); return; }
    if(target instanceof HTMLSelectElement) {
      // An empty enumeration choice means "keep the runtime default": delete the field instead of writing ''.
      if(!target.value) { removeProperty(draft,node.id,path); return; }
      if(path[path.length-1] === 'op' && target.value === 'remove') removeProperty(draft,node.id,[...path.slice(0,-1),'value']);
      if(target.value==='__global__') { editProperty(draft,node.id,path,null); return; }
      if(target.value==='true') { editProperty(draft,node.id,path,true); return; }
      if(target.value==='false') { editProperty(draft,node.id,path,false); return; }
    }
    editProperty(draft,node.id,path,target.value);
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
  private editWorkingInspectorInput(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, eventType: string): boolean {
    const propertyHost = target.closest<HTMLElement>('[data-story-node-properties]');
    if (!propertyHost || propertyHost.dataset.storyNodeProperties !== this.state.selectedNodeId) return false;
    const path = this.parsePropertyPath(target.dataset.storyPropertyPath ?? target.dataset.storyBranchPath);
    const fileOnly = target.dataset.editorField === 'sender' || path?.[0] === 'content' || path?.[0] === 'performance' || path?.[0] === 'appearance';
    const handled = this.mutateWorkingNode((draft, node, scopedState) => {
      if (target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return true;
      const field = target.dataset.editorField;
      if (field === 'sender' && node.type === 'talklet') {
        const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
        return editNode(scopedState, 'sender', target.value, storySenders(ctx));
      }
      if (field && ['requires-flag', 'local-flag-op', 'local-flag-name', 'local-flag-type', 'local-flag-value'].includes(field)) {
        if (field === 'local-flag-name' && eventType !== 'change') return false;
        if (field === 'local-flag-name' && node.type === 'operation' && node.action?.kind === 'localFlag' && node.action.name) {
          const result = renameStoryLocalFlag(draft, node.action.name, target.value.trim());
          this.state.error = result.ok ? null : result.reason;
        } else {
          const changed = editNodeFlag(scopedState, field, field === 'local-flag-name' ? target.value.trim() : target.value);
          if (field === 'local-flag-name' && !changed) this.state.error = '标记名称不符合当前规则。';
        }
        if ((field === 'local-flag-value' || field === 'local-flag-type') && draft.localFlagInputs?.[node.id]
          && !parseLocalFlagInput(draft.localFlagInputs[node.id]!).ok) {
          const current = draft.document.nodes.find(item => item.id === node.id);
          if (current?.type === 'operation' && current.action?.kind === 'localFlag' && current.action.op === 'set') {
            delete (current.action as unknown as Record<string, unknown>).value;
          }
        }
        return true;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-theme-scope-path')) {
        const path = this.parsePropertyPath(target.dataset.storyThemeScopePath);
        return Boolean(path && (target.value === 'ephemeral' || target.value === 'area' || target.value === 'student')
          && selectThemeScope(draft, node.id, path, target.value));
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-branch-path')) {
        const path = this.parsePropertyPath(target.dataset.storyBranchPath);
        const discriminator = target.dataset.storyBranchField;
        if (!path) return false;
        if (path[0] === 'performance' && path[1] === 'layout' && (target.value === 'flow' || target.value === 'positioned')) {
          return editProperty(draft, node.id, path, target.value === 'flow' ? { mode: 'flow' }
            : { mode: 'positioned', x: 0, y: 0, anchor: { x: 'center', y: 'center' } });
        }
        return DISCRIMINATORS.includes(discriminator ?? '')
          ? selectDiscriminant(draft, node.id, path, discriminator as Discriminator, target.value)
          : selectBranch(draft, node.id, path, target.value);
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-literal-kind-path')) {
        if (eventType !== 'change') return true;
        const path = this.parsePropertyPath(target.dataset.storyLiteralKindPath);
        if (!path) return true;
        if (target.value === 'string' || target.value === 'number' || target.value === 'boolean') selectLiteralKind(draft, node.id, path, target.value);
        else if (target.value) constructStructuredValue(draft, node.id, path, target.value);
        return true;
      }
      if (target instanceof HTMLInputElement && target.hasAttribute('data-story-optional-path')) {
        const path = this.parsePropertyPath(target.dataset.storyOptionalPath);
        return Boolean(path && toggleOptional(draft, node.id, path, target.checked));
      }
      const scope = target.dataset.valueScope;
      const structuredPath = this.parsePropertyPath(target.dataset.valuePath);
      if (scope === node.id && structuredPath) {
        if (target.hasAttribute('data-value-type')) {
          if (eventType === 'change') constructStructuredValue(draft, scope, structuredPath, target.value);
        } else if (target.hasAttribute('data-value-input')) {
          editStructuredValue(draft, scope, structuredPath, target.dataset.valueInput!, target.value);
          const key = structuredKey(draft, scope, structuredPath);
          if (target.dataset.valueInput === 'number' && draft.structuredInputs?.[key]?.error) editProperty(draft, node.id, structuredPath, target.value);
        }
        else if (target.hasAttribute('data-value-key')) {
          draft.structuredInputs ??= {};
          draft.structuredInputs[structuredKey(draft, scope, structuredPath) + ':new-key'] = { text: target.value };
        }
        return true;
      }
      const path = this.parsePropertyPath(target.dataset.storyPropertyPath);
      if (!path) return false;
      this.editStoryPropertyInDraft(target, draft, node, path);
      if (target instanceof HTMLInputElement && target.inputMode === 'decimal' && target.value.trim()
        && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(target.value) && Number.isFinite(Number(target.value))) {
        editProperty(draft, node.id, path, Number(target.value));
      }
      return true;
    }, node => this.acceptsWorkingInspectorProperty(target, node), { fileOnly });
    return handled !== undefined;
  }
  private removeReadonlyProperty(element: HTMLElement): void {
    const apply=(draft:StoryDraft,node:StoryDraftNode)=>{
      const path=this.parsePropertyPath(element.dataset.storyOptionalPath);
      if(!path)return false;
      const parent=path.length>1?readProperty(draft,node.id,path.slice(0,-1)):undefined;
      if(typeof path.at(-1)==='number'&&Array.isArray(parent)) {
        const rowId=rowIdAt(draft,node.id,path.slice(0,-1),Number(path.at(-1)));
        if(rowId){removeRow(draft,node.id,path.slice(0,-1),rowId);return true;}
      }
      removeProperty(draft,node.id,path);return true;
    };
    if (this.mutateWorkingNode(apply, node => this.acceptsWorkingInspectorProperty(element, node)) === undefined) {
      const draft = currentDraft(this.state); const node = currentNode(this.state);
      if (draft && node) apply(draft, node);
    }
  }
  private propertyAction(element: HTMLElement): void {
    const apply = (draft: StoryDraft, node: StoryDraftNode): boolean => {
      const path=this.parsePropertyPath(element.dataset.storyRowPath ?? element.dataset.storyPath);
      if(element.dataset.storyInitBranch&&path) { toggleOptional(draft,node.id,path,true); selectBranch(draft,node.id,path,element.dataset.storyInitBranch); return true; }
      if(element.dataset.storyInitCondition&&path) { toggleOptional(draft,node.id,path,true); if(readProperty(draft,node.id,path)===undefined) editProperty(draft,node.id,path,{type:'AND',conditions:[]}); return true; }
      if(element.dataset.storyInitObject!==undefined&&path) { toggleOptional(draft,node.id,path,true); if(readProperty(draft,node.id,path)===undefined) editProperty(draft,node.id,path,{}); return true; }
      if(element.dataset.storyInitValue&&path) { toggleOptional(draft,node.id,path,true); editProperty(draft,node.id,path,{}); return true; }
      const action=element.dataset.storyRowAction; const rowPath=this.parsePropertyPath(element.dataset.storyRowPath);
      if(!action||!rowPath)return false;
      if(action==='add') {
        if(!Array.isArray(readProperty(draft,node.id,rowPath)))editProperty(draft,node.id,rowPath,[]);
        const choice=node.type==='click'&&node.interaction.kind==='choice';
        const choiceMarks=choice&&rowPath[0]==='interaction'&&rowPath[1]==='options'&&rowPath.at(-1)==='marks';
        const row=rowPath.at(-1)==='options'?{id:`option_${crypto.randomUUID().replace(/-/g,'')}`,text:''}:choiceMarks||rowPath.at(-1)==='returnFlags'?'':{};
        addRow(draft,node.id,rowPath,row); return true;
      }
      const rowId=element.dataset.storyRowId;
      if(action==='remove'&&rowId)removeRow(draft,node.id,rowPath,rowId);
      if((action==='up'||action==='down')&&rowId)moveRowBy(draft,node.id,rowPath,rowId,action==='up'?-1:1);
      return true;
    };
    if (this.mutateWorkingNode(apply, node => this.acceptsWorkingInspectorProperty(element, node)) !== undefined) return;
    const draft=currentDraft(this.state); const node=currentNode(this.state);
    if(draft&&node)apply(draft,node);
  }
  /** Select the failing node and remember the field; `refresh` focuses it once the patched DOM exists. */
  private locateIssue(draft: NonNullable<ReturnType<typeof currentDraft>>, issuePath: string): void {
    const parsed=splitIssuePath(issuePath);
    if(!parsed)return;
    const node=draft.document.nodes[parsed.index]; if(!node)return;
    this.rememberInspectorScroll(); this.state.inspectorView = 'node'; this.pendingInspectorScroll = undefined;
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
    const readOnly = !this.authorViewWritable;
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const stories = storyReferenceDocuments(ctx, this.state);
    const entries = storyEntries(this.state, ctx.game.registry.storyEntries);
    const linked = root.querySelector('[data-linked-story-attachment]') ? this.readSelectedStoryReference(this.authoringProjectIndex) : undefined;
    prepareReferenceNavi(root, target => this.hasTarget(target), {
      ctx, resolve: target => resolveStoryIdentity(target, stories, entries),
      linkedStoryDraft: this.linkedStoryInput?.current() ? this.linkedStoryInput.input : undefined,
      linkedStoryLabel: linked?.status === 'ready' ? linked.title : undefined,
      readOnly,
    });
    if (linked) prepareLinkedStoryAttachment(root, ctx, linked);
  }

  private readSelectedStoryReference(index: StoryEditorController['authoringProjectIndex']): SelectedStoryReference {
    const working = this.readWorkingTarget();
    if (working?.kind !== 'entry') return { status: 'pending', id: '' };
    const declaration = this.authorFileView?.declaration;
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
        token: JSON.stringify([this.activeBrowseInstance.id, this.authorFileView?.generation,
          working.copy.recordId, working.row.id, id, recordId]) };
    }
    const rows = this.linkedStoryRows(working.copy.recordId, index, id) ?? [];
    const resolved = resolveReference(referenceFields.linkedStory, id, rows, Boolean(historical));
    const story = resolved.target;
    if (!story) return { status: resolved.status === 'ready' ? 'missing' : resolved.status, id };
    const copy = working.copies.get(story.source);
    if (story.path && (!copy || !cachedWorkingProject(copy))) return { status: 'pending', id };
    const token = JSON.stringify([this.activeBrowseInstance.id, working.copy.recordId, working.row.id, working.path,
      working.copy.revision, id, story.source, story.path, story.occurrence, copy?.revision, this.packQuery.getRunningPackRevision?.()]);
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
    if (!this.advanced && this.state.sourceSelection === source && this.hasTarget(target)) this.browseTarget(target);
    else if (!(this.advanced ? this.ctrl.openAuthorDeclaration(selection.recordId, 'stories', selection.id)
      : this.openFromExplorer(target, source))) {
      this.ctrl.toast.show('当前无法打开已关联的剧情来源。', 'error');
    }
    this.requestRefresh();
  }

  private referenceNaviLive(field: ReferenceField): () => boolean {
    const canWrite = this.authorViewGuard();
    const source = this.workingTargetSource()?.copy;
    const index = this.ctrl.authoringProjectIndex();
    const target = this.state.target, nodeId = this.state.selectedNodeId;
    return () => canWrite() && Boolean(target) && this.isOpen() && source === this.workingTargetSource()?.copy
      && index === this.ctrl.authoringProjectIndex() && field.isConnected && !field.disabled
      && !(field instanceof HTMLInputElement && field.readOnly)
      && (!this.writeBlocked || Boolean(this.selectedWorkingNode(field))
        || field.dataset.editorField?.startsWith('story-context-') && Boolean(this.editableWorkingStartContext())
        || (field.hasAttribute('data-working-entry-field') || field.dataset.valueScope === '$working-entry') && this.readWorkingTarget()?.kind === 'entry')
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
        if (!fitsField && !(kind === 'story' && field instanceof HTMLInputElement && this.storyKey(value))) return;
        this.ctrl.modal.close(); field.value = value;
        field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
      },
      navigate: source => {
        if (!live()) { this.ctrl.modal.close(); return; }
        this.ctrl.modal.close(); this.browseTarget(source); this.requestRefresh();
      },
    });
  }
  private captureLinkedStoryNavi(field: ReferenceField, live: () => boolean) {
    const viewCurrent = this.ctrl.captureActiveWorkbenchView();
    const index = this.ctrl.authoringProjectIndex();
    const origin = this.readWorkingTarget();
    if (origin?.kind !== 'entry') return;
    const currentValue = field.value;
    const rows = this.linkedStoryRows(origin.copy.recordId, index) ?? [];
    const sourceCopies = new Map(rows.filter(row => row.inScope).map(row => [row.source, origin.copies.get(row.source)]));
    const current = () => {
      const working = this.readWorkingTarget();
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
        this.writeWorkingEntryStory(working, candidate.value, candidate);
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
      const pack = this.packSource(record);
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
          const record = authorPack ?? (owner && this.packQuery.getRunningStoryPackId?.(owner));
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

  private openFlagNavi(input: HTMLInputElement, includeInternal: boolean): void {
    this.requiredFlagDropdown.close();
    const target = this.state.target;
    const fileNode = () => this.selectedWorkingNode(input)?.type === 'click';
    if (!target || this.writeBlocked && !fileNode()) return;
    const nodeId = this.state.selectedNodeId;
    const catalog = () => {
      const draft = currentDraft(this.state);
      const working = fileNode() ? this.readWorkingTarget() : undefined;
      const projected = draft && working ? { ...draft, document: working.row.value as StoryDraft['document'] } : undefined;
      const state = projected ? { ...this.state, drafts: this.state.drafts.map(item => item === draft ? projected : item),
        prototypeDocument: this.state.prototypeDocument === draft ? projected : this.state.prototypeDocument } : this.state;
      return buildStoryFlagCatalog(state, storyRelationsForView(this.editorContext(), state), storyRelationTarget(state, target));
    };
    const live = () => this.isOpen() && input.isConnected && !input.disabled && !input.readOnly && (!this.writeBlocked || fileNode())
      && this.state.target?.kind === target.kind && this.state.target.id === target.id && this.state.selectedNodeId === nodeId;
    this.selectionNaviOpen = true;
    openLocalFlagNavi(this.ctrl.modal,this.editorContext(),catalog(),{
      current:input.value,includeInternal,
      close:()=>{ this.selectionNaviOpen=false; if (input.isConnected) input.focus({preventScroll:true}); },
      select:(name,scope)=>{
        if (!live()) { this.ctrl.modal.close(); return; }
        if (!catalog().uses.some(use=>use.kind==='local' && use.name===name && use.scope===scope && (includeInternal || use.available))) return;
        this.ctrl.modal.close();
        input.value = name;
        if (input.dataset.editorField==='local-flag-name') {
          // Selecting an existing writer name is a field assignment, not a cascading rename.
          editNodeFlag(this.state,'local-flag-name',name); this.requestRefresh();
        } else input.dispatchEvent(new Event('input',{bubbles:true}));
      },
      navigate:(source,sourceNode)=>{
        this.ctrl.modal.close();
        if (source.recordId) this.openFromExplorer(source, 'pack:' + source.recordId); else this.browseTarget(source);
        if (source.kind==='story' && currentDraft(this.state)?.document.id===source.id && sourceNode && currentDraft(this.state)!.document.nodes.some(node=>node.id===sourceNode)) {
          this.state.inspectorView='node'; this.state.selectedNodeId=sourceNode; this.revealNodeId=sourceNode;
        }
        this.requestRefresh();
      },
    });
  }
  private confirmFlagImport(key: string): void {
    const owner = currentDraft(this.state);
    if (!owner || this.writeBlocked) return;
    const relations = storyRelationsForView(this.editorContext(), this.state);
    const boundary = buildStoryFlagCatalog(this.state, relations, storyRelationTarget(this.state, { kind: 'story', id: owner.document.id }),true).boundaries.find(item => item.key === key);
    if (!boundary || boundary.missing) return;
    const entry = relationEntry(relations, boundary.call.to)!;
    const name = entry.openingTitle || entry.id;
    this.ctrl.modal.open({ appearance: 'editor', title: '获取 Entry 的 flag 信息', body: `<p>是否将“${this.editorContext().escapeHtml(name)}”涉及的 flag 纳入当前故事的清单？内部局部标记仍属于该 Entry，不会自动添加到回传白名单。</p>`,
      footer: '<button type="button" class="mini-action" data-modal-action="flag-import-no">不获取</button><button type="button" class="mini-action" data-modal-action="flag-import-yes">获取信息</button>',
      onAction: action => {
        if (!['flag-import-no', 'flag-import-yes'].includes(action) || currentDraft(this.state) !== owner) return;
        // Materialize the source draft so action-row identities survive edits and reloads.
        const previousTarget = this.state.target;
        const previousNode = this.state.selectedNodeId;
        const previousGap = this.state.insertionBeforeNodeId;
        if (boundary.call.from.kind === 'story' && !this.state.drafts.some(draft => draft.document.id === boundary.call.from.id)) this.selectDocument(`source:${boundary.call.from.id}`);
        this.state.target = previousTarget; this.state.selectedNodeId = previousNode; this.state.insertionBeforeNodeId = previousGap;
        const stableKey = flagImportKey(this.state, relations, boundary.call);
        owner.flagImports ??= {};
        owner.flagImports[stableKey] = action === 'flag-import-yes'; owner.dirty = true;
        const source = this.state.drafts.find(draft => draft.document.id === boundary.call.from.id);
        if (source) source.dirty = true;
        this.save(false, false); this.ctrl.modal.close(); this.requestRefresh();
      } });
  }
  private addWorkingStoryDeclaration(packId: string, value: WorkingDefinition, targetPath: string, afterSave?: () => void): void {
    const canWrite = this.authorViewGuard();
    if (!canWrite()) return;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const copy = copies?.get(packId);
    if (!copies || !copy) throw new Error('所选包的工作副本不可用。');
    const files = workingDefinitionFiles(copy, ['stories']);
    const target = files.find(file => file.path === targetPath
      && (Array.isArray(file.document.stories) || copy.source === 'generated' && files.length === 1));
    if (!target && !copy.entityFileMod) throw new Error('目标 Story 工作文件已变化，请重新选择。');
    const next = this.changeWorkingDefinitions(copies, packId, copy.revision, [
      { kind: 'add', path: target?.path ?? '', table: 'stories', id: value.id, value },
    ]);
    void (async () => {
      await copies.flush(next);
      await readWorkingProject(next);
      if (!canWrite() || !this.isOpen() || copies.get(packId)?.revision !== next.revision) return;
      afterSave?.();
      if (this.state.sourceSelection !== `pack:${packId}`) return;
      if (this.state.target?.kind === 'story' && this.state.target.id === value.id) this.state.target = null;
      this.syncSource(true);
      this.openBrowseTarget({ kind: 'story', id: value.id }, false, `pack:${packId}`);
      this.requestRefresh();
    })().catch(error => this.ctrl.toast.show(`Story 工作文件保存失败：${String(error)}`, 'error'));
  }

  private renameWorkingStory(packId: string, fromId: string, toId: string,
    beforePack: PackCatalogRecord['datapack'], afterPack: PackCatalogRecord['datapack']): ReturnType<typeof changeWorkingDefinitions> {
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    const copy = copies?.get(packId);
    if (!copies || !copy) throw new Error('Story 来源的工作副本不可用。');
    const files = workingDefinitionFiles(copy, STORY_AUTHORING_TABLES);
    const edits: WorkingDefinitionChange[] = [];
    for (const table of STORY_AUTHORING_TABLES) {
      const before = (beforePack[table] ?? []) as unknown as WorkingDefinition[];
      const after = (afterPack[table] ?? []) as unknown as WorkingDefinition[];
      const beforeRows = new Map(before.map(row => [row.id, row]));
      const afterRows = new Map(after.map(row => [row.id, row]));
      for (const row of before) {
        const next = afterRows.get(row.id);
        if (next && JSON.stringify(next) === JSON.stringify(row)) continue;
        const locations = files.flatMap(file => file.rows.filter(item => item.table === table && item.id === row.id)
          .map(item => ({ file, value: item.value })));
        if (locations.length !== 1) throw new Error(`无法唯一定位 ${table}.${row.id}。`);
        const { file } = locations[0];
        if (!next) edits.push({ kind: 'remove', path: file.path, table, id: row.id });
        else edits.push(...retainedDefinitionFields({ path: file.path, table, id: row.id }, locations[0].value, next));
      }
      for (const row of after) if (!beforeRows.has(row.id)) {
        if (table !== 'stories' || row.id !== toId) throw new Error(`改 ID 计划意外新增 ${table}.${row.id}。`);
        const original = files.flatMap(file => file.rows.filter(item => item.table === 'stories' && item.id === fromId)
          .map(item => file.path));
        if (original.length !== 1) throw new Error(`无法唯一定位 ${fromId} 的原始文件。`);
        const path = original[0]!;
        edits.push({ kind: 'add', path, table: 'stories', id: toId, value: row });
      }
    }
    if (!edits.length) throw new Error('当前工作文件没有可修改的 Story 定义。');
    return this.changeWorkingDefinitions(copies, packId, copy.revision, edits);
  }

  private createStoryInMod(): void {
    if (this.state.storageBlocked) return;
    const packs=storyEditingMods(this.ctrl.game), e=this.editorContext().escapeHtml;
    const preferred=currentAuthoringDraft(this.state)?.targetPackId ?? this.state.targetPackId;
    const defaultId = packs.some(pack => (pack.packRecordId ?? pack.id) === preferred) ? preferred! : packs[0]?.packRecordId ?? packs[0]?.id ?? '';
    const storyFiles = (id: string): string => {
      const copy = this.ctrl.workbenchContentRuntime?.workingCopies.get(id);
      if (!copy) return '';
      const files = workingDefinitionFiles(copy, ['stories']);
      const targets = files.filter(file => Array.isArray(file.document.stories));
      return (targets.length ? targets : copy.source === 'generated' && files.length === 1 ? files : [])
        .map(file => `<option value="${e(file.path)}">${e(file.path)}</option>`).join('');
    };
    const panel = this.ctrl.modal.open({appearance:'editor',title:'选择新 Story 所属 Mod',panelClass:'story-editor-identity',width:520,
      body:`<label class="editor-author-property">编辑态 Mod<select data-story-new-mod>${packs.map(pack=>`<option value="${e(pack.packRecordId ?? pack.id)}"${(pack.packRecordId ?? pack.id)===defaultId?' selected':''}>${e(pack.name)} · ${e(pack.modName)} · ${e(pack.version)}</option>`).join('')}</select></label><label class="editor-author-property" data-story-new-file-label${this.ctrl.workbenchContentRuntime?.workingCopies.get(defaultId)?.entityFileMod ? ' hidden' : ''}>目标 JSON 文件<select data-story-new-file>${storyFiles(defaultId)}</select></label>${packs.length?'':'<p>请先在数据包管理创建编辑态包。</p>'}<p class="editor-author-error" data-story-identity-error hidden></p>`,
      footer:`<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="create-story-in-mod"${packs.length?'':' disabled'}>确认并新建</button>`,
      onAction:action=>{
        if (action!=='create-story-in-mod' || !this.isOpen() || this.state.storageBlocked) return;
        try {
          const id=document.querySelector<HTMLSelectElement>('[data-story-new-mod]')?.value ?? '';
          const path=document.querySelector<HTMLSelectElement>('[data-story-new-file]')?.value ?? '';
          const {record}=storyEditingMod(this.ctrl.game,id);
          const copy=this.ctrl.workbenchContentRuntime?.workingCopies.get(id);
          if (!copy) throw new Error('请选择有工作副本的编辑态 Mod。');
          if (!this.save(false,false)) throw new Error(this.state.error ?? '请先保存当前草稿。');
          if (this.state.sourceOptions) this.selectSource(`pack:${id}`);
          const declared = workingDefinitionFiles(copy, ['stories']).flatMap(file => file.rows.map(row => row.id));
          const candidate = createStoryEditorState();
          const draft = newStory(candidate, record.manifest.modName,
            new Set([...this.registry.stories.keys(), ...knownModStoryIds(this.ctrl.game, record.manifest.modName), ...declared]), id);
          const startAreaId = workingDefinitionFiles(copy, ['areas']).flatMap(file => file.rows)[0]?.id ?? record.datapack.areas?.[0]?.id;
          if (!startAreaId) throw new Error('所选包没有可用于新 Story 的起始场景。');
          draft.document = { ...draft.document, startContext: { type: 'area', areaId: startAreaId } };
          const projected = storyDefinitionFromDraft(draft);
          if (!projected.ok) throw new Error(projected.message);
          this.closeAuthoringPreview();this.closeThemeContentEdit();
          this.ctrl.modal.close();
          if (!path && !copy.entityFileMod) throw new Error('请选择目标 Story 文件。');
          this.addWorkingStoryDeclaration(id, projected.story as unknown as WorkingDefinition, path);
        } catch (error) {
          const message=document.querySelector<HTMLElement>('[data-story-identity-error]');
          if(message){message.textContent=error instanceof Error?error.message:String(error);message.hidden=false;}
        }
      }});
    panel.querySelector<HTMLSelectElement>('[data-story-new-mod]')?.addEventListener('change', event => {
      const id = (event.currentTarget as HTMLSelectElement).value;
      const select = panel.querySelector<HTMLSelectElement>('[data-story-new-file]');
      if (select) select.innerHTML = storyFiles(id);
      panel.querySelector('[data-story-new-file-label]')?.toggleAttribute('hidden', Boolean(this.ctrl.workbenchContentRuntime?.workingCopies.get(id)?.entityFileMod));
    });
  }

  private reviewRecoveryDraft(): void {
    if (this.ctrl.legacyAuthoringRetired) return;
    const draft = suspendedStoryDraft(this.state) ?? currentAuthoringDraft(this.state);
    if (!draft || !this.state.sourceSelection?.startsWith('draft:')) return;
    const snapshot = structuredClone(draft);
    const source = snapshot.packSource;
    const runtime = this.ctrl.workbenchContentRuntime;
    openLegacyDraftReview(this.ctrl, snapshot, source?.digest && runtime ? async () => {
      const packId = source.packRecordId;
      if (!this.packSource(packId)) throw new Error('请先载入历史来源包。');
      const copy = runtime.workingCopies.get(packId);
      if (!copy) throw new Error('请先为历史来源包建立工作副本。');
      const catalog = this.packQuery.getPackCatalog?.().entries.find(entry => (entry.packRecordId ?? entry.id) === packId);
      const record = this.packQuery.getPackRecord?.(packId);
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
          this.selectSource(`pack:${packId}`);
          copy.targetPackId = packId; copy.packSource = this.packSource(packId);
          this.state.drafts.push(copy);
          this.browseTarget({ kind: 'story', id });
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
    const entry = kind === 'entry' ? storyEntries(this.state, this.registry.storyEntries).get(id) : undefined;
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
    const own = this.packSource(packId)?.modName;
    const refs = new Map<string, StoryDirectoryReference & { source?: string; sourceLabel?: string }>();
    const add = (rows: readonly StoryDirectoryReference[], source?: string, sourceLabel?: string) => {
      for (const row of rows) {
        const key = JSON.stringify([row.kind, row.id, source ?? this.state.sourceSelection ?? '']);
        if (!refs.has(key)) refs.set(key, { ...row, source, sourceLabel });
      }
    };
    for (const draft of [...this.state.drafts, ...(this.state.parkedDrafts ?? [])]) {
      if (automatic && (draft.packSource?.modName ?? draft.document.id.split(':')[0]) === own) continue;
      const parked = !this.state.drafts.includes(draft);
      add(storyDirectoryReferences(id, {
        stories: draft.entryOnly ? [] : [draft.document], activeStories: draft.authoring?.activeStories ?? [], passiveStories: draft.authoring?.passiveStories ?? [],
      }), parked ? `draft:${draft.draftId}` : undefined, '草稿');
    }
    for (const entry of this.storyPackEntries()) {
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
      const root = this.packQuery.getPackRecord?.(recordId)?.datapack
        ?? this.packQuery.getStoryPackSources?.(storyPackSource(entry)).datapacks.at(-1);
      if (root?.modName === entry.modName) add(storyDirectoryReferences(id, root), `pack:${recordId}`, `${entry.name} · ${entry.version}`);
    }
    const registry = this.registry;
    add(storyDirectoryReferences(id, {
      storyDirectories: [...registry.storyDirectories.values()].filter(row => row.modName !== own).map(row => row.definition),
      stories: [...registry.stories.values()].filter(row => registry.storyDirectoryContentOwner(row.id, 'story') !== own),
      activeStories: [...registry.activeStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
      passiveStories: [...registry.passiveStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
    }));
    return [...refs.values()];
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
    const next = this.changeWorkingDefinitions(copies, packId, copy.revision, edits);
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
      const changed = this.changeWorkingDefinitions(copies, packId, copy.revision, retainedDefinitionFields({ path, table, id }, value, next));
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
    const input=this.ctrl.nextTheme?createThemedUIContext(this.ctrl).next?.input:undefined;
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
    const workingCopyId = binding && this.packSource(binding.packRecordId) && copies?.owns(binding.packRecordId)
      ? binding.packRecordId : undefined;
    const directoryFiles = () => {
      const copy = workingCopyId && copies?.get(workingCopyId);
      return copy ? workingDefinitionFiles(copy, ['storyDirectories']) : [];
    };
    const directoryCopy = workingCopyId && copies?.get(workingCopyId);
    const archiveCopy = targetRef?.targetPackId && this.packSource(targetRef.targetPackId) && copies?.get(targetRef.targetPackId);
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
        const original = this.packQuery.getPackRecord?.(copy.recordId)?.datapack;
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
    const packSource = binding && this.packSource(binding.packRecordId);
    const creatingPackDirectory = binding?.purpose === 'new-directory';
    const sourceLabel = packSource
      ? `${packSource.label}${creatingPackDirectory || !selection ? ' · 目录资料保存后需应用到当前游戏' : ''}`
      : sourceProjection.sourceOptions.find(item => item.value === selection)?.label ?? '当前游戏';
    return createStoryDirectoryManagement(ctx, {
      state, stories, entries, directoryOwner, archiveOwner,
      canCreateWorkingDirectory: Boolean(copies),
      setupPacks: copies ? [...new Set([binding?.packRecordId, targetRef?.targetPackId])]
        .filter((id): id is string => Boolean(id && this.packSource(id) && !copies.owns(id))) : [],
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
          const next = this.changeWorkingDefinitions(copies, workingCopyId, copy.revision, [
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
    const entries = storyEntries(this.state, this.registry.storyEntries);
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
        const live = storyEntries(this.state, this.registry.storyEntries);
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
              const source = this.registry.stories.get(peer.storyId) ?? pack.datapack.stories.find(story => story.id === peer.storyId);
              if (!source || !selectStory(candidate, `source:${peer.storyId}`, new Map([[source.id, source]]))) return '找不到条目所属 Story。';
              owner = currentDraft(candidate);
              if (!owner) return '找不到条目所属草稿。';
              if (this.state.drafts.includes(owner)) {
                const position = candidate.drafts.indexOf(owner);
                owner = { ...owner };
                candidate.drafts[position] = owner;
              }
              hydrateStoryAuthoring(owner, this.registry);
            }
            const rowIndex = owner.authoring?.[ownerTable].findIndex(row => row.id === id) ?? -1;
            const row = owner.authoring?.[ownerTable][rowIndex];
            if (!row) return '找不到条目所属草稿。';
            if (this.state.sourceOptions && !owner.packSource) {
              owner.packSource = this.packSource(pack.packRecordId);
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

  private editChoiceCondition(trigger: HTMLButtonElement): void {
    const working = this.readWorkingTarget();
    const draft = currentDraft(this.state);
    const fileNode = this.selectedWorkingNode(trigger, working);
    const node = fileNode ?? currentNode(this.state);
    const path = this.parsePropertyPath(trigger.dataset.choiceCondition);
    if (!draft || node?.type !== 'click' || node.interaction.kind !== 'choice' || !path || this.writeBlocked && !fileNode) return;
    const listPath = ['interaction', 'options'];
    const rowId = trigger.dataset.choiceConditionRow;
    const optionId = fileNode ? node.interaction.options[Number(path[2])]?.id : undefined;
    if (fileNode && !optionId) return;
    const original = fileNode ? valueAt(fileNode, path) : readProperty(draft, node.id, path);
    const signature = JSON.stringify(original);
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const writeWorkingChoice = (condition: unknown): string | undefined => {
      const now = this.readWorkingTarget();
      if (!this.isOpen() || !trigger.isConnected || !now || !working || now.copy.recordId !== working.copy.recordId
        || now.path !== working.path || now.row.id !== working.row.id) return '条件所属的选项已变化。';
      let written = false;
      const result = this.mutateWorkingNode((owner, fresh) => {
        if (fresh.type !== 'click' || fresh.interaction.kind !== 'choice') return false;
        const matches = fresh.interaction.options.filter(option => option.id === optionId);
        if (matches.length !== 1 || JSON.stringify(matches[0].showWhen) !== signature) return false;
        written = editProperty(owner, fresh.id, [...listPath, fresh.interaction.options.indexOf(matches[0]), 'showWhen'], condition);
        return written;
      }, fresh => fresh.id === node.id && fresh.type === 'click');
      if (!written || result === false) return '条件已变化，请重新打开。';
      this.requestRefresh();
    };
    this.editorDialog = openConditionTreeDialog(this.ctrl.modal, ctx, trigger, {
      original,
      label: '出现条件',
      plainRoot: true,
      targets: STORY_CONDITION_TARGETS,
      state: this.state,
      availableInits: draft.document.initId ? [draft.document.initId] : [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
      pendingValue: suffix => {
        const value = valueAt(original, suffix);
        return typeof value === 'string' ? value : undefined;
      },
      beforeRemove: element => this.ctrl.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commitIncomplete: fileNode ? writeWorkingChoice : undefined,
      commit: condition => {
        if (fileNode) return writeWorkingChoice(condition);
        const current = currentNode(this.state);
        if (!this.isOpen() || this.writeBlocked || currentDraft(this.state) !== draft || current?.id !== node.id
          || current.type !== 'click' || current.interaction.kind !== 'choice') return '条件所属的选项已变化。';
        const index = current.interaction.options.findIndex((_, index) => rowIdAt(draft, node.id, listPath, index) === rowId);
        const nextPath = [...listPath, index, 'showWhen'];
        if (index < 0 || JSON.stringify(readProperty(draft, node.id, nextPath)) !== signature) return '条件已变化，请重新打开。';
        if (!editProperty(draft, node.id, nextPath, condition)) return '无法写入出现条件。';
        this.state.error = null;
        this.requestRefresh();
      },
    });
  }

  private editWorkingEntryInput(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, eventType: string): void {
    const working = this.readWorkingTarget();
    if (working?.kind !== 'entry' || this.state.storageBlocked || target.disabled
      || target.closest<HTMLElement>('[data-working-entry-id]')?.dataset.workingEntryId !== working.row.id) return;
    if ((target instanceof HTMLSelectElement || target instanceof HTMLInputElement && target.type === 'checkbox')
      && eventType !== 'change') return;
    if (target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return;
    const field = target.dataset.workingEntryField!;
    const { copy, row } = working;
    const current = row.value;
    const address = { kind: 'field' as const, path: working.path, table: row.table, id: row.id, pointer: row.pointer };
    const edits: WorkingDefinitionChange[] = [];
    const put = (key: string, value: unknown, unresolved = false) => edits.push({
      ...address, field: key, raw: JSON.stringify(value ?? null), unset: value === undefined, unresolved,
    });
    if (field === 'activation.kind') {
      if (target.value === 'active' || target.value === 'random' || target.value === 'affection') {
        this.reviewWorkingEntryActivation(target, defaultEntryActivation(target.value), working);
      }
      return;
    }
    try {
      if (field.startsWith('activation.') || field === 'owner') {
        let activation = structuredClone(workingEntryInput(current, copy.fieldInputs?.filter(input => input.path === working.path
          && input.table === row.table && input.id === row.id), 'activation'));
        if (!activation || typeof activation !== 'object' || Array.isArray(activation)) return;
        const kind = valueAt(activation, ['kind']);
        const known = (ref: Parameters<typeof storyReferenceOptions>[1], value: unknown) => !this.workingEntryReference(ref, value);
        if (field === 'activation.fallback.kind' && kind === 'active') {
          const areaId = this.ctrl.game.state.currentAreaId;
          activation = target.value === 'fixed-area' ? { kind, fallback: { kind: 'fixed-area', areaId: known('area', areaId) ? areaId : '' } }
            : target.value === 'current-area' ? { kind, fallback: { kind: 'current-area' } } : { kind };
        } else if (field === 'activation.when.kind' && kind === 'affection') {
          setValueAt(activation, ['when'], target.value === 'after-story' ? { kind: 'after-story', storyId: current.storyId } : { kind: 'level', level: 1 });
        } else if (field === 'owner' && kind === 'affection') {
          if (!known('variant', target.value)) throw new Error('请选择有效的归属角色。');
          put('owner', target.value);
        } else {
          if (field === 'activation.fallback.areaId' && !known('area', target.value)) throw new Error('请选择有效的兜底接取地区。');
          if (field === 'activation.when.storyId' && !known('story', target.value)) throw new Error('请选择有效的前置剧情。');
          const path = field.split('.').slice(1);
          const key = path.at(-1);
          const raw = target.value.trim();
          const numeric = key === 'level' || key === 'weight' || key === 'cooldownFrames';
          const number = raw && Number.isFinite(Number(raw)) && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ? Number(raw) : target.value;
          const remove = key === 'cooldownFrames' && !raw;
          const value = numeric ? number : key === 'repeatable' ? target.value === 'true' : target.value;
          if (!setValueAt(activation, path, value, remove)) return;
        }
        const candidate = { ...current, activation, ...(field === 'owner' ? { owner: target.value } : {}) };
        let unresolved = false;
        try { validateStoryEntryActivation(candidate, row.table === 'activeStories' ? 'active' : 'passive'); }
        catch { unresolved = true; }
        put('activation', activation, unresolved);
      } else if (field === 'completionStrategy') {
        if (target.value !== 'simple' && target.value !== 'conditional') return;
        this.writeWorkingEntryOutcome(working, [field], target.value);
        return;
      } else if (field === 'outcome-seed') {
        const key = target.value;
        if (!ENTRY_FIELD_SEEDS[key] || !isEntryOutcomeField([key]) || current[key] !== undefined || working.hasPending(key)) return;
        this.writeWorkingEntryOutcome(working, [key], structuredClone(ENTRY_FIELD_SEEDS[key].value));
        return;
      } else if (field === 'replayable') {
        if (!['', 'false', 'true'].includes(target.value)) return;
        put(field, target.value === '' ? undefined : target.value === 'true');
      } else if (field === 'storyId') {
        try { this.writeWorkingEntryStory(working, target.value); }
        catch (error) { target.value = String(current.storyId ?? ''); throw error; }
        return;
      } else if (field === 'availableInits' && target instanceof HTMLInputElement) {
        const previous = Array.isArray(current.availableInits) ? current.availableInits : [];
        if (target.checked && this.workingEntryReference('init', target.value)) throw new Error('请选择有效的世界线。');
        put(field, target.checked ? [...new Set([...previous, target.value])] : previous.filter(id => id !== target.value));
      } else if (field === 'tags' || field === 'extra') {
        const text = target.value.trim();
        let unresolved = false;
        if (text) try {
          const value = JSON.parse(text);
          unresolved = field === 'tags' ? !Array.isArray(value) || !value.every(tag => Array.isArray(tag)
            && tag.length && tag.every(segment => typeof segment === 'string' && segment.length))
            : !value || value.t !== 'dict' || typeof value.v !== 'object' || value.v === null || Array.isArray(value.v) || 'storyCatalog' in value.v;
        } catch { unresolved = true; }
        edits.push({ ...address, field, raw: target.value, unset: !text, unresolved });
      } else return;
      if (edits.length) this.commitWorkingEntryEdits(working, edits);
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
  }

  private linkedStoryRows(record: string, index: StoryEditorController['authoringProjectIndex'], onlyId?: string) {
    const packs = this.packQuery.getRunningPackSources?.();
    if (!packs) return;
    const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
    return storyNaviRows(packs, record, index, id => this.packQuery.getPackRecord?.(id)?.datapack.stories, onlyId)
      .filter(row => row.path || !copies?.isAuthorView(row.source));
  }

  private writeWorkingEntryStory(working: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>,
    storyId: string, expected?: NaviRow): void {
    const { copy, row } = working;
    const rows = this.linkedStoryRows(copy.recordId, this.ctrl.authoringProjectIndex(), storyId);
    const candidate = rows && resolveReference(referenceFields.linkedStory, storyId, rows).target;
    const valid = rows ? candidate && (!expected || (candidate.source === expected.source
        && candidate.path === expected.path && candidate.occurrence === expected.occurrence))
      : !expected && !this.workingEntryReference('story', storyId);
    if (!valid) throw new Error('请选择当前包或已装载依赖中的唯一关联剧情。');
    if (working.row.value.storyId === storyId && !working.hasPending('storyId')) return;
    this.commitWorkingEntryEdits(working, [{ kind: 'field', path: working.path, table: row.table, id: row.id,
      pointer: row.pointer, field: 'storyId', raw: JSON.stringify(storyId) }]);
  }

  private workingEntryReference(ref: Parameters<typeof storyReferenceOptions>[1], value: unknown): boolean {
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    return !storyReferenceOptions(ctx, ref, this.state).some(option => option.value === value && !option.disabled);
  }

  private commitWorkingEntryEdits(working: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>,
    edits: readonly WorkingDefinitionChange[]) {
    const { copies, copy } = working;
    const next = this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, edits);
    void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    return next;
  }

  private workingEntryTables(copy: PackWorkingCopy, table: 'activeStories' | 'passiveStories', sourcePath: string) {
    const files = workingDefinitionFiles(copy, ['stories', 'activeStories', 'passiveStories']);
    const declared = files.filter(file => Array.isArray(file.document[table]));
    return declared.length ? declared : files.filter(file => file.path === sourcePath);
  }

  private async checkWorkingEntryChange(working: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>,
    change?: { table: 'activeStories' | 'passiveStories'; activation: string }): Promise<void> {
    const canWrite = this.authorViewGuard();
    if (!canWrite()) throw new Error('历史版本只读，未修改 Entry。');
    const loaded = this.storyPackEntries();
    const captureLoadedCopies = (packs: StoryPackEntry[]) => new Map(packs.flatMap(pack => {
      const id = pack.packRecordId ?? pack.id;
      const copy = working.copies.get(id);
      return copy ? [[id, copy] as const] : [];
    }));
    const copies = captureLoadedCopies(loaded);
    const revision = this.packQuery.getRunningPackRevision?.();
    const fallback = loaded
      .flatMap(pack => {
        const record = this.packQuery.getPackRecord?.(pack.packRecordId ?? pack.id);
        return record ? [record.datapack] : [];
      });
    const table = working.row.table === 'activeStories' ? 'activeStories' : 'passiveStories';
    const blockers = await workingEntryReferenceBlockers(copies, fallback, working.row.id, table, change);
    const latest = captureLoadedCopies(this.storyPackEntries());
    if (!canWrite() || revision !== this.packQuery.getRunningPackRevision?.() || copies.size !== latest.size
      || [...copies].some(([id, copy]) => latest.get(id) !== copy)) throw new Error('引用来源已变化，请重新核对。');
    if (blockers.length) throw new Error(`请先处理 Entry 引用：${blockers.join('、')}`);
  }

  private reviewWorkingEntryChange(trigger: HTMLElement, title: string, body: string,
    opened: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>,
    commit: (panel: HTMLElement, current: typeof opened, canWrite: () => boolean) => Promise<void>, actionName = 'confirm-working-entry-identity',
    onClosed?: () => void): void {
    const canWrite = this.authorViewGuard();
    let busy = false;
    this.editorDialog = openStoryEditorDialog(this.ctrl.modal, {
      title, body: body + '<p class="editor-author-error" data-working-entry-error role="alert" hidden></p>',
      footer: `<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="${actionName}">确认</button>`,
      onClose: () => { this.editorDialog = undefined; onClosed?.(); },
      onAction: action => {
        const panel = this.editorDialog;
        if (action !== actionName || !panel || busy || !canWrite()) return;
        busy = true;
        void (async () => {
          try {
            const current = this.readWorkingTarget();
            if (!current || current.copy !== opened.copy || current.kind !== opened.kind || current.row.id !== opened.row.id
              || !trigger.isConnected || this.state.storageBlocked) throw new Error('Entry 来源已变化，请重新打开。');
            await commit(panel, current, canWrite);
          } catch (error) {
            const message = panel.querySelector<HTMLElement>('[data-working-entry-error]')!;
            message.textContent = error instanceof Error ? error.message : String(error);
            message.hidden = false;
          } finally { busy = false; }
        })();
      },
    }, trigger);
  }

  private reviewWorkingEntryActivation(trigger: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, next: EntryActivation,
    opened: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>): void {
    const previous = valueAt(opened.row.value.activation, ['kind']);
    if (typeof previous === 'string') trigger.value = previous;
    if (next.kind === previous) return;
    if (opened.hasPending('activation')) { this.ctrl.toast.show('请先修正当前激活配置。', 'error'); return; }
    const from = opened.row.table;
    const to = next.kind === 'active' ? 'activeStories' : 'passiveStories';
    const files = this.workingEntryTables(opened.copy, to, opened.path);
    const preferred = files.find(file => file.path === opened.path)?.path ?? (files.length === 1 ? files[0].path : undefined);
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const e = ctx.escapeHtml;
    const owners = next.kind === 'affection' ? storyReferenceOptions(ctx, 'variant') : [];
    const names = { active: '主动接取', random: '随机抽取', affection: '好感／角色阶段' };
    this.reviewWorkingEntryChange(trigger, '更改激活配置', `<p>将 ${e(opened.row.id)} 改为${names[next.kind]}。</p>
      ${next.kind === 'active' ? '<p>会移除被动播放的限制和暂停配置。</p>' : ''}
      ${next.kind === 'affection' ? `<label>归属角色<select data-entry-activation-owner><option value="">请选择</option>${owners.map(option =>
        `<option value="${e(option.value)}"${opened.row.value.owner === option.value ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}</select></label>` : ''}
      ${from !== to && !opened.copy.entityFileMod ? `<label>目标工作文件<select data-working-entry-file><option value="">请选择</option>${files.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>` : ''}`,
    opened, async (panel, current, canWrite) => {
      const owner = panel.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value;
      if (next.kind === 'affection' && this.workingEntryReference('variant', owner)) throw new Error('请选择归属角色。');
      const dest = panel.querySelector<HTMLSelectElement>('[data-working-entry-file]')?.value;
      if (from !== to && !current.copy.entityFileMod && !files.some(file => file.path === dest)) throw new Error('请选择目标工作文件。');
      const candidate: WorkingDefinition = { ...current.row.value, activation: next, ...(owner ? { owner } : {}) };
      if (to === 'activeStories') for (const key of ['block', 'interruptible', 'leaveArea', 'blocksInteraction']) delete candidate[key];
      validateStoryEntryActivation(candidate, to === 'activeStories' ? 'active' : 'passive');
      if (next.kind !== 'random' || from !== to) await this.checkWorkingEntryChange(current, { table: to, activation: next.kind });
      if (!canWrite() || this.editorDialog !== panel || this.readWorkingTarget()?.copy !== current.copy) return;
      const address = { table: from, path: current.path, id: candidate.id, pointer: current.row.pointer };
      this.commitWorkingEntryEdits(current, from === to ? retainedDefinitionFields(address, current.row.value, candidate) : [
        { ...address, kind: 'remove' }, { kind: 'add', path: dest ?? '', table: to, id: candidate.id, value: candidate },
      ]);
      this.ctrl.modal.close();
      this.requestRefresh();
    }, 'confirm-entry-activation');
  }

  private reviewWorkingEntryIdentity(trigger: HTMLButtonElement): void {
    const opened = this.readWorkingTarget();
    if (opened?.kind !== 'entry' || this.state.storageBlocked) return;
    const rename = trigger.dataset.workingEntryAction === 'rename';
    const identity = parseEntityId(opened.row.id);
    if (!identity) return;
    const e = this.editorContext().escapeHtml;
    this.reviewWorkingEntryChange(trigger, rename ? '更改 Entry ID' : '删除入口',
      rename ? `<label>入口 ID <code>${e(opened.row.id)}</code><input data-working-entry-new-name value="${e(identity.name)}"></label>`
        : `<p>从工作文件删除 ${e(opened.row.id)}？</p>`, opened, async (panel, current, canWrite) => {
      const name = panel.querySelector<HTMLInputElement>('[data-working-entry-new-name]')?.value.trim() ?? '';
      const id = `${identity.mod}:${identity.type}:${name}`;
      if (rename) {
        if (id === opened.row.id) { this.ctrl.modal.close(); return; }
        if (!parseEntityId(id)) throw new Error('ID 名称只能使用小写字母、数字、下划线和连字符。');
        if (workingDefinitionFiles(current.copy, ['activeStories', 'passiveStories']).some(file => file.rows.some(row => row.id === id))
          || this.authoringProjectIndex?.candidates('storyEntries', id).length) throw new Error(`Entry ID 已存在：${id}`);
      }
      if (!current.copy.entityFileMod) await this.checkWorkingEntryChange(current);
      if (!canWrite() || this.editorDialog !== panel || this.readWorkingTarget()?.copy !== current.copy) return;
      const address = { table: current.row.table, path: current.path, id: current.row.id, pointer: current.row.pointer };
      const edits: WorkingDefinitionChange[] = [{ ...address, kind: 'remove' }];
      if (rename) edits.push({ ...address, kind: 'add', id, value: { ...current.row.value, id } });
      const browse = this.activeBrowseInstance;
      const session = this.ctrl.workbench.session;
      const source = this.state.sourceSelection;
      const next = this.commitWorkingEntryEdits(current, edits);
      this.ctrl.modal.close();
      if (rename) {
        await readWorkingProject(next);
        // The accepted rename intentionally removed the target addressed by canWrite.
        // Follow it only in the still-open originating view; this step performs no writes.
        if (!this.isOpen() || this.ctrl.workbench.session !== session || this.activeBrowseInstance.id !== browse.id
          || this.activeBrowseInstance.state !== browse.state || this.state.sourceSelection !== source
          || this.workingTargetSource()?.copy !== next || this.state.target?.id !== opened.row.id) return;
        this.state.target = null;
        this.syncSource(true);
        this.selectBrowseTarget({ kind: 'entry', id });
      }
      this.requestRefresh();
    });
  }

  private reviewWorkingEntryCreation(trigger: HTMLButtonElement): void {
    const opened = this.readWorkingTarget();
    const kind = trigger.dataset.workingEntryCreate;
    if (opened?.kind !== 'story' || this.state.storageBlocked || kind !== 'active' && kind !== 'random' && kind !== 'affection') return;
    const identity = parseEntityId(opened.row.id);
    if (!identity) return;
    const table = kind === 'active' ? 'activeStories' : 'passiveStories';
    const files = this.workingEntryTables(opened.copy, table, opened.path);
    const preferred = files.find(file => file.path === opened.path)?.path ?? (files.length === 1 ? files[0].path : undefined);
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const e = ctx.escapeHtml;
    this.reviewWorkingEntryChange(trigger, '新增 Entry', `<label>入口名称<input data-working-entry-new-name value="${e(identity.name)}"></label>
      ${opened.copy.entityFileMod ? '' : `<label>目标工作文件<select data-working-entry-file><option value="">请选择</option>${files.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>`}
      ${kind === 'affection' ? `<label>归属角色<select data-entry-activation-owner><option value="">请选择</option>${storyReferenceOptions(ctx, 'variant').map(option =>
        `<option value="${e(option.value)}"${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}</select></label>` : ''}`,
    opened, async (panel, current, canWrite) => {
      const name = panel.querySelector<HTMLInputElement>('[data-working-entry-new-name]')?.value.trim() ?? '';
      const id = `${identity.mod}:${kind === 'active' ? 'activestory' : 'passivestory'}:${name}`;
      if (!parseEntityId(id)) throw new Error('ID 名称只能使用小写字母、数字、下划线和连字符。');
      const path = panel.querySelector<HTMLSelectElement>('[data-working-entry-file]')?.value;
      if (!current.copy.entityFileMod && !files.some(file => file.path === path)) throw new Error('请选择目标工作文件。');
      if (workingDefinitionFiles(current.copy, ['activeStories', 'passiveStories']).some(file => file.rows.some(row => row.id === id))
        || this.authoringProjectIndex?.candidates('storyEntries', id).length) throw new Error(`Entry ID 已存在：${id}`);
      const owner = panel.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value;
      if (kind === 'affection' && this.workingEntryReference('variant', owner)) throw new Error('请选择归属角色。');
      const row = { id, storyId: current.row.id, availableInits: [], triggerCondition: { type: 'OR', conditions: [] },
        activation: defaultEntryActivation(kind), ...(owner ? { owner } : {}) };
      validateStoryEntryActivation(row, kind === 'active' ? 'active' : 'passive');
      const next = this.commitWorkingEntryEdits(current, [{ kind: 'add', table, path: path ?? '', id, value: row }]);
      this.ctrl.modal.close();
      await readWorkingProject(next);
      if (!canWrite() || !this.isOpen() || this.workingTargetSource()?.copy !== next || this.state.target?.id !== current.row.id) return;
      this.syncSource(true);
      this.browseTarget({ kind: 'entry', id });
      this.requestRefresh();
    }, 'create-working-entry');
  }

  private editWorkingPool(trigger: HTMLButtonElement): void {
    const entry = this.readWorkingTarget();
    if (entry?.kind !== 'entry' || this.state.storageBlocked) return;
    const action = trigger.dataset.workingPoolAction;
    if (action === 'create') { this.reviewWorkingPoolCreation(trigger, entry); return; }
    const key = this.parsePropertyPath(trigger.closest<HTMLElement>('[data-working-pool]')?.dataset.workingPool);
    if (!key || key.length !== 3 || !key.every(item => typeof item === 'string')) return;
    const [recordId, path, id] = key as [string, string, string];
    if (!this.packSource(recordId)) return;
    const address: WorkingPoolAddress = { recordId, path, id };
    const opened = locateWorkingPool(entry.copies, address);
    if (!opened || !this.state.entryPoolContext?.poolKeys.includes(workingPoolKey(address))) return;
    const ctx = { ...createUIContext(this.ctrl.game), authoringProjectIndex: this.authoringProjectIndex };
    const onClose = () => { this.editorDialog = undefined; };
    const commit = (next: Record<string, unknown>, retain = false): string | undefined => {
      if (!this.packSource(recordId)) return '抽取池来源已卸载。';
      const current = locateWorkingPool(entry.copies, address);
      if (!this.isOpen() || this.state.storageBlocked || this.state.target?.id !== entry.id || !trigger.isConnected
        || !current || current.copy !== opened.copy || current.row.pointer !== opened.row.pointer) return '抽取池来源已变化，请重新打开。';
      const fields = action === 'editor' ? ['children', 'name', 'owner', 'tags', 'cooldownFrames'] : ['condition'];
      const edits = fields.filter(field => JSON.stringify(next[field]) !== JSON.stringify(opened.fields[field])
        || opened.inputs.some(input => input.field === field)).map((field): WorkingDefinitionChange => ({
          kind: 'field', field, table: 'passivePools', path, id, pointer: current.row.pointer,
          raw: JSON.stringify(next[field] ?? null), unset: next[field] === undefined, unresolved: retain,
        }));
      if (!edits.length) return;
      try {
        const snapshot = this.changeWorkingDefinitions(entry.copies, recordId, current.copy.revision, edits);
        void entry.copies.flush(snapshot).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
        this.requestRefresh();
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    if (action === 'condition') {
      this.editorDialog = openConditionTreeDialog(this.ctrl.modal, ctx, trigger, {
        original: opened.fields.condition ?? { type: 'AND', conditions: [] }, label: '抽取池条件', plainRoot: true,
        targets: STORY_CONDITION_TARGETS.filter(([target]) => target !== 'visitedStoryInChain'),
        state: this.state, availableInits: [], globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
        beforeRemove: node => this.ctrl.popovers.dismissBeforeRootMutation(node), onClose,
        commit: condition => commit({ condition }),
        commitIncomplete: condition => commit({ condition }, true),
      });
    } else if (action === 'clear-condition') {
      const error = commit({});
      if (error) this.ctrl.toast.show(error, 'error');
    } else if (action === 'editor') {
      const options = workingPoolOptions(ctx, recordId);
      this.editorDialog = openWorkingPoolDialog(this.ctrl.modal, ctx, trigger, {
        label: `抽取池 · ${id}`, value: opened.fields, choices: options.choices, onClose,
        validate: children => {
          const latest = workingPoolOptions({ ...ctx, authoringProjectIndex: this.ctrl.authoringProjectIndex() }, recordId);
          const invalid = children.findIndex(child => !latest.choices.some(choice => choice.value === valueAt(child, ['id']) && !choice.disabled));
          if (invalid >= 0) return `children[${invalid}].id：目标已变化或有冲突。`;
          return poolCycle(id, children, latest.pools) ? 'children：抽取池不能形成循环。' : undefined;
        },
        commit,
      });
    }
  }

  private reviewWorkingPoolCreation(trigger: HTMLButtonElement, entry: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>): void {
    if (valueAt(entry.row.value, ['activation', 'kind']) !== 'random') return;
    const identity = parseEntityId(entry.id);
    if (!identity) return;
    const files = workingDefinitionFiles(entry.copy, ['passivePools']);
    const declared = files.filter(file => Array.isArray(file.document.passivePools));
    const targets = declared.length ? declared : files.filter(file => file.path === entry.path);
    const preferred = targets.find(file => file.path === entry.path)?.path ?? (targets.length === 1 ? targets[0].path : undefined);
    const e = this.editorContext().escapeHtml;
    this.reviewWorkingEntryChange(trigger, '新增关联抽取池', `<label>池 ID 名称<input data-working-pool-name value="${e(identity.name)}"></label>
      ${entry.copy.entityFileMod ? '' : `<label>工作文件<select data-working-pool-file><option value="">请选择</option>${targets.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>`}`,
    entry, async (panel, current) => {
      const name = panel.querySelector<HTMLInputElement>('[data-working-pool-name]')?.value.trim() ?? '';
      const id = `${identity.mod}:passivepool:${name}`;
      const path = panel.querySelector<HTMLSelectElement>('[data-working-pool-file]')?.value;
      if (!parseEntityId(id)) throw new Error('池 ID 名称只能使用小写字母、数字、下划线和连字符。');
      if (!current.copy.entityFileMod && (!path || !targets.some(file => file.path === path))) throw new Error('请选择目标工作文件。');
      this.commitWorkingEntryEdits(current, [{ kind: 'add', table: 'passivePools', path: path ?? '', id,
        value: { id, name, children: [{ id: current.id, weight: 1 }] } }]);
      this.ctrl.modal.close();
      this.requestRefresh();
    }, 'create-working-pool');
  }

  private workingEntryOutcomeValue(working: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>, path: ValuePath): unknown {
    const field = String(path[0]);
    const raw = working.copy.fieldInputs?.find(input => input.path === working.path && input.id === working.row.id
      && input.table === working.row.table && input.field === field);
    const value = workingEntryInput(working.row.value, raw ? [raw] : undefined, field);
    return path.length === 1 ? value : valueAt(value, path.slice(1));
  }

  private writeWorkingEntryOutcome(working: NonNullable<ReturnType<StoryEditorController['readWorkingTarget']>>, path: ValuePath,
    value: unknown, remove = false, incomplete = false): void {
    if (!isEntryOutcomeField(path)) throw new Error('无法定位 Entry 字段。');
    const [field] = path;
    const { row } = working;
    const candidate = { ...row.value };
    candidate[field] = structuredClone(this.workingEntryOutcomeValue(working, [field]) ?? (field === 'completionReward' ? {} : undefined));
    if (!setValueAt(candidate, path, value, remove)) throw new Error('Entry 字段已变化，请重新打开。');
    const patch = emptyStoryAuthoring();
    const table = row.table === 'activeStories' ? 'activeStories' : 'passiveStories';
    const staged = { ...patch, [table]: [candidate] } as unknown as typeof patch;
    const issue = entryOutcomeReferenceIssue(field, candidate[field], (kind, value) => this.workingEntryReference(kind, value));
    let unresolved = incomplete || Boolean(issue);
    try { validateStoryAuthoringShape(staged); }
    catch { unresolved = true; }
    this.commitWorkingEntryEdits(working, [{ kind: 'field', field, path: working.path, table, id: row.id, pointer: row.pointer,
      raw: JSON.stringify(candidate[field] ?? null), unset: candidate[field] === undefined, unresolved }]);
    this.requestRefresh();
  }

  private editWorkingEntryOutcomeControl(target: HTMLElement): boolean {
    const working = this.readWorkingTarget();
    const path = this.parsePropertyPath(target.dataset.valuePath);
    if (working?.kind !== 'entry' || this.state.storageBlocked || !path || !isEntryOutcomeField(path)
      || target.closest<HTMLElement>('[data-working-entry-id]')?.dataset.workingEntryId !== working.row.id) return false;
    const action = target.dataset.valueAction;
    const current = this.workingEntryOutcomeValue(working, path);
    const write = (path: ValuePath, value: unknown, remove = false, incomplete = false) => this.writeWorkingEntryOutcome(working, path, value, remove, incomplete);
    try {
      if (action === 'remove') write(path, undefined, true);
      else if (action === 'up' || action === 'down') {
        const parent = path.slice(0, -1);
        const from = path.at(-1);
        const rows = this.workingEntryOutcomeValue(working, parent);
        if (!Array.isArray(rows) || typeof from !== 'number') return false;
        const to = from + (action === 'up' ? -1 : 1);
        if (to < 0 || to >= rows.length || from >= rows.length) return false;
        const next = [...rows];
        [next[from], next[to]] = [next[to], next[from]];
        write(parent, next);
      } else if (action === 'add') {
        if (Array.isArray(current) || current === undefined && path[0] === 'conditionalRewards') {
          const seed = path.length === 1 ? entryOutcomeRow(path[0])
            : path.at(-1) === 'prerequisites' ? { storyId: '', talkletIndex: -1 } : {};
          write(path, [...(current as unknown[] | undefined ?? []), seed]);
        } else {
          const section = target.closest('.story-editor-value');
          const key = section?.querySelector<HTMLInputElement>('[data-value-key]')?.value.trim();
          if (!key || !current || typeof current !== 'object' || Object.prototype.hasOwnProperty.call(current, key)) return false;
          write([...path, key], '');
        }
      } else if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        if (target.disabled || target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return false;
        const kind = target.dataset.valueInput;
        if (kind) {
          const parsed = readStructuredInput(kind, target.value);
          write(path, parsed.ok ? parsed.value : target.value, false, !parsed.ok);
        } else if (target.hasAttribute('data-value-type') && target.value) write(path, presetValue(target.value));
        else return false;
      } else return false;
    } catch (error) { this.ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  private editWorkingEntryOutcomeDialog(trigger: HTMLButtonElement): void {
    const opened = this.readWorkingTarget();
    if (opened?.kind !== 'entry' || this.state.storageBlocked) return;
    const list = trigger.dataset.workingList;
    const condition = trigger.dataset.workingEntryCondition;
    const path = this.parsePropertyPath(condition ?? (list?.startsWith('entry:') ? list.slice('entry:'.length) : JSON.stringify(list?.split('.'))));
    if (!path || !isEntryOutcomeField(path)) return;
    const field = entryConditionField(path);
    const original = this.workingEntryOutcomeValue(opened, path);
    const fingerprint = JSON.stringify(this.workingEntryOutcomeValue(opened, [path[0]]));
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    const onClose = () => { this.editorDialog = undefined; };
    const commit = (value: unknown, incomplete = false): string | undefined => {
      const current = this.readWorkingTarget();
      if (!this.isOpen() || !trigger.isConnected || this.state.storageBlocked || !current || current.copy.recordId !== opened.copy.recordId
        || current.path !== opened.path || current.row.id !== opened.row.id || current.row.table !== opened.row.table
        || current.row.pointer !== opened.row.pointer || JSON.stringify(this.workingEntryOutcomeValue(current, [path[0]])) !== fingerprint) {
        return 'Entry 字段已变化，请关闭后重新打开。';
      }
      try { this.writeWorkingEntryOutcome(current, path, value, false, incomplete); }
      catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    if (condition && field) {
      this.editorDialog = openConditionTreeDialog(this.ctrl.modal, ctx, trigger, {
        original: original ?? { type: 'AND', conditions: [] }, label: field.label, plainRoot: true,
        targets: STORY_CONDITION_TARGETS.filter(([target]) => target !== 'visitedStoryInChain'),
        state: this.state, availableInits: Array.isArray(opened.row.value.availableInits) ? opened.row.value.availableInits : [],
        globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
        beforeRemove: node => this.ctrl.popovers.dismissBeforeRootMutation(node), onClose,
        commit, commitIncomplete: value => commit(value, true),
      });
    } else if (path.at(-1) === 'effects' || path[0] === 'completionReward' && ['first', 'repeat'].includes(String(path[1]))) {
      this.editorDialog = openWorkingListDialog(this.ctrl.modal, ctx, trigger, { kind: 'effect', path: path.join('.'),
        label: path[1] === 'first' ? '首次奖励' : path[1] === 'repeat' ? '重复奖励' : '编辑效果',
        original, onClose, commit, allowIncomplete: true });
    }
  }

  private editWorkingEntryTrigger(trigger: HTMLButtonElement): void {
    const opened = this.readWorkingTarget();
    if (opened?.kind !== 'entry' || opened.hasPending('triggerCondition') || this.state.storageBlocked) return;
    const original = opened.row.value.triggerCondition;
    const ctx = { ...this.editorContext(), authoringProjectIndex: this.authoringProjectIndex };
    this.editorDialog = openConditionTreeDialog(this.ctrl.modal, ctx, trigger, {
      original, label: '触发条件', plainRoot: true,
      targets: STORY_CONDITION_TARGETS.filter(([target]) => target !== 'visitedStoryInChain'),
      state: this.state,
      availableInits: Array.isArray(opened.row.value.availableInits) ? opened.row.value.availableInits : [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
      beforeRemove: element => this.ctrl.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: condition => {
        const current = this.readWorkingTarget();
        if (!this.isOpen() || !trigger.isConnected || !current || current.copy.recordId !== opened.copy.recordId
          || current.path !== opened.path || current.row.id !== opened.row.id || current.row.table !== opened.row.table
          || current.hasPending('triggerCondition') || JSON.stringify(current.row.value.triggerCondition) !== JSON.stringify(original)) {
          return '触发条件已变化，请关闭后重新打开。';
        }
        const { copies, copy, path, row } = current;
        try {
          const next = this.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', field: 'triggerCondition',
            path, table: row.table, id: row.id, pointer: row.pointer, raw: JSON.stringify(condition) }]);
          void copies.flush(next).catch(error => this.ctrl.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
        } catch (error) { return error instanceof Error ? error.message : String(error); }
      },
    });
  }

  private editEntryCondition(trigger: HTMLButtonElement): void {
    const target = this.state.target;
    const draft = currentAuthoringDraft(this.state);
    if (target?.kind !== 'entry' || !draft?.authoring || this.writeBlocked) return;
    const table = draft.authoring.activeStories.some(row => row.id === target.id) ? 'activeStories' : 'passiveStories';
    const index = draft.authoring[table].findIndex(row => row.id === target.id);
    const entry = draft.authoring[table][index];
    const path = this.parsePropertyPath(trigger.dataset.valuePath);
    if (!entry || path?.[0] !== table || path[1] !== index) return;
    const relative = path.slice(2);
    const field = entryConditionField(relative);
    if (!field || relative[0] === 'block' && table !== 'passiveStories') return;
    const scope = '$authoring';
    const parentPath = relative.slice(0, -1);
    const rule = valueAt(entry, parentPath);
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return;
    const key = structuredKey(draft, scope, path);
    const original = valueAt(entry, relative);
    const originalSignature = JSON.stringify(original);
    const ctx = this.editorContext();
    this.editorDialog = openConditionTreeDialog(this.ctrl.modal, ctx, trigger, {
      original,
      label: field.label,
      defaultTrue: field.optional,
      targets: relative[0] === 'conditionalRewards' ? STORY_CONDITION_TARGETS
        : STORY_CONDITION_TARGETS.filter(([target]) => target !== 'visitedStoryInChain'),
      state: this.state,
      availableInits: entry.availableInits ?? [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
      pendingValue: suffix => draft.structuredInputs?.[structuredKey(draft, scope, [...path, ...suffix])]?.text,
      beforeRemove: element => this.ctrl.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: condition => {
        if (!this.isOpen() || this.writeBlocked || this.state.target?.kind !== 'entry'
          || this.state.target.id !== target.id || currentAuthoringDraft(this.state) !== draft) {
          return '条件所属 Entry 已变化，请关闭后重新打开。';
        }
        const currentIndex = draft.authoring?.[table].findIndex(row => row === entry) ?? -1;
        const currentRelative = [...relative];
        if (relative.length === 3) {
          const rows = valueAt(entry, [relative[0]]);
          currentRelative[1] = Array.isArray(rows) ? rows.indexOf(rule) : -1;
        }
        const currentPath = [table, currentIndex, ...currentRelative];
        if (currentIndex < 0 || currentRelative[1] === -1 || structuredKey(draft, scope, currentPath) !== key
          || JSON.stringify(valueAt(entry, currentRelative)) !== originalSignature) {
          return '条件已变化，请关闭后重新打开。';
        }
        try {
          const candidate = structuredClone(entry);
          if (!setValueAt(candidate, currentRelative, condition)) return '无法写入条件。';
          validateStoryAuthoringShape({ ...emptyStoryAuthoring(), [table]: [candidate] }, true);
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        }
        if (!writeStructuredValue(draft, scope, currentPath, condition)) return '无法写入条件。';
        for (const values of [draft.structuredInputs, draft.structuredRows]) {
          if (!values) continue;
          for (const item of Object.keys(values)) if (item === key || item.startsWith(key.slice(0, -1) + ',')) delete values[item];
        }
        this.state.error = null;
        this.state.notice = null;
        this.requestRefresh();
      },
    });
  }

  private changeStoryId(trigger?: HTMLElement): void {
    if (this.reviewWorkingStoryFile(true, trigger)) return;
    const draft=currentDraft(this.state);
    const fileBacked = Boolean(draft?.targetPackId && this.ctrl.workbenchContentRuntime?.workingCopies.owns(draft.targetPackId));
    if (!draft || this.writeBlocked && !fileBacked) return;
    const fromId=draft.document.id, mod=fromId.split(':')[0], e=this.editorContext().escapeHtml;
    const packs=storyEditingMods(this.ctrl.game).filter(pack=>pack.modName===mod && (!draft.targetPackId || (pack.packRecordId ?? pack.id)===draft.targetPackId));
    const preferred=draft.targetPackId ?? this.state.targetPackId ?? (packs.length===1 ? packs[0].packRecordId ?? packs[0].id : '');
    let selected: ReturnType<typeof storyEditingMod> | undefined;
    const showError = (error: unknown) => {
      message.textContent = error instanceof Error ? error.message : String(error);
      message.hidden = false;
    };
    const toStoryId = () => `${mod}:story:${name.value.trim()}`;
    const selectPack=()=>{
      const id = packSelect.value;
      selected=undefined;
      preview.textContent = '请选择编辑副本并输入有效的新名称。';
      try {
        selected=storyEditingMod(this.ctrl.game,id);
        const to = toStoryId();
        const workingCopy = this.ctrl.workbenchContentRuntime?.workingCopies.get(id);
        const workingProject = workingCopy && cachedWorkingProject(workingCopy);
        if (workingCopy && workingProject?.status !== 'complete') throw new Error('工作文件尚未完整读取，无法核对 ID。');
        const sourcePack = workingProject?.status === 'complete' ? workingProject.datapack : selected.record.datapack;
        const plan=planEditorStoryRename(this.state,id,sourcePack,draft.draftId,to,new Set([...this.registry.stories.keys(),...knownModStoryIds(this.ctrl.game,mod)]));
        preview.textContent=`${fromId} → ${to}\n${plan.published?'确认后将保存到此 Mod，重新载入后生效。':'仅修改草稿，正式保存沿用目标 Mod。'}\n${plan.references.length} 处引用${plan.references.length?'：\n'+plan.references.map(ref=>`${ref.id} ${ref.path}`).join('\n'):''}`;
        message.hidden = true;
      } catch(error) {showError(error);}
    };
    const panel = openStoryEditorDialog(this.ctrl.modal, {
      title: '更改 Story ID', panelClass: 'story-editor-identity',
      body: `<div class="story-editor-dialog__split">
        <div class="editor-author-fields">
          <label class="editor-author-property">所属 ModId（创建后固定）<input name="story-mod-id" value="${e(mod)}" readonly></label>
          <label class="editor-author-property">保存到编辑副本<select data-story-rename-mod><option value="">选择编辑副本</option>${packs.map(pack=>`<option value="${e(pack.packRecordId ?? pack.id)}"${(pack.packRecordId ?? pack.id)===preferred?' selected':''}>${e(pack.name)} · ${e(pack.modName)}</option>`).join('')}</select></label>
          <label class="editor-author-property">Story ID 名称<input data-story-new-id value="${e(fromId.split(':')[2])}" placeholder="story_1"></label>
          ${packs.length ? '' : '<p>请先为此 Mod 创建编辑副本。</p>'}
          <p class="editor-author-error" data-story-identity-error hidden></p>
        </div>
        <section class="story-editor-dialog__preview" aria-label="引用影响">
          <h3>引用影响</h3>
          <p class="story-editor-dialog__preview-text" data-story-rename-preview></p>
        </section>
      </div>`,
      footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="rename-story-id">确认更改</button>',
      onClose: () => { this.editorDialog = undefined; },
      onAction:action=>{
        if(action!=='rename-story-id' || !this.isOpen() || currentDraft(this.state)!==draft || draft.document.id!==fromId)return;
        try {
          if(!selected)throw new Error('请选择编辑态 Mod。');
          const selectedCopy = this.ctrl.workbenchContentRuntime?.workingCopies.get(selected.record.packRecordId);
          if (this.writeBlocked && !selectedCopy) throw new Error('目标 Mod 已变化，暂时无法保存。');
          const packId=selected.record.packRecordId, live=storyEditingMod(this.ctrl.game,packId);
          if(live.entry.contentDigest!==selected.entry.contentDigest)throw new Error('目标 Mod 已变化，请重新选择 Mod 并核对引用。');
          const toId = toStoryId();
          const copies = this.ctrl.workbenchContentRuntime?.workingCopies;
          const workingCopy = copies?.get(packId);
          const workingProject = workingCopy && cachedWorkingProject(workingCopy);
          if (workingCopy && workingProject?.status !== 'complete') throw new Error('工作文件尚未完整读取，无法安全更改 ID。');
          const sourcePack = workingProject?.status === 'complete' ? workingProject.datapack : live.record.datapack;
          const plan=planEditorStoryRename(this.state,packId,sourcePack,draft.draftId,toId,new Set([...this.registry.stories.keys(),...knownModStoryIds(this.ctrl.game,mod)]));
          if (workingCopy && workingProject?.status === 'complete') {
            const next = this.renameWorkingStory(packId, fromId, toId, sourcePack, plan.datapack);
            void copies!.flush(next).then(() => readWorkingProject(next)).then(() => {
              if (copies!.get(packId)?.revision !== next.revision || this.state.sourceSelection !== `pack:${packId}`) return;
              this.syncSource(true);
              this.requestRefresh();
            }).catch(error => this.ctrl.toast.show(`Story ID 工作文件保存失败：${String(error)}`, 'error'));
          } else if(plan.published){
            const result=this.ctrl.commands.renameStoryInPack?.(packId,{fromId,toId,expectedDigest:selected.entry.contentDigest ?? '',patch:plan.patch});
            if(!result?.ok)throw new Error(result?.message ?? '当前运行环境不支持包内更改 ID。');
          } else {
            const candidate={...this.state,drafts:plan.drafts,target:this.state.target ? {...this.state.target}:null,visits:this.state.visits.map(visit=>({...visit,target:{...visit.target}}))};
            acceptEditorStoryRename(candidate,plan.drafts,fromId,toId);
            if(!this.persist(candidate))throw new Error(candidate.error ?? '草稿保存失败，原 ID 已保留。');
          }
          this.closeAuthoringPreview();this.closeThemeContentEdit();this.closeSelectionNavi();this.requiredFlagDropdown.close();
          acceptEditorStoryRename(this.state,plan.drafts,fromId,toId);this.state.targetPackId=packId;
          if (plan.published && this.state.sourceOptions) this.refreshPackSource(packId, live.entry.contentDigest);
          const tab=this.inspectorTabs.get(fromId);if(tab){this.inspectorTabs.set(toId,tab);this.inspectorTabs.delete(fromId);}
          for(const [key,value] of this.inspectorScroll){const parts=JSON.parse(key);if(parts[0]?.kind==='story' && parts[0].id===fromId){parts[0].id=toId;this.inspectorScroll.set(JSON.stringify(parts),value);this.inspectorScroll.delete(key);}}
          const saved=this.save(false,false);
          this.state.notice=plan.published?(saved?'Story ID 与引用已保存到 Mod，请重新载入后使用。':'Mod 已保存，但本地草稿保存失败；当前内容仍在编辑中，请勿关闭。'):'Story ID 与草稿引用已更新。';
          this.closeEditorDialog();this.requestRefresh();
        }catch(error){showError(error);}
      },
    }, trigger);
    this.editorDialog = panel;
    const name = panel.querySelector<HTMLInputElement>('[data-story-new-id]')!;
    const packSelect = panel.querySelector<HTMLSelectElement>('[data-story-rename-mod]')!;
    const preview = panel.querySelector<HTMLElement>('[data-story-rename-preview]')!;
    const message = panel.querySelector<HTMLElement>('[data-story-identity-error]')!;
    packSelect.addEventListener('change', selectPack);
    name.addEventListener('input', selectPack);
    name.focus({ preventScroll: true });
    selectPack();
  }

  private reviewWorkingStoryFile(rename: boolean, trigger?: HTMLElement): boolean {
    const opened = this.readWorkingTarget();
    if (opened?.kind !== 'story' || !opened.copy.entityFileMod || this.state.storageBlocked) return false;
    const identity = parseEntityId(opened.id);
    if (!identity) return false;
    const actor = trigger ?? this.ctrl.root;
    const e = this.editorContext().escapeHtml;
    if (!rename) {
      this.reviewWorkingEntryChange(actor, '删除 Story', `<p>删除 ${e(opened.id)}？</p><p>其他对象的引用会保留，可从引用诊断定位。</p>`,
        opened, async (panel, current, canWrite) => {
          const next = this.changeWorkingDefinitions(current.copies, current.copy.recordId, current.copy.revision,
            [{ kind: 'remove', path: current.path, table: 'stories', id: current.id, pointer: current.row.pointer }],
            undefined, current.copy);
          await current.copies.flush(next);
          await readWorkingProject(next);
          if (!canWrite() || !this.isOpen() || this.editorDialog !== panel || current.copies.get(next.recordId) !== next) return;
          this.state.target = null;
          this.syncSource(true);
          this.ctrl.modal.close();
          this.requestRefresh();
        }, 'confirm-working-story-file');
      return true;
    }
    const runtime = this.ctrl.workbenchContentRuntime;
    if (!runtime?.openWorkingContentQuery) {
      this.ctrl.toast.show('当前工作台无法产生经过核对的改名计划。', 'error');
      return true;
    }
    let query: ContentQuery | undefined;
    let plan: ContentChangePlan | undefined;
    this.reviewWorkingEntryChange(actor, '更改 Story ID 与来源位置',
      `<label>Story ID 名称<input data-working-story-id value="${e(identity.name)}"></label>
      <label>同包目标文件（可留空）<input data-working-story-destination placeholder="${e(opened.path)}"></label>
      <p>留空保留当前位置。目标文件与引用改写属于同一次作业，只能一起提交和撤销。</p>
      <pre data-working-story-plan role="status">正在读取这一份工作内容…</pre>`,
      opened, async (panel, current, canWrite) => {
        if (plan?.status !== 'ready' || plan.intent.kind !== 'rename-story') throw new Error('还没有可确认的改名计划。');
        const next = applyContentChange(current.copies, plan);
        const destination = plan.intent.newKey;
        try { await current.copies.flush(next); }
        catch (error) {
          throw new Error('改名和移动已进入共享工作副本，但还没确认落盘；请从工作文件检查或重试原操作。' + String(error));
        }
        await readWorkingProject(next);
        if (!canWrite() || !this.isOpen() || this.editorDialog !== panel || current.copies.get(next.recordId) !== next) return;
        this.state.target = null;
        this.syncSource(true);
        this.openBrowseTarget({ kind: 'story', id: destination }, false, `pack:${next.recordId}`);
        this.ctrl.modal.close();
        this.requestRefresh();
      }, 'confirm-working-story-file', () => { query?.close(); });
    const panel = this.editorDialog;
    if (!panel) return true;
    const input = panel.querySelector<HTMLInputElement>('[data-working-story-id]')!;
    const destination = panel.querySelector<HTMLInputElement>('[data-working-story-destination]')!;
    const confirmation = panel.querySelector<HTMLButtonElement>('[data-modal-action="confirm-working-story-file"]')!;
    const feedback = panel.querySelector<HTMLElement>('[data-working-story-plan]')!;
    const renderPlan = () => {
      confirmation.disabled = true;
      if (!query) return;
      const declaration = query.declaration(opened.copy.recordId, { table: 'stories', key: opened.id });
      if (declaration.status !== 'ok' || declaration.value.status !== 'unique') {
        feedback.textContent = declaration.status !== 'ok' ? declaration.reason : '此 Story 尚没有唯一可写地址。';
        return;
      }
      plan = planContentChange(runtime.workingCopies, query, { kind: 'rename-story', occurrence: declaration.value.rows[0].at,
        newKey: `${identity.mod}:story:${input.value.trim()}`, destinationPath: destination.value.trim() || undefined });
      if (plan.status === 'blocked') { feedback.textContent = plan.reasons.join('\n'); return; }
      if (plan.status === 'noop') { feedback.textContent = '输入一个不同的名称。'; return; }
      feedback.textContent = `${opened.id} → ${plan.intent.kind === 'rename-story' ? plan.intent.newKey : ''}\n`
        + `声明文件：${opened.path} → ${plan.intent.destinationPath ?? opened.path}\n`
        + plan.rewrites.map(rewrite => rewrite.path + '#' + rewrite.pointer).join('\n') + '\n'
        + plan.advisories.join('\n');
      confirmation.disabled = false;
    };
    confirmation.disabled = true;
    input.addEventListener('input', renderPlan);
    destination.addEventListener('input', renderPlan);
    const focus = runtime.getPackCatalog().entries.map(row => row.packRecordId ?? row.id);
    void runtime.openWorkingContentQuery(focus).then(result => {
      if (!panel.isConnected || this.editorDialog !== panel) {
        if (result.kind === 'ready') result.query.close();
        return;
      }
      if (result.kind !== 'ready') { feedback.textContent = result.reason; return; }
      query = result.query;
      renderPlan();
    }, error => {
      if (panel.isConnected) feedback.textContent = String(error);
    });
    return true;
  }

  private action(action: string, trigger?: HTMLElement): void {
    if (!this.authorViewWritable) return;
    if (action === 'history-back' || action === 'history-forward') { this.browseHistory(action === 'history-back' ? -1 : 1); return; }
    if (action === 'toggle-prototype') { this.togglePrototype(); return; }
    if (action === 'open-story-materials') {
      const runtime = this.ctrl.workbenchContentRuntime;
      const working = this.readWorkingTarget();
      if (!runtime || working?.kind !== 'story' || !runtime.workingCopies.isAuthorView(working.copy.recordId)) return;
      const id = working.copy.recordId;
      const revision = this.packQuery.getRunningPackRevision?.();
      openPackWorkingFile(this.ctrl, runtime, id, working.path, () => this.isOpen()
        && this.state.target?.id === working.id && runtimePackAvailable(this.packQuery, id, revision));
      return;
    }
    if (action === 'remove-working-story') { this.reviewWorkingStoryFile(false, trigger); return; }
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
      this.createStoryInMod();
    } else if (action === 'rename-id') this.changeStoryId(trigger);
    else if (action === 'save') {
      if (this.workingTargetSource()) void this.saveWorkingDocument();
      else if (this.ctrl.legacyAuthoringRetired) this.state.error = '请打开声明所属的工作文件后再保存。';
      else this.save(true, false);
    }
    else if (action === 'choose-sender') {
      if (this.advanced) this.revealWorkspaceLeft();
      this.explorerState.auxiliaryTool = 'senders';
    }
    else if (action === 'info' || action === 'rename') {
      this.closeThemeContentEdit();
      this.rememberInspectorScroll();
      this.state.selectedNodeId = null;
      this.state.inspectorView = 'story';
      this.focusName = action === 'rename';
      if (action === 'rename') {
        this.state.storyInspectorTab = 'overview';
        if (this.advanced) {
          this.setWorkspaceView('three');
        }
      }
      this.restoreInspectorScroll();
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
    return draft && (draft.dirty || draft.persisted) && draft.sourceId && this.registry.stories.has(draft.sourceId) ? draft : undefined;
  }

  private prototypePackSource(draft: StoryDraft): StoryPackSource | undefined {
    if (draft.packSource) return draft.packSource;
    const id = draft.sourceId ?? draft.document.id;
    const owner = this.ctrl.game.registry.storyDirectoryContentOwner(id, 'story');
    const record = owner && runtimePackId(this.packQuery, owner);
    return record ? this.packSource(record) : undefined;
  }

  private reopenPrototypeTarget(target: StoryEditorTarget, storyId: string, prototypeRegistry?: typeof this.registry): void {
    const state = this.state;
    const currentRegistry = state.sourceRegistry;
    if (prototypeRegistry) state.sourceRegistry = prototypeRegistry;
    try {
      const next = target.kind === 'entry' && this.hasTarget(target) ? target : { kind: 'story' as const, id: storyId };
      if (this.hasTarget(next)) this.selectBrowseTarget(next);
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
    this.syncSource(true);
    if (suspend && !this.registry.stories.has(draft.sourceId)) {
      state.suspendedDraftId = undefined;
      this.syncSource(true);
      this.reopenPrototypeTarget(target, draft.document.id);
      state.error = '当前来源无法读取原型，草稿仍保留。';
      return;
    }
    if (!suspend && !state.drafts.includes(draft)) {
      state.sourceSelection = `draft:${draft.draftId}`;
      this.syncSource(true);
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
        const prototypeSource = this.prototypePackSource(draft);
        const prototypeRegistry = prototypeSource ? this.readScopedSource(prototypeSource)?.sourceRegistry : this.registry;
        if (!prototypeRegistry?.stories.has(draft.sourceId!)) {
          state.error = '当前来源无法读取原型，草稿仍保留。';
          this.ctrl.modal.close();
          this.requestRefresh();
          return;
        }
        const sourceSelection = state.sourceSelection?.startsWith('draft:')
          ? (draft.packSource && this.packSource(draft.packSource.packRecordId) ? `pack:${draft.packSource.packRecordId}` : undefined)
          : state.sourceSelection;
        const candidate = { ...state, sourceSelection, target: null, suspendedDraftId: undefined, prototypeDocument: undefined,
          drafts: state.drafts.filter(item => item !== draft), parkedDrafts: state.parkedDrafts?.filter(item => item !== draft) };
        if (this.persist(candidate, true)) {
          Object.assign(state, candidate);
          state.targetPackId = undefined;
          delete state.composers[draft.draftId];
          this.syncSource(true);
          for (const record of this.browseInstances.snapshot().instances) {
            if (record.providerKey !== storyWorkType || record.id === this.browseInstances.activeId) continue;
            const { document, snapshot } = (record as StoryBrowseInstance).state;
            if (document?.draftId !== draft.draftId) continue;
            const source = snapshot.sourceSelection?.startsWith('draft:') ? sourceSelection : snapshot.sourceSelection;
            const owner = this.registry.storyDirectoryContentOwner(document.target.id, document.target.kind);
            const packId = source?.startsWith('pack:') ? source.slice(5) : owner && runtimePackId(this.packQuery, owner);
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
        if (!this.persist(this.state, true)) { this.state.drafts = drafts; this.ctrl.modal.close(); this.requestRefresh(); return; }
        delete this.state.composers[draft.draftId];
        this.state.target = null;
        this.state.selectedNodeId = null;
        this.state.insertionBeforeNodeId = null;
        if (draft.sourceId) this.selectDocument(`source:${draft.sourceId}`);
        this.ctrl.modal.close();
        this.requestRefresh();
      } });
  }
}
