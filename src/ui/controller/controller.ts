import { currentStoryPresentation,resolveStoryPresentationSession } from '../workspace/story-presentation-session';
import { NextThemeSession } from './next-theme-session';
import type { Recipe, Slot } from '../../engine/theme-next';
import { ThemeTool } from './theme-lab';
import { withRecipePalette } from './theme-lab-draft';
import { gamePageKey, isNextPlayPage, selectGamePage, readGamePagePreference, rememberGamePagePreference, type GamePageResolution, type GamePagePreference, type NextPagePart } from '../workspace/game-page-renderers';
import { applyNextPagePaint, buildNextPagePaint, buildNextEntityPaint, paintNextPagePortal, type NextVisualColorOwner } from '../workspace/game-page-theme';
import { nextPlayOwnerKey, nextPlayScene, compareNextPlayScenes, nextPlayScrollKey, captureNextPlayScrolls, restoreNextPlayScrolls, type NextPlayScene } from '../workspace/next-play-scene';
import { NextAreaVisualRuntime } from '../workspace/next-area-visual';
import { NextPlayMotion } from '../workspace/next-play-motion';
import { renderNextContactRegions, nextContactValid } from '../components/character/next-contacts-page';
import { buildNextAreaModel } from '../components/world/next-area-model';
import { bindNextGameHud } from '../components/shared/next-game-hud';
import { ConsumerThemeCache } from '../presentation/next-consumer-bindings';
import { css } from '../../engine/theme-next/color';
import { registerWorkbenchDocuments } from './workbench-documents';
import { isContentType, type ContentId } from '../../data-services/authoring/content-id';
import { offlineFeedbackToast } from '../components/world/offline-report';
import { singleTree } from '../workspace/single-tree';
import { PackConfigurationSession } from '../../arona-clicker/services/runtime/pack-configuration-session';
import type { EditorBrowseInstanceState, WorkbenchToolState } from '../workspace/editor-browse-instances';
import { authorMaintenanceSeed, createAuthorMaintenanceTool } from '../workspace/author-maintenance-tool';
import { createPackManagementTool, findPackManagementRecord, packManagementRecordSeed, packManagementWorkType, packToolSelection, reconcilePackToolSelection } from '../workspace/editor-datapack-management';
import { bindDatapackActions } from './controller-actions-datapack';
import { storyBrowseIdentity } from '../story-editor/workspace-session';
import { EditorWorkspaceTheme } from '../workspace/editor-workspace-appearance';
import type { EditorWorkspaceView } from '../workspace/editor-workspace';
import { createWorldEditorBusinessProjection, describeWorldExplorer, renderWorldSessionDetail, type WorldEntityRef, type WorldBrowserSession } from '../runtime-editor/world-browser';
import { patchEditorDOM } from '../workspace/editor-dom';
import { editorExplorerScroll, markMountedExplorerResource, refreshEditorExplorerColumn, type EditorExplorerDescription, type EditorExplorerProvider } from '../workspace/editor-explorer-column';
import { EditorLocationHistory, type EditorLocation } from '../workspace/editor-location-history';
import { confirmAuthorWorkbenchClose } from '../workspace/author-workbench-close';
import type { AuthorFileView } from '../workspace/author-file-versions';
import { DatapackExplorer } from '../workspace/datapack-explorer';
import { runtimePackAvailable, runtimePackId, runtimeWorldPack } from '../workspace/runtime-pack-source';
import { cachedWorkingProject, readWorkingProject, retryWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { ProjectRead } from '../../data-services/datapack/project-source';
import { createAuthoringProjectIndex, type AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import { editorRecoveryNodes } from '../workspace/editor-recovery-tree';
import { type StoryBrowseInstance, type StoryBrowseInstanceState } from '../story-editor/workspace-session';
import { initialWorldProviderState, prepareWorldBrowseSeed, prepareWorldRecoverySeed, prepareWorldTarget, resolveWorldResourceRequest, worldBrowseProviderKey, worldEntityKey, worldRuntimeSourceKey } from '../runtime-editor/world-browser-provider';
import { worldCatalogFromProject, type WorldAuthoringSource } from '../runtime-editor/world-authoring-source';
import { applyEditorWorkspaceWidths, bindEditorWorkspace, editorPackOrganizationLabel, editorLayout, editorWorkspaceEdges, editorWorkspaceFoldedEdges, isEditorWorkspaceSlotVisible, setEditorWorkspaceFolded, reflectEditorWorkspaceChrome, reflectEditorWorkspaceRail, setEditorWorkspaceView, type EditorWorkspaceBinding, type EditorWorkspaceChrome } from '../workspace/editor-workspace';
import { editorResourceOpenRequest, type EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import { directoryBrowseStateIsDirty, resolveStoryDirectoryResourceRequest, storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, storyDirectoryResourceRefId, type StoryDirectoryBrowseState } from '../story-editor/directory-instance';
import { storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';
import { cloneStoryDirectoryManagementState } from '../story-editor/directory-management-state';
import type { BrowseInstanceSeed } from '../workspace/browse-instance-manager';
import { captureEditorReturn, discardEditorReturn, restoreEditorReturn } from '../workspace/editor-return';

interface WorkbenchLocation {
  column?: WorkspaceColumnSpec;
  missing?: boolean;
  target?: EditorWorkbenchPlacement;
  key?: string;
  destinationReveal?: EditorLocation['destinationReveal'];
}

// ============================================================
// ui/controller.ts — UI 控制器（集成层门面）
// 疏散后作为门面：核心渲染/刷新/事件编排保留于此，
// 聊天流/滚动/选择页/IO 委托专门模块（chat-stream / scroll /
//   selector-page / import-export），事件订阅 / 主题注入 / 存读档 /
//   各域事件绑定拆至 controller-events / controller-theme /
//   controller-save / controller-actions-*。
// ============================================================

import { createRuntimeUiReadModel, type RuntimeUiReadModel, type RuntimeUiReadSource } from '../../arona-clicker/runtime/runtime-ui-read-model';
import { createRuntimeUiHost, type RuntimeUiHostSource } from '../../arona-clicker/runtime/runtime-ui-host';
import { openAuthorAdoption } from './controller-author-adoption';
import type { SaveData } from '../../arona-clicker/contracts/runtime/save-data';
import { createNextUIContext, createUIContext, type UIContext } from '../runtime/context';
import { createGameCommands, type GameCommandSource } from '../../arona-clicker/runtime/runtime-commands';
import {
  renderAppShell,
  resolveAppRoute,
  PanelState,
  type ContactsWorkspaceState,
  type OperationWorkspaceState,
  type StoryWorkspaceState,
  type WorkspaceReturnContext,
  type MapEntrySourceBinding,
} from '../components/shared/app-shell';
import type { InitSelectMode } from '../components/world/init-select';
import type { ChatEntry } from '../components/story/story';
import { ToastService } from '../components/shared/toast';
import { ModalManager } from '../interaction/modal';
import { PopoverManager } from '../interaction/popovers';
import { ChatStream } from '../presentation/chat-stream';
import { ScrollManager } from '../interaction/scroll';
import { captureWorkspaceScroll, restoreWorkspaceScroll, workspaceColumnScrollTargets, type WorkspaceScrollPosition } from '../interaction/workspace-scroll';
import { WorkspaceColumns, type ColumnToken } from '../workspace/workspace-columns';
import type { BrowseInstance, BrowseInstanceId, BrowseInstanceTarget } from '../workspace/browse-instance-manager';
import { renderWorkspaceFrame, workspaceColumns, workspaceScope, columnInstanceId, type WorkspaceColumnSpec, type WorkspaceFrameSpec } from '../components/shared/workspace-frame';
import { captureFocusWithin, restoreFocusWithin, type FocusSnapshot } from '../interaction/focus';
import { packWorkNeedsApply } from '../workspace/pack-work-state';
import { openPackWorkingFiles, type WorkbenchContentRuntime } from '../workspace/pack-working-files';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { openWorkingListDialog } from '../workspace/working-list-controls';
import { openConditionTreeDialog } from '../story-editor/condition-tree-dialog';
import { openPackWorkingDefinitions } from '../workspace/pack-working-definitions';
import { hasDatapackWorkspaceChanges } from '../workspace/datapack-workspace-state';
import { SelectorPage } from '../navigation/selector-page';
import { ImportExportService } from '../utilities/import-export';
import {
  computeRevealFingerprint,
  refreshAchievementRows,
  refreshRevealIfChanged as refreshRevealIfChangedImpl,
  refreshLight as refreshLightImpl,
  resetSessionPanel as resetSessionPanelImpl,
  trimHistory as trimHistoryImpl,
  withHistories as withHistoriesImpl,
  restoreHistories as restoreHistoriesImpl,
  MAX_CHAT_HISTORY,
} from './controller-core';
import {
  openGachaModal as openGachaModalImpl,
  openSpotGachaModal as openSpotGachaModalImpl,
  openSpotShopModal as openSpotShopModalImpl,
  bindGachaButtons as bindGachaButtonsImpl,
  openEnhancementManager as openEnhancementManagerImpl,
  openUserThemeEditor as openUserThemeEditorImpl,
} from './controller-modals';
import {
  initSelectMode as initSelectModeImpl,
  renderInitSelect as renderInitSelectImpl,
  renderGlobalEnhancementSelect as renderGlobalEnhancementSelectImpl,
  bindDetailActions as bindDetailActionsImpl,
  bindGlobalEnhancementDetailActions as bindGlobalEnhancementDetailActionsImpl,
  bindSelectorCommonActions as bindSelectorCommonActionsImpl,
  showBackToGame as showBackToGameImpl,
} from './controller-panels';
import { bindEvents, routeToStoryContext } from './controller-events';
import { applyTheme as applyThemeImpl, clearInjectedThemeVars, createLegacyUIContext, createThemedUIContext, publishLegacyTheme, restoreThemeFloat as restoreThemeFloatImpl, selectorBaseBackgroundView, selectorBasePresentationView, syncRuntimeTheme as syncRuntimeThemeImpl, uiTheme } from './controller-theme';
import { bindSaveActions } from './controller-save';
import { bindTopBarActions } from './controller-actions-topbar';
import { bindContactsActions } from './controller-actions-contacts';
import { bindThemeActions } from './controller-actions-theme';
import { bindEntityPresentationActions } from './controller-actions-presentation';
import { bindStoryActions } from './controller-actions-story';
import { bindAreaTravelButton, bindInventoryActions,bindNextInventoryActions } from './controller-actions-inventory';
import { bindVariantTrainingActions } from './controller-actions-variant-training';
import { AreaMapController, AREA_MAP_REGION } from '../workspace/area-map-controller';
import { bindOperationActions, disposeOperationActions, type OperationFocusTarget } from './controller-actions-operation';
import { MapRelationInteraction, type MapLocationSelectionIntent } from '../workspace/map-relation-interaction';
import { mapLocationObjectKey } from '../cards/card-host';
import type { GameCommands } from '../../arona-clicker/contracts/index';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/index';
import { connectPackConfiguration } from '../../app/pack-configuration';
import type { OperationView } from '../../arona-clicker/contracts/operation/operation-view';
import { renderAreaNavItem, type SemanticColumnSpec } from '../columns';
import { getForegroundInteractionStatus, isReplayPresentationActive } from '../workspace/foreground-interaction';
import { renderChatContent, renderLogContent } from '../columns/chat-content';
import { renderConversationBody } from '../components/character/contacts';
import { renderSpotCard } from '../components/shared/production';
import { getSpotReveal } from '../components/tooltip/tooltip';
import { renderEnhancementCard, visibleEnhancementCardIds } from '../components/inventory/enhancements';
import { nextVisibleEnhancementIds } from '../components/world/next-area-enhancements';
import { renderShopWorkspace } from '../components/inventory/shop';
import { bindNextShopActions } from './controller-actions-shop';
import { bindNextGachaActions } from './controller-actions-gacha';
import { renderOperationWorkspace } from '../components/operation/operation-workspace';
import { renderMapWorkspace } from '../components/map/map-workspace';
import { renderMapEntryWorkspace } from '../components/map/map-entry-workspace';
import { patchMapDOM } from '../workspace/map-dom-updates';
import { FlowScroll } from '../flow/flow-scroll';
import { MapFlowModel, type MapFlowTextPort } from '../flow/map-flow-model';
import type { FlowEntry } from '../flow/flow-entry';
import type { MapRunWorkspaceView } from '../../arona-clicker/contracts/runtime/runtime';
import { createDefaultUIBehaviorRegistry, type UIBehaviorRegistry } from '../update/ui-behaviors';
import { createCodexShellState, type CodexShellState } from '../runtime-editor/codex/index';
import type { InspectorTab } from '../runtime-editor/codex-details/index';
import { UISurfaceRuntime, type UISurfaceToken } from '../update/ui-surface';
import { UIUpdateDispatcher, type UIUpdateSink } from '../update/ui-update-dispatcher';
import type { UIBehaviorId, UIElementTarget, UIUpdate, UIUpdateApplyResult, UIUpdateDropReason, UIUpdateMergeReason, UIUpdateRequest } from '../update/ui-update-types';
import {
  createDatapackWorkspaceState,
  selectDatapackPack as selectDatapackPackState,
} from '../workspace/datapack-workspace-state';
import { flushRuntimeEditorDraft, openRuntimeEditingPack, prepareRuntimeEditorRecovery, runtimeEditorRecoveryItems } from '../runtime-editor/actions';
import { withSurfaceStyles } from '../utilities/surface-styles';
import type { SurfaceStyleLoader } from '../utilities/surface-styles';
import { restoreRuntimeEditorDraft } from '../runtime-editor/debug';
import { RuntimeEditorDraftPersistence } from '../runtime-editor/persistence';
import { StoryEditorController, STORY_EDITOR_REGION } from '../story-editor/controller';
import { settingsPane, settingsTool, settingDocumentSeed } from '../workspace/entity-settings';
import { documentFields, documentSeed, duplicateEntitySeed, entityRows, type EntityDraft } from '../workspace/entity-document';
import { entityRoute } from '../workspace/entity-routes';
import { authorMarkdownTool } from '../workspace/author-markdown-workbench';
import { entityExplorers, entityTool, entityPane } from '../workspace/entity-workbench';
import { createEditorWorkbenchChrome, EditorWorkbench, editorExplorerTypes, type EditorExplorerType, type EditorWorkbenchPlacement, type WorkbenchPreparation, type EditorWorkbenchProjection } from '../workspace/editor-workbench';
import {
  backWorkspaceNavigation,
  createWorkspaceNavigation,
  enterWorkspaceNavigation,
  normalizeWorkspaceRoute,
  replaceWorkspaceNavigation,
  routeFromLegacyState,
  sameWorkspaceRoute,
  type WorkspaceRouteRef,
  type WorkspaceLocation,
  type WorkspaceRoute,
  type WorkspaceServicePage,
} from '../workspace/workspace-router';

/** A trusted pointer intent only survives until its actual target commits.
 * It may cross the controller's batched refresh; it never drives a command. */
type NextMotionIntent={x:number;y:number;expiresAt:number;kind:'travel'|'scene'|'appearance';
  areaId?:string;mode?:'chat'|'area'|'contacts';focusId?:string;selectedVariantId?:string};
type NextSystemPage=Exclude<WorkspaceServicePage,'inventory'>;
interface NextSystemSource {
  owner:string;
  location:WorkspaceLocation;
  navigation:PanelState['workspaceNavigation'];
  workspace:PanelState['workspace'];
  areaMap:PanelState['areaMapSession'];
  selector?:{kind:import('../presentation/selector-theme').SelectorNodeKind;preview:string|null};
  scrolls:Map<string,number>;
}
interface NextGamePageScope {
  readonly cache:ConsumerThemeCache;
  readonly ownerKey:string;
  readonly scrolls:Map<string,number>;
  scene?:NextPlayScene;
  visual?:NextAreaVisualRuntime;
  motion?:NextPlayMotion;
  sceneMotion?:boolean;
  nativeScenePending?:boolean;
  nativeChatDirty?:boolean;
  nativeAppearancePending?:boolean;
  visualInitialized?:boolean;
  origin?:NextMotionIntent;
  portalOwner?:NextVisualColorOwner;
  portalOpener?:HTMLElement;
  recipe?:Recipe;
  palette?:readonly Slot[];
  root?:HTMLElement;
  portal?:HTMLElement;
  disposeHud?:()=>void;
  disposeAreaActions?:()=>void;
}
class NextGamePagePreparationError extends Error {
  constructor(cause:unknown){super('新页面无法打开：'+String(cause));}
}
const SHOP_REGION_HOST_IDS = [
  'leftPanel.shop.feed',
  'centerPanel.shop.catalog',
  'rightPanel.shop.settlement',
] as const;
const OPERATION_WORKSPACE_REGION_HOST_ID = 'workspace.operation';
const MAP_ENTRY_WORKSPACE_REGION_HOST_ID = 'workspace.map-entry';
const MAP_WORKSPACE_REGION_HOST_ID = 'workspace.map';
const MAP_ENCOUNTER_REGION_HOST_ID = 'workspace.map.encounter';

function restoreMapEncounterFocus(region: HTMLElement, focusKey: string | undefined): void {
  const focusTarget = focusKey
    ? [...region.querySelectorAll<HTMLElement>('[data-map-focus-key]')]
      .find(element => element.dataset.mapFocusKey === focusKey
        && !(element instanceof HTMLButtonElement && element.disabled))
    : null;
  const target = focusTarget
    ?? region.querySelector<HTMLElement>('[data-map-focus-heading]')
    ?? [...region.querySelectorAll<HTMLButtonElement>('button[data-map-focus-key]:not(:disabled)')][0]
    ?? null;
  target?.focus({ preventScroll: true });
}

function elementMatchesMarkup(current: HTMLElement, html: string): boolean {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const next = template.content.firstElementChild;
  if (!next) return false;
  const currentComparable = current.cloneNode(true) as HTMLElement;
  const nextComparable = next.cloneNode(true) as HTMLElement;
  for (const node of [currentComparable, nextComparable]) {
    node.querySelectorAll<HTMLElement>('[data-theme-hover-text-mode]').forEach(element => {
      element.removeAttribute('data-theme-hover-text-mode');
    });
  }
  return currentComparable.isEqualNode(nextComparable);
}

function operationMorphKey(node: Node): string | null {
  if (!(node instanceof HTMLElement)) return null;
  if (node.hasAttribute('data-operation-timeline')) return 'operation-timeline';
  if (node.hasAttribute('data-operation-timeline-sequence')) return `timeline:${node.dataset.operationTimelineSequence}`;
  if (node.classList.contains('operation-opening-message')) return 'operation-opening-message';
  if (node.hasAttribute('data-operation-location')) return 'operation-progress';
  if (node.hasAttribute('data-operation-scene-actions')) return 'operation-scene-actions';
  if (node.hasAttribute('data-operation-pending-batch')) return 'operation-pending-batch';
  if (node.hasAttribute('data-operation-routes')) return 'operation-routes';
  if (node.hasAttribute('data-operation-outcome')) return 'operation-outcome';
  if (node.hasAttribute('data-operation-map-popup')) return 'operation-map-popup';
  if (node.hasAttribute('data-operation-student')) return `student:${node.dataset.operationStudent}`;
  if (node.hasAttribute('data-operation-scene-card')) {
    if (node.hasAttribute('data-operation-choice-group-card')) {
      const sceneActionId = node.querySelector<HTMLElement>('[data-scene-action-id]')?.dataset.sceneActionId;
      return `scene-choice-group-card:${sceneActionId ?? ''}`;
    }
    return `scene-card:${node.hasAttribute('data-global-scene-card') ? 'global' : node.dataset.actorId}`;
  }
  if (node.hasAttribute('data-operation-scene-option-card')) {
    const owner = node.closest<HTMLElement>('[data-operation-scene-card]');
    return `scene-option:${owner?.hasAttribute('data-global-scene-card') ? 'global' : owner?.dataset.actorId}:${node.dataset.sceneActionId}`;
  }
  if (node.hasAttribute('data-operation-scene-choice')) return `scene-choice:${node.dataset.actorId}:${node.dataset.sceneActionId}`;
  if (node.hasAttribute('data-operation-scene-performer')) return `scene-performer:${node.dataset.actorId}`;
  if (node.hasAttribute('data-operation-card-toggle')) return `scene-card-toggle:${node.closest<HTMLElement>('[data-operation-player-card]')?.dataset.operationPlayerCard}`;
  if (node.hasAttribute('data-operation-card-actor')) return `scene-card-actor:${node.closest<HTMLElement>('[data-operation-player-card]')?.dataset.operationPlayerCard}:${node.dataset.actorId}`;
  if (node.hasAttribute('data-operation-player-card')) return `player-card:${node.dataset.operationPlayerCard}`;
  if (node.hasAttribute('data-operation-action-option')) return `action-option:${node.dataset.actorId}:${node.dataset.actionId}`;
  if (node.hasAttribute('data-operation-route-history-item')) {
    const peers = [...(node.parentElement?.querySelectorAll<HTMLElement>('[data-operation-route-history-item]') ?? [])];
    return `route-history:${peers.indexOf(node)}`;
  }
  if (node.hasAttribute('data-operation-entry-cost-item')) {
    const peers = [...(node.parentElement?.querySelectorAll<HTMLElement>('[data-operation-entry-cost-item]') ?? [])];
    return `entry-cost:${peers.indexOf(node)}`;
  }
  if (node.hasAttribute('data-operation-route-card')) return `route-card:${node.dataset.operationRouteCard}`;
  if (node.hasAttribute('data-operation-player-hand')) return 'player-hand';
  if (node.hasAttribute('data-operation-action-list')) return `action-list:${node.dataset.operationActionList}`;
  if (node.hasAttribute('data-operation-action')) return `action:${node.dataset.actorId}:${node.dataset.actionId}`;
  if (node.hasAttribute('data-operation-clear')) return `clear:${node.dataset.actorId}`;
  if (node.hasAttribute('data-operation-intent')) return `intent:${node.dataset.operationIntent}`;
  if (node.hasAttribute('data-operation-prepared-plan')) return `prepared-plan:${node.dataset.operationPreparedPlan}`;
  if (node.hasAttribute('data-operation-resolution')) return `resolution:${node.dataset.operationResolution}`;
  if (node.hasAttribute('data-operation-commit')) return 'commit';
  if (node.hasAttribute('data-operation-commit-dock')) return 'commit-dock';
  if (node.hasAttribute('data-operation-back')) return 'back';
  if (node.hasAttribute('data-operation-command-notice')) return 'command-notice';
  if (node.hasAttribute('data-operation-log-empty')) return 'log-empty';
  return null;
}

function operationMorphCompatible(current: Node, next: Node): boolean {
  if (current.nodeType !== next.nodeType) return false;
  if (current instanceof Element && next instanceof Element) return current.tagName === next.tagName;
  return current.nodeType === Node.TEXT_NODE || current.nodeType === Node.COMMENT_NODE;
}

function morphOperationNode(current: Node, next: Node): void {
  if (current.nodeType === Node.TEXT_NODE) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  // Operation map edges are SVG Elements; morph their attributes/children too,
  // otherwise the map's node labels update while route availability stays stale.
  if (!(current instanceof Element) || !(next instanceof Element)) return;
  for (const attribute of [...current.attributes]) {
    if (!next.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
  }
  for (const attribute of [...next.attributes]) {
    if (current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value);
  }
  const originalChildren = [...current.childNodes];
  const used = new Set<Node>();
  let insertionPoint = current.firstChild;
  [...next.childNodes].forEach((nextChild, index) => {
    const key = operationMorphKey(nextChild);
    const keyed = key ? originalChildren.find(child => !used.has(child) && operationMorphKey(child) === key) : undefined;
    const positional = originalChildren[index];
    const candidate = keyed ?? (positional && !used.has(positional) && operationMorphCompatible(positional, nextChild) ? positional : undefined);
    if (candidate && operationMorphCompatible(candidate, nextChild)) {
      morphOperationNode(candidate, nextChild);
      used.add(candidate);
      if (candidate !== insertionPoint) current.insertBefore(candidate, insertionPoint);
      insertionPoint = candidate.nextSibling;
    } else {
      const clone = nextChild.cloneNode(true);
      current.insertBefore(clone, insertionPoint);
      used.add(clone);
      insertionPoint = clone.nextSibling;
    }
  });
  for (const child of originalChildren) {
    if (!used.has(child) && child.parentNode === current) current.removeChild(child);
  }
}

export interface UIRefreshStats {
  fullRenders: number;
  panelRefreshes: number;
  lightRefreshes: number;
  themeApplications: number;
  workspaceRenders: number;
  regionRefreshes: number;
  elementRefreshes: number;
  elementMisses: number;
  behaviorPatches: number;
  behaviorMisses: number;
  droppedUpdates: number;
}

export interface UIRefreshObservation {
  scope: 'behavior' | 'element' | 'region' | 'workspace' | 'app';
  reason: string;
  surfaceKey: string;
  generation: number;
  outcome: UIUpdateApplyResult | 'dropped' | 'merged';
  fallbackReason?: string;
}

function releaseUiResources(releases: ReadonlyArray<() => void>): void {
  for (const release of releases) {
    try { release(); } catch (error) { console.error('界面资源释放失败', error); }
  }
}

export class UIController {
  /** UI 写操作的能力边界；迁移期由 AronaClickerRuntime 直接实现。 */
  readonly commands: GameCommands;
  readonly areaMaps = new AreaMapController(this);
  /** 每个聊天沙盒（含一般聊天）持久化的历史条数上限。 */
  static readonly MAX_CHAT_HISTORY = MAX_CHAT_HISTORY;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;
  /** @internal 供 controller-core 读取。 */
  started = false;
  private offlineFeedback?: { key: string; dismiss: () => void };

  syncOfflineFeedback(): void {
    const owned = this.game.getCurrentOfflineActivation?.();
    const key = owned ? JSON.stringify([owned.owner.progressId, owned.owner.worldProgressId,
      owned.activation.kind === 'settled' ? owned.activation.receipt.operationId : owned.activation.reason]) : '';
    if (this.offlineFeedback?.key === key) return;
    this.offlineFeedback?.dismiss();
    this.offlineFeedback = undefined;
    const notice = owned && offlineFeedbackToast(createUIContext(this.game), owned.activation);
    if (notice) this.offlineFeedback = { key, dismiss: this.toast.showScoped(notice.html, notice.level) };
  }
  /** 奖励通知延迟入流时长（毫秒）：Story 末尾留一拍，避免奖励信息贴着最后一页弹出。 */
  static readonly REWARD_REVEAL_DELAY_MS = 800;
  /** @internal 供 controller-core / controller-panels 读写。 */
  panelState: PanelState = {
    service: 'game',
    leftTab: 'area',
    centerTab: 'chat',
    rightTab: 'spot',
    chatEntries: [],
    chatTexts: [],
    selectedVariantId: null,
    conversationVariantId: null,
    studentChats: {},
    studentChatTexts: {},
    storyNavPath: [],
    storyGate: null,
    openingBanner: null,
    workspaceNavigation: createWorkspaceNavigation(),
  };
  /** @internal 调试入口是否已打开某条编辑态包记录；与 Workspace 显隐状态分离。 */
  /** 弹窗母版实例（body 级，独立于 #app 重建）。 */
  readonly modal = new ModalManager();
  /** 全局 Toast 通知（body 级，独立于 #app 重建）。 */
  readonly toast = new ToastService();
  /** @internal 上次的揭示状态指纹：揭示条件变化时才重建 UI。 */
  revealFingerprint = '';
  /** @internal 揭示评估节流（避免 tick 高频事件反复重算）。 */
  lastRevealCheck = 0;
  /** 悬浮详情弹层（body 级，事件委托一次绑定）。 */
  readonly popovers: PopoverManager;
  /** @internal 待落账的奖励通知（storyRewarded 排队，延迟入流见 scheduleRewardChats）。 */
  pendingRewardChats: (string | { text: string; owner: string | null })[] = [];
  /** @internal 待落账的进入 Area 通知（render 时先于剧情内容入流）。 */
  pendingTravelChats: (string | { text: string; owner: string | null; timestamp?: number; afterStoryOutput?: ChatEntry['afterStoryOutput'] })[] = [];
  /** @internal 待落账通知存在时，避免连续 Tick 重复触发 full render。 */
  notificationFallbackRendered = false;
  /** @internal 奖励通知延迟入流计时器（Story 末尾留一拍）。 */
  rewardTimer: ReturnType<typeof setTimeout> | null = null;
  private mounted = false;
  private destroyed = false;
  private readonly lifetime = new AbortController();
  private readonly bootstrapCleanups: Array<() => void> = [];
  private lastEditorExplorerPackRevision?: number;
  /** @internal Runtime Editor 批量提交期间暂缓揭示驱动的 UI 刷新。 */
  private contentRefreshBatchDepth = 0;
  private refreshStats: UIRefreshStats = {
    fullRenders: 0,
    panelRefreshes: 0,
    lightRefreshes: 0,
    themeApplications: 0,
    workspaceRenders: 0,
    regionRefreshes: 0,
    elementRefreshes: 0,
    elementMisses: 0,
    behaviorPatches: 0,
    behaviorMisses: 0,
    droppedUpdates: 0,
  };
  private readonly refreshObservations: UIRefreshObservation[] = [];
  private pendingOperationRefresh: {
    view: OperationView | null;
    focus: OperationFocusTarget | null;
    notice: string | null;
  } | null = null;
  private pendingMapRefreshRunId: string | null = null;
  private operationFocusAfterRender: 'commit' | { eventId: string | null } | null = null;
  private lastLogEntryId = -1;
  /** @internal 主题浮窗：跨 render 全量重建 #app 保留其开关键与位置（供 controller-theme / controller-actions-topbar 读写）。 */
  themeFloatOpen = false;
  /** @internal 主题浮窗位置（同上）。 */
  themeFloatPos: { x: number; y: number } | null = null;
  /** 星图切入功能页时沿用当时的完整主题投影；离开功能页后清除。 */
  serviceThemeOverride: ReturnType<SelectorPage['currentTheme']> = undefined;
  /** @internal Runtime Editor body-level floating workspace visibility. */
  runtimeEditorPanelOpen = false;
  /** @internal Runtime Editor mini launcher visibility. */
  runtimeEditorLauncherOpen = false;
  /** @internal Runtime Editor mini launcher position; null uses the CSS safe default. */
  runtimeEditorLauncherPos: { x: number; y: number } | null = null;
  /** @internal 当前通用 Editor Workspace 页面，不等同于编辑态是否存在。 */
  runtimeEditorSurface: 'mod' | 'browser' | 'codex' | 'definition' | 'spot' = 'mod';
  /** Runtime 图鉴交互状态；仅属于 UI，不进入 Runtime、PlayerState 或编辑态 Draft。 */
  runtimeEditorCodexState: CodexShellState = createCodexShellState();
  runtimeEditorCodexInspectorTab: InspectorTab = 'overview';
  /** @internal 调试入口是否已把目标编辑态包内容 hydrate 到编辑器。 */
  /** @internal 当前编辑态是否来自本地恢复；恢复态不能被调试 Runtime hydrate 覆盖。 */
  runtimeEditorDraftRestored = false;
  /** 用户明确关闭编辑态后，调试开关也不得在下一次 render 立即重建它。 */
  /** Runtime Editor 编辑态的独立长效保存，不进入玩家 SaveData。 */
  readonly runtimeEditorPersistence = new RuntimeEditorDraftPersistence(undefined, message => {
    const editor = this.panelState.runtimeDatapackEditor;
    if (editor) editor.notice = message;
  }, editor => !editor.packRecordId || !this.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId),
  () => !this.legacyAuthoringRetired);
  /** Workbench owns the shared Manager and the one external editor-session lifecycle. */
  readonly workbench: EditorWorkbench = new EditorWorkbench([settingsTool(() => this), createAuthorMaintenanceTool(() => this), {
    ...entityTool(() => this),
    open: request => this.openEntityResource(request),
    duplicate: () => this.duplicateEntityDocument(),
    locate: instance => {
      if (!instance.resourceKey || !('tool' in instance.state)) return;
      const { identity } = instance.state.tool as EntityDraft;
      const route = entityRoute(identity.table);
      return route && { type: route.section, resourceKey: instance.resourceKey, sourceKey: 'pack:' + identity.record };
    },
  }, { ...createPackManagementTool(() => this.panelState.datapackWorkspace,
    selection => (root, signal) => {
      const bind = () => bindDatapackActions(this, root, { selection, signal });
      bind();
      return { afterContentUpdate: bind, dispose: () => {} };
    }), restore: target => target.view === 'record'
      ? packManagementRecordSeed(target.id, findPackManagementRecord(this.packManagementEntries(), target.id)) : undefined,
  }],
    [...editorExplorerTypes.map(type => ({ ...type, provider: (ctx: UIContext) => this.explorerBindings(this.explorerProviders[type.id](ctx), type.id, ctx) })),
      ...entityExplorers(() => this, seed => this.openWorkbenchToolRecord(seed)).map(type => ({
        ...type, provider: (ctx: UIContext) => this.withExplorerSources(type.id, ctx, type.provider(ctx)),
       }))], () => this.authoringProjectIndex(), controlsOnly => {
      if (!controlsOnly) { this.refreshWorkbenchFileView(); return; }
      const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
      if (shell) this.workbench.reflectFileVersionView(shell);
    },
    () => this.workbenchContentRuntime?.getAuthorContentSession?.());
  private readonly datapackExplorer = new DatapackExplorer();
  private readonly worldProjectCache = new Map<string, {
    copy: PackWorkingCopy; generation?: number; project?: ProjectRead; unsubscribe?: () => void;
    task?: Promise<void>; error?: string; retry?: () => void;
  }>();
  private readonly requestedWorldAuthorViews = new Map<string, { revision?: number; task?: Promise<void>; error?: string }>();
  private authoringProjectIndexCache?: {
    generation?: number;
    inputs: {recordId:string; revision:number; label:string; project:ProjectRead}[];
    index: AuthoringProjectIndex;
  };
  get browseInstances() { return this.workbench.browseInstances; }
  readonly storyEditor = new StoryEditorController(this);
  private readonly runtimeEditorPageHideHandler = (): void => {
    flushRuntimeEditorDraft(this);
    this.storyEditor.save(false, false);
    this.flushWorkingFiles();
  };
  private readonly runtimeEditorBeforeUnloadHandler = (): void => this.runtimeEditorPageHideHandler();
  private readonly runtimeEditorVisibilityHandler = (): void => {
    if (document.visibilityState === 'hidden') {
      flushRuntimeEditorDraft(this);
      this.flushWorkingFiles();
    }
  };

  private flushWorkingFiles(): void {
    const copies = this.workbenchContentRuntime?.workingCopies;
    if (copies?.hasUnsavedWork) void copies.freeze().catch(error => console.error('工作文件保存失败', error));
  }
  private readonly onDebugShortcut = (event: KeyboardEvent): void => {
    if (event.ctrlKey && event.shiftKey && event.key === 'D') {
      event.preventDefault();
      this.commands.dumpEnhancementDebug();
      this.toast.show('Enhancement 条件诊断已写入日志', 'info');
      this.render();
    }
  };

  // --- 疏散出去的领域模块 ---
  /** 聊天流（ID 计数 / 剧情指纹 / 路由 / 同步）。 */
  readonly chat = new ChatStream();
  /** 聊天流 / 面板滚动状态。 */
  readonly scroll = new ScrollManager();
  readonly columns = new WorkspaceColumns({
    beforeReplace: root => this.popovers.dismissBeforeRootMutation(root),
    afterReplace: root => this.bindColumnActions(root),
  });
  private readonly columnFrames = new Map<string, WorkspaceFrameSpec>();
  /** Map 工作区的 UI 临时信息流：按 Run 隔离，离开 / 读档 / 销毁时清理。 */
  private mapFlow: { readonly runId: string; readonly model: MapFlowModel } | null = null;
  /** Map 中部信息流的共享滚动状态（按真实宿主锚点恢复阅读位置）。 */
  private readonly mapFeedScroll = new FlowScroll();
  private readonly mapRelations: MapRelationInteraction;
  /** 选择页节点图交互（Init / GlobalEnhancement 同画布、右侧工作台）。 */
  readonly selectorPage: SelectorPage;
  /** 数据包导入 / 日志导出。 */
  readonly io: ImportExportService;
  /** 当前逻辑 Surface 的稳定身份与挂载代数。 */
  readonly surfaceRuntime: UISurfaceRuntime;
  /** DOM 行为补丁注册表；只负责已挂载节点的最小更新。 */
  readonly uiBehaviors: UIBehaviorRegistry;
  /** UI 更新请求的去重、优先级与过期丢弃边界。 */
  readonly updates: UIUpdateDispatcher;

  readonly packConfiguration: PackConfigurationSession;
  private readonly disconnectLocalPackConfiguration?: () => void;

  readonly authorMarkdownRegistration: ReturnType<UIController['installAuthorMarkdown']>;
  readonly game: RuntimeUiReadModel;
  readonly host: ReturnType<typeof createRuntimeUiHost>;

  constructor(
    source: RuntimeUiReadSource & GameCommandSource & RuntimeUiHostSource,
    /** @internal 供 controller-core / controller-modals / controller-panels 使用。 */
    readonly root: HTMLElement,
    readonly loadSurfaceStyles?: SurfaceStyleLoader,
    packConfiguration?: PackConfigurationSession,
  ) {
    const game = this.game = createRuntimeUiReadModel(source);
    this.host = createRuntimeUiHost(source);
    this.packConfiguration = packConfiguration ?? new PackConfigurationSession();
    this.commands = createGameCommands(source);
    // Capture the visible source once. Navigation and game commands keep their
    // synchronous contract; only the resulting screen projection is deferred.
    root.addEventListener('click', event=>{
      if(!event.isTrusted)return;
      this.nextScreenOrigin=undefined;
      const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-wave-navigation]'):null;
      const source=button?.closest<HTMLElement>('[data-next-page-root],[data-next-selector-page]');
      if(!button||!source||!root.contains(source)||button.disabled||button.getAttribute('aria-disabled')==='true'||event.detail===0)return;
      const origin={x:event.clientX,y:event.clientY,source};
      this.nextScreenOrigin=origin;
      root.ownerDocument.defaultView?.setTimeout(()=>{if(this.nextScreenOrigin===origin)this.nextScreenOrigin=undefined;},0);
    },{capture:true,signal:this.lifetime.signal});
    registerWorkbenchDocuments(this, {
      openStoryResource: (...args) => this.openStoryResource(...args),
      openDirectoryResource: (...args) => this.openDirectoryResource(...args),
      openRecoveryResource: (...args) => this.openRecoveryResource(...args),
      openWorldResourceRequest: (...args) => this.openWorldResourceRequest(...args),
      worldResourceSeed: (...args) => this.worldResourceSeed(...args),
      projectWorldDocument: (...args) => this.projectWorldDocument(...args),
      activeWorldTarget: (...args) => this.activeWorldTarget(...args),
      duplicateWorldResource: (...args) => this.duplicateWorldResource(...args),
    });
    this.authorMarkdownRegistration = this.installAuthorMarkdown();
    this.mapRelations = new MapRelationInteraction({
      root,
      query: runId => {
        const route = this.panelState.workspaceNavigation?.current;
        if (this.panelState.workspace || this.panelState.service !== 'game' || route?.kind !== 'map' || route.runId !== runId) return [];
        const view = game.mapRun.getWorkspaceView(runId);
        return view?.kind === 'active' ? view.relations : [];
      },
      previewReplacement: (relation, actionId) =>
        game.mapRun.previewReplacement(relation.scope.runId, relation.source.id, actionId, relation.draft),
      sendIntent: ({ relation, target }) => {
        const { runId } = relation.scope;
        if (relation.source.kind === 'preparedAction') {
          if (target.kind === 'card') this.commands.setMapPreparedCardTarget(runId, relation.source.id, target, relation.draft);
          else if (target.kind === 'enemy') this.commands.setMapPreparedEnemyTarget(runId, relation.source.id, target.id, relation.draft);
          else this.commands.setMapPreparedTarget(runId, relation.source.id, target.id, relation.draft);
        } else if ((relation.source.kind === 'ability' || relation.source.kind === 'item') && target.kind !== 'card') {
          const selected = target.kind === 'enemy' ? { kind: 'enemy' as const, enemyId: target.id } : { kind: 'partyCharacter' as const, characterId: target.id };
          if (relation.source.kind === 'ability') this.commands.setMapAbilityDraft(runId, relation.source.actionId, selected, relation.draft);
          else this.commands.setMapItemDraft(runId, relation.source.id, selected, relation.draft);
        } else return;
        this.requestMapWorkspaceRefresh(runId);
      },
      commitLocation: intent => this.commitMapLocationFromFlow(intent),
    });
    this.surfaceRuntime = new UISurfaceRuntime(this.panelState);
    this.uiBehaviors = createDefaultUIBehaviorRegistry();
    const updateSink: UIUpdateSink = {
      getCurrentSurfaceToken: () => this.getCurrentSurfaceToken(),
      isSurfaceCurrent: (token, requireMounted) => this.isSurfaceCurrent(token, requireMounted),
      isColumnCurrent: token => this.columns.isCurrent(token) && this.columns.node(token.instanceId)?.isConnected === true,
      apply: update => this.applyUIUpdate(update),
      onDrop: (update, reason) => this.onDroppedUIUpdate(update, reason),
      onMerge: (update, reason: UIUpdateMergeReason) => this.recordUIUpdate(update, 'merged', reason),
    };
    this.updates = new UIUpdateDispatcher(updateSink);
    // 未读计数（对话空间语义）：通讯录角色行气泡 = 该学生就绪队列条数（尾巴 + 台阶）
    this.panelState.getUnread = (variantId: string) =>
      this.game.rosterSystem.isOwned(this.game.state, variantId)
        ? this.game.story.readyStepCount(variantId)
        : 0;
    // 页级打字提示到期只更新聊天面板；其它面板无需随门控计时器重建
    this.chat.onChange = () => this.refreshChatPanel();
    // 绑定到 document.body：弹窗（app-modal）挂在 body 级，图鉴条目的悬停详情也要生效
    this.popovers = new PopoverManager(document.body, this.game, target => this.root.contains(target) || this.modal.owns(target));
    this.selectorPage = new SelectorPage({
      game: this.game,
      root: this.root,
      popovers: this.popovers,
      selectorContext: () => this.root.querySelector('[data-next-selector-page]') ? this.nextSelectorContext(this.selectorPage.currentKind,this.selectorPage.selectedNode?.entityId??this.selectorPage.selectedInitId??undefined,!!this.selectorPage.previewedInitId) : this.nextTheme ? this.themeSession.selectorContext({includeResumedArea:Boolean(this.game.state.activeInit)}) : createUIContext(
        this.game,
        selectorBaseBackgroundView(this),
        selectorBasePresentationView(this),
        { includeResumedArea: Boolean(this.game.state.activeInit) },
      ),
      nextSelectorContext: (kind,id,overview)=>this.nextSelectorContext(kind,id,overview),
      projectNextNavigation: project=>this.projectNextNavigation(project),
      returnToGame: ()=>this.render(),
      applyIndependentTheme: () => { if(!this.nextTheme)return false;this.themeSession.refresh();return true; },
      publishLegacyTheme: theme => publishLegacyTheme(this, theme),
      initSelectMode: () => initSelectModeImpl(this),
      showBackToGame: () => showBackToGameImpl(this),
      bindDetailActions: () => bindDetailActionsImpl(this),
      bindGlobalEnhancementDetailActions: () => bindGlobalEnhancementDetailActionsImpl(this),
      bindSelectorCommonActions: () => bindSelectorCommonActionsImpl(this),
    });
    this.io = new ImportExportService({
      game: this.game,
      files: this.host.files,
      record: this.commands.recordUiDiagnostic,
      modal: this.modal,
      toast: this.toast,
      resetSessionPanel: () => resetSessionPanelImpl(this),
      setStarted: () => { this.started = true; },
      onPackImported: packId => this.selectDatapackPack(packId),
      render: () => this.render(),
    });
    try {
      restoreRuntimeEditorDraft(this);
      if (!packConfiguration) this.disconnectLocalPackConfiguration = connectPackConfiguration(this.packConfiguration, this.host.packs);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  private unbindEvents?: () => void;

  /** 统一持有事件订阅，包括不使用 mount() 的开发／测试会话。 */
  bindEvents(): void {
    if (!this.destroyed) this.unbindEvents ??= bindEvents(this);
  }

  /** Resources acquired by the app bootstrap for this controller, not the borrowed Runtime. */
  ownBootstrapCleanup(release: () => void): void {
    if (this.destroyed) release();
    else this.bootstrapCleanups.push(release);
  }

  mount(): void {
    if (this.destroyed || this.mounted) return;
    this.mounted = true;
    const signal = this.lifetime.signal;
    try {
      this.bindEvents();
      window.addEventListener('pagehide', this.runtimeEditorPageHideHandler, { signal });
      window.addEventListener('beforeunload', this.runtimeEditorBeforeUnloadHandler, { signal });
      document.addEventListener('visibilitychange', this.runtimeEditorVisibilityHandler, { signal });
      this.root.addEventListener('keydown', this.onDebugShortcut, { signal });
      // The app bootstrap already chose and restored the authoritative slot once.
      this.started = Boolean(this.game.state.activeInit);
      if (this.started) this.render();
      else renderInitSelectImpl(this);
      if (!this.destroyed) this.refreshTimer = setInterval(() => {
        if (!signal.aborted && this.started && !this.packInteractionBlocked()) refreshLightImpl(this);
      }, 1000);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.screenMotion?.dispose();this.screenMotion=undefined;this.nextScreenOrigin=undefined;
    this.retireNextGamePage();
    this.nextPlayResume=undefined;
    this.themeTool.close();
    this.themeSession.dispose();
    this.workbench.invalidateIntent();
    this.updates.dispose();
    this.lifetime.abort();
    if (this.refreshTimer !== null) clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    if (this.rewardTimer !== null) clearTimeout(this.rewardTimer);
    this.rewardTimer = null;
    this.chat.onChange = null;
    releaseUiResources([
      ...this.bootstrapCleanups.splice(0).reverse(),
      () => this.unbindEvents?.(),
      () => this.disconnectLocalPackConfiguration?.(),
      () => this.storyEditor.dispose(),
      () => this.endEditorSession(),
      ...this.browseInstances.snapshot().instances.map(instance => () => this.workbench.disposeInstance(instance)),
      () => this.releaseWorkbenchAuthoring(),
      () => this.releaseWorkbenchSources(), // also covers reads outside editor routes
      () => this.selectorPage.dispose(),
      () => this.popovers.dispose(),
      () => this.modal.dispose(),
      () => this.toast.dispose(),
      () => this.columns.dispose(),
      () => this.chat.reset(),
      () => this.scroll.reset(),
      () => this.areaMaps.destroy(),
      () => this.mapRelations.dispose(),
      () => disposeOperationActions(this),
      () => this.disposeMapFlow(),
      () => flushRuntimeEditorDraft(this),
      () => this.runtimeEditorPersistence.dispose(),
      () => this.root.replaceChildren(),
    ]);
    this.unbindEvents = undefined;
    this.workbenchFocus.clear();
    this.workbenchScroll.clear();
    this.columnFrames.clear();
  }

  /**
   * 奖励通知延迟入流（Story 末尾留一拍）：排队后等一小拍统一落账并重渲染。
   * 落账前校验活跃流演出已彻底结束（游标清空）——完结瞬间被推送的尾巴等内容
   * 仍在播放时顺延重试，避免奖励行插在后续剧情内容中间。
   */
  private scheduleRewardChats(): void {
    if (this.destroyed || this.pendingRewardChats.length === 0 || this.rewardTimer !== null) return;
    this.rewardTimer = setTimeout(() => {
      this.rewardTimer = null;
      const waiting: typeof this.pendingRewardChats = [];
      for (const notice of this.pendingRewardChats) {
        const owner = typeof notice === 'string' ? this.panelState.conversationVariantId : notice.owner;
        const playing = owner ? this.game.getStoryView(owner) : this.game.getView().currentStory;
        if (playing) waiting.push(notice);
        else this.deliverOwnedNotice(notice);
      }
      this.pendingRewardChats = waiting;
      this.scheduleRewardChats();
      this.refreshChatPanel();
    }, UIController.REWARD_REVEAL_DELAY_MS);
  }

  /** 立即落账待入流奖励（存档前调用防丢；计时中途调用先撤计时器）。 */
  private flushRewardChatsNow(): void {
    if (this.rewardTimer !== null) {
      clearTimeout(this.rewardTimer);
      this.rewardTimer = null;
    }
    for (const notice of this.pendingRewardChats) this.deliverOwnedNotice(notice);
    this.pendingRewardChats = [];
  }

  private deliverOwnedNotice(notice: string | { text: string; owner: string | null; timestamp?: number; afterStoryOutput?: ChatEntry['afterStoryOutput'] }): void {
    this.chat.pushToOwner(this.panelState, typeof notice === 'string' ? undefined : notice.owner,
      { kind: 'reward', text: typeof notice === 'string' ? notice : notice.text,
        ...(typeof notice !== 'string' && notice.timestamp !== undefined ? { timestamp: notice.timestamp } : {}),
        ...(typeof notice !== 'string' && notice.afterStoryOutput ? { afterStoryOutput: notice.afterStoryOutput } : {}) });
  }

  /**
   * Story 即将开始时的奖励交接：不能让新演出把上一场奖励继续挡在延迟队列里。
   * 调用方随后会刷新聊天面板，因此这里只负责撤销计时器并把奖励按顺序入流。
   */
  deliverPendingRewardsBeforeStory(): void {
    if (this.pendingRewardChats.length === 0) return;
    this.flushRewardChatsNow();
  }

  /** 揭示状态指纹：计算全部实体的当前揭示级别（委托 controller-core）。 */
  computeRevealFingerprint(): string {
    return computeRevealFingerprint(this);
  }

  /** EventBus 事件驱动的揭示刷新（委托 controller-core）。 */
  refreshRevealIfChanged(): void {
    refreshRevealIfChangedImpl(this);
  }

  /** 轻量刷新：每 Tick 只更新资源数字节点，不重建 #app DOM（委托 controller-core）。 */
  refreshLight(): void {
    this.requestAchievementRefresh(true);
    this.refreshStats.lightRefreshes += 1;
    this.publishRefreshStats();
    refreshLightImpl(this);
  }

  /** 当前逻辑 Surface 的 token；读取前同步一次路由状态，避免状态已切换但尚未 render。 */
  getCurrentSurfaceToken(): UISurfaceToken {
    this.surfaceRuntime.sync(this.panelState);
    return this.surfaceRuntime.current();
  }

  /** 星图替换根 DOM 后、绑定 CTA 前登记新挂载世代。 */
  markSelectorMounted(): void {
    this.surfaceRuntime.sync(this.panelState);
    this.surfaceRuntime.markMounted();
  }

  /** 局部补丁必须命中挂载；结构更新可为当前逻辑页面建立新挂载。 */
  isSurfaceCurrent(token: UISurfaceToken, requireMounted = true): boolean {
    this.surfaceRuntime.sync(this.panelState);
    return !this.destroyed && this.surfaceRuntime.isCurrent(token, requireMounted);
  }

  /** 请求一次行为/区域/结构更新；同一事件循环内会自动合并。 */
  requestUIUpdate(request: UIUpdateRequest): void {
    this.updates.request(request);
  }

  /** These observation consumers project settled data without an independent DOM write path. */
  refreshObservedRegion(region: 'chat-playback' | 'area-navigation', token?: UISurfaceToken): void {
    this.updates.applyNow({ type: 'region', destination: { kind: 'host' }, token,
      hostId: 'workspace.observations.' + region, reason: region });
  }

  requestAchievementRefresh(immediate = false): void {
    if (!this.started || this.panelState.service !== 'records') return;
    this.requestUIUpdate({ type:'region', destination:{ kind:'host' },
      hostId:'workspace.observations.achievement-records', reason:'records-facts' });
    if (immediate) this.flushUIUpdates();
  }

  /** 已挂载 Operation 内的单次命令提交一份 detached View，并只更新该工作区区域。 */
  requestOperationWorkspaceRefresh(
    view: OperationView | null,
    focus: OperationFocusTarget | null,
    notice: string | null = null,
  ): void {
    const workspace = this.panelState.workspace;
    if (workspace?.type !== 'operation' || (view && view.runId !== workspace.runId)) return;
    this.pendingOperationRefresh = { view, focus, notice };
    this.requestUIUpdate({
      type: 'region',
      destination: { kind: 'host' },
      hostId: OPERATION_WORKSPACE_REGION_HOST_ID,
      reason: 'operation-command',
    });
    this.flushUIUpdates();
  }

  /**
   * 将地图地点概览作为 Talklet 投递到当前 Run 的临时流；再次点击时按其末端位置移除或替换。
   * 不发送 GameCommand，也不改变地图状态。
   */
  toggleMapOverview(runId: string): boolean {
    const route = this.panelState.workspaceNavigation?.current;
    if (this.panelState.workspace || this.panelState.service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return false;
    const view = this.game.mapRun.getWorkspaceView(runId);
    if (!view || view.kind !== 'active') return false;
    const context = createThemedUIContext(this);
    const flow = this.ensureMapFlow(runId, context);
    flow.sync(view);
    flow.toggleMapOverview(view);
    this.requestMapWorkspaceRefresh(runId, true);
    return true;
  }

  /** Map 工作区 Click 键的地点提交入口；身份、来源和边条件均按当前 Owner View 重验。 */
  commitMapLocationFromFlow(intent: MapLocationSelectionIntent): { readonly moved: true } | { readonly moved: false; readonly message: string } {
    const { ref, objectKey, fromNodeId, baseStep } = intent;
    const reject = (message: string) => {
      this.requestMapWorkspaceRefresh(ref.runId);
      return { moved: false as const, message };
    };
    const route = this.panelState.workspaceNavigation?.current;
    if (this.panelState.workspace || this.panelState.service !== 'game'
      || route?.kind !== 'map' || route.runId !== ref.runId) {
      return { moved: false, message: '地图位置已变化，请重新打开当前路线。' };
    }
    const view = this.game.mapRun.getWorkspaceView(ref.runId);
    if (!view || view.kind !== 'active' || view.run.currentNodeId !== fromNodeId
      || baseStep !== view.run.step || ref.runId !== view.run.runId || ref.mapId !== view.map.id
      || ref.kind !== 'mapNode' || objectKey !== mapLocationObjectKey(ref)) {
      return reject('来源地点或地图状态已变化，请根据当前候选重新选择。');
    }
    if (view.run.status !== 'inProgress' || view.run.activeEncounterNodeId !== null
      || view.run.activeActivity !== null || view.activities.some(activity => !activity.completed)) {
      return reject('当前遭遇或地点活动尚未结束，暂时不能移动。');
    }
    const edge = view.map.edges.find(candidate => candidate.fromNodeId === fromNodeId && candidate.toNodeId === ref.nodeId);
    const from = view.map.nodes.find(node => node.id === fromNodeId);
    const to = view.map.nodes.find(node => node.id === ref.nodeId);
    if (!edge || !from || !to) return reject('该地点已不在当前可达路线中，请重新选择。');
    if (edge.condition && !edge.condition.satisfied) return reject('当前路线条件未满足，该地点无法到达。');

    const context = createThemedUIContext(this);
    const flow = this.ensureMapFlow(ref.runId, context);
    flow.sync(view);
    try {
      const moved = this.commands.moveMap(ref.runId,ref.nodeId,baseStep);
      if (moved.currentNodeId !== ref.nodeId) return reject('地点移动未完成，请检查当前路线状态。');
    } catch {
      return reject('路线条件或地点状态已变化，移动未执行。请检查当前候选。');
    }
    flow.recordMovement(from, to);
    this.requestMapWorkspaceRefresh(ref.runId);
    return { moved: true };
  }

  /** Refreshes the active Encounter region when Map navigation and its Node remain stable. */
  requestMapWorkspaceRefresh(runId: string, forceWorkspace = false): void {
    const route = this.panelState.workspaceNavigation?.current;
    if (route?.kind === 'map-entry') {
      this.requestMapEntryWorkspaceRefresh('map-run-change');
      return;
    }
    if (this.panelState.workspace || this.panelState.service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return;
    const current = [...this.root.querySelectorAll<HTMLElement>('[data-map-workspace-region]')]
      .find(region => region.dataset.mapRunId === runId);
    const view = this.game.mapRun.getWorkspaceView(runId);
    const currentNodeId = current?.querySelector<HTMLElement>('[data-map-current-node]')?.dataset.mapCurrentNode;
    const refreshEncounterOnly = !forceWorkspace && view?.kind === 'active'
      && view.run.runId === runId
      && view.currentEncounter !== null
      && currentNodeId === view.currentEncounter.nodeId;
    this.pendingMapRefreshRunId = runId;
    this.requestUIUpdate({
      type: 'region',
      destination: { kind: 'host' },
      hostId: refreshEncounterOnly ? MAP_ENCOUNTER_REGION_HOST_ID : MAP_WORKSPACE_REGION_HOST_ID,
      reason: 'map-command',
    });
    this.flushUIUpdates();
  }

  /** Refresh preparation data in place when the run, resources or local entry gates change. */
  private requestMapEntryWorkspaceRefresh(reason: string): void {
    const route = this.panelState.workspaceNavigation?.current;
    if (this.panelState.workspace || this.panelState.service !== 'game' || route?.kind !== 'map-entry') return;
    this.requestUIUpdate({ type: 'region', destination: { kind: 'host' }, hostId: MAP_ENTRY_WORKSPACE_REGION_HOST_ID, reason });
    this.flushUIUpdates();
  }

  private isMapEntrySourceAvailable(mapId: string): boolean {
    const source = this.panelState.mapEntrySource;
    if (!source || source.mapId !== mapId) return false;
    const spot = this.game.world.spots.get(source.spotId);
    if (!spot || spot.areaId !== this.game.getView().currentAreaId) return false;
    const context = createThemedUIContext(this);
    if (!getSpotReveal(context, spot).utilityKnown) return false;
    const functionality = this.game.spotFunctionalitySystem.functionalitiesOf(spot, this.game.state)
      .find(fn => fn.id === source.functionalityId && fn.kind === 'mapEntry' && fn.mapId === mapId);
    return Boolean(functionality
      && (!functionality.condition || this.game.conditionSystem.evaluateGroup(functionality.condition, this.game.state)));
  }

  /** 立即执行单个行为补丁；Tick 等高频路径使用它避免重建 DOM。 */
  applyUIBehavior(behavior: UIBehaviorId, key: string, reason: string, hostId?: string): UIUpdateApplyResult {
    // The pending scene callback will read the latest settled resource/spot facts.
    if(this.screenMotion?.pending||this.mountedNextPage?.nativeScenePending&&!this.mountedNextPage.motion?.updating)return 'applied';
    return this.updates.applyNow({ type: 'behavior', behavior, key, reason, hostId });
  }

  /** 立即执行单个元素级更新；内容揭示变化使用它替换单张 Spot 卡片。 */
  applyUIElement(target: UIElementTarget, key: string, reason: string, hostId?: string, instanceId?: string): UIUpdateApplyResult {
    const destination = instanceId === undefined
      ? { kind: 'host' } as const
      : { kind: 'column', instanceId, columnToken: this.columns.token(instanceId) } as const;
    return this.updates.applyNow({ type: 'element', target, key, reason, hostId, destination });
  }

  /** Runtime Editor 批量提交开始：事件仍可广播，但揭示 UI 不在批次中间重复刷新。 */
  beginContentRefreshBatch(): void {
    this.contentRefreshBatchDepth += 1;
  }

  /** Runtime Editor 批量提交结束；成功方随后执行一次明确的 render。 */
  endContentRefreshBatch(): void {
    this.contentRefreshBatchDepth = Math.max(0, this.contentRefreshBatchDepth - 1);
  }

  /** @internal 供 controller-core 避免批量内容提交中的重复刷新。 */
  isContentRefreshBatchActive(): boolean {
    return this.contentRefreshBatchDepth > 0;
  }

  private visibleColumnEntries(definitionId: string): Array<{ id: string; root: HTMLElement }> {
    return this.columns.ids().flatMap(id => {
      const root = this.columns.node(id);
      return root?.isConnected && root.dataset.columnDefinition === definitionId ? [{ id, root }] : [];
    });
  }

  /** Rebuild one mounted semantic consumer from fresh game data while retaining its host configuration. */
  private refreshSemanticColumn(id: string, ctx: UIContext): boolean {
    const previous = this.columns.spec(id);
    const refresh = (previous as SemanticColumnSpec | undefined)?.semanticRefresh;
    if (!previous || !refresh) return false;
    const next = refresh(ctx);
    // Controller-bound callbacks, local back behavior and arbitrary host metadata are owned by the mount.
    const updated: SemanticColumnSpec = { ...next, ...previous, content: next.content, bindingKey: next.bindingKey, semanticRefresh: refresh };
    return this.columns.update(id, updated, this.columns.token(id), ctx);
  }

  private refreshSemanticColumns(entries: Array<{ id: string; root: HTMLElement }>, ctx: UIContext): boolean {
    let refreshed = true;
    for (const { id } of entries) refreshed = this.refreshSemanticColumn(id, ctx) && refreshed;
    return refreshed;
  }

  /** Refresh only the visible Character columns bound to this owner. */
  refreshCharacterColumns(variantId: string): boolean {
    if(this.isNextAreaPageMounted()&&this.panelState.workspace?.type==='contacts')return this.refreshMountedNextGamePage(undefined,['left','right'],false,variantId);
    const entries = this.visibleColumnEntries('character').filter(({ root }) =>
      root.dataset.columnBinding === variantId && Boolean(root.querySelector('[data-character-owner]')));
    return entries.length > 0 && this.refreshSemanticColumns(entries, createThemedUIContext(this));
  }

  /** Resolve the owning mounted column for an interaction before requesting its content refresh. */
  refreshColumnContaining(target: Element): boolean {
    const root = target.closest<HTMLElement>('[data-column-instance]');
    const id = root?.dataset.columnInstance;
    return Boolean(id && this.refreshColumnInstances([id]));
  }

  /** 将当前区域内的 Spot 卡片按每个可见设施栏分别刷新；集合变化时交给栏级 fallback。 */
  refreshCurrentSpotCards(reason: string): boolean {
    if(this.isNextAreaPageMounted())return this.refreshMountedNextGamePage(undefined,['right','center']);
    const currentAreaId = this.game.getView().currentAreaId;
    if (!currentAreaId) return false;
    const columns = this.visibleColumnEntries('facilities');
    if (!columns.length) return false;
    const context = createThemedUIContext(this);
    const staleBindings = columns.filter(({ root }) => root.dataset.columnBinding !== currentAreaId);
    if (staleBindings.length && !this.refreshSemanticColumns(staleBindings, context)) return false;
    const liveColumns = columns.filter(({ root }) => root.dataset.columnBinding === currentAreaId);
    const expectedIds = this.game.world.spotsOfArea(currentAreaId)
      .filter(spotId => {
        const spot = this.game.world.spots.get(spotId);
        return Boolean(spot && getSpotReveal(context, spot).stage !== 'invisible');
      });
    for (const { id, root } of liveColumns) {
      const actualIds = [...root.querySelectorAll<HTMLElement>('[data-ui-spot-card]')]
        .map(node => node.dataset.uiSpotCard).filter((spotId): spotId is string => Boolean(spotId));
      if (expectedIds.length !== actualIds.length || expectedIds.some(spotId => !actualIds.includes(spotId))) {
        if (!this.refreshSemanticColumn(id, context)) return false;
        continue;
      }
      for (const spotId of expectedIds) {
        if (this.applyUIElement('spot.card', spotId, reason, 'rightPanel.spot', id) !== 'applied') return false;
      }
    }
    return true;
  }

  /** 将当前区域导航的揭示/锁定状态按单个按钮刷新；可达集合变化时回退左 Panel。 */
  refreshCurrentAreaNav(reason: string): boolean {
    if(this.isNextAreaPageMounted())return this.refreshMountedNextGamePage(undefined,['left','center']);
    const view = this.game.getView();
    const currentAreaId = view.currentAreaId;
    if (!currentAreaId || !this.game.world.areas.has(currentAreaId)) return false;
    const columns = this.visibleColumnEntries('area-navigation');
    if (!columns.length) return false;
    const context = createThemedUIContext(this);
    const staleBindings = columns.filter(({ root }) => root.dataset.columnBinding !== currentAreaId);
    if (staleBindings.length && !this.refreshSemanticColumns(staleBindings, context)) return false;
    const liveColumns = columns.filter(({ root }) => root.dataset.columnBinding === currentAreaId);
    const adjacent = this.game.reachableAreaIds()
      .filter(areaId => this.game.world.areas.get(areaId)?.initId === view.activeInit);
    const expected = adjacent.map(areaId => `reachable:${areaId}`).sort();
    for (const { id, root } of liveColumns) {
      const actual = [...root.querySelectorAll<HTMLElement>('[data-ui-area-nav]')]
        .map(node => node.dataset.uiAreaNav).filter((key): key is string => Boolean(key)).sort();
      if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
        if (!this.refreshSemanticColumn(id, context)) return false;
        continue;
      }
      for (const key of expected) {
        if (this.applyUIElement('area.nav', key, reason, 'leftPanel.area', id) !== 'applied') return false;
      }
    }
    return true;
  }

  /** 将强化卡片按元素刷新；可见卡片集合变化时回退右 Panel。 */
  refreshCurrentEnhancementCards(reason: string): boolean {
    if(this.isNextAreaPageMounted())return this.refreshMountedNextGamePage(undefined,['right','center'],true);
    const currentInit = this.game.getView().activeInit;
    const columns = this.visibleColumnEntries('enhancements');
    if (!columns.length) return false;
    const context = createThemedUIContext(this);
    const staleBindings = columns.filter(({ root }) => root.dataset.columnBinding !== currentInit);
    if (staleBindings.length && !this.refreshSemanticColumns(staleBindings, context)) return false;
    const liveColumns = columns.filter(({ root }) => root.dataset.columnBinding === currentInit);
    const expected = visibleEnhancementCardIds(context).sort();
    for (const { id, root } of liveColumns) {
      const actual = [...root.querySelectorAll<HTMLElement>('[data-ui-enhancement-card]')]
        .map(node => node.dataset.uiEnhancementCard).filter((key): key is string => Boolean(key)).sort();
      if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
        if (!this.refreshSemanticColumn(id, context)) return false;
        continue;
      }
      for (const key of expected) {
        if (this.applyUIElement('enhancement.card', key, reason, 'rightPanel.enh', id) !== 'applied') return false;
      }
    }
    return true;
  }

  /** Runtime Spot 批量 Apply 后只刷新当前 Game 中受影响的可见 Spot 区域。 */
  refreshRuntimeSpotContent(reason = 'runtime-editor-spot-apply'): void {
    if (this.refreshCurrentSpotCards(reason)) return;
    if (this.started && this.panelState.service === 'game' && this.currentWorkspaceRoute().kind === 'game'
      && this.panelState.rightTab === 'spot') this.refreshPanels(['right']);
  }

  /** 外部实体表现变化的最小可见范围刷新；不可见实体不触发全量 render。 */
  refreshEntityPresentation(entityKey: string, reason = 'entity-presentation-changed'): boolean {
    const separator = entityKey.indexOf(':');
    if (separator <= 0) return false;
    const kind = entityKey.slice(0, separator);
    const id = entityKey.slice(separator + 1);
    if(this.isNextAreaPageMounted()){
      if(kind==='variant'&&this.panelState.workspace?.type==='contacts')return this.refreshMountedNextGamePage(undefined,['left','right'],false,id);
      if(kind==='area'){
        if(this.game.getView().currentAreaId===id)return this.refreshMountedNextGamePage(undefined,['left','center']);
        if(this.game.reachableAreaIds().includes(id))return this.refreshMountedNextGamePage(undefined,['left']);
        return true;
      }
      if(kind==='enhancement')return this.refreshMountedNextGamePage(undefined,['right']);
      if(kind==='spot'){
        if(this.game.world.spots.get(id)?.areaId!==this.game.getView().currentAreaId)return true;
        return this.refreshMountedNextGamePage(undefined,['right','center']);
      }
    }
    const workspace = this.panelState.workspace;
    const visibleWorkspaceVariant = kind === 'variant' && workspace
      && ((workspace.type === 'character' && workspace.variantId === id)
        || (workspace.type === 'contacts' && (workspace.selectedVariantId === id || workspace.conversationVariantId === id))
        || (workspace.type === 'story' && workspace.conversationOwner === id));
    if (visibleWorkspaceVariant) this.render();

    if (kind === 'spot') {
      const currentAreaId = this.game.getView().currentAreaId;
      let applied = true;
      const context = createThemedUIContext(this);
      const facilities = this.visibleColumnEntries('facilities');
      const stale = facilities.filter(({ root }) => root.dataset.columnBinding !== currentAreaId);
      if (stale.length && !this.refreshSemanticColumns(stale, context)) return false;
      for (const { id: columnId, root } of facilities.filter(({ root }) => root.dataset.columnBinding === currentAreaId)) {
        if (root.dataset.columnBinding !== currentAreaId) continue;
        const card = [...root.querySelectorAll<HTMLElement>('[data-ui-spot-card]')]
          .find(node => node.dataset.uiSpotCard === id);
        if (card && this.applyUIElement('spot.card', id, reason, 'rightPanel.spot', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    if (kind === 'enhancement') {
      let applied = true;
      const currentInit = this.game.getView().activeInit;
      const context = createThemedUIContext(this);
      const enhancements = this.visibleColumnEntries('enhancements');
      const stale = enhancements.filter(({ root }) => root.dataset.columnBinding !== currentInit);
      if (stale.length && !this.refreshSemanticColumns(stale, context)) return false;
      for (const { id: columnId, root } of enhancements.filter(({ root }) => root.dataset.columnBinding === currentInit)) {
        const card = [...root.querySelectorAll<HTMLElement>('[data-ui-enhancement-card]')]
          .find(node => node.dataset.uiEnhancementCard === id);
        if (card && this.applyUIElement('enhancement.card', id, reason, 'rightPanel.enh', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    if (kind === 'area') {
      if (this.game.getView().currentAreaId === id) {
        const navigationColumns = this.visibleColumnEntries('area-navigation');
        if (navigationColumns.length) this.refreshSemanticColumns(navigationColumns, createThemedUIContext(this));
        return true;
      }
      let applied = true;
      for (const { id: columnId, root } of this.visibleColumnEntries('area-navigation')) {
        const nav = [...root.querySelectorAll<HTMLElement>('[data-ui-area-nav]')].find(node => node.dataset.area === id);
        if (nav && this.applyUIElement('area.nav', nav.dataset.uiAreaNav ?? '', reason, 'leftPanel.area', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    if (kind === 'variant' && !visibleWorkspaceVariant) {
      const route = this.panelState.workspaceNavigation?.current;
      if (route?.kind === 'map' || route?.kind === 'map-entry') {
        if (route.kind === 'map') this.requestMapWorkspaceRefresh(route.runId, true);
        else this.requestMapEntryWorkspaceRefresh(reason);
      } else if (this.panelState.conversationVariantId === id
        || [...this.root.querySelectorAll<HTMLElement>('[data-story-speaker-variant]')]
          .some(row => row.dataset.storySpeakerVariant === id)) {
        this.refreshChatPanel();
      }
      const contact = [...this.root.querySelectorAll<HTMLElement>('.contact-row[data-select-variant]')]
        .find(row => row.dataset.selectVariant === id);
      if (contact) {
        const column = contact.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance;
        if (column) this.refreshSemanticColumn(column, createThemedUIContext(this));
      }
      if (!this.refreshCharacterColumns(id) && this.panelState.rightTab === 'character' && this.panelState.selectedVariantId === id) this.refreshPanels(['right']);
    }
    return true;
  }

  /** Shop 交互需要在动作返回前保持同步可见，同时仍通过统一 dispatcher 执行。 */
  flushUIUpdates(): void {
    this.updates.flushNow();
  }

  /** 请求 Shop 三栏中的指定区域更新；不跨越 workspace 根节点。 */
  requestShopWorkspaceRefresh(hostIds: readonly string[], reason: string): void {
    if (this.panelState.workspace?.type !== 'shop') return;
    if(this.isNextShopPageMounted()){
      const parts=hostIds.filter(id=>SHOP_REGION_HOST_IDS.includes(id as typeof SHOP_REGION_HOST_IDS[number]))
        .map(id=>id.startsWith('left')?'left' as const:id.startsWith('center')?'center' as const:'right' as const);
      if(parts.length)this.refreshMountedNextGamePage(undefined,parts);
      return;
    }
    for (const hostId of [...new Set(hostIds)]) {
      if (!SHOP_REGION_HOST_IDS.includes(hostId as typeof SHOP_REGION_HOST_IDS[number])) continue;
      this.requestUIUpdate({ type: 'region', destination: { kind: 'host' }, hostId, reason });
    }
  }

  /** 开发检查用刷新计数；只返回快照，不参与界面逻辑。 */
  getRefreshStats(): UIRefreshStats {
    return { ...this.refreshStats };
  }

  /** 最近的 UI 更新观测，供开发诊断使用；不代表浏览器 Layout / Paint 成本。 */
  getRefreshObservations(): UIRefreshObservation[] {
    return this.refreshObservations.map(observation => ({ ...observation }));
  }

  /** 同步当前聊天门控状态后，仅刷新中心聊天面板。 */
  private restoreStoryChannel(): void {
    if (this.panelState.storyReplay && this.panelState.storyReplay.isReplay !== false) return;
    const channel = this.game.story.getActiveStoryChannel();
    if (!channel || this.panelState.storyReplay?.replayId === channel.replayId && this.panelState.storyReplay.runId === channel.runId) return;
    const owner = channel.context.type === 'chara' ? channel.context.characterId : null;
    this.panelState.storyReplay = { ...channel, owner, isReplay: false, entries: [], chatTexts: [] };
    routeToStoryContext(this, channel.context, true);
    this.commands.activateStorySpace(channel.owner, channel.replayId);
  }

  /** Existing story delivery/gating is shared by full mount and retained chat re-entry. */
  private syncStoryForPageRender():void{
    for (const notice of this.pendingTravelChats) this.deliverOwnedNotice(notice);
    this.pendingTravelChats = [];
    const active=currentStoryPresentation(this.game,this.panelState);
    if(active.kind!=='unavailable')this.chat.syncCurrentStory(this.panelState,this.game,active.replayId);
    this.panelState.sendGate=this.chat.bannerBlocking(this.panelState,active.replayId)?'pause':this.chat.activeGate(this.panelState,active.replayId);
    this.panelState.openingBanner=this.chat.activeBanner(this.panelState,active.replayId);
    this.scheduleRewardChats();
  }
  refreshChatPanel(targetVariantId?:string): void {
    if (this.destroyed) return;
    this.restoreStoryChannel();
    this.reconcileNextAreaNavigation();
    if(this.started&&this.isNextAreaPageMounted()&&!this.sameMountedNextPage(this.resolveGamePage())){
      this.scheduleRender();return;
    }
    const pendingScene=this.mountedNextPage;
    if(pendingScene?.nativeScenePending&&!pendingScene.motion?.updating){
      pendingScene.nativeChatDirty=true;return;
    }
    if (this.storyEditor.isOpen() && !this.columns.ids().some(id => {
      const root = this.columns.node(id);
      return root?.isConnected && root.querySelector('[data-chat-owner]');
    })) return;
    this.areaMaps.refresh();
    if (!this.started) {
      this.render();
      return;
    }
    // 与全量 render 保持一致：移动通知必须先于新剧情页进入当前流。
    for (const notice of this.pendingTravelChats) this.deliverOwnedNotice(notice);
    this.pendingTravelChats = [];
    const active=currentStoryPresentation(this.game,this.panelState);
    if(active.kind!=='unavailable')this.chat.syncCurrentStory(this.panelState,this.game,active.replayId);
    const owners = new Set([...this.root.querySelectorAll<HTMLElement>('[data-chat-owner]:not([data-story-replay-id])')].map(pane => pane.dataset.chatOwner || null));
    for (const owner of owners) {
      if (owner !== this.panelState.conversationVariantId) this.chat.syncCurrentStory({ ...this.panelState, conversationVariantId: owner }, this.game);
    }
    this.panelState.sendGate=this.chat.bannerBlocking(this.panelState,active.replayId)?'pause':this.chat.activeGate(this.panelState,active.replayId);
    this.panelState.openingBanner=this.chat.activeBanner(this.panelState,active.replayId);
    this.scheduleRewardChats();
    const chatRoots = this.columns.ids().flatMap(id => {
      const root = this.columns.node(id);
      return root?.isConnected && root.querySelector<HTMLElement>('[data-chat-owner]') ? [{ id, root }] : [];
    });
    if (this.panelState.workspaceNavigation?.current.kind === 'map-entry') {
      this.requestMapEntryWorkspaceRefresh('map-entry-gate');
    }
    const storyRoot=this.gamePageRenderer==='next'&&this.mountedNextPage?.root?.hasAttribute('data-next-story-workspace')?this.mountedNextPage.root:undefined;
    if(storyRoot){const hadChat=storyRoot.querySelector('[data-chat-owner]');this.refreshMountedNextGamePage(undefined,['center','right']);if(hadChat?.isConnected)chatRoots.push({id:'next-story-chat',root:storyRoot});}
    const areaRoot=this.isNextAreaPageMounted()?this.mountedNextPage?.root:undefined;
    if(areaRoot){
      const hadChat=areaRoot.querySelector('[data-chat-owner]');
      this.refreshMountedNextGamePage(undefined,this.panelState.workspace?.type==='contacts'?['left','center','right']:['left','center'],false,targetVariantId);
      if(hadChat?.isConnected&&areaRoot.querySelector('[data-chat-owner]'))chatRoots.push({id:'next-game-chat',root:areaRoot});
    }
    if (!chatRoots.length) return;
    this.scroll.captureChat(this.root);
    const context=this.gamePageRenderer==='next'?this.createNextGamePageContext():createThemedUIContext(this);
    for (const { root } of chatRoots) {
      const chatPane = root.querySelector<HTMLElement>('[data-chat-owner]');
      if (!chatPane) continue;
      const owner = chatPane.dataset.chatOwner || null;
      const replayId = chatPane.dataset.storyReplayId || undefined;
      const session=resolveStoryPresentationSession(this.game,this.panelState,owner,!!replayId);
      const ownerState={...this.panelState,conversationVariantId:owner};
      const valid=!replayId||session.replayId===replayId&&session.kind!=='unavailable';
      const readOnly=!valid||session.readOnly;
      const entries=valid?session.entries:[],texts=valid?session.chatTexts:[];
      const sendState=valid?session.sendState:{mode:'idle' as const,reason:'noAvailable' as const};
      const ownerGate=valid?this.chat.bannerBlocking(ownerState,replayId)?'pause':this.chat.activeGate(ownerState,replayId):null;
      const ownerBanner=valid?this.chat.activeBanner(ownerState,replayId):null;
      const markup=owner
        ?renderConversationBody(context,owner,entries,texts,sendState,ownerGate,valid?session.storyGate:null,ownerBanner,readOnly,replayId)
        :renderChatContent(context,entries,texts,sendState,ownerGate,valid?session.storyGate:null,ownerBanner,readOnly,replayId);
      const template = document.createElement('template');
      template.innerHTML = markup;
      const nextPane = template.content.querySelector<HTMLElement>('[data-chat-owner]');
      if (!nextPane) continue;
      const focusSnapshot = captureFocusWithin(chatPane);
      this.popovers.dismissBeforeRootMutation(chatPane);
      this.scroll.releaseChat(chatPane);
      chatPane.outerHTML = nextPane.outerHTML;
      const replacement = [...root.querySelectorAll<HTMLElement>('[data-chat-owner]')]
        .find(pane => (pane.dataset.chatOwner || null) === owner&&(pane.dataset.storyReplayId||undefined)===replayId);
      if (replacement) {
        bindStoryActions(this, replacement);
        restoreFocusWithin(replacement, focusSnapshot);
      }
    }
    this.scroll.restoreChat(this.root, {
      centerTab: this.panelState.centerTab,
      conversationVariantId: this.panelState.conversationVariantId,
      activeStreamLength: this.activeStream().length,
    });
    this.scroll.observeChatStream(this.root);
    this.applyTheme(false);
  }

  /** 日志流所在面板可见时，只替换日志列表区域。 */
  refreshLogPanel(force = true): void {
    if (!this.started) return;
    const logs = this.visibleColumnEntries('log').flatMap(({ root }) => {
      const log = root.querySelector<HTMLElement>('.log-panel');
      return log ? [{ root, log }] : [];
    });
    if (!logs.length) return;
    const newestLogEntryId = this.game.getDevLogs()[0]?.id ?? 0;
    if (!force && newestLogEntryId === this.lastLogEntryId) return;
    const context = createThemedUIContext(this);
    for (const { root, log } of logs) {
      const focusSnapshot = captureFocusWithin(log);
      const scrollTop = log.querySelector<HTMLElement>('.log-list')?.scrollTop ?? 0;
      this.popovers.dismissBeforeRootMutation(log);
      log.outerHTML = renderLogContent(context);
      const replacement = root.querySelector<HTMLElement>('.log-panel');
      if (replacement) {
        const list = replacement.querySelector<HTMLElement>('.log-list');
        if (list) list.scrollTop = scrollTop;
        restoreFocusWithin(replacement, focusSnapshot);
      }
    }
    this.lastLogEntryId = newestLogEntryId;
  }

  /** 全量重建 #app DOM（供 controller-core / controller-modals 触发）。 */
  scheduleRender(): void {
    this.requestUIUpdate({ type: 'structure', scope: 'app', reason: 'schedule-render' });
  }

  /** 只替换发生变化的工作区面板，保留其它面板、焦点与事件状态。 */
  refreshPanels(panels: Array<'left' | 'center' | 'right'>): void {
    if (this.destroyed || !panels.length) return;
    if(this.root.querySelector('[data-next-selector-page]')){this.selectorPage.refreshWorkbench();return;}
    if (this.storyEditor.isOpen()) { this.storyEditor.requestRefresh(); this.flushUIUpdates(); return; }
    if (this.areaMaps.refresh(true)) return;
    this.reconcileNextAreaNavigation();
    if(this.started){
      const desired=this.resolveGamePage();
      const next=desired.renderer==='next';
      if(next!== (this.gamePageRenderer==='next')||next&&!this.sameMountedNextPage(desired)){
        this.render();return;
      }
      if(next&&(desired.route.kind==='service'||desired.route.kind==='story')&&this.refreshMountedNextGamePage(undefined,panels))return;
      if(this.isNextAreaPageMounted()){
        const hadChat=this.mountedNextPage?.root?.querySelector('[data-chat-owner]');
        if(this.refreshMountedNextGamePage(undefined,panels)){
          if(panels.includes('center')&&hadChat?.isConnected&&this.mountedNextPage?.root?.querySelector('[data-chat-owner]'))this.refreshChatPanel();
          return;
        }
        this.render();return;
      }
    }
    // Shop retains its transaction-specific batch renderer; ordinary columns share one path.
    if (this.panelState.workspace?.type === 'shop') {
      const hostIds = panels.map(panel => `${panel}Panel.shop.${panel === 'left' ? 'feed' : panel === 'center' ? 'catalog' : 'settlement'}`);
      this.requestShopWorkspaceRefresh(hostIds, 'refresh-panels');
      this.flushUIUpdates();
      return;
    }
    if (this.refreshColumnsForPanels(panels)) return;
    // Startup or an unavailable workspace shell is the remaining structural recovery.
    this.render();
  }

  /** 当前正式 Workspace 的结构刷新入口；不让业务动作借 Game 列查询来决定目标。 */
  refreshWorkspace(): void {
    this.render();
  }

  private bindColumnActions(root: HTMLElement): void {
    bindTopBarActions(this, root);
    bindContactsActions(this, root);
    bindThemeActions(this, root);
    bindEntityPresentationActions(this, root);
    bindStoryActions(this, root);
    bindInventoryActions(this, root);
    bindSaveActions(this, root);
  }

  private collectColumns(ctx: UIContext): void {
    this.columnFrames.clear();
    ctx.workspaceColumns = frame => {
      const route = this.currentWorkspaceRoute();
      const onBack = frame.onBack !== undefined ? frame.onBack : (this.panelState.workspace ? () => this.disposeWorkspace()
        : route.kind === 'area' ? () => { this.returnFromAreaWorkspace(); this.render(); }
          : route.kind === 'map-entry' ? () => { this.returnFromMapEntry(); this.render(); } : undefined);
      const columns = workspaceColumns(frame).map(column => {
        const actions = { ...column.actions };
        const bindDefault = (selector: string, action: (element: HTMLElement, event: MouseEvent) => void): void => {
          if (!Object.prototype.hasOwnProperty.call(column.actions ?? {}, selector)) actions[selector] = action;
        };
        if (column.definitionId === 'area-navigation') {
          bindDefault('[data-workspace-navigation="contacts"]', () => { this.openContactsWorkspace(); this.render(); });
          bindDefault('[data-workspace-navigation="story"]', () => { this.openStoryWorkspace(); this.render(); });
        }
        if (frame.id === 'game' && (column.key ?? '') === 'activity') {
          bindDefault('[data-column-action="activity:chat"]', () => {
            const wasChat = this.panelState.centerTab === 'chat';
            this.panelState.centerTab = 'chat';
            if (!wasChat) this.scroll.forceToBottom();
            this.refreshPanels(['center']);
          });
          bindDefault('[data-column-action="activity:log"]', () => {
            this.panelState.centerTab = 'log';
            this.refreshPanels(['center']);
          });
        }
        if (frame.id === 'game' && (column.key ?? '') === 'tools') {
          for (const tab of ['spot', 'character', 'enh', 'other']) {
            bindDefault(`[data-column-action="tools:${tab}"]`, () => {
              this.panelState.rightTab = tab;
              this.refreshPanels(['right']);
            });
          }
        }
        if (column.definitionId === 'log') {
          bindDefault('[data-action="clear-log"]', () => { this.commands.clearDevLogs(); this.refreshLogPanel(true); });
          bindDefault('[data-action="export-log"]', () => this.io.exportLog());
          bindDefault('[data-action="dump-enh-debug"]', () => {
            this.commands.dumpEnhancementDebug();
            this.toast.show('Enhancement 条件诊断已写入日志', 'info');
            this.refreshLogPanel(true);
          });
        }
        return { ...column, actions };
      });
      this.columnFrames.set(workspaceScope(frame), { ...frame, columns, onBack });
    };
  }

  requestColumnRefresh(instanceId: string): void {
    const hostId = this.storyEditor.isOpen() && instanceId.startsWith('editor-workbench/') ? STORY_EDITOR_REGION : instanceId;
    this.requestUIUpdate({ type: 'region', hostId, destination: { kind: 'column', instanceId, columnToken: this.columns.token(instanceId) },
      reason: 'column-change' });
  }

  private refreshColumnsForPanels(panels: readonly ('left' | 'center' | 'right')[]): boolean {
    const ids = [...this.columnFrames.values()].filter(frame => frame.updates !== 'external')
      .flatMap(frame => workspaceColumns(frame).filter(column => panels.some(panel => column.slot === panel || frame.panelAliases?.[panel]?.includes(column.key ?? ''))).map(column => columnInstanceId(workspaceScope(frame), column)));
    return ids.length > 0 && this.refreshColumnInstances(ids);
  }

  private createPanelUIContext(page?:GamePageResolution, editorNext=this.nextTheme, nextScope?:NextGamePageScope) {
    const displayRoute=page?.route??this.resolveGamePage().route;
    const displaysStory=displayRoute.kind==='game'||displayRoute.kind==='area'||displayRoute.kind==='contacts'||displayRoute.kind==='story';
    const context = isReplayPresentationActive(this.panelState) && displaysStory ? (page?.renderer==='next'?currentStoryPresentation(this.game,this.panelState).context:this.panelState.storyReplay?.context) : undefined;
    const area = context?.type === 'area' ? this.game.registry.areas.get(context.areaId) : undefined;
    const flow:import('../runtime/context').MapFlowReader = { entriesFor: (runId, view, ctx) => this.syncMapFlow(runId, view, ctx) };
    const view=area ? { currentAreaId: area.id, activeInit: area.initId } : undefined;
    if(page?.renderer==='next')return this.createNextGamePageContext(undefined,flow,view,nextScope);
    if(page && !editorNext)return createLegacyUIContext(this,undefined,flow,view);
    if(page && editorNext)return this.themeSession.context(undefined,undefined,flow,view);
    return createThemedUIContext(this,undefined,flow,view);
  }

  refreshColumnInstances(ids: readonly string[], expected?: ColumnToken): boolean {
    if (this.destroyed || this.gamePageRenderer==='next' || expected && !this.columns.isCurrent(expected)) return false;
    if (this.storyEditor.isOpen() && ids.length > 0 && ids.every(id => id.startsWith('editor-workbench/'))) {
      const ctx = createThemedUIContext(this);
      return this.storyEditor.refresh(ctx);
    }
    if (!this.started) return false;
    this.surfaceRuntime.sync(this.panelState);
    this.syncRuntimeTheme();
    const ctx = this.createPanelUIContext();
    this.collectColumns(ctx);
    renderAppShell(ctx, this.panelState);
    const entries = [...this.columnFrames.values()].flatMap(frame => workspaceColumns(frame).map(column => ({ frame, column, id: columnInstanceId(workspaceScope(frame), column) })));
    const targets = ids.map(id => {
      const entry = entries.find(candidate => candidate.id === id);
      if (entry) return { kind: 'workspace' as const, ...entry };
      const root = this.columns.node(id);
      const spec = this.columns.spec(id) as SemanticColumnSpec | undefined;
      return root?.isConnected && spec?.semanticRefresh ? { kind: 'semantic' as const, id } : undefined;
    });
    if (targets.some(target => !target)) return false;
    this.scroll.captureChat(this.root);
    for (const target of targets) {
      if (!target) return false;
      if (target.kind === 'semantic') {
        if (!this.refreshSemanticColumn(target.id, ctx)) return false;
        continue;
      }
      const { frame, column, id } = target;
      if (!this.columns.node(id)?.isConnected) {
        const frameRoot = [...this.root.querySelectorAll<HTMLElement>('[data-workspace-instance]')].find(node => node.dataset.workspaceInstance === workspaceScope(frame));
        if (frameRoot?.parentElement) this.columns.mount(frameRoot.parentElement, ctx, frame);
        else {
          const pageContent = this.root.querySelector('.workspace-page-content');
          if (!pageContent) return false;
          const template = document.createElement('template');
          template.innerHTML = renderWorkspaceFrame(ctx, frame);
          const replacement = template.content.firstElementChild as HTMLElement;
          pageContent.append(replacement);
          this.columns.adopt(this.root, ctx, frame);
          for (const spec of workspaceColumns(frame)) {
            const node = this.columns.node(columnInstanceId(workspaceScope(frame), spec));
            if (node) this.bindColumnActions(node);
          }
        }
        continue;
      }
      if (!this.columns.update(id, column, this.columns.token(id), ctx, frame.onBack ?? null)) return false;
    }
    if (ids.some(id => id.startsWith('editor-workbench/'))) {
      const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
      if (shell) this.workbench.reflectFileVersionView(shell);
    }
    this.scroll.restoreChat(this.root, { centerTab: this.panelState.centerTab, conversationVariantId: this.panelState.conversationVariantId, activeStreamLength: this.activeStream().length });
    this.scroll.observeChatStream(this.root);
    if (!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current())) this.surfaceRuntime.markMounted();
    this.refreshStats.regionRefreshes += targets.length;
    this.refreshStats.panelRefreshes += 1;
    this.publishRefreshStats();
    this.applyTheme(false);
    return true;
  }

  /** 全量重建 #app DOM（供 controller-core / controller-modals 触发）。 */
  render(): void {
    try {
      if(this.destroyed||this.packInteractionBlocked()||this.screenMotion?.pending)return;
      const page=this.resolveGamePage();
      const cross=page.renderer==='next'&&(
        this.mountedGamePage?.renderer==='next'&&!this.sameMountedNextPage(page)
        || Boolean(this.root.querySelector('[data-next-selector-page]')));
      if(cross&&this.projectNextNavigation(()=>this.render()))return;
      this.renderApp();
    }
    catch(error){
      if(!(error instanceof NextGamePagePreparationError))throw error;
      this.toast.show(error.message,'error');
    }
  }

  /** For explicit Next navigation between independent screen mounts. The
   * app element outlives those mounts; the same native animator captures both.
   * No overlay DOM or second actual page is created. */
  projectNextNavigation(project:()=>void):boolean {
    if(this.screenMotion?.updating)return false;
    if(this.screenMotion?.pending)return true;
    const origin=this.nextScreenOrigin;this.nextScreenOrigin=undefined;
    if(!origin||!origin.source.isConnected||!this.root.contains(origin.source)||this.gamePagePreference!=='next'||this.destroyed||this.modal.isOpen())return false;
    const motion=this.screenMotion??=new NextPlayMotion(this.root);
    return motion.runWave(origin,project,()=>!this.destroyed&&this.gamePagePreference==='next'&&this.root.isConnected);
  }

  private renderApp(workbenchCommit?: () => void, retainStoryExplorer = false, verifyWorkbenchSource?: () => void): void {
    if (this.destroyed || this.packInteractionBlocked()) return;
    this.syncOfflineFeedback();
    this.restoreStoryChannel();
    if (!workbenchCommit) this.areaMaps.beforeRender();
    this.reconcileNextAreaNavigation();
    this.surfaceRuntime.sync(this.panelState);
    // The mounted independent page updates only settled facts and paint.
    const earlyPage=this.resolveGamePage();
    if(earlyPage.route.kind==='service'&&(earlyPage.route.page==='settings'||earlyPage.route.page==='datapack'))this.ensureDatapackWorkspaceState();
    if(earlyPage.route.kind==='service'&&earlyPage.route.page==='settings')this.panelState.nextSettingsCanPersist=this.host.progress.hasPersistentSession;
    if(!workbenchCommit&&this.sameMountedNextPage(earlyPage)&&earlyPage.renderer==='next'&&earlyPage.implementation.refresh){
      const ctx=this.createNextGamePageContext();
      if(this.refreshMountedNextGamePage(ctx)){
        if(!isNextPlayPage(earlyPage)&&!this.mountedNextPage?.visual)this.applyMountedNextPageTheme(ctx);
        if(!this.mountedNextPage?.nativeScenePending&&!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
        return;
      }
    }
    this.refreshStats.fullRenders += 1;
    if (this.panelState.workspace) this.refreshStats.workspaceRenders += 1;
    this.publishRefreshStats();
    // 交互触发重建前处理 hover 弹层：锚点被重建移除才关闭；
    // body 级弹窗（如图鉴）内的锚点不受 #app 重建影响，浮层保留
    this.popovers.retainIfAnchored();
    // Authoring renders do not deliver or advance the player's story stream.
    if (!workbenchCommit && !this.storyEditor.isOpen()) {
      this.syncStoryForPageRender();
    }
    if (this.panelState.workspaceNavigation?.current.kind === 'map-entry'
      && !this.isMapEntrySourceAvailable(this.panelState.workspaceNavigation.current.mapId)) {
      this.returnFromMapEntry();
    }
    // DOM 重建前先捕获各面板滚动位置（条件变化触发的揭示刷新不得把列表拽回顶层）
    this.scroll.capturePanel(this.root);
    this.scroll.captureWorkspace(this.root);
    if (!workbenchCommit) this.popovers.dismissBeforeRootMutation();
    // 聊天流滚动状态单独按比例捕获（跨流恢复）
    this.scroll.captureChat(this.root);
    // 先同步运行时主题层再生成 DOM：层级优先级色胶囊等依赖运行时层状态的 UI
    // 若晚于 DOM 生成（applyTheme 内），会读到上一帧的层 → 换色后落后一拍
    const page=this.resolveGamePage();
    const editorNext=(page.route.kind==='story-editor'||page.route.kind==='world-editor')&&this.editorNextPreference;
    if(page.renderer==='legacy'&&!editorNext)this.syncRuntimeTheme(true);
    this.ensureDatapackWorkspaceState();
    const nextScope=this.nextScopeFor(page);
    let context:UIContext;
    try{context=this.createPanelUIContext(page,editorNext,nextScope);}
    catch(error){if(page.renderer==='next')this.failNextPagePreparation(error);throw error;}
    if (!this.started && this.panelState.service === 'game' && !this.panelState.workspace && !this.workbench.isOpen && !this.storyEditor.isOpen() && !this.isWorldBrowserOpen()) {
      // activeInit 为空时，游戏页就是 Lobby/Init 选择页；服务页仍走通用 App Shell。
      this.columns.releaseWithin(this.root);
      renderInitSelectImpl(this);
      this.mapRelations.reconcile();
      return;
    }
    this.panelState.runtimeEditorPanelOpen = this.runtimeEditorPanelOpen;
    if (this.workbench.isOpen) this.panelState.storyEditor = this.storyEditor.state;
    const previousFrames=new Map(this.columnFrames);
    this.collectColumns(context);
    const editorWorkbenchProjection = this.workbench.isOpen ? this.createEditorWorkbenchProjection(context) : undefined;
    const explorerPackRevision = this.host.packs.getRunningPackRevision?.();
    const template = document.createElement('template');
    let nextRoot:HTMLElement|undefined;
    try{
      template.innerHTML=renderAppShell(context,this.panelState,this.activeEditorTheme(),editorWorkbenchProjection,page);
      if(page.renderer==='next'){
        const root=template.content.firstElementChild;
        if(!(root instanceof HTMLElement)||template.content.childElementCount!==1)throw Error('Next 页面必须提供一个独立根元素');
        root.dataset.gamePageRenderer='next';
        root.dataset.nextPageRoot='';
        if(root.dataset.gamePageKey!==gamePageKey(page.route))root.dataset.gamePageKey=gamePageKey(page.route);
        applyNextPagePaint(root,buildNextPagePaint(context));
        nextRoot=root;
      }
    }catch(error){
      if(page.renderer==='next'){
        this.columnFrames.clear();for(const [id,frame] of previousFrames)this.columnFrames.set(id,frame);
        this.failNextPagePreparation(error);
      }
      throw error;
    }
    const nextWorkbenchFrame = template.content.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const mountedExplorer = this.columns.node('editor-workbench/editor-explorer');
    const candidateWorkbenchFrame = this.root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const retainedWorkbenchFrame = !workbenchCommit && this.workbench.isOpen && mountedExplorer && candidateWorkbenchFrame?.contains(mountedExplorer)
      ? candidateWorkbenchFrame : null;
    const workbenchFrame = this.columnFrames.get('editor-workbench');
    let stagedWorkbench: ReturnType<WorkspaceColumns['prepareFrame']> | undefined;
    let stagedExplorer: HTMLElement | undefined;
    if (workbenchCommit) {
      if (!nextWorkbenchFrame || !workbenchFrame) throw new Error('无法准备工作台栏位。');
      if (retainStoryExplorer && mountedExplorer) {
        const nextExplorer = nextWorkbenchFrame.querySelector<HTMLElement>('[data-column-instance="editor-workbench/editor-explorer"]');
        if (nextExplorer && nextExplorer.dataset.columnBinding === mountedExplorer.dataset.columnBinding) stagedExplorer = nextExplorer;
      }
      const location = document.createComment('workbench frame');
      nextWorkbenchFrame.replaceWith(location);
      nextWorkbenchFrame.hidden = true;
      (candidateWorkbenchFrame?.parentElement ?? this.root).append(nextWorkbenchFrame);
      try {
        stagedWorkbench = this.columns.prepareFrame(nextWorkbenchFrame, context, workbenchFrame, error => this.reportWorkbenchCleanup(error),
          stagedExplorer?.dataset.columnInstance ? new Set([stagedExplorer.dataset.columnInstance]) : undefined);
      } finally {
        nextWorkbenchFrame.hidden = false;
        location.replaceWith(nextWorkbenchFrame);
      }
      try {
        verifyWorkbenchSource?.();
        this.popovers.dismissBeforeRootMutation();
      } catch (error) {
        stagedWorkbench.discard();
        throw error;
      }
    }
    if (stagedExplorer && mountedExplorer) stagedExplorer.replaceWith(mountedExplorer);
    if (nextWorkbenchFrame && retainedWorkbenchFrame) nextWorkbenchFrame.replaceWith(retainedWorkbenchFrame);
    this.prepareGamePageMount(page,editorNext,nextScope);
    this.columns.releaseWithin(this.root, workbenchCommit ? error => this.reportWorkbenchCleanup(error) : undefined);
    this.root.replaceChildren(template.content);
    this.commitGamePageMount(page,editorNext,nextScope,nextRoot);
    this.appliedWorkbenchChrome = editorWorkbenchProjection?.chrome;
    stagedWorkbench?.commit();
    workbenchCommit?.();
    if (workbenchFrame) {
      const host = this.root.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
      if (host) {
        if (retainedWorkbenchFrame) this.columns.mount(host, context, workbenchFrame);
        else if (!stagedWorkbench || stagedExplorer) this.columns.adopt(host, context, workbenchFrame);
        if (stagedExplorer) refreshEditorExplorerColumn(mountedExplorer, false);
        const frames = [...host.querySelectorAll<HTMLElement>(':scope > [data-workspace-instance="editor-workbench"]')];
        for (const duplicate of frames.slice(1)) {
          this.columns.releaseWithin(duplicate);
          duplicate.remove();
        }
      }
    }
    for (const frame of this.columnFrames.values()) {
      if (workspaceScope(frame) !== 'editor-workbench') this.columns.adopt(this.root, context, frame);
    }
    this.lastEditorExplorerPackRevision = explorerPackRevision;
    this.surfaceRuntime.markMounted();
    this.lastLogEntryId = this.game.getDevLogs()[0]?.id ?? 0;
    this.popovers.bind();
    this.bindActions();
    this.areaMaps.bind();
    this.scroll.restoreChat(this.root, {
      centerTab: this.panelState.centerTab,
      conversationVariantId: this.panelState.conversationVariantId,
      activeStreamLength: this.activeStream().length,
    });
    // 贴底时观察流尺寸：最新条目里的图片异步加载撑开后自动再滚到底
    this.scroll.observeChatStream(this.root);
    this.scroll.restorePanel(this.root);
    this.scroll.restoreWorkspace(this.root);
    const focusAfterRender = this.operationFocusAfterRender;
    this.operationFocusAfterRender = null;
    const operationFocus = focusAfterRender === 'commit'
      ? this.root.querySelector<HTMLElement>('[data-operation-commit]:not(:disabled)')
        ?? this.root.querySelector<HTMLElement>('[data-operation-commit-dock]')
      : focusAfterRender
        ? [...this.root.querySelectorAll<HTMLElement>('[data-operation-resume-run]:not(:disabled), [data-operation-start]:not(:disabled)')]
          .find(button => (button.dataset.operationEventId ?? button.dataset.operationStart) === focusAfterRender.eventId) ?? null
        : null;
    if (operationFocus) {
      if (!operationFocus.hasAttribute('tabindex') && operationFocus.matches('[data-operation-commit-dock]')) operationFocus.tabIndex = -1;
      operationFocus.focus({ preventScroll: true });
    }
    if(page.renderer==='next')this.applyMountedNextPageTheme(context);
    else this.applyTheme(false);
    // 主题浮窗跨 render 重建存活（开关 + 位置）
    this.restoreThemeFloat();
    // 同步揭示指纹，避免下一次事件重复重建
    this.revealFingerprint = this.computeRevealFingerprint();
    this.mapRelations.reconcile();
  }

  /**
   * 主题浮窗跨 render 重建 #app 的存活：render 全量重建会销毁浮窗 DOM，
   * 这里在重建后依据持久化的开关键与位置重新打开并归位（委托 controller-theme）。
   */
  private restoreThemeFloat(): void {
    restoreThemeFloatImpl(this);
  }

  /**
   * 激活主题 → CSS 变量注入：场景栈合并 + 语义层展开（委托 controller-theme）。
   */
  private applyTheme(syncRuntime = true): void {
    this.refreshStats.themeApplications += 1;
    this.publishRefreshStats();
    applyThemeImpl(this, syncRuntime);
  }

  private settingsPackSelection?: import('../workspace/datapack-workspace-state').DatapackWorkspaceSelection;

  ensureDatapackWorkspaceState(): void {
    const host = this.host.packs;
    const catalog = host.getPackCatalog?.();
    if (!catalog) return;
    const fallback = () => {
      const { section, mode, selectedPackId } = createDatapackWorkspaceState(catalog.entries);
      return { section, mode, selectedPackId };
    };
    const settings = this.settingsPackSelection ??= fallback();
    if (settings.selectedPackId && !catalog.entries.some(entry => entry.id === settings.selectedPackId)) {
      settings.selectedPackId = fallback().selectedPackId;
    }
    const active = this.browseInstances.active;
    if (active?.providerKey === packManagementWorkType) reconcilePackToolSelection(active.state as WorkbenchToolState, catalog.entries);
    const draft = this.packConfiguration.read();
    this.panelState.datapackWorkspace = draft && { ...draft, ...settings };
  }

  selectedDatapackWorkspace(workbench: boolean) {
    return workbench ? this.activePackManagementSelection() : this.settingsPackSelection;
  }

  selectDatapackPack(packId: string): void {
    if (!this.settingsPackSelection) return;
    selectDatapackPackState(this.settingsPackSelection, packId);
  }

  resetDatapackDraft(): void {
    const host = this.host.packs;
    const catalog = host.getPackCatalog?.();
    if (!catalog) return;
    this.packConfiguration.reset(catalog.entries, host.getPackConfiguration?.());
    this.ensureDatapackWorkspaceState();
  }

  reconcileOpenedPackSources(recordId?: string, previousDigest?: string): void {
    if (recordId) this.storyEditor.reconcilePackMetadata(recordId, previousDigest);
    else this.storyEditor.reconcilePackConfiguration();
  }

  openPackRecordEditor(recordId: string): boolean {
    const runtime = this.workbenchContentRuntime;
    if (runtime && (runtime.workingCopies.owns(recordId) || runtime.canOpenAuthorFilePack?.(recordId))) {
      const workbench = this.workbench.isOpen;
      const selection = this.selectedDatapackWorkspace(workbench);
      const service = this.panelState.service;
      const selectedId = selection?.selectedPackId;
      openPackWorkingFiles(this, runtime, recordId, undefined, () => !this.packInteractionBlocked()
        && this.workbench.isOpen === workbench && this.panelState.service === service
        && selection?.selectedPackId === selectedId
        && (!selection || this.selectedDatapackWorkspace(workbench) === selection));
      return true;
    }
    return openRuntimeEditingPack(this, recordId);
  }

  preserveRuntimeDraftBeforeWorkingCopy(recordId: string): void {
    if (this.panelState.runtimeDatapackEditor?.packRecordId === recordId) flushRuntimeEditorDraft(this);
  }

  get workbenchContentRuntime(): WorkbenchContentRuntime | undefined {
    const runtime = this.host.author;
    return runtime?.workingCopies.available ? runtime : undefined;
  }

  get legacyAuthoringRetired(): boolean {
    return this.host.legacyAuthoringRetired;
  }

  withDatapackSurface(surface: 'runtime', trigger: Element, open: () => void): void {
    withSurfaceStyles(this, surface, trigger, open);
  }

  private publishRefreshStats(): void {
    // Counters are observations, not repaint requests. Do not notify DOM observers for an unchanged value.
    const publish=(key:string,count:number)=>{ const value=String(count); if(this.root.dataset[key]!==value)this.root.dataset[key]=value; };
    publish('uiRefreshFull',this.refreshStats.fullRenders);
    publish('uiRefreshPanels',this.refreshStats.panelRefreshes);
    publish('uiRefreshLight',this.refreshStats.lightRefreshes);
    publish('uiRefreshTheme',this.refreshStats.themeApplications);
    publish('uiRefreshWorkspace',this.refreshStats.workspaceRenders);
    publish('uiRefreshRegion',this.refreshStats.regionRefreshes);
    publish('uiRefreshElement',this.refreshStats.elementRefreshes);
    publish('uiRefreshElementMiss',this.refreshStats.elementMisses);
    publish('uiRefreshBehavior',this.refreshStats.behaviorPatches);
    publish('uiRefreshBehaviorMiss',this.refreshStats.behaviorMisses);
    publish('uiRefreshDropped',this.refreshStats.droppedUpdates);
  }

  private applyUIUpdate(update: UIUpdate): UIUpdateApplyResult {
    if (this.packInteractionBlocked()) return 'not-found';
    if (update.type === 'behavior') {
      const applied = this.uiBehaviors.apply(update.behavior, {
        controller: this,
        root: this.root,
        token: update.token,
        key: update.key,
      });
      if (applied) this.refreshStats.behaviorPatches += 1;
      else this.refreshStats.behaviorMisses += 1;
      this.publishRefreshStats();
      const outcome = applied ? 'applied' : 'not-found';
      this.recordUIUpdate(update, outcome, applied ? undefined : 'behavior-target-missing');
      return outcome;
    }
    if (update.type === 'element') {
      const instanceId = update.destination.kind === 'column' ? update.destination.instanceId : undefined;
      const applied = update.target === 'spot.card'
        ? this.refreshSpotCard(update.key, instanceId)
        : update.target === 'enhancement.card'
          ? this.refreshEnhancementCard(update.key, instanceId)
          : update.target === 'area.nav'
            ? this.refreshAreaNavItem(update.key, instanceId)
            : false;
      if (applied) this.refreshStats.elementRefreshes += 1;
      else this.refreshStats.elementMisses += 1;
      this.publishRefreshStats();
      const outcome = applied ? 'applied' : 'not-found';
      this.recordUIUpdate(update, outcome, applied ? undefined : 'element-target-missing');
      return outcome;
    }
    if (update.type === 'region') {
      if (update.hostId === STORY_EDITOR_REGION) {
        const ctx = createThemedUIContext(this);
        let applied = this.storyEditor.refresh(ctx);
        const recovery = !applied && this.storyEditor.isOpen();
        if (recovery) { this.render(); applied = true; }
        if (applied) { this.refreshStats.regionRefreshes += 1; this.applyTheme(false); }
        this.publishRefreshStats();
        this.recordUIUpdate(update, applied ? 'applied' : 'not-found', recovery ? 'story-editor-shell-recovery' : undefined);
        return applied ? 'applied' : 'not-found';
      }
      if (update.destination.kind === 'column') {
        const { instanceId, columnToken } = update.destination;
        const outcome = this.refreshColumnInstances([instanceId], columnToken) ? 'applied' : 'not-found';
        this.recordUIUpdate(update, outcome, outcome === 'not-found' ? 'column-target-missing' : undefined);
        return outcome;
      }
      if (update.hostId.startsWith('workspace.observations.')) {
        if (update.hostId === 'workspace.observations.chat-playback') this.refreshChatPanel();
        else if (update.hostId === 'workspace.observations.area-navigation') this.refreshPanels(['left']);
        else if (update.hostId === 'workspace.observations.achievement-records') {
          if (!refreshAchievementRows(this)) return 'not-found';
        }
        else return 'unsupported';
        this.recordUIUpdate(update, 'applied');
        return 'applied';
      }
      if (update.hostId.startsWith('workspace.editor-data.')) {
        if (!this.workbench.isOpen) return 'not-found';
        if (update.hostId === 'workspace.editor-data.pack-status') this.refreshWorkbenchPackStatus();
        else if (update.hostId === 'workspace.editor-data.content-change') this.refreshWorkbenchData(false);
        else if (update.hostId.startsWith('workspace.editor-data.record.')) {
          this.refreshWorkbenchData(false, update.hostId.slice('workspace.editor-data.record.'.length));
          if (update.reason === 'author-source-ready' && this.storyEditor.isOpen()) this.storyEditor.requestRefresh();
        } else return 'unsupported';
        this.recordUIUpdate(update, 'applied');
        return 'applied';
      }
      if (update.hostId === AREA_MAP_REGION) {
        const applied = this.areaMaps.apply();
        if (!applied && this.panelState.areaMapSession) this.render();
        if (applied) this.refreshStats.regionRefreshes += 1;
        this.publishRefreshStats();
        this.recordUIUpdate(update, applied ? 'applied' : 'not-found', applied ? undefined : 'area-map-root-recovery');
        return applied ? 'applied' : 'not-found';
      }
      if (update.hostId === MAP_ENTRY_WORKSPACE_REGION_HOST_ID) {
        const route = this.panelState.workspaceNavigation?.current;
        const entryRoute = !this.panelState.workspace && this.panelState.service === 'game' && route?.kind === 'map-entry'
          ? route
          : null;
        if (!entryRoute) {
          this.render();
          this.refreshStats.regionRefreshes += 1;
          this.publishRefreshStats();
          this.recordUIUpdate(update, 'applied', 'map-entry-route-ended-full-render');
          return 'applied';
        }
        if (!this.isMapEntrySourceAvailable(entryRoute.mapId)) {
          this.returnFromMapEntry();
          this.render();
          this.refreshStats.regionRefreshes += 1;
          this.publishRefreshStats();
          this.recordUIUpdate(update, 'applied', 'map-entry-source-invalid-restored-game');
          return 'applied';
        }
        const applied = this.refreshMapEntryWorkspaceRegion(entryRoute.mapId);
        if (!applied) this.render();
        this.refreshStats.regionRefreshes += 1;
        this.publishRefreshStats();
        this.recordUIUpdate(update, 'applied', applied ? undefined : 'map-entry-region-missing-full-render');
        return 'applied';
      }
      if (update.hostId === MAP_WORKSPACE_REGION_HOST_ID || update.hostId === MAP_ENCOUNTER_REGION_HOST_ID) {
        const route = this.panelState.workspaceNavigation?.current;
        const mapRoute = !this.panelState.workspace && this.panelState.service === 'game' && route?.kind === 'map'
          ? route
          : null;
        if (!mapRoute) {
          this.pendingMapRefreshRunId = null;
          this.render();
          this.refreshStats.regionRefreshes += 1;
          this.publishRefreshStats();
          this.recordUIUpdate(update, 'applied', 'map-route-ended-full-render');
          return 'applied';
        }

        if (update.hostId === MAP_ENCOUNTER_REGION_HOST_ID) {
          const fallbackReason = this.refreshMapEncounterRegion();
          if (fallbackReason === null) {
            this.refreshStats.regionRefreshes += 1;
            this.publishRefreshStats();
            this.recordUIUpdate(update, 'applied');
            return 'applied';
          }
          const refreshedMap = mapRoute.runId === this.pendingMapRefreshRunId && this.refreshMapWorkspaceRegion();
          if (!refreshedMap) {
            this.pendingMapRefreshRunId = null;
            this.render();
          }
          this.refreshStats.regionRefreshes += 1;
          this.publishRefreshStats();
          this.recordUIUpdate(update, 'applied', `map-encounter-${fallbackReason}-workspace-recovery`);
          return 'applied';
        }

        const refreshedMap = mapRoute.runId === this.pendingMapRefreshRunId && this.refreshMapWorkspaceRegion();
        if (!refreshedMap) {
          this.pendingMapRefreshRunId = null;
          this.render();
        }
        this.refreshStats.regionRefreshes += 1;
        this.publishRefreshStats();
        this.recordUIUpdate(update, 'applied', refreshedMap ? undefined : 'map-workspace-region-missing-full-render');
        return 'applied';
      }
      if (this.panelState.workspace?.type === 'operation' && update.hostId === OPERATION_WORKSPACE_REGION_HOST_ID) {
        const applied = this.refreshOperationWorkspaceRegion();
        if (applied) this.refreshStats.regionRefreshes += 1;
        this.publishRefreshStats();
        const outcome = applied ? 'applied' : 'not-found';
        this.recordUIUpdate(update, outcome, applied ? undefined : 'operation-region-missing');
        return outcome;
      }
      if (!this.panelState.workspace && this.panelState.service === 'game' && update.hostId === 'centerPanel.chat') {
        this.refreshChatPanel();
        this.refreshStats.regionRefreshes += 1;
        this.publishRefreshStats();
        this.recordUIUpdate(update, 'applied');
        return 'applied';
      }
      if (this.panelState.workspace?.type !== 'shop' || !SHOP_REGION_HOST_IDS.includes(update.hostId as typeof SHOP_REGION_HOST_IDS[number])) {
        this.recordUIUpdate(update, 'unsupported', 'region-host-unsupported');
        return 'unsupported';
      }
      const applied = this.refreshShopRegions([update.hostId]);
      const outcome = applied ? 'applied' : 'not-found';
      this.recordUIUpdate(update, outcome, applied ? undefined : 'region-host-missing');
      return outcome;
    }
    this.render();
    this.recordUIUpdate(update, 'applied');
    return 'applied';
  }

  private onDroppedUIUpdate(update: UIUpdate, reason: UIUpdateDropReason): void {
    this.refreshStats.droppedUpdates += 1;
    // A rejected update must not touch even the live root's diagnostic attributes.
    this.recordUIUpdate(update, 'dropped', reason);
  }

  private recordUIUpdate(update: UIUpdate, outcome: UIRefreshObservation['outcome'], fallbackReason?: string): void {
    const scope = update.type === 'structure' ? update.scope : update.type;
    this.refreshObservations.push({
      scope,
      reason: update.reason,
      surfaceKey: update.token.key,
      generation: update.token.generation,
      outcome,
      ...(fallbackReason ? { fallbackReason } : {}),
    });
    if (this.refreshObservations.length > 200) this.refreshObservations.shift();
  }

  private refreshSpotCard(spotId: string, instanceId?: string): boolean {
    const roots = instanceId ? [this.columns.node(instanceId)].filter((root): root is HTMLElement => Boolean(root)) : [this.root];
    const currentCards = roots.flatMap(root => [...root.querySelectorAll<HTMLElement>('[data-ui-spot-card]')]
      .filter(node => node.dataset.uiSpotCard === spotId));
    if (!currentCards.length) return false;
    const context = createThemedUIContext(this);
    const html = renderSpotCard(context, spotId);
    if (!html) return false;
    for (const current of currentCards) {
      if (elementMatchesMarkup(current, html)) continue;
      const root = current.closest<HTMLElement>('[data-column-instance]') ?? this.root;
      const focusSnapshot = captureFocusWithin(current);
      this.popovers.dismissBeforeRootMutation(current);
      current.outerHTML = html;
      const replacement = [...root.querySelectorAll<HTMLElement>('[data-ui-spot-card]')].find(node => node.dataset.uiSpotCard === spotId);
      if (!replacement) continue;
      bindInventoryActions(this, replacement);
      bindContactsActions(this, replacement);
      bindEntityPresentationActions(this, replacement);
      restoreFocusWithin(replacement, focusSnapshot);
    }
    this.applyTheme(false);
    return true;
  }

  private refreshEnhancementCard(enhancementId: string, instanceId?: string): boolean {
    const roots = instanceId ? [this.columns.node(instanceId)].filter((root): root is HTMLElement => Boolean(root)) : [this.root];
    const currentCards = roots.flatMap(root => [...root.querySelectorAll<HTMLElement>('[data-ui-enhancement-card]')]
      .filter(node => node.dataset.uiEnhancementCard === enhancementId));
    if (!currentCards.length) return false;
    const context = createThemedUIContext(this);
    const html = renderEnhancementCard(context, enhancementId);
    if (!html) return false;
    for (const current of currentCards) {
      if (elementMatchesMarkup(current, html)) continue;
      const root = current.closest<HTMLElement>('[data-column-instance]') ?? this.root;
      const focusSnapshot = captureFocusWithin(current);
      this.popovers.dismissBeforeRootMutation(current);
      current.outerHTML = html;
      const replacement = [...root.querySelectorAll<HTMLElement>('[data-ui-enhancement-card]')].find(node => node.dataset.uiEnhancementCard === enhancementId);
      if (!replacement) continue;
      bindContactsActions(this, replacement);
      bindInventoryActions(this, replacement);
      bindEntityPresentationActions(this, replacement);
      restoreFocusWithin(replacement, focusSnapshot);
    }
    this.applyTheme(false);
    return true;
  }

  private refreshAreaNavItem(key: string, instanceId?: string): boolean {
    const separator = key.indexOf(':');
    if (separator <= 0) return false;
    const kind = key.slice(0, separator);
    if (kind !== 'reachable') return false;
    const areaId = key.slice(separator + 1);
    const roots = instanceId ? [this.columns.node(instanceId)].filter((root): root is HTMLElement => Boolean(root)) : [this.root];
    const currentItems = roots.flatMap(root => [...root.querySelectorAll<HTMLElement>('[data-ui-area-nav]')]
      .filter(node => node.dataset.uiAreaNav === key));
    if (!currentItems.length) return false;
    const context = this.createPanelUIContext();
    const html = renderAreaNavItem(context, areaId, isReplayPresentationActive(this.panelState));
    if (!html) return false;
    for (const current of currentItems) {
      if (elementMatchesMarkup(current, html)) continue;
      const root = current.closest<HTMLElement>('[data-column-instance]') ?? this.root;
      const focusSnapshot = captureFocusWithin(current);
      this.popovers.dismissBeforeRootMutation(current);
      current.outerHTML = html;
      const replacement = [...root.querySelectorAll<HTMLElement>('[data-ui-area-nav]')].find(node => node.dataset.uiAreaNav === key);
      if (replacement instanceof HTMLButtonElement) {
        bindAreaTravelButton(this, replacement);
        restoreFocusWithin(replacement, focusSnapshot);
      }
    }
    return true;
  }

  private refreshShopRegions(hostIds: readonly string[]): boolean {
    const workspace = this.panelState.workspace;
    if (workspace?.type !== 'shop') return false;
    const uniqueHostIds = [...new Set(hostIds)].filter(hostId =>
      SHOP_REGION_HOST_IDS.includes(hostId as typeof SHOP_REGION_HOST_IDS[number]),
    );
    if (uniqueHostIds.length === 0) return false;

    const context = createThemedUIContext(this);
    this.collectColumns(context);
    const template = document.createElement('template');
    template.innerHTML = renderShopWorkspace(context, workspace).trim();
    let replaced = 0;
    for (const hostId of uniqueHostIds) {
      const current = this.findThemeHost(this.root, hostId);
      const next = this.findThemeHost(template.content, hostId);
      if (!current || !next) continue;
      const scrollPositions = new Map([...workspaceColumnScrollTargets(current)].map(([key, element]) => [key, element.scrollTop]));
      const focusSnapshot = captureFocusWithin(current);
      this.popovers.dismissBeforeRootMutation(current);
      current.outerHTML = next.outerHTML;
      const replacement = this.findThemeHost(this.root, hostId);
      if (replacement) {
        bindContactsActions(this, replacement);
        bindEntityPresentationActions(this, replacement);
        for (const [key, element] of workspaceColumnScrollTargets(replacement)) {
          const scrollTop = scrollPositions.get(key);
          if (scrollTop !== undefined) element.scrollTop = scrollTop;
        }
        restoreFocusWithin(replacement, focusSnapshot);
      }
      replaced += 1;
    }
    if (replaced === 0) return false;
    const shopFrame = this.columnFrames.get('shop');
    if (shopFrame) this.columns.adopt(this.root, context, shopFrame);
    this.refreshStats.regionRefreshes += 1;
    this.publishRefreshStats();
    this.applyTheme(false);
    return replaced === uniqueHostIds.length;
  }

  private refreshOperationWorkspaceRegion(): boolean {
    const pending = this.pendingOperationRefresh;
    const workspace = this.panelState.workspace;
    if (!pending || workspace?.type !== 'operation' || (pending.view && pending.view.runId !== workspace.runId)) return false;
    const current = this.root.querySelector<HTMLElement>('[data-workspace-frame="operation"]');
    if (!current) return false;

    const context = createThemedUIContext(this);
    const template = document.createElement('template');
    template.innerHTML = renderOperationWorkspace(context, pending.view, pending.notice).trim();
    const next = template.content.querySelector<HTMLElement>('[data-workspace-frame="operation"]');
    if (!next) return false;

    const oldStream = current.querySelector<HTMLElement>('[data-operation-log]');
    const oldScrollTop = oldStream?.scrollTop ?? 0;
    const oldAtBottom = oldStream
      ? oldStream.scrollHeight - oldStream.clientHeight <= 0
        || oldStream.scrollTop + oldStream.clientHeight >= oldStream.scrollHeight - 24
      : true;
    this.popovers.dismissBeforeRootMutation(current);
    morphOperationNode(current, next);
    if (!current.isConnected) return false;

    const nextStream = current.querySelector<HTMLElement>('[data-operation-log]');
    if (nextStream) {
      const max = Math.max(0, nextStream.scrollHeight - nextStream.clientHeight);
      nextStream.scrollTop = oldAtBottom ? max : Math.min(oldScrollTop, max);
    }

    let focusTarget: HTMLElement | null = null;
    const focus = pending.focus;
    if (focus?.type === 'action') {
      focusTarget = [...current.querySelectorAll<HTMLButtonElement>('[data-operation-action]')]
        .find(button => button.dataset.actorId === focus.actorId && button.dataset.actionId === focus.actionId) ?? null;
    } else if (focus?.type === 'clear') {
      focusTarget = [...current.querySelectorAll<HTMLButtonElement>('[data-operation-clear]')]
        .find(button => button.dataset.actorId === focus.actorId) ?? null;
      focusTarget ??= [...current.querySelectorAll<HTMLButtonElement>('[data-operation-action]')]
        .find(button => button.dataset.actorId === focus.actorId) ?? null;
    } else if (focus?.type === 'commit') {
      focusTarget = current.querySelector<HTMLButtonElement>('[data-operation-commit], [data-operation-scene-submit], [data-operation-scene-commit], [data-operation-reward], [data-operation-route]:not(:disabled)') ?? null;
    }
    if (pending.notice) focusTarget = current.querySelector<HTMLElement>('[data-operation-command-notice]') ?? focusTarget;
    if (focusTarget instanceof HTMLButtonElement && focusTarget.disabled) focusTarget = null;
    focusTarget ??= current.querySelector<HTMLElement>('[data-operation-command-notice]');
    focusTarget ??= current.querySelector<HTMLElement>('[data-operation-commit-dock]');
    if (focusTarget) {
      if (focusTarget.matches('[data-operation-commit-dock]')) focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
    }

    this.pendingOperationRefresh = null;
    this.applyTheme(false);
    return true;
  }

  private refreshMapEntryWorkspaceRegion(mapId: string): boolean {
    const route = this.panelState.workspaceNavigation?.current;
    if (this.panelState.workspace || this.panelState.service !== 'game'
      || route?.kind !== 'map-entry' || route.mapId !== mapId) return false;
    const current = [...this.root.querySelectorAll<HTMLElement>('[data-map-entry-workspace]')]
      .find(region => region.dataset.mapId === mapId);
    if (!current) return false;
    const context = createThemedUIContext(this);
    const view = this.game.mapRun.getEntryView(mapId);
    const template = document.createElement('template');
    template.innerHTML = renderMapEntryWorkspace(context, mapId, view, this.panelState).trim();
    const next = template.content.querySelector<HTMLElement>('[data-map-entry-workspace]');
    if (!next || next.dataset.mapId !== mapId) return false;

    const scrollPositions = [...current.querySelectorAll<HTMLElement>('[data-scroll-owner="content-region"]')]
      .map(element => ({ element, top: element.scrollTop, left: element.scrollLeft }));
    const active = document.activeElement;
    const focusWasInside = active instanceof HTMLElement && current.contains(active);
    const focusKey = focusWasInside ? active.dataset.mapFocusKey : undefined;

    patchMapDOM(current, next, range => this.popovers.dismissBeforeRootMutation(range));
    for (const entry of scrollPositions) {
      if (!entry.element.isConnected) continue;
      entry.element.scrollTop = entry.top;
      entry.element.scrollLeft = entry.left;
    }
    if (focusWasInside && (document.activeElement !== active || !active.isConnected || (active instanceof HTMLButtonElement && active.disabled))) {
      const replacement = focusKey
        ? [...current.querySelectorAll<HTMLElement>('[data-map-focus-key]')].find(element =>
          element.dataset.mapFocusKey === focusKey && !(element instanceof HTMLButtonElement && element.disabled))
        : null;
      const fallback = replacement
        ?? current.querySelector<HTMLElement>('[data-map-focus-key="entry-primary"]:not(:disabled)')
        ?? current.querySelector<HTMLElement>('.map-entry-workspace__notice');
      if (fallback) {
        if (!fallback.matches('button, a, input, select, textarea, [tabindex]')) fallback.tabIndex = -1;
        fallback.focus({ preventScroll: true });
      }
    }
    this.popovers.retainIfAnchored();
    this.applyTheme(false);
    return true;
  }

  private refreshMapWorkspaceRegion(): boolean {
    const runId = this.pendingMapRefreshRunId;
    const route = this.panelState.workspaceNavigation?.current;
    if (!runId || this.panelState.workspace || this.panelState.service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return false;
    const current = [...this.root.querySelectorAll<HTMLElement>('[data-map-workspace-region]')]
      .find(region => region.dataset.mapRunId === runId);
    if (!current) return false;

    // One detached snapshot supplies all consumers across the three columns.
    const context = createThemedUIContext(this, undefined, {
      entriesFor: (targetRunId, targetView, ctx) => this.syncMapFlow(targetRunId, targetView, ctx),
    });
    const view = this.game.mapRun.getWorkspaceView(runId);
    const template = document.createElement('template');
    template.innerHTML = renderMapWorkspace(context, runId, view).trim();
    const next = template.content.querySelector<HTMLElement>('[data-map-workspace-region]');
    if (!next || next.dataset.mapRunId !== runId) return false;

    // 中部信息流单独交给共享滚动：贴底才跟随新条目，否则按实例键保持阅读锚点。
    const feed = current.querySelector<HTMLElement>('[data-map-region-key="talk-feed"]');
    if (feed) this.mapFeedScroll.capture(feed);
    const scrollPositions = [...current.querySelectorAll<HTMLElement>('[data-scroll-owner="content-region"]')]
      .filter(element => element !== feed)
      .map(element => ({ element, top: element.scrollTop, left: element.scrollLeft }));
    // 只有真正新增的条目才谈“跟随”；原位刷新同一回执 / 数值不改变阅读位置。
    const previousEntryKeys = new Set([...current.querySelectorAll<HTMLElement>('[data-flow-entry-key]')]
      .map(element => element.dataset.flowEntryKey));
    const hasNewEntries = [...next.querySelectorAll<HTMLElement>('[data-flow-entry-key]')]
      .some(element => !previousEntryKeys.has(element.dataset.flowEntryKey));
    const active = document.activeElement;
    const focusWasInside = active instanceof HTMLElement && current.contains(active);
    const focusKey = focusWasInside ? active.dataset.mapFocusKey : undefined;

    patchMapDOM(current, next, range => this.popovers.dismissBeforeRootMutation(range));
    for (const entry of scrollPositions) {
      if (!entry.element.isConnected) continue;
      entry.element.scrollTop = entry.top;
      entry.element.scrollLeft = entry.left;
    }
    if (feed?.isConnected) this.mapFeedScroll.restore(feed, { mode: 'anchor', follow: hasNewEntries });
    if (focusWasInside && (document.activeElement !== active || !active.isConnected || (active instanceof HTMLButtonElement && active.disabled))) {
      if (active.isConnected && !(active instanceof HTMLButtonElement && active.disabled)) active.focus({ preventScroll: true });
      else restoreMapEncounterFocus(current, focusKey);
    }
    this.pendingMapRefreshRunId = null;
    this.popovers.retainIfAnchored();
    this.applyTheme(false);
    this.mapRelations.reconcile();
    return true;
  }

  /** An Encounter update now coordinates its party, feed/dock and enemy consumers. */
  private refreshMapEncounterRegion(): string | null {
    return this.refreshMapWorkspaceRegion() ? null : 'workspace-region-missing';
  }

  /** 取得（或按 Run 身份重建）Map 的 UI 临时流；Run 变更时清理旧序列。 */
  private ensureMapFlow(runId: string, port: MapFlowTextPort): MapFlowModel {
    if (this.mapFlow?.runId !== runId) {
      this.mapFlow?.model.dispose();
      this.mapFlow = { runId, model: new MapFlowModel(runId, port) };
    }
    return this.mapFlow.model;
  }

  /** 渲染期校正基线：同一 View 只做原位更新，不重排既有条目。 */
  private syncMapFlow(runId: string, view: MapRunWorkspaceView, ctx: UIContext): readonly FlowEntry[] {
    return this.ensureMapFlow(runId, ctx).sync(view);
  }

  /** 离开 Run / 读档 / 销毁：清空 UI 临时序列与信息流滚动状态。 */
  private disposeMapFlow(): void {
    this.mapRelations.reset();
    this.mapFlow?.model.dispose();
    this.mapFlow = null;
    this.mapFeedScroll.reset();
  }

  private findThemeHost(root: ParentNode, hostId: string): HTMLElement | null {
    return [...root.querySelectorAll<HTMLElement>('[data-theme-host-id]')]
      .find(node => node.dataset.themeHostId === hostId) ?? null;
  }

  /** 同步运行时主题层（player/area/student）到当前状态：须在生成依赖它的 UI 之前调用（委托 controller-theme）。 */
  private syncRuntimeTheme(forceLegacy=false): void {
    syncRuntimeThemeImpl(this,forceLegacy);
  }

  /** Init 选择界面模式：由当前流程决定（新建 vs 重启/重选），替代从 activeInit 推断。 */
  initSelectMode(): InitSelectMode {
    return initSelectModeImpl(this);
  }

  /** 全量渲染选择页（节点图，默认聚焦世界线节点）。 */
  renderInitSelect(): void {
    renderInitSelectImpl(this);
  }

  /** 离开世界线后先停在该 Init 的概览，由玩家决定重新进入或返回星图。 */
  renderInitOverview(initId: string | null): void {
    this.selectorPage.restoreInitSelection(initId);
    renderInitSelectImpl(this);
    if (initId) this.selectorPage.openInitOverview(initId, { animate: false });
  }

  /** 全量渲染选择页（默认聚焦全局强化节点，mid-game 热插拔入口）。 */
  renderGlobalEnhancementSelect(): void {
    renderGlobalEnhancementSelectImpl(this);
  }

  /** 绑定世界线节点详情 CTA（进入 / 购买）。 */
  bindDetailActions(): void {
    bindDetailActionsImpl(this);
  }

  /** 绑定全局强化节点详情 CTA（购买 / 停用）。 */
  bindGlobalEnhancementDetailActions(): void {
    bindGlobalEnhancementDetailActionsImpl(this);
  }

  /** 绑定选择页顶栏共用交互（读档 / 返回游戏）。 */
  bindSelectorCommonActions(): void {
    bindSelectorCommonActionsImpl(this);
  }

  /** 从强化面板进入全局强化选择页（mid-game 热插拔入口）。 */
  openGlobalEnhancementSelect(): void {
    this.renderGlobalEnhancementSelect();
  }

  /**
   * 重置会话 UI：三种进入世界线的方式（新游戏 / 保存式重启 / 不保存式重启 / 读档）
   * 都回到一致的默认页面（左=区域、中=聊天、右=Spot），聊天流清空。
   */
  resetSessionPanel(): void {
    this.disposeShopWorkspace();
    this.disposeMapFlow();
    this.themeFloatOpen = false;
    this.nextSystemSources=[];this.nextSystemResume=undefined;this.panelState.nextSettingsSection=undefined;
    resetSessionPanelImpl(this);
  }

  /** 截断聊天历史到上限（保留最近 N 条）。 */
  trimHistory(entries: ChatEntry[]): ChatEntry[] {
    return trimHistoryImpl(this, entries);
  }

  /** 保存前：把各聊天沙盒 + 一般聊天历史（限 N 条）写入 SaveData。 */
  withHistories<T extends Pick<SaveData, 'chatHistories'>>(data: T): T {
    this.flushRewardChatsNow(); // 存档前先落账，延迟中的奖励通知不丢
    return withHistoriesImpl(this, data);
  }

  /** 读档后：把持久化的聊天历史恢复到各沙盒（需在 resetSessionPanel 清空之后调用）。 */
  restoreHistories(data: Pick<SaveData, 'chatHistories'>): void {
    restoreHistoriesImpl(this, data);
  }

  /** Enters the chosen run (creating it only if absent), without erasing account facts. */
  enterInit(initId: string): void | Promise<void> {
    this.themeFloatOpen = false;
    const finish = (entered: boolean) => {
      if (this.destroyed) return;
      if (!entered || this.game.state.activeInit !== initId) {
        this.toast.show('无法进入该世界线；若正式存档已变化，请重新打开', 'error');
        return;
      }
      this.started = true;
      this.navigateToService('game');
      this.commands.start();
      resetSessionPanelImpl(this);
      const name = createUIContext(this.game).escapeHtml(this.game.world.inits.get(initId)?.name ?? initId);
      this.toast.show(`已进入 <b>${name}</b>`, 'success');
      this.render();
    };
    const result = this.commands.enterInit(initId);
    return typeof result === 'boolean' ? finish(result) : result.then(finish, () => {
      if (!this.destroyed) this.toast.show('暂未确认切线结果，请重新打开正式进度核查。', 'error');
    });
  }

  parkInit(): void {
    const initId = this.game.state.activeInit;
    if (!initId || !this.commands.parkInit()) {
      this.toast.show('无法停放当前轮，请先完成未决操作', 'error');
      return;
    }
    this.started = false;
    resetSessionPanelImpl(this);
    this.toast.show('已停放当前轮，可随时返回', 'info');
    this.renderInitOverview(initId);
  }

  previewRetireInitRun(initId: string): void {
    const preview = this.commands.previewRetireInitRun(initId);
    if (preview.status === 'blocked') {
      this.toast.show(preview.reason === 'no-run' ? '这条世界线没有已开始的轮次' : '有未决进度，请先完成当前操作', 'error');
      return;
    }
    const name = this.game.world.inits.get(initId)?.name ?? initId; // The modal escapes its title.
    const navigation = this.panelState.workspaceNavigation;
    const route = this.getCurrentSurfaceToken().key;
    // A normal refresh can replace the star map DOM while its body-level modal remains open.
    const stillHere = () => !this.destroyed && this.root.isConnected
      && this.panelState.workspaceNavigation === navigation && this.getCurrentSurfaceToken().key === route;
    const dialog = this.modal.open({
      title: `彻底重开：${name}`,
      body: `<p>保留：${preview.retain.join('、')}。</p><p>清除：${preview.remove.join('、')}。</p>
        <p>以确认时为准：等待期间增加的收益和未结算的离线时间也会清除。${preview.unclaimedOffline ? '这轮当前已有未结算的离线时间。' : ''}</p>
        <p>此次操作不是删除档案。下次进入这条线时才会新建一轮。</p>`,
      footer: '<button class="toolbar-button modal-close">取消</button><button class="primary-button" data-modal-action="retire-run">确认彻底重开</button>',
      onAction: async action => {
        if (action !== 'retire-run' || !dialog.isConnected) return;
        this.modal.close();
        if (!stillHere()) return;
        try {
          const result = await this.commands.confirmRetireInitRun(preview);
          if (!stillHere()) return;
          if (result.status !== 'retired') {
            const message = result.reason === 'stale-preview' || result.reason === 'no-run'
              ? '这份确认已失效，原轮次或当前游戏已变化。请重新选择。'
              : result.reason === 'pending-progress' ? '当前有进度操作尚未完成，请稍后再试。' : '重开未完成，原进度仍保留。';
            this.toast.show(message, 'error');
            return;
          }
          this.started = Boolean(this.game.state.activeInit);
          if (!this.started) resetSessionPanelImpl(this);
          this.toast.show('已清除所选轮次；下次进入才会开启新轮', 'info');
          this.renderInitOverview(initId);
        } catch {
          if (stillHere()) this.toast.show('暂未核定重开结果，请重新打开游戏确认存档。', 'error');
        }
      },
    });
  }

  /** 当前活跃聊天流（对话空间打开时 = 该学生的流；否则 = 一般聊天流）。 */
  activeStream(): ChatEntry[] {
    return this.chat.activeStream(this.panelState);
  }

  /** 记录聊天流条目，维持上限（路由到当前活跃流：一般聊天 / 学生对话空间）。 */
  pushChat(entry: Omit<ChatEntry, 'id' | 'timestamp'>): void {
    this.chat.push(this.panelState, entry);
  }

  /** #app 内全部 data-* 事件绑定（按域委托 controller-actions-*，render 后调用）。 */
  private bindActions(): void {
    this.bindEditorWorkbench();
    bindTopBarActions(this);
    bindContactsActions(this);
    bindThemeActions(this);
    bindEntityPresentationActions(this);
    bindStoryActions(this);
    bindInventoryActions(this);
    bindVariantTrainingActions(this);
    bindSaveActions(this);
    bindOperationActions(this);
  }

  private bindEditorWorkbench(): void {
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    this.editorWorkbenchBinding?.abort();
    this.editorWorkbenchBinding = undefined;
    if (!shell) return;
    this.workbench.reflectFileVersionView(shell);
    const abort = new AbortController();
    this.editorWorkbenchBinding = abort;
    const guardCommand = (event: Event) => {
      const command = event.type === 'click' && event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('button[data-editor-workspace-action="author-file-version"],button[data-authoring-action]') : null;
      if (command && this.workbench.ownsCommand(command)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const blocked = this.workbench.dispatchCommand(this.createPanelUIContext(), command,
          this.captureActiveWorkbenchView(true), () => this.refreshWorkbenchFileView());
        if (blocked) this.toast.show(blocked, 'error');
        return;
      }
      const control = event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-workbench-ribbon-owner]') : null;
      if (!control || this.workbench.guardRibbonCommand(control)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    for (const type of ['click', 'change']) shell.addEventListener(type, guardCommand, { capture: true, signal: abort.signal });
    const frame = shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const rememberFocus = () => {
      if (!frame || this.workbench.transitionInProgress) return;
      if (shell.hasAttribute('data-author-file-history')) return;
      const id = this.browseInstances.activeId;
      const focus = this.captureDocumentFocus(frame);
      if (id && focus) this.workbenchFocus.set(id, focus);
    };
    for (const event of ['focusin', 'select', 'input', 'pointerup']) {
      frame?.addEventListener(event, rememberFocus, { signal: abort.signal });
    }
    const packQuery = this.host.packs;
    const unbindPackStatus = packQuery.onPackOrganizationChange?.(() => {
      if (!abort.signal.aborted) this.requestWorkbenchProjection('pack-status');
    });
    if (unbindPackStatus) abort.signal.addEventListener('abort', unbindPackStatus, { once: true });
    const refreshWorldResources = () => {
      if (!abort.signal.aborted) this.requestWorkbenchProjection('content-change');
    };
    for (const event of ['initDefinitionChanged', 'areaDefinitionChanged', 'spotDefinitionChanged'] as const) {
      abort.signal.addEventListener('abort', this.host.events.observe(event, refreshWorldResources), { once: true });
    }
    const locateInstance = (id: string, destination: 'type' | 'path') => {
      if (!this.workbench.isOpen) return;
      if (!this.locateWorkbenchInstance(id as BrowseInstanceId, destination)) this.toast.show('当前资源在该导航中没有可定位的位置。', 'error');
    };
    const activeProvider = this.browseInstances.active?.providerKey;
    const storyRoute = this.workbench.isOpen && activeProvider === 'story';
    const storyBinding: Pick<EditorWorkspaceBinding, 'onBeforeViewChange' | 'onViewChange'> = storyRoute ? this.storyEditor.workspaceViewBinding() : {};
    bindEditorWorkspace(this.root, abort.signal, {
      edges: editorWorkspaceEdges(['left', 'center', 'right']),
      onBeforeViewChange: (from, to) => {
        if (storyBinding.onBeforeViewChange) storyBinding.onBeforeViewChange(from, to);
        else {
          this.captureActiveWorkbenchScroll();
          editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'capture');
        }
      },
      onModeChange: () => {
        editorLayout.rememberSurface(true);
        if (storyRoute) this.storyEditor.onWorkbenchModeChange();
        else this.render();
      },
      onViewChange: view => {
        if (storyBinding.onViewChange) storyBinding.onViewChange(view);
        else {
          this.restoreActiveWorkbenchScroll();
          editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'restore');
        }
      },
      onToggleTheme: () => { this.themeFloatOpen = !this.themeFloatOpen; this.restoreThemeFloat(); },
      onExit: () => this.closeEditorWorkspace(),
    });
    const middleTab = (event: MouseEvent) => event.button === 1 && event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-editor-tab]')?.dataset.editorTab : undefined;
    shell.addEventListener('mousedown', event => {
      if (middleTab(event)) event.preventDefault();
    }, { signal: abort.signal });
    shell.addEventListener('auxclick', event => {
      const id = middleTab(event);
      if (!id) return;
      event.preventDefault();
      event.stopPropagation();
      this.closeEditorBrowseInstance(id);
    }, { signal: abort.signal });
    shell.addEventListener('click', event => {
      const element = event.target instanceof Element ? event.target : null;
      const button = element?.closest<HTMLButtonElement>('[data-editor-workspace-action]');
      const action = button?.dataset.editorWorkspaceAction;
      const type = button?.dataset.editorWorkType;
      const instanceId = button?.dataset.editorInstance;
      if (action === 'retry-resource' || action === 'close-resource') {
        const pending = this.workbench.pendingResource();
        if (!pending || !button?.isConnected || !shell.contains(button)) return;
        event.preventDefault(); event.stopPropagation();
        if (action === 'close-resource') this.closeEditorBrowseInstance(pending.active.id);
        else if (this.workbench.pendingSources().includes(pending.active)) {
          this.resolveWorkbenchSources([pending.active], true);
        } else this.transitionWorkbench(rollback => {
          const seed = this.workbenchDescriptionSeed(pending.target);
          if (!seed || !this.browseInstances.resolvePending(pending.active, seed, candidate => {
            this.prepareWorkbenchTarget(candidate, rollback);
            return { ok: true, value: undefined };
          })) throw new Error('原资源仍不可用，请检查来源或工具。');
        });
        return;
      }
      if (action === 'locate-instance' && instanceId) {
        event.preventDefault(); event.stopPropagation();
        button?.closest<HTMLElement>('[popover]')?.hidePopover?.();
        locateInstance(instanceId, button?.dataset.editorLocation === 'path' ? 'path' : 'type');
        return;
      }
      const definitionEditor = element?.closest<HTMLButtonElement>('[data-working-definitions]');
      if (definitionEditor?.dataset.workingDefinitions) {
        event.preventDefault(); event.stopPropagation();
        const runtime = this.workbenchContentRuntime;
        if (runtime) {
          const recordId = definitionEditor.dataset.workingDefinitions;
          const instanceId = this.browseInstances.activeId;
          const manage = this.activePackManagementSelection();
          const revision = packQuery.getRunningPackRevision?.();
          const available = () => this.browseInstances.activeId === instanceId
            && (manage ? this.activePackManagementSelection() === manage && manage.selectedPackId === recordId
              && !this.packInteractionBlocked() : runtimePackAvailable(packQuery, recordId, revision));
          openPackWorkingDefinitions(this, runtime, recordId,
            definitionEditor.dataset.workingTable, definitionEditor.dataset.workingId, available);
        }
        else this.toast.show('工作文件存储不可用。', 'error');
        return;
      }
      const directoryCommand = element?.closest<HTMLButtonElement>('[data-editor-directory="browse"], [data-editor-directory="story"], [data-editor-directory="entry"]');
      if (directoryCommand) {
        event.preventDefault(); event.stopPropagation();
        if (directoryCommand.dataset.editorDirectory === 'browse') {
          this.openStoryDirectoryResource(this.storyEditor.directoryRootResource());
        } else {
          const request = this.storyEditor.directoryArchiveRequest();
          if (!request || !this.openStoryDirectoryResource(request.resource, request.target)) {
            this.toast.show('无法归档当前文档；目录内容与文档草稿均已保留。', 'error');
          }
        }
        return;
      }
      if (action === 'story-home') {
        event.preventDefault(); event.stopPropagation();
        this.openWorkbenchHome({ view: 'blank', kind: 'story' });
        return;
      }
      const review = element?.closest<HTMLButtonElement>('button[data-pack-diagnostic-review]');
      if (review && shell.contains(review) && !review.disabled) {
        event.preventDefault(); event.stopPropagation();
        const id = review.dataset.packDiagnosticReview;
        if (id && this.activePackManagementSelection()?.selectedPackId === id) this.openAuthorMaintenance(id);
        else this.toast.show('数据包选择已变化，请重新选择。', 'error');
        return;
      }
      const packRecord = element?.closest<HTMLElement>('[data-editor-pack-record]')?.dataset.editorPackRecord;
      if (packRecord) {
        event.preventDefault(); event.stopPropagation();
        const entry = findPackManagementRecord(this.packManagementEntries(), packRecord);
        if (entry) this.openWorkbenchToolRecord(packManagementRecordSeed(packRecord, entry));
        else this.toast.show('数据包记录已不可用。', 'error');
        return;
      }
      const tool = action === 'work-type' && type ? this.workbench.tool(type) : undefined;
      if (tool) {
        event.preventDefault(); event.stopPropagation(); this.openWorkbenchHome({ view: 'blank', kind: tool.id }); return;
      }
      const workType = action === 'work-type' && type && this.workbench.navigation(type);
      if (workType) {
        event.preventDefault(); event.stopPropagation();
        if (this.setActiveEditorExplorer(workType.id, undefined, true)) {
          const mountedShell = this.root.querySelector<HTMLElement>('[data-editor-workspace]') ?? shell;
          if (editorWorkspaceFoldedEdges(mountedShell).has('left')) {
            setEditorWorkspaceFolded(mountedShell, 'left', false);
            applyEditorWorkspaceWidths(mountedShell, editorLayout.state, mountedShell.dataset.editorWorkspaceView as EditorWorkspaceView);
            editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'restore');
          }
        }
        return;
      }
      if (element?.closest('[data-world-editor-leave]')) {
        event.preventDefault(); event.stopPropagation(); this.closeEditorWorkspace(); return;
      }
      if ((action === 'activate' || action === 'close') && button?.dataset.editorInstance) {
        event.preventDefault(); event.stopPropagation();
        if (action === 'activate') this.activateEditorBrowseInstance(button.dataset.editorInstance);
        else this.closeEditorBrowseInstance(button.dataset.editorInstance);
        return;
      }
      const currentReference = element?.closest<HTMLButtonElement>('button[data-author-semantic-reference]');
      if (currentReference) {
        event.preventDefault(); event.stopPropagation();
        const view = this.workbench.authorFileView();
        let target: unknown;
        try { target = JSON.parse(currentReference.dataset.authorSemanticReference ?? ''); } catch { return; }
        if (!(view.declaration ? view.declaration.mode === 'current' || view.declaration.choice : view.historical)
          || !Array.isArray(target) || target.length !== 3 || target[0] !== view.generation
          || !Array.isArray(target[1]) || target[1].some(table => typeof table !== 'string')
          || typeof target[2] !== 'string') return;
        const [tables, id] = [target[1] as string[], target[2]];
        const result = view.semanticReference?.resolve(tables, id);
        if (result?.kind !== 'one' || !this.openAuthorContent(result.content, { ownerRecordId: result.owner })) {
          this.toast.show('无法打开引用目标；原标签未改变。', 'error');
        }
        return;
      }
      if (action === 'return-location') {
        event.preventDefault(); event.stopPropagation();
        if (!this.returnWorkbenchLocation()) this.toast.show('上一工作台位置已不可返回；当前窗口未改变。', 'error');
        return;
      }
      if (action === 'duplicate' || action === 'locate-world') {
        event.preventDefault(); event.stopPropagation();
        const handled = action === 'duplicate'
          ? this.workbench.duplicateActive()
          : this.browseInstances.active?.providerKey === worldBrowseProviderKey && this.locateActiveEditorResource('type');
        if (!handled) this.toast.show('当前资源无法执行此操作。', 'error');
        else if (action === 'duplicate') this.flushUIUpdates();
        return;
      }
      const resourceNode = element?.closest<HTMLElement>('[data-editor-resource-provider][data-editor-resource-key]');
      if (resourceNode) {
        const request = editorResourceOpenRequest(resourceNode,
          resourceNode.dataset.editorResourceOrigin === 'instance-link' ? 'instance-link' : 'explorer-placement');
        if (request) {
          event.preventDefault(); event.stopPropagation();
          this.dispatchEditorResource(request);
        }
      }
    }, { signal: abort.signal });
  }

  openAuthorDeclaration(record: string, table: string, id: string, path?: string, locate = false): boolean {
    const owner = this.host.packs.getRunningPackSources?.().find(source => source.packRecordId === record);
    if (!owner) return false;
    const index = this.authoringProjectIndex();
    const resolved = table === 'storyEntries' ? index?.resolveReference(record, ['storyEntries'], id, owner.modName) : undefined;
    if (resolved?.kind === 'unique' && resolved.row.contentId) {
      return this.openAuthorContent(resolved.row.contentId, { ownerRecordId: record, path, locate });
    }
    return isContentType(table) && this.openAuthorContent({ mod: owner.modName, type: table, id },
      { ownerRecordId: record, path, locate });
  }

  /** All declaration navigation resolves a logical address; physical paths are optional dialog witnesses. */
  openAuthorContent(content: ContentId, options: { ownerRecordId?: string; path?: string; locate?: boolean } = {}): boolean {
    if (!this.workbench.isOpen || this.packInteractionBlocked()) return false;
    const owners = (this.host.packs.getRunningPackSources?.() ?? []).filter(pack => pack.modName === content.mod);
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
    if ((!declaration && this.workbenchContentRuntime?.workingCopies.owns(record))
      || (path && declaration?.record.source.path !== path)) return false;
    if (table === 'gearConfig' || table === 'characterPersistConfig' || table === 'affectionConfig') {
      const seed = id === table && settingDocumentSeed(this, record, table);
      return Boolean(seed && this.openWorkbenchToolRecord(seed));
    }
    const sourceKey = 'pack:' + record;
    const open = (request: EditorResourceOpenRequest) => locate ? this.navigateEditorResource(request) : this.dispatchEditorResource(request);
    if (table === 'storyDirectories') {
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

  /** Tree clicks and search hits carry placement context, then resolve the same logical declaration. */
  private resolveAuthorExplorerRequest(request: EditorResourceOpenRequest): EditorResourceOpenRequest | undefined {
    if (request.content || !request.sourceKey?.startsWith('pack:')) return request;
    const record = request.sourceKey.slice(5);
    if (!this.workbenchContentRuntime?.workingCopies.owns(record)) return request;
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
    if (this.workbench.transitionInProgress || this.packInteractionBlocked()) return false;
    const resolved = this.resolveAuthorExplorerRequest(request);
    const opened = Boolean(resolved && this.workbench.openResource(resolved));
    if (!opened) this.toast.show('资源未能打开；已保留当前工作区和目录选择。', 'error');
    return opened;
  }

  /** Cancel a deferred external navigation when a newer intent, display or source takes over. */
  prepareWorkbenchNavigation(): () => boolean {
    const revision = this.host.packs.getRunningPackRevision?.();
    const intent = this.workbench.invalidateIntent();
    const active = this.browseInstances.activeId;
    const route = this.panelState.workspaceNavigation?.current;
    const session = this.workbench.session;
    const rail = this.workbench.activeExplorerType;
    return () => !this.destroyed && this.workbench.intent === intent && this.workbench.session === session
      && this.browseInstances.activeId === active && this.workbench.activeExplorerType === rail
      && this.panelState.workspaceNavigation?.current === route && this.host.packs.getRunningPackRevision?.() === revision;
  }

  /** Owns view publication, not the lifetime of an accepted author write. */
  captureActiveWorkbenchView(ignoreFileSource = false): () => boolean {
    const { session } = this.workbench;
    const generation = this.workbench.authorFileView().generation;
    const active = this.browseInstances.active;
    const intent = this.workbench.intent;
    const revision = this.host.packs.getRunningPackRevision?.();
    return () => Boolean(session && active) && !this.destroyed && session === this.workbench.session
      && active?.id === this.browseInstances.activeId && active?.state === this.browseInstances.active?.state
      && (ignoreFileSource || generation === this.workbench.authorFileView().generation)
      && this.workbench.intent === intent && revision === this.host.packs.getRunningPackRevision?.() && !this.packInteractionBlocked();
  }

  private locating?: { readonly request: EditorResourceOpenRequest; readonly location: WorkbenchLocation };

  /** The registered Provider and the Explorer install one candidate, or neither changes. */
  navigateEditorResource(request: EditorResourceOpenRequest): boolean {
    if (this.locating || this.workbench.transitionInProgress || this.packInteractionBlocked()) return false;
    const origin = this.captureWorkbenchNavigation();
    const location: WorkbenchLocation = {};
    this.locating = { request, location };
    try {
      const resolved = this.resolveAuthorExplorerRequest({ ...request, locate: true });
      if (!resolved || !this.workbench.openResource(resolved) || !location.target) {
        this.toast.show('无法在指定来源定位目标：目录尚未就绪，或声明已卸载、删除或有冲突。', 'error');
        return false;
      }
      const moved = this.revealWorkbenchLocation(location);
      if (moved) this.rememberWorkbenchMove(origin, location);
      return moved;
    } finally { this.locating = undefined; }
  }

  private openEntityResource(request: EditorResourceOpenRequest): boolean {
    const record = request.sourceKey?.startsWith('pack:') ? request.sourceKey.slice(5) : undefined;
    const { kind, id, resourceKey } = request.resource;
    const field = kind as keyof typeof documentFields;
    if (!record || !Object.prototype.hasOwnProperty.call(documentFields, field) || resourceKey !== declarationAddress(record, field, id)) return false;
    const matches = entityRows(this, [field]).filter(row => row.record === record && row.key === id);
    return matches.length === 1 && (!request.declarationPath || matches[0].path === request.declarationPath)
      && this.openWorkbenchToolRecord(documentSeed(matches[0]));
  }

  private openRecoveryResource(request: EditorResourceOpenRequest): boolean {
    const recovery = prepareRuntimeEditorRecovery(this, request);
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
      this.flushUIUpdates();
    }
    return opened;
  }

  private openWorldResourceRequest(request: EditorResourceOpenRequest): boolean {
    const activeWorld = this.activeWorldBrowseInstance();
    if (request.origin === 'instance-link' && activeWorld && !this.activeWorldTarget(this.createPanelUIContext())) return false;
    const target = resolveWorldResourceRequest(request);
    if (!target) return false;
    const ctx = this.createPanelUIContext();
    const requestedPack = request.sourceKey?.startsWith('pack:') ? request.sourceKey.slice(5) : undefined;
    if (request.sourceKey !== undefined && request.sourceKey !== '' && !requestedPack) return false;
    if (requestedPack) {
      const source = this.worldAuthoringSources(ctx).find(item => item.packRecordId === requestedPack);
      const copyExists = this.workbenchContentRuntime?.workingCopies.owns(requestedPack) ?? false;
      if (copyExists ? !source : runtimeWorldPack(ctx, target) !== requestedPack) return false;
    } else if (request.sourceKey === '') {
      const owner = runtimeWorldPack(ctx, target);
      if (owner && (!request.locate || this.workbenchContentRuntime?.workingCopies.owns(owner))) return false;
    }
    return this.openWorldResource(target, request.origin === 'external' && !request.locate, request.sourceKey);
  }

  openStoryDirectoryResource(resource: StoryDirectoryBrowseState['management']['resource'], archiveTarget?: StoryDirectoryBrowseState['management']['archiveTarget']): boolean {
    if (!this.workbench.isOpen || this.packInteractionBlocked()) return false;
    if (resource.ownerModName && !resource.sourceKey) {
      const query = this.host.packs;
      if ((query.getRunningPackId || query.getRunningStoryPackId) && !runtimePackId(query, resource.ownerModName)) return false;
    }
    const seed = this.storyEditor.createDirectoryBrowseSeed(resource, archiveTarget);
    if (!seed) return false;
    return this.transitionWorkbench((rollback, prepareLeave) => {
      const opened = this.browseInstances.openTarget(seed, candidate => {
        const leaving = prepareLeave();
        if (!leaving.ok) return leaving;
        this.prepareWorkbenchTarget(candidate, rollback);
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
    return this.transitionWorkbench((rollback, prepareLeave) => {
      const ready = prepareLeave();
      if (!ready.ok) throw new Error(ready.message);
      const prepare = (candidate: BrowseInstance<EditorBrowseInstanceState>) => {
        this.prepareWorkbenchTarget(candidate, rollback, options.allowUnavailable ?? false);
        return ready;
      };
      const opened = duplicate ? this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepare)
        : this.browseInstances.openTarget(seed, prepare, options.refreshOnReuse
          ? (_current, requestedSeed) => ({ ok: true, value: requestedSeed }) : undefined);
      if (!opened.ok) throw new Error(opened.message);
      if (options.advanced) editorLayout.setMode('advanced');
      if (replace && replace !== opened.value.id) this.browseInstances.close(replace);
      if (entering && explorer) this.workbench.activeExplorerType = explorer;
    });
  }

  private refreshWorldDetail(ctx: UIContext, session: WorldBrowserSession): void {
    if (this.packInteractionBlocked()) return;
    const version = this.workbench.authorFileView();
    if (version.historical || version.declaration && version.declaration.mode !== 'current') return;
    if (this.root.querySelector('[data-author-file-history]')) { this.refreshWorkbenchFileView(); return; }
    const detail = this.root.querySelector<HTMLElement>('[data-world-detail]');
    if (!detail) return;
    const source = session.state.provider.packRecordId
      ? this.worldAuthoringSources(ctx).find(item => item.packRecordId === session.state.provider.packRecordId) : undefined;
    const sourceCtx = source?.authoringIndex ? { ...ctx, authoringProjectIndex: source.authoringIndex } : ctx;
    const markup = renderWorldSessionDetail(sourceCtx, session, this.workbenchContentRuntime?.workingCopies, source);
    if (detail.innerHTML === markup) return;
    const candidate = detail.cloneNode(false) as HTMLElement;
    candidate.innerHTML = markup;
    patchEditorDOM(detail, candidate, removed => this.popovers.dismissBeforeRootMutation(removed));
  }

  /** 招募补给弹窗：卡池列表 + 抽取按钮（委托 controller-modals）。 */
  openGachaModal(): void {
    if(this.openNextGacha())return;
    openGachaModalImpl(this);
  }

  /** Spot 招募弹窗：专有卡池 / 通用卡池 经 Switch 切换（委托 controller-modals）。 */
  openSpotGachaModal(spotId: string,opener?:HTMLElement): void {
    if(this.openNextGacha(spotId,opener))return;
    openSpotGachaModalImpl(this,spotId,'own',opener);
  }

  /** 绑定抽取按钮（root 内与弹窗内共用，委托 controller-modals）。 */
  bindGachaButtons(buttons: NodeListOf<HTMLButtonElement>): void {
    bindGachaButtonsImpl(this, buttons);
  }

  /** 打开"当前游戏 · 强化管理"弹窗：查看 + 移除已购买的 Enhancement（委托 controller-modals）。 */
  openEnhancementManager(): void {
    openEnhancementManagerImpl(this);
  }

  disposeShopWorkspace(): void {
    this.disposeWorkspace();
  }

  private workspaceRouteRef(): WorkspaceRouteRef | null {
    const workspace = this.panelState.workspace;
    if (!workspace) return null;
    if (workspace.type === 'shop') return { type: 'shop', sessionId: `${workspace.spotId}:${workspace.shopId}` };
    if (workspace.type === 'character') return { type: 'character', variantId: workspace.variantId };
    if (workspace.type === 'contacts') return { type: 'contacts' };
    if (workspace.type === 'story') return { type: 'story', sessionId: workspace.conversationOwner ?? undefined };
    return { type: 'operation', runId: workspace.runId };
  }

  private currentWorkspaceRoute(): WorkspaceRoute {
    const savedRoute = this.panelState.workspaceNavigation?.current;
    if (savedRoute?.kind === 'story-editor' || savedRoute?.kind === 'world-editor' || savedRoute?.kind === 'map' || savedRoute?.kind === 'area' || savedRoute?.kind === 'area-map' || savedRoute?.kind === 'map-entry' || savedRoute?.kind === 'gacha') return savedRoute;
    return routeFromLegacyState({ service: this.panelState.service, workspace: this.workspaceRouteRef() });
  }

  workspaceLocation(): WorkspaceLocation {
    return {
      route: this.currentWorkspaceRoute(),
      nextAreaSpotId:this.panelState.nextAreaSpotId,
      nextAreaEnhancementId:this.panelState.nextAreaEnhancementId,
      areaReturn:this.currentWorkspaceRoute().kind==='area'?this.panelState.workspaceNavigation?.returnTo:undefined,
      contactsReturn:this.panelState.workspace?.type==='contacts'?this.panelState.workspace.returnContext:undefined,
      leftTab: this.panelState.leftTab,
      centerTab: this.panelState.centerTab,
      rightTab: this.panelState.rightTab,
      selectedVariantId: this.panelState.selectedVariantId,
      conversationVariantId: this.panelState.conversationVariantId,
    };
  }

  activeEditorTheme(): EditorWorkspaceTheme | undefined {
    return this.workbench.activeTheme;
  }

  enterEditorRoute(kind: 'story-editor' | 'world-editor', leavePrepared = false, deferCleanup = false): boolean {
    if (this.destroyed) return false;
    const route = { kind };
    // Resource/provider routes may enter Story from a cold World or entity tab.
    // Loading stylesheet bytes does not own navigation or re-open a released view.
    if (kind === 'story-editor') {
      const load = this.loadSurfaceStyles?.('story');
      if (load) void load.catch(() => {
        if (!this.destroyed && this.panelState.workspaceNavigation?.current.kind === kind) {
          this.toast.show('Story 样式加载失败；重新打开此工具可重试。', 'error');
        }
      });
    }
    if (this.workbench.session) {
      if (!leavePrepared && !this.storyEditor.beforeLeave()) return false;
      if (!deferCleanup) this.finishEditorRouteChange();
      const navigation = this.panelState.workspaceNavigation!;
      this.panelState.workspaceNavigation = replaceWorkspaceNavigation(navigation, route);
    } else {
      const returnTo = captureEditorReturn(this);
      const entryTheme = this.themeSession.readScene(true);
      const theme = new EditorWorkspaceTheme(this.game, () => this.selectorPage.currentTheme() ?? uiTheme(this),
        () => this.toast.show('编辑器主题加载失败，已切换到默认主题', 'error'),
        entryTheme.definition, () => this.nextTheme, entryTheme.override);
      if (deferCleanup) this.installWorkspaceRoute(route);
      else this.enterWorkspaceRoute(route);
      if (!this.workbench.enter({ theme, returnTo })) return false;
      if (!deferCleanup) {
        this.ensureWorkbenchAuthoring();
        editorLayout.rememberSurface(true);
      }
    }
    this.panelState.workspace = undefined;
    this.panelState.storyEditor = this.storyEditor.state;
    return true;
  }

  private finishEditorRouteChange(): void {
    this.modal.close();
    this.workbench.session?.theme.preview(null);
  }

  endEditorSession(restore = false): void {
    this.workbench.endSession({
      destroying: this.destroyed,
      beforeLeave: () => {
        this.workbenchNavigation.clear();
        releaseUiResources([() => this.finishWorkbenchExit?.(), () => this.modal.close(), () => this.captureActiveWorkbenchScroll()]);
      },
      releaseSources: () => this.releaseWorkbenchSources(),
      returnTo: session => restore ? restoreEditorReturn(this, session.returnTo) : discardEditorReturn(this, session.returnTo),
      releaseLease: () => this.releaseWorkbenchAuthoring(),
      report: error => this.reportWorkbenchCleanup(error),
    });
  }

  private releaseAuthoringLease?: () => void;
  private finishWorkbenchExit?: () => void;
  private applyingWorkbenchExit = false;
  private checkingWorkbenchReturn?: UIController['workbench']['session'];

  private releaseWorkbenchSources(): void {
    const binding = this.editorWorkbenchBinding;
    this.editorWorkbenchBinding = undefined;
    const sources = [...this.worldProjectCache.values()];
    this.worldProjectCache.clear();
    this.requestedWorldAuthorViews.clear();
    this.authoringProjectIndexCache = undefined;
    releaseUiResources([() => binding?.abort(), ...sources.map(source => () => source.unsubscribe?.())]);
  }

  packInteractionBlocked(): boolean {
    return this.host.packs.isPackInteractionBlocked?.() ?? false;
  }

  private ensureWorkbenchAuthoring(): void {
    if (this.releaseAuthoringLease) return;
    this.releaseAuthoringLease = this.commands.acquireWorkspaceAuthoring();
    this.prepareAuthoringSources();
  }

  private releaseWorkbenchAuthoring(): void {
    const release = this.releaseAuthoringLease;
    this.releaseAuthoringLease = undefined;
    release?.();
  }

  get explorerSourcesPending(): boolean {
    return this.explorerSourceReads().some(entry => entry.task);
  }

  private explorerSourceReads(): { task?: Promise<void>; error?: string }[] {
    const runtime = this.workbenchContentRuntime;
    const query = this.host.packs;
    const revision = query.getRunningPackRevision?.();
    return [...[...this.requestedWorldAuthorViews]
      .filter(([id, request]) => request.revision === revision && !runtime?.workingCopies.owns(id) && runtimePackAvailable(query, id, revision))
      .map(([, request]) => request),
      ...[...this.worldProjectCache].filter(([id, source]) => source.generation === revision && runtime?.workingCopies.get(id) === source.copy)
        .map(([, source]) => source)];
  }

  private prepareAuthoringSources(catalog?: ReturnType<PackCatalogReadModel['getPackCatalog']>, retryFailed = false): void {
    const runtime = this.workbenchContentRuntime;
    const session = this.workbench.session;
    if (this.destroyed || !session || !runtime || this.packInteractionBlocked()) return;
    const query = this.host.packs;
    const revision = query.getRunningPackRevision?.();
    for (const entry of (catalog ?? runtime.getPackCatalog()).entries) {
      const id = entry.packRecordId ?? entry.id;
      const previous = this.requestedWorldAuthorViews.get(id);
      if (entry.editingMode !== 'editing' || runtimePackId(query, entry.modName) !== id
        || runtime.workingCopies.owns(id) || !runtime.canOpenAuthorFilePack?.(id)
        || previous && previous.revision === revision && (!retryFailed || !previous.error)) continue;
      const request: { revision?: number; task?: Promise<void>; error?: string } = { revision };
      this.requestedWorldAuthorViews.set(id, request);
      const current = () => !this.destroyed && this.workbench.session === session && runtimePackAvailable(query, id, revision);
      const clear = () => {
        if (this.requestedWorldAuthorViews.get(id) === request) this.requestedWorldAuthorViews.delete(id);
      };
      request.task = runtime.openAuthoringWorkingView(id, current).then(() => {
        clear();
        if (!current()) return;
        this.requestWorkbenchProjection(id, 'author-source-ready');
      }, error => {
        if (!current() || this.requestedWorldAuthorViews.get(id) !== request) { clear(); return; }
        request.task = undefined;
        request.error = '读取作者文件失败：' + String(error);
        this.requestWorkbenchProjection(id, 'author-source-ready');
      });
    }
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

  private finishAuthoringNavigation(newTest: boolean): void {
    if (this.destroyed || this.packInteractionBlocked()) return;
    if (this.workbench.isOpen) {
      if (!this.workbench.leaveForNavigation()) return;
      this.modal.close();
      this.endEditorSession(!newTest);
    }
    if (newTest) {
      this.started = false;
      this.navigateToService('game', false);
      resetSessionPanelImpl(this);
      this.selectorPage.restoreInitSelection(null);
    }
    this.render();
  }

  openWorkspaceAdoption(returnOnSuccess = false, triggerCurrent: () => boolean = () => true): void {
    if (this.destroyed || this.workbench.transitionInProgress || this.applyingWorkbenchExit || this.packInteractionBlocked()) return;
    const session = this.workbench.session;
    const service = this.panelState.service;
    const current = () => !this.destroyed && this.workbench.session === session
      && (Boolean(session) || this.panelState.service === service);
    openAuthorAdoption(this, { current, confirmCurrent: () => current() && triggerCurrent(),
      finish: newTest => this.finishAuthoringNavigation(newTest), returnOnSuccess });
  }

  lockWorkspaceAdoption(): (() => void) | undefined {
    if (this.destroyed || this.workbench.transitionInProgress || this.applyingWorkbenchExit || this.packInteractionBlocked()) return;
    this.applyingWorkbenchExit = true;
    this.modal.close();
    const wasInert = this.root.inert;
    this.root.inert = true;
    const release = () => {
      if (this.finishWorkbenchExit !== release) return;
      this.finishWorkbenchExit = undefined;
      this.applyingWorkbenchExit = false;
      this.root.inert = wasInert || this.packInteractionBlocked();
    };
    this.finishWorkbenchExit = release;
    return release;
  }

  closeEditorWorkspace(): void {
    const session = this.workbench.session;
    if (this.destroyed || !session || this.workbench.transitionInProgress || this.applyingWorkbenchExit
      || this.checkingWorkbenchReturn === session) return;
    if (this.packInteractionBlocked()) {
      this.toast.show('当前窗口不能继续这份运行版本。请保留输入并重新打开正式游戏。', 'error');
      return;
    }
    const current = () => !this.destroyed && this.workbench.session === session && !this.applyingWorkbenchExit;
    const author = this.workbenchContentRuntime;
    const selection = this.packConfiguration.read();
    const formal = this.host.packs.getPackConfiguration?.();
    if (selection?.busy) return;
    const pending = () => {
      const latest = this.packConfiguration.read();
      return { saves: Boolean(author?.workingCopies.hasUnsavedWork), local: this.hasUnsubmittedAuthorInput(),
        pendingSelection: Boolean(latest && hasDatapackWorkspaceChanges(latest, this.host.packs.getPackConfiguration?.())) };
    };
    const decide = (pendingFiles: boolean, couldNotRead = false) => {
      if (!current()) return;
      const { saves, local, pendingSelection } = pending();
      if (!saves && !local && !pendingSelection && !pendingFiles && !couldNotRead) {
        this.finishAuthoringNavigation(false);
        return;
      }
      this.modal.open({
        title: '返回游戏？',
        appearance: 'editor',
        body: '<p>直接返回不会保存文件，也不会把新的数据包设置用到游戏里。</p>'
          + (local || saves ? '<p>未保存输入留在本页面，可以回来继续编辑；刷新可能丢失。</p>' : '')
          + (pendingFiles ? '<p>有文件已保存，游戏还没用上。</p>' : '')
          + (pendingSelection ? '<p>你调整的数据包名单和顺序也会留在本页。</p>' : '')
          + (couldNotRead ? '<p>暂时读不到已保存的文件。可以直接回游戏，不会应用更改。</p>' : ''),
        footer: '<button type="button" class="modal-close">继续编辑</button>'
          + '<button type="button" class="primary-button" data-modal-action="return-current-workspace">不应用，返回游戏</button>'
          + (this.host.adoption ? '<button type="button" class="mini-action" data-modal-action="review-and-return-workspace">查看并应用…</button>' : ''),
        onAction: action => {
          if (!current()) return;
          if (action === 'return-current-workspace') this.finishAuthoringNavigation(false);
          else if (action === 'review-and-return-workspace') this.openWorkspaceAdoption(true);
        },
      });
    };
    const enabled = selection?.draftEnabledIds ?? formal?.enabledIds ?? [];
    const files = enabled.filter(id => author?.hasStoredAuthorFilePack(id));
    const read = this.host.packs.readPackWorkStates;
    const { saves, local, pendingSelection } = pending();
    if (saves || local || pendingSelection || !files.length || !read) {
      decide(false);
      return;
    }
    this.checkingWorkbenchReturn = session;
    void read(files).then(states => decide(states.some(packWorkNeedsApply)), () => decide(false, true)).finally(() => {
      if (this.checkingWorkbenchReturn === session) this.checkingWorkbenchReturn = undefined;
    });
  }

  private readonly workbenchScroll = new Map<BrowseInstanceId, Map<string, WorkspaceScrollPosition>>();
  private readonly workbenchFocus = new Map<BrowseInstanceId, FocusSnapshot>();
  private readonly workbenchNavigation = new EditorLocationHistory();

  // Explorer focus belongs to the navigation snapshot, not to the active document.
  private captureDocumentFocus(frame: Element) {
    if (document.activeElement?.closest('[data-column-instance="editor-workbench/editor-explorer"]')) return null;
    return captureFocusWithin(frame);
  }

  private captureWorkbenchNavigation(): EditorLocation | undefined {
    const active = this.browseInstances.active;
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!this.workbench.isOpen || !active || !shell) return;
    editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'capture');
    this.captureActiveWorkbenchScroll();
    const type = this.workbench.activeExplorerType;
    const frame = shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    return { activeId: active.id, resourceKey: active.resourceKey, type, explorer: this.workbench.explorer.snapshot(type),
      source: this.storyEditor.explorerSourceForNavigation(), view: editorLayout.state.view, folded: [...editorWorkspaceFoldedEdges(shell)],
      scroll: new Map(this.workbenchScroll.get(active.id)), focus: frame && captureFocusWithin(frame) || this.workbenchFocus.get(active.id) };
  }

  private rememberWorkbenchMove(origin: EditorLocation | undefined, { key, destinationReveal }: WorkbenchLocation): void {
    if (!origin || !key) return;
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const moved = origin.activeId !== this.browseInstances.activeId || origin.type !== this.workbench.activeExplorerType
      || origin.explorer.reveal?.placementKey !== key
      || shell && (shell.dataset.editorWorkspaceView !== origin.view
        || editorWorkspaceFoldedEdges(shell).has('left') !== origin.folded.includes('left'));
    if (!moved) return;
    this.workbenchNavigation.remember({ ...origin, destinationReveal });
    this.reflectNavigationBack();
  }

  private reflectNavigationBack(): void {
    const control = this.root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="return-location"]');
    if (control) control.disabled = !this.workbenchNavigation.current();
  }

  returnWorkbenchLocation(): boolean {
    const snapshot = this.workbenchNavigation.current();
    if (!snapshot || !this.workbench.isOpen) return false;
    const original = this.browseInstances.get(snapshot.activeId);
    if (!original || snapshot.resourceKey !== original.resourceKey) {
      this.workbenchNavigation.returned();
      this.reflectNavigationBack();
      this.toast.show('上一个位置已关闭或失效，保留当前视图。');
      return false;
    }
    const located: WorkbenchLocation = {};
    const ok = this.transitionWorkbench((rollback, prepareLeave) => {
      const leaving = prepareLeave();
      if (!leaving.ok) throw new Error(leaving.message);
      const oldStorySource = this.storyEditor.explorerSourceForNavigation();
      this.storyEditor.restoreExplorerSourceForNavigation(snapshot.source);
      rollback(() => this.storyEditor.restoreExplorerSourceForNavigation(oldStorySource));
      const opened = this.browseInstances.activate(snapshot.activeId, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback, false);
        return leaving;
      });
      if (!opened.ok) throw new Error(opened.message);
      const explorer = this.workbench.explorer;
      const destination = snapshot.destinationReveal;
      if (destination && destination.type !== snapshot.type) {
        const current = explorer.snapshot(destination.type);
        // Restore only the locate's temporary destination markers, not later tree choices.
        if (current.reveal?.placementKey === destination.placementKey) {
          const old = destination.previous.reveal;
          if (old) explorer.reveal(destination.type, old.resourceKey, old.placementKey, old.sourceKey);
          else explorer.clearReveal(destination.type);
          if (current.selectedPlacementKey === destination.placementKey) {
            explorer.selectPlacement(destination.type, destination.previous.selectedPlacementKey);
          }
          rollback(() => explorer.restore(destination.type, current));
        }
      }
      const previous = explorer.snapshot(snapshot.type);
      explorer.restore(snapshot.type, snapshot.explorer);
      rollback(() => explorer.restore(snapshot.type, previous));
      this.workbench.activeExplorerType = snapshot.type;
      located.column = this.workbench.explorerColumn(this.createPanelUIContext(), snapshot.type);
    }, false, undefined, located);
    if (!ok) return false;
    this.workbenchNavigation.returned();
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (shell) {
      const edges = editorWorkspaceEdges(['left', 'center', 'right']);
      if (editorLayout.state.view !== snapshot.view) setEditorWorkspaceView(shell, edges, snapshot.view);
      for (const edge of edges) setEditorWorkspaceFolded(shell, edge, snapshot.folded.includes(edge));
      applyEditorWorkspaceWidths(shell, editorLayout.state, snapshot.view);
      if (snapshot.focus) {
        const frame = shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
        if (frame) restoreFocusWithin(frame, snapshot.focus);
      }
    }
    if (snapshot.scroll) this.restoreWorkbenchScroll(snapshot.scroll);
    this.reflectNavigationBack();
    return true;
  }

  private packManagementEntries() {
    return this.host.packs.getPackCatalog?.().entries ?? [];
  }

  activePackManagementSelection() {
    const instance = this.browseInstances.active;
    return instance?.providerKey === packManagementWorkType
      ? packToolSelection(instance.state as WorkbenchToolState)
      : undefined;
  }

  private workbenchScrollTargets() {
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell) return [];
    return [...shell.querySelectorAll<HTMLElement>('[data-workspace-instance="editor-workbench"] > [data-column-instance]')]
      .filter(column => column.dataset.columnInstance !== 'editor-workbench/editor-explorer' &&
        (!column.classList.contains('workspace-column--right') || isEditorWorkspaceSlotVisible(shell, 'right')) &&
        (!column.classList.contains('workspace-column--left') || isEditorWorkspaceSlotVisible(shell, 'left')))
      .flatMap(column => [...workspaceColumnScrollTargets(column)]);
  }

  private rememberWorkbenchScroll(cache: Map<string, WorkspaceScrollPosition>): void {
    for (const [key, node] of this.workbenchScrollTargets()) cache.set(key, captureWorkspaceScroll(node));
  }

  private restoreWorkbenchScroll(cache: ReadonlyMap<string, WorkspaceScrollPosition>): void {
    for (const [key, node] of this.workbenchScrollTargets()) {
      const position = cache.get(key);
      if (position) restoreWorkspaceScroll(node, position);
    }
  }

  private captureActiveWorkbenchScroll(): void {
    if (!this.workbench.isOpen || this.root.querySelector('[data-author-file-history]')) return;
    const id = this.browseInstances.activeId;
    if (!id) return;
    const scroll = this.workbenchScroll.get(id) ?? new Map<string, WorkspaceScrollPosition>();
    this.rememberWorkbenchScroll(scroll);
    this.workbenchScroll.set(id, scroll);
  }

  private restoreActiveWorkbenchScroll(): void {
    if (this.root.querySelector('[data-author-file-history]')) return;
    const id = this.browseInstances.activeId;
    const scroll = id && this.workbenchScroll.get(id);
    if (scroll) this.restoreWorkbenchScroll(scroll);
    else if (id) for (const [, node] of this.workbenchScrollTargets()) node.scrollTop = 0;
  }

  private workbenchDescriptionSeed(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined {
    return this.workbench.seedForDescription(target);
  }

  private openWorkbenchHome(target: Extract<BrowseInstanceTarget, { view: 'blank' }>): boolean {
    if (!this.workbench.isOpen || this.packInteractionBlocked()) return false;
    const existing = this.browseInstances.snapshot().instances.find(instance =>
      instance.target?.view === 'blank' && instance.target.kind === target.kind);
    if (existing) return this.activateEditorBrowseInstance(existing.id);
    return this.transitionWorkbench((rollback, prepareLeave) => {
      const seed = this.workbenchDescriptionSeed(target);
      if (!seed) throw new Error('该业务首页不可用。');
      const opened = this.browseInstances.openBlank(seed, candidate => {
        const ready = prepareLeave();
        if (ready.ok) this.prepareWorkbenchTarget(candidate, rollback);
        return ready;
      });
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  openAuthorMaintenance(recordId: string): boolean {
    const entry = findPackManagementRecord(this.packManagementEntries(), recordId);
    if (entry?.editingMode !== 'editing' || !this.workbenchContentRuntime?.openWorkingContentQuery || !this.packConfiguration.read()) {
      this.toast.show('当前无法检查这个编辑包，请确认数据包仍可用。', 'error');
      return false;
    }
    if (this.packInteractionBlocked()) {
      this.toast.show('数据包正在切换，请稍后再试。', 'error');
      return false;
    }
    return this.openWorkbenchToolRecord(authorMaintenanceSeed(entry.packRecordId ?? entry.id));
  }

  private openWorkbenchToolRecord(seed: BrowseInstanceSeed<EditorBrowseInstanceState>, duplicate?: true): boolean {
    if (!this.workbench.isOpen || this.packInteractionBlocked()) return false;
    return this.transitionWorkbench((_rollback, prepareLeave) => {
      const opened = duplicate ? this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepareLeave)
        : this.browseInstances.openTarget(seed, prepareLeave);
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  private duplicateEntityDocument(): boolean {
    const active = this.browseInstances.active;
    if (active?.kind !== 'tool' || active.providerKey !== 'entity-document' || !('tool' in active.state)) return false;
    const seed = duplicateEntitySeed(active.state, active.presentation);
    return this.transitionWorkbench((_rollback, prepareLeave) => {
      const opened = this.browseInstances.createPrepared(() => ({ ok: true, value: seed }), true, prepareLeave);
      if (!opened.ok) throw new Error(opened.message);
    });
  }

  private reportWorkbenchCleanup(error: unknown): void {
    console.error('工作台挂载清理失败', error);
  }

  private appliedWorkbenchChrome?: EditorWorkspaceChrome;

  reflectWorkbenchChrome(ctx: UIContext, shell: HTMLElement, chrome: EditorWorkspaceChrome): boolean {
    if (!reflectEditorWorkspaceChrome(ctx, shell, chrome, node => this.popovers.dismissBeforeRootMutation(node))) return false;
    this.appliedWorkbenchChrome = chrome;
    this.workbench.reflectFileVersionView(shell);
    return true;
  }

  private installWorkbenchRegions(commit: () => void, verifySource: () => void, preserveMounts: boolean, retainExplorer: boolean,
    locatedExplorer?: WorkspaceColumnSpec, revealKey?: string): boolean {
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const host = shell?.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
    const current = host?.querySelector<HTMLElement>(':scope > [data-workspace-instance="editor-workbench"]');
    if (!shell || !host || !current || (['documents', 'header', 'rail', 'status'] as const)
      .some(name => !shell.querySelector(`[data-editor-workspace-${name}]`))) return false;

    const beforeRemove = (node: HTMLElement) => this.popovers.dismissBeforeRootMutation(node);
    const ctx = this.createPanelUIContext();
    const previousFrame = this.columnFrames.get('editor-workbench');
    if (preserveMounts && !locatedExplorer) {
      verifySource();
      const chrome = createEditorWorkbenchChrome(this.workbench.composition(), this.appliedWorkbenchChrome);
      reflectEditorWorkspaceChrome(ctx, shell, chrome, beforeRemove, ['documents']);
      commit();
      this.workbench.reflectFileVersionView(shell);
      return true;
    }

    const explorerId = 'editor-workbench/editor-explorer';
    const previousExplorer = this.columns.node(explorerId);
    const explorerSpec = retainExplorer ? this.columns.spec(explorerId) : undefined;
    let frame: WorkspaceFrameSpec;
    let chrome: EditorWorkspaceChrome | undefined;
    if (preserveMounts && locatedExplorer && previousFrame) {
      frame = { ...previousFrame, columns: workspaceColumns(previousFrame).map(column => column.slot === 'left' ? locatedExplorer : column) };
    } else {
      this.ensureDatapackWorkspaceState();
      const projection = this.createEditorWorkbenchProjection(ctx, locatedExplorer ?? explorerSpec);
      ({ frame, chrome } = projection);
    }
    const projectionLeft = workspaceColumns(frame).find(column => column.slot === 'left');
    const keepExplorer = Boolean(!locatedExplorer && explorerSpec === projectionLeft && previousExplorer && current.contains(previousExplorer));

    const retained = new Set<string>();
    if (keepExplorer) retained.add(explorerId);
    if (preserveMounts) for (const column of workspaceColumns(frame)) {
      const id = columnInstanceId('editor-workbench', column);
      if (column.slot !== 'left' && this.columns.node(id)?.parentElement === current) retained.add(id);
    }
    const template = document.createElement('template');
    const candidates = workspaceColumns(frame).map(column => retained.has(columnInstanceId('editor-workbench', column))
      ? { ...column, content: '', header: '', footer: undefined } : column);
    template.innerHTML = renderWorkspaceFrame(ctx, { ...frame, columns: candidates });
    const candidate = template.content.firstElementChild as HTMLElement;
    candidate.hidden = true;
    host.append(candidate);
    let staged: ReturnType<WorkspaceColumns['prepareFrame']>;
    try {
      staged = this.columns.prepareFrame(candidate, ctx, frame, error => this.reportWorkbenchCleanup(error), retained);
    } catch (error) {
      candidate.remove();
      throw error;
    }
    try {
      verifySource();
      if (revealKey && ![...candidate.querySelectorAll<HTMLElement>('[data-editor-reveal-target]')]
        .some(row => row.dataset.editorPlacementKey === revealKey && !row.closest('[data-editor-explorer-pane][hidden]'))) {
        throw new Error('已解析的目录位置未挂载；保留当前位置。');
      }
      for (const column of [...current.children] as HTMLElement[]) {
        if (!retained.has(column.dataset.columnInstance ?? '')) beforeRemove(column);
      }
      for (const name of ['header', 'documents', 'rail', 'status']) {
        if (!preserveMounts) beforeRemove(shell.querySelector<HTMLElement>(`[data-editor-workspace-${name}]`)!);
      }
    } catch (error) {
      staged.discard();
      candidate.remove();
      throw error;
    }

    for (const column of [...current.children] as HTMLElement[]) {
      const id = column.dataset.columnInstance;
      if (id && retained.has(id)) continue;
      if (id) {
        try { this.columns.release(id); } catch (error) { this.reportWorkbenchCleanup(error); }
      }
      column.remove();
    }
    for (const [index, node] of [...candidate.children].entries()) {
      const id = (node as HTMLElement).dataset.columnInstance;
      const next = id && retained.has(id) ? this.columns.node(id)! : node;
      if (current.children[index] !== next) current.insertBefore(next, current.children[index] ?? null);
    }
    for (const attribute of [...candidate.attributes]) {
      if (attribute.name !== 'hidden' && current.getAttribute(attribute.name) !== attribute.value) {
        current.setAttribute(attribute.name, attribute.value);
      }
    }
    candidate.remove();
    staged.commit();
    this.columns.adopt(host, ctx, frame);
    this.columnFrames.set('editor-workbench', frame);
    const surface = this.surfaceRuntime.sync(this.panelState);
    if (!preserveMounts || !this.surfaceRuntime.isCurrent(surface)) this.surfaceRuntime.markMounted();
    commit();
    if (!preserveMounts && chrome) {
      this.reflectWorkbenchChrome(ctx, shell, chrome);
      this.bindEditorWorkbench();
    } else {
      reflectEditorWorkspaceRail(shell, this.workbench.rail());
      this.workbench.reflectFileVersionView(shell);
    }
    if (keepExplorer && !preserveMounts) {
      const type = this.workbench.activeExplorerType;
      if (type === 'world') markMountedExplorerResource(previousExplorer, this.activeWorldTarget(ctx));
      else if (type === 'datapacks') markMountedExplorerResource(previousExplorer, this.activeDatapackTarget(ctx));
      else refreshEditorExplorerColumn(previousExplorer, false);
    }
    this.applyTheme(false);
    return true;
  }

  private transitionWorkbench(prepare: WorkbenchPreparation, preserveMounts = false, disposeClosed?: () => void, placement?: WorkbenchLocation, deferDescriptions = false): boolean {
    if (this.destroyed) return false;
    if (this.workbench.transitionInProgress) {
      this.toast.show('工作台正在切换，请稍后重试。', 'error');
      return false;
    }
    const navigationTarget = this.locating;
    const location = placement ?? navigationTarget?.location;
    const packs = this.host.packs;
    const runningRevision = packs.getRunningPackRevision?.();
    const verifySource = () => {
      if (this.packInteractionBlocked() || packs.getRunningPackRevision?.() !== runningRevision) {
        throw new Error('工作台来源已变化，请重新打开目标。');
      }
    };
    const storyLeaving = this.storyEditor.isOpen();
    const focus = this.root.contains(document.activeElement) && document.activeElement instanceof HTMLElement
      ? document.activeElement : undefined;
    const previous = this.browseInstances.active;
    const previousId = previous?.id;
    const previousBlank = this.browseInstances.snapshot().instances.find(instance => instance.target?.view === 'blank');
    const frame = focus?.closest('[data-workspace-instance="editor-workbench"]');
    const focusedControl = frame && this.captureDocumentFocus(frame);
    if (previousId && focusedControl && !frame?.closest('[data-author-file-history]')) this.workbenchFocus.set(previousId, focusedControl);
    const navigation = this.panelState.workspaceNavigation;
    const workspace = this.panelState.workspace;
    const service = this.panelState.service;
    const nextAreaSpotId = this.panelState.nextAreaSpotId;
    const serviceTheme = this.serviceThemeOverride;
    const previousSession = this.workbench.session;
    const previousExplorerType = this.workbench.activeExplorerType;
    const story = this.panelState.storyEditor;
    const frames = [...this.columnFrames];
    editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'capture');
    this.captureActiveWorkbenchScroll();
    const committed = (): void => {
      if (previousBlank && previousBlank.target !== this.browseInstances.get(previousBlank.id)?.target) {
        this.workbenchScroll.delete(previousBlank.id);
        this.workbenchFocus.delete(previousBlank.id);
      }
      try {
        if (!previousSession && this.workbench.session) {
          this.ensureWorkbenchAuthoring();
          const route = this.panelState.workspaceNavigation?.current;
          if (route) this.releaseWorkspaceForRoute(route, navigation?.current);
          this.areaMaps.beforeRender();
        }
        if (this.panelState.workspaceNavigation !== navigation) this.finishEditorRouteChange();
      } catch (error) { this.reportWorkbenchCleanup(error); }
      try { disposeClosed?.(); } catch (error) { this.reportWorkbenchCleanup(error); }
    };
    const rollback = (): void => {
      this.panelState.workspaceNavigation = navigation;
      this.panelState.workspace = workspace;
      this.panelState.nextAreaSpotId = nextAreaSpotId;
      this.panelState.service = service;
      this.serviceThemeOverride = serviceTheme;
      this.panelState.storyEditor = story;
      this.columnFrames.clear();
      for (const [key, frame] of frames) this.columnFrames.set(key, frame);
    };
    try {
      this.workbench.switchView((undo, leave, restored) => {
        prepare(undo, leave, restored);
        if (navigationTarget) {
          const target = this.activeEditorPlacement('type');
          const request = navigationTarget.request;
          if (!target || target.resourceKey !== request.resource.resourceKey
            || (request.sourceKey !== undefined && request.sourceKey !== '' && target.sourceKey !== request.sourceKey)) {
            navigationTarget.location.missing = true;
            throw new Error('该资源与请求的作者来源不一致。');
          }
          this.prepareWorkbenchLocation({ ...target, placement: request.placementKey }, navigationTarget.location, undo);
        }
      }, {
        verify: verifySource, committed, restore: rollback, preserveMounts, deferDescriptions,
        report: error => this.reportWorkbenchCleanup(error),
        mount: (commit, verify) => {
          if (previousSession && this.installWorkbenchRegions(commit, verify, preserveMounts,
            previousExplorerType === this.workbench.activeExplorerType
              && (previousExplorerType !== 'story' || storyLeaving === this.storyEditor.isOpen()), location?.column, location?.key)) return;
          this.renderApp(commit, storyLeaving && this.storyEditor.isOpen(), verify);
        },
      });
    } catch (error) {
      if (focus?.isConnected && document.activeElement !== focus) focus.focus({ preventScroll: true });
      if (!location?.missing) this.toast.show(error instanceof Error ? error.message : String(error), 'error');
      return false;
    }
    if (!previousSession && this.workbench.needsAuthorVersionSession) this.refreshWorkbenchFileView();
    this.restoreActiveWorkbenchScroll();
    editorExplorerScroll(this.columns.node('editor-workbench/editor-explorer'), 'restore');
    const id = this.browseInstances.activeId;
    const focusToRestore = id && this.workbenchFocus.get(id);
    if (!location && !preserveMounts && focusToRestore) {
      const frame = this.root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
      if (frame) restoreFocusWithin(frame, focusToRestore);
    }
    return true;
  }

  /** Composition seam: withdraw only after the ordinary owned tab-close pipeline. */
  installAuthorMarkdown() {
    const lease = this.workbench.registerTool(authorMarkdownTool({
      runtime: () => this.workbenchContentRuntime,
      current: () => !this.destroyed && lease.current(),
      active: state => this.workbench.isOpen && this.browseInstances.active?.state === state,
      open: (seed, duplicate) => this.openWorkbenchToolRecord(seed, duplicate),
      refresh: state => {
        if (this.workbench.isOpen && this.browseInstances.active?.state === state) this.refreshWorkbenchToolColumns(['center']);
      },
    }));
    return lease;
  }

  private prepareWorkbenchTarget(target: BrowseInstance<EditorBrowseInstanceState>, rollback: (undo: () => void) => void, allowUnavailable = true): void {
    if (target.kind !== 'tool' && !this.workbench.prepareDocument(target, rollback, allowUnavailable)) {
      throw new Error('无法准备工作台目标。');
    }
  }

  private closeWorkbenchInstance(id: BrowseInstanceId, approved = false): boolean {
    const closing = this.browseInstances.get(id);
    if (!closing) return false;
    const plan = !approved && this.workbench.closePlan(closing);
    if (plan) {
      const session = this.workbench.session;
      confirmAuthorWorkbenchClose(this.modal, plan, () => !this.destroyed && Boolean(session) && session === this.workbench.session
        && this.browseInstances.get(id)?.state === closing.state, () => this.closeWorkbenchInstance(id, true));
      return true;
    }
    if (!approved && this.workbench.hasPendingToolInput(closing)
      && !window.confirm('此标签有尚未提交的输入。放弃这些修改并关闭吗？')) return false;
    const active = this.browseInstances.activeId === id;
    return this.transitionWorkbench((rollback, prepareLeave) => {
      if (active) {
        const leaving = prepareLeave();
        if (!leaving.ok) throw new Error(leaving.message);
      }
      const result = this.browseInstances.close(id, (_record, successor) => {
        if (active && successor) this.prepareWorkbenchTarget(successor, rollback);
        return { ok: true, value: undefined };
      }, active ? this.browseInstances.lastActiveExcept(id) : undefined);
      if (!result.ok) throw new Error(result.message);
    }, !active, () => {
      this.workbenchScroll.delete(id);
      this.workbenchFocus.delete(id);
      if (active && !this.browseInstances.activeId) this.workbench.document(closing.providerKey)?.closedLast?.();
    });
  }

  refreshDatapackWorkspace(workbench: boolean, panels: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right']): void {
    this.ensureDatapackWorkspaceState();
    if (!workbench) { this.refreshPanels(panels); return; }
    if (!this.workbench.isOpen || !this.activePackManagementSelection()) return;
    this.refreshWorkbenchToolColumns(panels);
  }

  refreshEntityDocument(state: WorkbenchToolState): void {
    const active = this.browseInstances.active;
    if (this.destroyed || !this.workbench.isOpen || active?.providerKey !== 'entity-document' || active.state !== state) return;
    this.refreshWorkbenchToolColumns(['center', 'right']);
  }

  private refreshWorkbenchToolColumns(panels: Array<'left' | 'center' | 'right'>): void {
    const ctx = this.createPanelUIContext();
    const frame = this.columnFrames.get('editor-workbench');
    if (!frame) { this.render(); return; }
    const project = this.workbench.projectTool(ctx, this.browseInstances.active, panels);
    if (!project) return;
    const updated = new Map(project.columns.map(column => [column.slot, column]));
    const hasChangedSlots = panels.some(slot => slot !== 'left' && updated.has(slot) !== workspaceColumns(frame)
      .some(column => column.slot === slot && column.bindingKey !== 'empty-workbench'));
    if (hasChangedSlots) { this.render(); return; }
    this.columnFrames.set('editor-workbench', { ...frame, columns: workspaceColumns(frame).map(column => updated.get(column.slot) ?? column) });
    for (const column of updated.values()) {
      const id = columnInstanceId('editor-workbench', column);
      if (!this.columns.update(id, column, this.columns.token(id), ctx)) { this.render(); return; }
    }
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (shell) this.workbench.reflectFileVersionView(shell);
  }

  refreshWorkbenchFileView(): void {
    const ctx = this.createPanelUIContext();
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const host = shell?.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
    const activeId = this.browseInstances.activeId;
    if (!shell || !host) return;
    if (!activeId) { this.render(); return; }
    const wasHistorical = shell.hasAttribute('data-author-file-history');
    const { generation, historical, declaration } = this.workbench.authorFileView();
    const inHistory = Boolean(historical || declaration && declaration.mode !== 'current');
    const entering = !wasHistorical && inHistory;
    const returning = wasHistorical && !inHistory;
    if (entering) this.captureActiveWorkbenchScroll();
    const ribbonFocus = shell.querySelector('.editor-workspace__ribbon')?.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.authorVersion : undefined;
    if (!this.storyEditor.isOpen() || !this.storyEditor.refresh(ctx)) {
      const explorerId = 'editor-workbench/editor-explorer';
      const { frame, chrome } = this.createEditorWorkbenchProjection(ctx, this.columns.spec(explorerId));
      this.columns.mount(host, ctx, frame, {
        patch: (mounted, next, beforeRemove) => {
          if (mounted.dataset.columnInstance !== explorerId) patchEditorDOM(mounted, next, beforeRemove);
        },
      });
      this.columnFrames.set('editor-workbench', frame);
      this.reflectWorkbenchChrome(ctx, shell, chrome);
    }
    shell.dataset.authorFileViewGeneration = String(generation);
    if (returning) {
      this.restoreActiveWorkbenchScroll();
      const frame = host.querySelector('[data-workspace-instance="editor-workbench"]');
      if (frame && restoreFocusWithin(frame, this.workbenchFocus.get(activeId) ?? null)) return;
    }
    if (ribbonFocus && document.activeElement === document.body) {
      const active = [...shell.querySelectorAll<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version]')]
        .find(button => button.dataset.authorVersion === ribbonFocus && !button.disabled && !button.hidden);
      active?.focus({ preventScroll: true });
    }
  }

  private projectWorldDocument(ctx: UIContext, world: WorldBrowserSession, fileView?: AuthorFileView) {
    const worldSource = !fileView?.historical && world.state.provider.packRecordId
      ? this.worldAuthoringSources(ctx).find(source => source.packRecordId === world.state.provider.packRecordId) : undefined;
    const runtime = this.workbenchContentRuntime;
    const openContent = runtime?.openWorkingContentQuery;
    return createWorldEditorBusinessProjection(worldSource?.authoringIndex ? { ...ctx, authoringProjectIndex: worldSource.authoringIndex } : ctx,
        world, this.workbenchContentRuntime?.workingCopies,
        message => this.toast.show(`工作文件保存失败：${message}`, 'error'), worldSource,
        (trigger, options) => withSurfaceStyles(this, 'story', trigger, () => {
          openConditionTreeDialog(this.modal, { ...ctx, authoringProjectIndex: this.authoringProjectIndex() }, trigger, {
            ...options, beforeRemove: target => this.popovers.dismissBeforeRootMutation(target),
          });
        }), (trigger, options) => withSurfaceStyles(this, 'story', trigger, () => {
          openWorkingListDialog(this.modal, { ...ctx, authoringProjectIndex: this.authoringProjectIndex() }, trigger, options);
        }), (trigger, options) => openStoryEditorDialog(this.modal, options, trigger),
        (id, recordId, kind) => { this.openAuthorDeclaration(recordId, kind === 'init' ? 'inits' : kind === 'area' ? 'areas' : 'spots', id); },
        openContent && (recordId => openContent.call(runtime,[recordId])), fileView);
  }

  createEditorWorkbenchProjection(ctx: UIContext, explorerColumn?: WorkspaceColumnSpec): EditorWorkbenchProjection {
    const business = this.workbench.projectActive(ctx);
    this.workbench.prepareProjection();
    const projection = this.workbench.project(ctx, business, undefined, { explorerColumn });
    const frame = { ...projection.frame, onBack: () => {
      const active = this.browseInstances.active;
      if (active?.kind === 'tool') this.closeWorkbenchInstance(active.id);
      else if (!this.workbench.backActive()) this.closeEditorWorkspace();
    } };
    return { ...projection, frame, chrome: { ...projection.chrome,
      canReturn: Boolean(this.workbenchNavigation.current()),
      exitLabel: '返回游戏' } };
  }

  private readonly explorerProviders = {
    story: (ctx: UIContext) => this.storyEditor.explorerProvider(ctx),
    world: (ctx: UIContext) => ({ describe: () => describeWorldExplorer(ctx, this.workbench.explorer.snapshot('world'),
      this.activeWorldTarget(ctx), editorRecoveryNodes(runtimeEditorRecoveryItems(this)), this.worldAuthoringSources(ctx)) }),
    datapacks: (ctx: UIContext) => ({ describe: () => this.datapackExplorer.describe(ctx, this.workbench.explorer.snapshot('datapacks'),
      this.activeDatapackTarget(ctx), editorRecoveryNodes([...this.storyEditor.recoveryItems(), ...runtimeEditorRecoveryItems(this)])) }),
  };

  private explorerBindings(provider: EditorExplorerProvider, section: 'story' | 'world' | 'datapacks', ctx: UIContext): EditorExplorerProvider {
    return this.withExplorerSources(section, ctx, { pending:{}, ...provider, describe: () => {
      const description = provider.describe();
      const extra = section === 'datapacks'
        ? settingsPane(this, ctx, seed => this.openWorkbenchToolRecord(seed))
        : entityPane(this, ctx, section, seed => this.openWorkbenchToolRecord(seed));
      return singleTree(section, this.workbench.explorer.snapshot(section), extra, description);
    }, beforeRemove: root => this.popovers.dismissBeforeRootMutation(root),
      openResource: request => this.dispatchEditorResource(request) });
  }

  private withExplorerSources(section: EditorExplorerType, ctx: UIContext, provider: EditorExplorerProvider): EditorExplorerProvider {
    const session = this.workbench.session;
    const current = () => Boolean(!this.destroyed && session && this.workbench.session === session
      && this.workbench.activeExplorerType === section && (provider.isCurrent?.() ?? true));
    const withNotice = (description: EditorExplorerDescription): EditorExplorerDescription => {
      const reads = this.explorerSourceReads();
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
        this.prepareAuthoringSources(undefined, explicitRetry);
        if (explicitRetry) for (const source of this.worldProjectCache.values()) source.retry?.();
        await Promise.all(this.explorerSourceReads().map(read => read.task));
        checkOwner();
        // Attaching a newly opened view yields one immutable exact-revision project read.
        this.worldAuthoringSources(ctx, true);
        await Promise.all(this.explorerSourceReads().map(read => read.task));
        checkOwner();
        return withNotice(provider.load ? await provider.load(signal, explicitRetry) : provider.describe());
      },
    };
  }

  private activeWorldTarget(ctx: UIContext): { resourceKey: string; sourceKey?: string } | undefined {
    const active = this.activeWorldBrowseInstance();
    if (!active?.resourceKey) return;
    const { target, packRecordId, recovery } = active.state.provider;
    if (recovery && runtimeEditorRecoveryItems(this).some(item => item.node.resource?.resourceKey === recovery.resource.resourceKey)) {
      return { resourceKey: recovery.resource.resourceKey, sourceKey: recovery.sourceKey };
    }
    if (!target) return;
    if (packRecordId && this.workbenchContentRuntime?.workingCopies.owns(packRecordId)) {
      const source = this.worldAuthoringSources(ctx).find(item => item.packRecordId === packRecordId);
      if (!source || !prepareWorldTarget(source.catalog, target)) return;
      return { resourceKey: worldEntityKey(target), sourceKey: `pack:${packRecordId}` };
    }
    if (!prepareWorldTarget(ctx.game.registry, target) || packRecordId && runtimeWorldPack(ctx, target) !== packRecordId) return;
    return { resourceKey: worldEntityKey(target), sourceKey: packRecordId ? 'pack:' + packRecordId : undefined };
  }

  private readonly worldCatalogCache = new WeakMap<ProjectRead, ReturnType<typeof worldCatalogFromProject>>();

  private worldAuthoringSources(ctx: UIContext, indexOnly = false): WorldAuthoringSource[] {
    const runtime = this.workbenchContentRuntime;
    if (!runtime) return [];
    const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
    const catalog = query.getPackCatalog?.();
    if (this.workbench.isOpen) this.prepareAuthoringSources(catalog);
    const generation = query.getRunningPackRevision?.();
    const entries = catalog?.entries.filter(entry => entry.editingMode === 'editing'
      && runtimePackId(query, entry.modName) === (entry.packRecordId ?? entry.id)) ?? [];
    const activeIds = new Set(entries.map(entry => entry.packRecordId ?? entry.id));
    for (const [id, cached] of this.worldProjectCache) if (!activeIds.has(id) || !runtime.workingCopies.owns(id)) {
      cached.unsubscribe?.();
      this.worldProjectCache.delete(id);
    }
    const sources: WorldAuthoringSource[] = [];
    for (const entry of entries) {
      const id = entry.packRecordId ?? entry.id;
      const copy = runtime.workingCopies.get(id);
      if (!copy) continue;
      let cached = this.worldProjectCache.get(id);
      if (!cached || cached.copy !== copy || cached.generation !== generation) {
        cached?.unsubscribe?.();
        cached = { copy, generation, project: cachedWorkingProject(copy) };
        this.worldProjectCache.set(id, cached);
        const load = (snapshot: PackWorkingCopy, retryFailed = false) => {
          cached!.error = undefined;
          cached!.task = (retryFailed ? retryWorkingProject(snapshot) : readWorkingProject(snapshot)).then(project => {
            if (query.getRunningPackRevision?.() !== generation || runtimePackId(query, entry.modName) !== id || this.worldProjectCache.get(id) !== cached
              || cached!.copy !== snapshot || runtime.workingCopies.get(id) !== snapshot) return;
            cached!.project = project;
            cached!.task = undefined;
            if (this.packInteractionBlocked()) return;
            this.requestWorkbenchProjection(id, 'working-project-ready');
          }, error => {
            if (this.worldProjectCache.get(id) !== cached || cached!.copy !== snapshot) return;
            cached!.task = undefined;
            cached!.error = '读取工作项目失败：' + String(error);
            this.requestWorkbenchProjection(id, 'working-project-ready');
          });
        };
        cached.retry = () => { if (cached!.error && !cached!.task) load(cached!.copy, true); };
        cached.unsubscribe = runtime.workingCopies.subscribe(id, next => {
          if (this.destroyed || this.worldProjectCache.get(id) !== cached || query.getRunningPackRevision?.() !== generation
            || runtimePackId(query, entry.modName) !== id || cached!.copy === next) return;
          this.workbench.observeWorkingSource(next);
          cached!.copy = next;
          cached!.project = undefined;
          load(next);
        });
        if (!cached.project) load(copy);
      }
      if (cached.project && cached.copy === copy) {
        let catalog = this.worldCatalogCache.get(cached.project);
        if (!catalog) {
          catalog = worldCatalogFromProject(cached.project);
          this.worldCatalogCache.set(cached.project, catalog);
        }
        sources.push({ packRecordId: id, sourceKey: `pack:${id}`,
          label: `${entry.name} · ${entry.version} · ${id}`, project: cached.project, catalog,
          diagnostics: cached.project.diagnostics });
      }
    }
    const inputs = sources.map(source => ({
      recordId: source.packRecordId,
      revision: runtime.workingCopies.get(source.packRecordId)?.revision ?? 0,
      label: source.label,
      project: source.project,
    }));
    // Working projects are immutable snapshots. Never serialize their entire file trees on a keystroke.
    const cachedIndex = this.authoringProjectIndexCache;
    if (!inputs.length) this.authoringProjectIndexCache = undefined;
    else if (!cachedIndex || cachedIndex.generation !== generation || cachedIndex.inputs.length !== inputs.length
      || inputs.some(({recordId,revision,label,project},i) => {
        const old = cachedIndex.inputs[i];
        return old.project !== project || old.recordId !== recordId || old.revision !== revision || old.label !== label;
      })) {
      const running = query.getRunningPackSources?.();
      const rank = new Map(running?.map((pack, i) => [pack.packRecordId, i]));
      const selected = inputs.every(input => rank.has(input.recordId));
      const index = selected
        ? createAuthoringProjectIndex([...inputs].sort((a, b) => rank.get(a.recordId)! - rank.get(b.recordId)!), 'link')
        : createAuthoringProjectIndex(inputs);
      this.authoringProjectIndexCache = index ? { generation, inputs, index } : undefined;
    }
    const authoringIndex = this.authoringProjectIndexCache?.index;
    if (indexOnly) return sources.map(source => ({ ...source, authoringIndex }));
    const dependencyHints = catalog?.dependencies ?? [];
    return sources.map(source => {
      const referenceDiagnostics = (authoringIndex?.referenceDiagnostics(source.packRecordId) ?? []).filter(item =>
        item.reference.status !== 'missing' || !item.reference.targetKinds?.some(kind => ctx.game.hasRuntimeDefinition?.(kind, item.reference.value)));
      const duplicateDefinitions = (authoringIndex?.declarationsForRecord(source.packRecordId) ?? []).filter(item => item.declaration.state === 'duplicate');
      const authoringDiagnostics = [
        ...referenceDiagnostics.map(item => `${item.reference.status} ${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} ${item.reference.relation}`),
        ...duplicateDefinitions.map(item => `duplicate ${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} · ${item.declaration.record.source.path}`),
        ...dependencyHints.filter(item => item.packId === source.packRecordId && item.status !== 'enabled')
          .map(item => `${item.dependency} · ${item.status === 'missing' ? '依赖缺失' : '依赖未启用'}`),
      ];
      return { ...source, authoringIndex, authoringDiagnostics };
    });
  }

  /** Reuse exact immutable reads already maintained by the explorer; do not parse sources again for Story panels. */
  authorStoryWorkingProjects() {
    this.worldAuthoringSources(this.createPanelUIContext(), true);
    return this.worldProjectCache;
  }

  authoringProjectIndex() {
    return this.worldAuthoringSources(this.createPanelUIContext(), true)[0]?.authoringIndex;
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

  setActiveEditorExplorer(type: EditorExplorerType, search?: { pane: string; channel: string }, defer = false): boolean {
    if (!this.workbench.isOpen || !this.workbench.navigation(type)) return false;
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell || shell.dataset.editorWorkspaceTemporary === 'true') return false;
    if (this.workbench.activeExplorerType === type && !search) return true;
    const frame = this.columnFrames.get('editor-workbench');
    const left = frame && workspaceColumns(frame).find(column => column.slot === 'left');
    if (left && left.key !== 'editor-explorer') return false;
    const location: { column?: WorkspaceColumnSpec } = {};
    return this.transitionWorkbench(rollback => {
      if (search) {
        const explorer = this.workbench.explorer;
        const previous = explorer.snapshot(type);
        rollback(() => explorer.restore(type, previous));
        explorer.setFilterPanel(type, search.pane, true);
        explorer.requestFocus(type, `search:${search.channel}`);
      }
      this.workbench.activeExplorerType = type;
      location.column = this.workbench.explorerColumn(this.createPanelUIContext(), type, defer);
    }, true, undefined, location);
  }

  activateEditorBrowseInstance(id: string): boolean {
    if (this.workbench.transitionInProgress) return false;
    const browseId = id as BrowseInstanceId;
    const target = this.browseInstances.get(browseId);
    if (!target) return false;
    if (this.browseInstances.activeId === browseId) return true;
    return this.transitionWorkbench((rollback, prepareLeave) => {
      const leaving = prepareLeave();
      if (!leaving.ok) throw new Error(leaving.message);
      const activated = this.browseInstances.activate(browseId, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback);
        return leaving;
      });
      if (!activated.ok) throw new Error(activated.message);
    });
  }

  closeEditorBrowseInstance(id: string): boolean {
    if (this.workbench.transitionInProgress) return false;
    const browseId = id as BrowseInstanceId;
    const instance = this.browseInstances.get(browseId);
    if (!instance) return false;
    if (this.workbench.document(instance.providerKey)?.confirmClose?.(instance) === false) return false;
    return this.closeWorkbenchInstance(instance.id);
  }

  private editorWorkbenchBinding?: AbortController;

  activeWorldBrowseInstance(): WorldBrowserSession | undefined {
    const active = this.browseInstances.active;
    return active?.providerKey === 'world' ? active as unknown as WorldBrowserSession : undefined;
  }

  private isWorldBrowserOpen(): boolean {
    return this.workbench.isOpen && this.browseInstances.active?.providerKey === worldBrowseProviderKey;
  }

  openWorldBrowser(advanced = false): void {
    if (this.isWorldBrowserOpen() || this.restoreEditorWorkbench('world-editor', advanced)) return;
    const existing = this.browseInstances.lastActive(worldBrowseProviderKey);
    const prior = existing?.providerKey === worldBrowseProviderKey
      ? (existing as unknown as WorldBrowserSession).state
      : undefined;
    if (prior?.provider.target && existing && this.workbench.isOpen && this.activateEditorBrowseInstance(existing.id)) return;
    const requested = prior?.provider.target ?? initialWorldProviderState(this.game.registry, this.game.state.activeInit).target;
    if (requested) this.openWorldResource(requested, advanced);
  }

  openWorldResource(ref: WorldEntityRef, advanced = false, sourceKey?: string): boolean {
    const seed = this.worldResourceSeed(ref, sourceKey);
    return Boolean(seed && this.openWorldBrowseSeed(seed, advanced));
  }

  private worldResourceSeed(ref: WorldEntityRef, sourceKey?: string) {
    if (this.packInteractionBlocked()) return;
    const ctx = this.createPanelUIContext();
    const requestedPack = sourceKey?.startsWith('pack:') ? sourceKey.slice(5) : undefined;
    if (requestedPack && !runtimePackAvailable(ctx.game as Partial<PackCatalogReadModel>, requestedPack)) return;
    const source = requestedPack ? this.worldAuthoringSources(ctx).find(item => item.packRecordId === requestedPack) : undefined;
    const copyExists = Boolean(requestedPack && this.workbenchContentRuntime?.workingCopies.owns(requestedPack));
    if (requestedPack && copyExists && !source && runtimeWorldPack(ctx, ref) !== requestedPack) return;
    if (source && !this.worldAuthoringDeclarationUnique(source, ref)) return;
    if (requestedPack && !copyExists && runtimeWorldPack(ctx, ref) !== requestedPack) return;
    const packId = requestedPack ?? runtimeWorldPack(ctx, ref);
    const catalog = source?.catalog ?? ctx.game.registry;
    const target = prepareWorldTarget(catalog, ref);
    if (!target) return;
    const query = this.host.packs;
    const digest = packId ? query.getPackCatalog?.().entries.find(pack => (pack.packRecordId ?? pack.id) === packId)?.contentDigest : undefined;
    return prepareWorldBrowseSeed(catalog, target, packId, {
      digest, runtimeRevision: source ? undefined : query.getRunningPackRevision?.(),
      workingRevision: source ? this.workbenchContentRuntime?.workingCopies.get(packId!)?.revision : undefined,
    });
  }

  private duplicateWorldResource(): boolean {
    const active = this.activeWorldBrowseInstance();
    return Boolean(active && this.openWorldBrowseSeed({ ...active, state: { provider: { ...active.state.provider } } }, false, true));
  }

  private openWorldBrowseSeed(seed: NonNullable<ReturnType<typeof prepareWorldBrowseSeed>>, advanced = false, duplicate = false): boolean {
    return this.openDocumentSeed(seed, duplicate, { explorer: 'world', advanced, refreshOnReuse: true, allowUnavailable: true });
  }

  canNavigateToWorldEntity(ref: WorldEntityRef, sourceKey?: string): boolean {
    const ctx = this.createPanelUIContext();
    const pack = sourceKey?.startsWith('pack:') ? sourceKey.slice(5) : undefined;
    if (sourceKey && !pack) return false;
    const runtimeOwner = runtimeWorldPack(ctx, ref);
    if (sourceKey === '' && runtimeOwner && this.workbenchContentRuntime?.workingCopies.owns(runtimeOwner)) return false;
    if (pack && !runtimePackAvailable(this.host.packs, pack)) return false;
    const source = pack ? this.worldAuthoringSources(ctx).find(item => item.packRecordId === pack) : undefined;
    if (pack && !source && (this.workbenchContentRuntime?.workingCopies.owns(pack) || runtimeOwner !== pack)) return false;
    if (source && !this.worldAuthoringDeclarationUnique(source, ref)) return false;
    const target = prepareWorldTarget(source?.catalog ?? this.game.registry, ref);
    return Boolean(target);
  }

  private worldAuthoringDeclarationUnique(source: WorldAuthoringSource, ref: WorldEntityRef): boolean {
    const table = ref.kind === 'init' ? 'inits' : ref.kind === 'area' ? 'areas' : 'spots';
    const matches = source.authoringIndex?.candidates(table, ref.id).filter(row => row.recordId === source.packRecordId) ?? [];
    return matches.length === 1;
  }

  navigateToWorldEntity(ref: WorldEntityRef, sourceKey?: string): boolean {
    if (!this.canNavigateToWorldEntity(ref, sourceKey)) return false;
    return this.navigateEditorResource({ origin: 'external', sourceKey,
      resource: { providerKey: worldBrowseProviderKey, kind: ref.kind, id: ref.id, resourceKey: worldEntityKey(ref) } });
  }

  private requestWorkbenchProjection(target: 'pack-status' | 'content-change', reason?: undefined): void;
  private requestWorkbenchProjection(target: string, reason: 'author-source-ready' | 'working-project-ready'): void;
  private requestWorkbenchProjection(target: string, reason?: string): void {
    this.requestUIUpdate({ type: 'region', destination: { kind: 'host' },
      hostId: 'workspace.editor-data.' + (reason ? 'record.' + target : target), reason: reason ?? target });
  }

  private refreshWorkbenchPackStatus(): void {
    const query = this.host.packs;
    const status = query.getPackOrganizationStatus?.();
    if (!status) return;
    const element = this.root.querySelector<HTMLElement>('[data-editor-workspace] [data-editor-pack-organization]');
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

  private refreshWorkbenchData(packChanged: boolean, workingRecordId?: string): void {
    if (this.destroyed || !this.workbench.isOpen || this.packInteractionBlocked()) return;
    if (workingRecordId && this.storyEditor.refreshAuthorAnalysis(workingRecordId)) {
      this.refreshMountedEditorExplorer();
      return;
    }
    const historical = this.workbench.authorFileView().historical;
    if (historical && (!workingRecordId || historical.recordId === workingRecordId)) {
      // Re-resolve only navigation to current references while the historical document remains pinned.
      this.refreshWorkbenchFileView();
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
      this.refreshWorldDetail(this.createPanelUIContext(), world);
    }
    if (packChanged && this.activePackManagementSelection()) this.refreshDatapackWorkspace(true);
    const entity = this.browseInstances.active;
    if (entity?.providerKey === 'entity-document' && 'tool' in entity.state
      && (!workingRecordId || (entity.state.tool as EntityDraft).identity.record === workingRecordId)) {
      this.refreshEntityDocument(entity.state);
    }
    this.refreshMountedEditorExplorer();
  }

  private refreshMountedEditorExplorer(captureScroll = true): boolean {
    return refreshEditorExplorerColumn(this.columns.node('editor-workbench/editor-explorer'), captureScroll);
  }

  locateActiveEditorResource(destination: 'type' | 'path'): boolean {
    const id = this.browseInstances.activeId;
    return id !== undefined && this.locateWorkbenchInstance(id, destination);
  }

  private activeEditorPlacement(destination: 'type' | 'path'): EditorWorkbenchPlacement | undefined {
    const ctx = this.createPanelUIContext();
    if (destination === 'path') {
      const target = this.activeDatapackTarget(ctx);
      return target && { type: 'datapacks', ...target };
    }
    return this.workbench.activePlacement(ctx);
  }

  private locateWorkbenchInstance(id: BrowseInstanceId, destination: 'type' | 'path'): boolean {
    const switching = this.browseInstances.activeId !== id;
    const origin = this.captureWorkbenchNavigation();
    return this.commitEditorPlacement(switching ? id : undefined, () => this.activeEditorPlacement(destination), origin);
  }

  private prepareWorkbenchLocation(target: EditorWorkbenchPlacement | undefined, location: WorkbenchLocation,
    rollback: (undo: () => void) => void): void {
    if (target) {
      const { type, resourceKey, placement, sourceKey } = target;
      const explorer = this.workbench.explorer;
      const previous = explorer.snapshot(type);
      rollback(() => explorer.restore(type, previous));
      explorer.reveal(type, resourceKey, placement, sourceKey);
      const column = this.workbench.explorerColumn(this.createPanelUIContext(), type);
      if (column.revealedPlacement) {
        this.workbench.activeExplorerType = type;
        location.column = column;
        location.target = target;
        location.key = column.revealedPlacement;
        location.destinationReveal = { type, placementKey: location.key,
          previous: { reveal: previous.reveal, selectedPlacementKey: previous.selectedPlacementKey } };
        explorer.reveal(type, resourceKey, column.revealedPlacement, sourceKey);
        return;
      }
    }
    location.missing = true;
    throw new Error('当前资源在该导航中没有可定位的位置。');
  }

  private commitEditorPlacement(activate: BrowseInstanceId | undefined, resolve: () => EditorWorkbenchPlacement | undefined,
    origin: EditorLocation | undefined): boolean {
    const shell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell || shell.dataset.editorWorkspaceTemporary === 'true' || this.packInteractionBlocked()) return false;
    const location: WorkbenchLocation = {};
    const committed = this.transitionWorkbench((rollback, prepareLeave) => {
      if (activate) {
        const leaving = prepareLeave();
        if (!leaving.ok) throw new Error(leaving.message);
        const opened = this.browseInstances.activate(activate, candidate => {
          this.prepareWorkbenchTarget(candidate, rollback);
          return leaving;
        });
        if (!opened.ok) throw new Error(opened.message);
      }
      this.prepareWorkbenchLocation(resolve(), location, rollback);
    }, !activate, undefined, location);
    const moved = committed && this.revealWorkbenchLocation(location);
    if (moved) this.rememberWorkbenchMove(origin, location);
    return moved;
  }

  private revealWorkbenchLocation({ target, key }: WorkbenchLocation): boolean {
    const currentShell = this.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!currentShell || !target || !key) return false;
    const edges = editorWorkspaceEdges(['left', 'center', 'right']);
    if (editorLayout.state.view === 'focus') setEditorWorkspaceView(currentShell, edges, 'browse');
    if (editorWorkspaceFoldedEdges(currentShell).has('left')) {
      setEditorWorkspaceFolded(currentShell, 'left', false);
      applyEditorWorkspaceWidths(currentShell, editorLayout.state, currentShell.dataset.editorWorkspaceView as EditorWorkspaceView);
    }
    const root = this.columns.node('editor-workbench/editor-explorer');
    return Boolean(root && this.workbench.explorer.revealPlacement(root, target.type, key, 'search'));
  }

  restoreStartupSurface(): void {
    if (!this.destroyed && !this.workbench.isOpen && editorLayout.shouldResumeEditor()) this.openStoryEditor(true);
  }

  openStoryEditor(advanced = false): void {
    if (this.restoreEditorWorkbench('story-editor', advanced)) return;
    if (advanced) this.storyEditor.preferAdvancedWorkspace();
    this.storyEditor.open();
  }

  private restoreEditorWorkbench(route: 'story-editor' | 'world-editor', advanced: boolean): boolean {
    if (this.workbench.isOpen) return false;
    const live = this.browseInstances.active;
    if (!live && !this.workbench.hasSavedDescriptions()) return false;
    const enter = () => {
      const page = live?.providerKey === 'story' ? 'story-editor'
        : live?.providerKey === worldBrowseProviderKey ? 'world-editor' : route;
      if (!this.enterEditorRoute(page, true, true)) throw new Error('工作台会话未能恢复。');
      if (advanced) editorLayout.setMode('advanced');
    };
    const activate = (id: BrowseInstanceId | undefined, rollback: (undo: () => void) => void) => {
      if (!id) return;
      const result = this.browseInstances.activate(id, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback);
        return { ok: true, value: undefined };
      });
      if (!result.ok) throw new Error(result.message);
    };
    const runtime = this.workbenchContentRuntime;
    const waitForSources = !live && this.workbench.needsSourceRestore() && runtime?.getPackCatalog().entries.some(entry => {
      const id = entry.packRecordId ?? entry.id;
      if (entry.editingMode !== 'editing' || runtimePackId(this.host.packs, entry.modName) !== id) return false;
      const copy = runtime.workingCopies.get(id);
      return !copy || !cachedWorkingProject(copy);
    });
    if (!waitForSources) return this.transitionWorkbench((rollback, _leave, id) => {
      enter();
      if (!live) activate(id, rollback);
    });
    // Reserve IDs before the first paint. Opening another document during a slow
    // read must neither erase the saved tabs nor let the read steal activation.
    if (!this.transitionWorkbench(rollback => {
      enter();
      activate(this.workbench.stageSourceRestore(), rollback);
    }, false, undefined, undefined, true)) return false;
    this.resolveWorkbenchSources(this.workbench.pendingSources());
    return true;
  }

  private resolveWorkbenchSources(pending: readonly BrowseInstance<EditorBrowseInstanceState>[], retry = false): void {
    if (!pending.length || this.packInteractionBlocked()) return;
    const session = this.workbench.session;
    const revision = this.host.packs.getRunningPackRevision?.();
    const current = () => !this.destroyed && session === this.workbench.session
      && revision === this.host.packs.getRunningPackRevision?.() && !this.packInteractionBlocked();
    void (async () => {
      this.prepareAuthoringSources(undefined, retry);
      if (retry) for (const source of this.worldProjectCache.values()) source.retry?.();
      await Promise.allSettled(this.explorerSourceReads().map(read => read.task));
      if (!current()) return;
      this.authoringProjectIndex();
      await Promise.allSettled(this.explorerSourceReads().map(read => read.task));
      if (!current()) return;
      const remaining = pending.filter(tab => this.browseInstances.get(tab.id) === tab);
      if (!remaining.length) return;
      this.transitionWorkbench(rollback => {
        for (const tab of remaining) {
          if (tab.target?.view !== 'record') continue;
          const seed = this.workbench.resolveSource(tab.target);
          if (!this.browseInstances.resolvePending(tab, seed, candidate => {
            this.prepareWorkbenchTarget(candidate, rollback);
            return { ok: true, value: undefined };
          })) throw new Error('恢复失败，原标签已保留。');
        }
      }, !remaining.includes(this.browseInstances.active!));
    })().catch(error => { if (current()) this.toast.show(String(error), 'error'); });
  }

  private setWorkspaceRouteMirror(route: WorkspaceRoute): void {
    this.panelState.service = route.kind === 'service' ? route.page : 'game';
    if (route.kind !== 'service') this.serviceThemeOverride = undefined;
  }

  /** System services are temporary views, not a switch of the active game/session.
   * Keep at most one return source per system page. Only a real leave restores it. */
  openNextSystemService(page:NextSystemPage):boolean {
    if(this.gamePagePreference!=='next'&&!this.nextSystemSources.length)return false;
    const current=this.currentWorkspaceRoute();
    if(current.kind==='service'&&current.page===page)return true;
    if(this.nextSystemSources.some(source=>source.owner!==this.nextGameOwner()))this.nextSystemSources=[];
    if(!this.workbench.leaveForNavigation())return true;
    this.endEditorSession();
    const priorIndex=this.nextSystemSources.findIndex(source=>{
      const route=normalizeWorkspaceRoute(source.location.route);return route.kind==='service'&&route.page===page;
    });
    if(priorIndex>=0){const source=this.nextSystemSources[priorIndex];this.nextSystemSources.splice(priorIndex);this.restoreNextSystemSource(source);return true;}
    const selector=this.root.querySelector('[data-next-selector-page]')?{kind:this.selectorPage.currentKind,preview:this.selectorPage.previewedInitId}:undefined;
    const scrolls=new Map([...this.root.querySelectorAll<HTMLElement>('[data-ui-scroll-key]')].map(el=>[el.dataset.uiScrollKey!,el.scrollTop]));
    this.nextSystemSources.push({owner:this.nextGameOwner(),location:this.workspaceLocation(),navigation:this.panelState.workspaceNavigation,workspace:this.panelState.workspace,areaMap:this.panelState.areaMapSession,selector,scrolls});
    if(page==='settings'&&current.kind!=='service')this.panelState.nextSettingsSection='home';
    this.panelState.workspace=undefined;
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.workspaceNavigation=createWorkspaceNavigation({kind:'service',page});
    this.setWorkspaceRouteMirror({kind:'service',page});
    this.render();return true;
  }
  nextSystemReturnService():string|undefined{
    const source=this.nextSystemSources.at(-1);const route=source&&normalizeWorkspaceRoute(source.location.route);
    return route?.kind==='service'?route.page:undefined;
  }
  returnFromNextSystemService():boolean{
    const current=this.currentWorkspaceRoute();
    if(current.kind!=='service'||current.page==='inventory'||!this.nextSystemSources.length)return false;
    this.restoreNextSystemSource(this.nextSystemSources.pop()!);return true;
  }
  private restoreNextSystemSource(source:NextSystemSource):void{
    if(source.owner!==this.nextGameOwner()){
      this.nextSystemSources=[];this.nextSystemResume=undefined;this.panelState.nextSettingsSection=undefined;
      this.navigateToService('game');this.render();return;
    }
    const location=source.location, route=normalizeWorkspaceRoute(location.route);
    const valid:WorkspaceRoute=route.kind==='area'&&route.areaId!==this.game.getView().currentAreaId?{kind:'game'}:route;
    this.panelState.workspace=valid===route?source.workspace:undefined;
    this.panelState.areaMapSession=valid.kind==='area-map'?source.areaMap:undefined;
    this.panelState.workspaceNavigation=source.navigation&&valid===route?source.navigation:createWorkspaceNavigation(valid);
    this.setWorkspaceRouteMirror(valid);
    this.panelState.leftTab=location.leftTab;this.panelState.centerTab=location.centerTab;this.panelState.rightTab=location.rightTab;
    this.panelState.selectedVariantId=location.selectedVariantId;this.panelState.conversationVariantId=location.conversationVariantId;
    this.panelState.nextAreaSpotId=valid.kind==='area'?location.nextAreaSpotId:undefined;
    this.panelState.nextAreaEnhancementId=location.nextAreaEnhancementId;
    this.nextSystemResume={owner:source.owner,scrolls:source.scrolls};
    if(source.selector){
      const show=()=>source.selector!.kind==='global-enh'?this.renderGlobalEnhancementSelect():source.selector!.preview?this.renderInitOverview(source.selector!.preview):this.renderInitSelect();
      if(!this.projectNextNavigation(show))show();return;
    }
    if(valid.kind==='game'||valid.kind==='area'||valid.kind==='contacts'){const session=resolveStoryPresentationSession(this.game,this.panelState,location.conversationVariantId);if(session.kind!=='unavailable')this.commands.activateStorySpace(location.conversationVariantId,session.replayId);}
    this.render();
  }
  /** 顶层服务路由切换：清除互斥 Workspace，避免 service + workspace 组合态残留。 */
  /** Next inventory is a temporary UI page; the original formal owner is retained. */
  openNextInventory():boolean {
    if(this.gamePageRenderer!=='next')return false;
    if(this.panelState.service==='inventory')return true;
    const sourceRoute=this.currentWorkspaceRoute();
    if(sourceRoute.kind!=='game'&&sourceRoute.kind!=='area'&&sourceRoute.kind!=='contacts'&&sourceRoute.kind!=='service')return false;
    const location=this.workspaceLocation(),navigation=this.panelState.workspaceNavigation,workspace=this.panelState.workspace;
    this.enterWorkspaceRoute({kind:'service',page:'inventory'});
    if(this.panelState.workspaceNavigation?.current.kind!=='service'||this.panelState.workspaceNavigation.current.page!=='inventory')return true;
    this.nextInventoryReturn={owner:this.nextGameOwner(),location,navigation,workspace};
    this.panelState.workspace=undefined;
    this.panelState.nextAreaSpotId=undefined;
    this.render();
    return true;
  }
  returnFromNextInventory():boolean {
    if(this.panelState.service!=='inventory'||!this.nextInventoryReturn)return false;
    const saved=this.nextInventoryReturn;this.nextInventoryReturn=undefined;
    if(saved.owner!==this.nextGameOwner()){
      this.navigateToService('game');this.render();return true;
    }
    const location=saved.location;
    const route=normalizeWorkspaceRoute(location.route);
    const validRoute:WorkspaceRoute=route.kind==='area'&&route.areaId!==this.game.getView().currentAreaId?{kind:'game'}:route;
    this.panelState.workspace=saved.workspace;
    this.panelState.workspaceNavigation=saved.navigation&&validRoute===route?saved.navigation:createWorkspaceNavigation(validRoute);
    this.setWorkspaceRouteMirror(validRoute);
    this.panelState.leftTab=location.leftTab;this.panelState.centerTab=location.centerTab;this.panelState.rightTab=location.rightTab;
    this.panelState.selectedVariantId=location.selectedVariantId;this.panelState.conversationVariantId=location.conversationVariantId;
    this.panelState.nextAreaSpotId=validRoute.kind==='area'?location.nextAreaSpotId:undefined;
    this.panelState.nextAreaEnhancementId=location.nextAreaEnhancementId;
    if(validRoute.kind==='game'||validRoute.kind==='area'||validRoute.kind==='contacts'){const session=resolveStoryPresentationSession(this.game,this.panelState,location.conversationVariantId);if(session.kind!=='unavailable')this.commands.activateStorySpace(location.conversationVariantId,session.replayId);}
    this.render();return true;
  }

  /** Real recruitment is a temporary Next page, not a synthetic business area. */
  openNextGacha(spotId?:string,opener?:HTMLElement):boolean{
    if(this.gamePageRenderer!=='next')return false;
    const source=this.currentWorkspaceRoute();
    if(source.kind==='gacha')return true;
    if(source.kind!=='game'&&source.kind!=='area'&&source.kind!=='contacts'&&!(source.kind==='service'&&source.page==='records'))return false;
    if(this.modal.isOpen())return true;
    const spot=spotId?this.game.world.spots.get(spotId):undefined;
    if(spotId&&(!opener?.isConnected||!this.root.contains(opener)||opener.dataset.openSpotGacha!==spotId||
      !spot||spot.areaId!==this.game.getView().currentAreaId||!getSpotReveal(createUIContext(this.game),spot).utilityKnown||
      !this.game.spotFunctionalitySystem.hasFunctionality(spot,this.game.state,'gacha'))){
      this.toast.show('招募入口已失效，请从当前设施重新打开。','info');return true;
    }
    const location=this.workspaceLocation(),navigation=this.panelState.workspaceNavigation,workspace=this.panelState.workspace;
    const id=crypto.randomUUID();
    this.enterWorkspaceRoute({kind:'gacha',sessionId:id});
    if(this.panelState.workspaceNavigation?.current.kind!=='gacha')return true;
    this.nextGachaReturn={owner:this.nextGameOwner(),location,navigation,workspace};
    this.panelState.workspace=undefined;
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.nextGacha={id,spotId,scope:spotId&&spot?.gachaPools?.length?'own':'global',poolId:null,recent:[],busy:false,uncertain:false};
    this.render();return true;
  }
  returnFromNextGacha(render=true):boolean{
    if(this.currentWorkspaceRoute().kind!=='gacha'||!this.panelState.nextGacha)return false;
    const saved=this.nextGachaReturn;this.nextGachaReturn=undefined;this.panelState.nextGacha=undefined;
    if(!saved||saved.owner!==this.nextGameOwner()){
      this.navigateToService('game');if(render)this.render();return true;
    }
    const location=saved.location,route=normalizeWorkspaceRoute(location.route);
    const valid:WorkspaceRoute=route.kind==='area'&&route.areaId!==this.game.getView().currentAreaId?{kind:'game'}:route;
    this.panelState.workspace=saved.workspace;
    this.panelState.workspaceNavigation=saved.navigation&&valid===route?saved.navigation:createWorkspaceNavigation(valid);
    this.setWorkspaceRouteMirror(valid);
    this.panelState.leftTab=location.leftTab;this.panelState.centerTab=location.centerTab;this.panelState.rightTab=location.rightTab;
    this.panelState.selectedVariantId=location.selectedVariantId;this.panelState.conversationVariantId=location.conversationVariantId;
    this.panelState.nextAreaSpotId=valid.kind==='area'?location.nextAreaSpotId:undefined;
    this.panelState.nextAreaEnhancementId=location.nextAreaEnhancementId;
    if(valid.kind==='game'||valid.kind==='area'||valid.kind==='contacts'){const session=resolveStoryPresentationSession(this.game,this.panelState,location.conversationVariantId);if(session.kind!=='unavailable')this.commands.activateStorySpace(location.conversationVariantId,session.replayId);}
    if(render)this.render();return true;
  }
  navigateToService(service: NonNullable<PanelState['service']>, activateStorySpace = true): void {
    if (!this.workbench.leaveForNavigation()) return;
    this.nextSystemSources=[];this.nextSystemResume=undefined;
    this.nextInventoryReturn=undefined;
    this.nextGachaReturn=undefined;this.panelState.nextGacha=undefined;
    this.endEditorSession();
    this.areaMaps.release();
    const route = routeFromLegacyState({ service, workspace: null });
    this.panelState.workspace = undefined;
    if (this.panelState.storyReplay?.completed && this.panelState.storyReplay.replayId) this.commands.cancelReplayStory(this.panelState.storyReplay.replayId);
    if (this.panelState.storyReplay?.completed) this.panelState.storyReplay = undefined;
    if (service === 'game') this.serviceThemeOverride = undefined;
    else if (!this.nextTheme && this.root.querySelector('.selector-shell')) this.serviceThemeOverride = this.selectorPage.currentTheme();
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.service = service;
    this.panelState.workspaceNavigation = createWorkspaceNavigation(route);
    if (service === 'game' && activateStorySpace) this.commands.activateStorySpace(this.panelState.conversationVariantId);
  }

  /** 进入新的 Workspace，并记录一个可选的单层返回位置。 */
  enterWorkspaceRoute(route: WorkspaceRoute): void {
    if (route.kind !== 'story-editor' && route.kind !== 'world-editor') {
      if (!this.workbench.leaveForNavigation()) return;
      this.endEditorSession();
    }
    this.releaseWorkspaceForRoute(route, this.panelState.workspaceNavigation?.current);
    this.installWorkspaceRoute(route);
  }

  private releaseWorkspaceForRoute(route: WorkspaceRoute, previousRoute?: WorkspaceRoute): void {
    if (route.kind !== 'area-map' && this.panelState.areaMapSession) this.areaMaps.close(false);
    if ((previousRoute?.kind === 'map-entry' || previousRoute?.kind === 'map')
      && route.kind !== 'map-entry' && route.kind !== 'map') this.panelState.mapEntrySource = undefined;
    // 离开 Map 路由即丢弃该 Run 的 UI 临时流；重新进入只重建有权威来源的内容。
    if (route.kind !== 'map') this.disposeMapFlow();
  }

  private installWorkspaceRoute(route: WorkspaceRoute): void {
    const previous = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    this.panelState.workspaceNavigation = enterWorkspaceNavigation(previous, route, this.workspaceLocation());
    this.setWorkspaceRouteMirror(route);
  }

  /** Opens the preparation route while retaining its UI-only Spot binding. */
  enterMapEntry(source: MapEntrySourceBinding): void {
    this.panelState.mapEntrySource = Object.freeze({ ...source });
    this.enterWorkspaceRoute({ kind: 'map-entry', mapId: source.mapId });
  }

  /** Replaces an active Map route with its preparation page without changing returnTo. */
  returnMapToEntry(runId: string, mapId: string): boolean {
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map' || navigation.current.runId !== runId) return false;
    const run = this.game.mapRun.getSnapshot();
    if (!run || run.runId !== runId || run.status !== 'inProgress' || run.mapId !== mapId) return false;
    this.disposeMapFlow();
    this.pendingMapRefreshRunId = null;
    this.replaceWorkspaceRoute({ kind: 'map-entry', mapId });
    return true;
  }

  /** Leaves the route-only preparation page and restores its original UI location. */
  returnFromMapEntry(): boolean {
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map-entry') return false;
    const returnLocation = navigation.returnTo;
    const targetNavigation = backWorkspaceNavigation(navigation);
    this.panelState.workspace = undefined;
    this.panelState.workspaceNavigation = targetNavigation;
    this.setWorkspaceRouteMirror(targetNavigation.current);
    this.panelState.mapEntrySource = undefined;
    if (returnLocation) {
      this.panelState.leftTab = returnLocation.leftTab;
      this.panelState.centerTab = returnLocation.centerTab;
      this.panelState.rightTab = returnLocation.rightTab;
      this.panelState.selectedVariantId = returnLocation.selectedVariantId;
      this.panelState.conversationVariantId = returnLocation.conversationVariantId;
    }
    return true;
  }

  /** 离开 Area Workspace 并恢复进入前的经典游戏页面位置。 */
  returnFromAreaWorkspace(changedAreaId?: string): boolean {
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    if (navigation.current.kind !== 'area') return false;
    if (changedAreaId && changedAreaId === navigation.current.areaId) return false;
    this.panelState.nextAreaSpotId=undefined;
    const returnLocation = navigation.returnTo;
    const targetRoute = normalizeWorkspaceRoute(returnLocation?.route ?? { kind: 'game' });
    this.panelState.workspace = undefined;
    this.panelState.service = targetRoute.kind === 'service' ? targetRoute.page : 'game';
    this.panelState.workspaceNavigation = createWorkspaceNavigation(targetRoute);
    if (returnLocation) {
      this.panelState.leftTab = returnLocation.leftTab;
      this.panelState.centerTab = returnLocation.centerTab;
      if(!this.isNextAreaPageMounted()||!['spot','enh'].includes(this.panelState.rightTab))this.panelState.rightTab = returnLocation.rightTab;
      this.panelState.selectedVariantId = returnLocation.selectedVariantId;
      this.panelState.conversationVariantId = returnLocation.conversationVariantId;
    }
    return true;
  }

  /** Leaves AreaHero after a successful delivery and places its owner Story in the ordinary Game chat. */
  returnFromAreaWorkspaceForStory(owner: string | null): boolean {
    if (!this.returnFromAreaWorkspace()) return false;
    this.panelState.workspace = undefined;
    this.panelState.service = 'game';
    this.panelState.workspaceNavigation = createWorkspaceNavigation({ kind: 'game' });
    this.panelState.centerTab = 'chat';
    this.panelState.conversationVariantId = owner;
    this.panelState.storyGate = null;
    return true;
  }

  /** Returns from a route-only Map Workspace to the saved UI location without creating PanelState workspace state. */
  returnFromMapWorkspace(runId: string): boolean {
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map' || navigation.current.runId !== runId) return false;
    this.disposeMapFlow();
    const returnLocation = navigation.returnTo;
    const targetNavigation = backWorkspaceNavigation(navigation);
    this.panelState.workspace = undefined;
    this.panelState.workspaceNavigation = targetNavigation;
    this.setWorkspaceRouteMirror(targetNavigation.current);
    if (returnLocation) {
      this.panelState.leftTab = returnLocation.leftTab;
      this.panelState.centerTab = returnLocation.centerTab;
      this.panelState.rightTab = returnLocation.rightTab;
      this.panelState.selectedVariantId = returnLocation.selectedVariantId;
      this.panelState.conversationVariantId = returnLocation.conversationVariantId;
    }
    this.pendingMapRefreshRunId = null;
    return true;
  }

  /** 在当前 Workspace 内替换轻量定位，不新增返回层。 */
  replaceWorkspaceRoute(route: WorkspaceRoute): void {
    if (route.kind !== 'story-editor' && route.kind !== 'world-editor') {
      if (!this.workbench.leaveForNavigation()) return;
      this.endEditorSession();
    }
    if (route.kind !== 'area-map' && this.panelState.areaMapSession) this.areaMaps.close(false);
    const previous = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    this.panelState.workspaceNavigation = replaceWorkspaceNavigation(previous, route);
    this.setWorkspaceRouteMirror(route);
  }

  /** 退出当前临时工作区并恢复进入前的游戏面板。 */
  disposeWorkspace(): void {
    const workspace = this.panelState.workspace;
    if (!workspace) return;
    if (workspace.type === 'story' && this.panelState.storyReplay && !this.panelState.storyReplay.completed) {
      const replay=this.panelState.storyReplay;
      if(replay.isReplay===true&&replay.replayId)this.commands.cancelReplayStory(replay.replayId);
      return;
    }
    if (workspace.type === 'story' && this.panelState.storyReplay?.completed) {
      if (this.panelState.storyReplay.replayId) this.commands.cancelReplayStory(this.panelState.storyReplay.replayId);
      this.panelState.storyReplay = undefined;
    }
    if (workspace.type === 'operation') {
      this.operationFocusAfterRender = { eventId: this.game.operationEntry.getView(workspace.runId)?.eventId ?? null };
    }
    if (workspace.type === 'shop') {
      workspace.session.clear();
      this.commands.popEphemeralTheme(workspace.themeId);
    }
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    const returnContext = navigation.returnTo ?? workspace.returnContext;
    const targetNavigation = navigation.returnTo
      ? backWorkspaceNavigation(navigation)
      : { current: normalizeWorkspaceRoute(returnContext.route) };
    const savedRoute = targetNavigation.current;
    const targetRoute:WorkspaceRoute = savedRoute.kind==='area'&&savedRoute.areaId!==this.game.getView().currentAreaId?{kind:'game'}:savedRoute;
    if (targetRoute.kind === 'contacts') {
      this.panelState.workspace = {
        type: 'contacts',
        selectedVariantId: returnContext.selectedVariantId,
        conversationVariantId: returnContext.conversationVariantId,
        returnContext: returnContext.contactsReturn??{
          route:{kind:'game'},leftTab:'area',centerTab:'chat',rightTab:'spot',
          selectedVariantId:null,conversationVariantId:null
        },
      };
      this.panelState.service = 'game';
      this.panelState.leftTab = 'area';
      this.panelState.centerTab = 'chat';
      this.panelState.rightTab = 'character';
      this.panelState.selectedVariantId = returnContext.selectedVariantId;
      this.panelState.conversationVariantId = returnContext.conversationVariantId;
      this.panelState.workspaceNavigation = createWorkspaceNavigation(targetRoute,this.panelState.workspace.returnContext);
    } else if (targetRoute.kind === 'story') {
      this.panelState.workspace = {
        type: 'story',
        navPath: [],
        subroute: 'overview',
        selectedEntryId: null,
        conversationOwner: targetRoute.sessionId ?? null,
        mode: 'overview',
        returnContext: {
          route: { kind: 'game' },
          leftTab: returnContext.leftTab,
          centerTab: returnContext.centerTab,
          rightTab: returnContext.rightTab,
          selectedVariantId: returnContext.selectedVariantId,
          conversationVariantId: returnContext.conversationVariantId,
        },
      };
      this.panelState.service = 'game';
      this.panelState.leftTab = 'area';
      this.panelState.centerTab = 'chat';
      this.panelState.rightTab = 'spot';
      this.panelState.storyNavPath = [];
      this.panelState.selectedVariantId = returnContext.selectedVariantId;
      this.panelState.conversationVariantId = targetRoute.sessionId ?? null;
      this.panelState.workspaceNavigation = createWorkspaceNavigation(targetRoute);
    } else {
      this.panelState.workspace = undefined;
      this.panelState.leftTab = returnContext.leftTab;
      this.panelState.centerTab = returnContext.centerTab;
      this.panelState.rightTab = returnContext.rightTab;
      this.panelState.selectedVariantId = returnContext.selectedVariantId;
      this.panelState.conversationVariantId = returnContext.conversationVariantId;
      this.panelState.service = targetRoute.kind === 'service' ? targetRoute.page : 'game';
      this.panelState.workspaceNavigation = createWorkspaceNavigation(targetRoute,targetRoute.kind==='area'?returnContext.areaReturn:undefined);
      this.panelState.nextAreaSpotId=targetRoute.kind==='area'?returnContext.nextAreaSpotId:undefined;
      this.panelState.nextAreaEnhancementId=returnContext.nextAreaEnhancementId;
    }
    this.panelState.storyGate = null;
    if (targetRoute.kind === 'game' || targetRoute.kind === 'contacts' || targetRoute.kind==='area') this.commands.activateStorySpace(this.panelState.conversationVariantId);
    if(this.gamePageRenderer!=='next')this.refreshTheme();
    this.render();
  }

  private createWorkspaceReturnContext(): WorkspaceReturnContext {
    const current = this.panelState.workspace;
    if (current?.type === 'contacts'||this.currentWorkspaceRoute().kind==='area') return this.workspaceLocation();
    if (current?.type === 'story') {
      return {
        route: { kind: 'story', sessionId: current.conversationOwner ?? undefined },
        leftTab: 'area',
        centerTab: 'chat',
        rightTab: 'spot',
        selectedVariantId: this.panelState.selectedVariantId,
        conversationVariantId: current.conversationOwner,
      };
    }
    return {
      route: { kind: 'game' },
      leftTab: this.panelState.leftTab,
      centerTab: this.panelState.centerTab,
      rightTab: this.panelState.rightTab,
      selectedVariantId: this.panelState.selectedVariantId,
      conversationVariantId: this.panelState.conversationVariantId,
    };
  }

  /** 进入正式 ContactsWorkspace；不选择学生也是合法状态。 */
  openContactsWorkspace(selectedVariantId?: string | null, activateStorySpace = true): ContactsWorkspaceState {
    if (this.panelState.storyReplay?.completed) {
      if (this.panelState.storyReplay.replayId) this.commands.cancelReplayStory(this.panelState.storyReplay.replayId);
      this.panelState.storyReplay = undefined;
    }
    const current = this.panelState.workspace?.type === 'contacts' ? this.panelState.workspace : undefined;
    const selected = selectedVariantId === undefined ? current?.selectedVariantId ?? null : selectedVariantId;
    const conversation = selectedVariantId === undefined ? current?.conversationVariantId ?? null : selectedVariantId;
    const workspace: ContactsWorkspaceState = {
      type: 'contacts',
      selectedVariantId: selected,
      conversationVariantId: conversation,
      returnContext: current?.returnContext ?? this.createWorkspaceReturnContext(),
    };
    if (current) this.replaceWorkspaceRoute({ kind: 'contacts' });
    else this.enterWorkspaceRoute({ kind: 'contacts' });
    this.panelState.workspace = workspace;
    this.panelState.leftTab = 'area';
    this.panelState.centerTab = 'chat';
    this.panelState.rightTab = 'character';
    this.panelState.selectedVariantId = selected;
    this.panelState.conversationVariantId = conversation;
    this.panelState.storyGate = null;
    if (activateStorySpace) this.commands.activateStorySpace(conversation);
    return workspace;
  }

  /** Contacts 内部选择学生；不会把页面升级为 CharacterWorkspace。 */
  selectContactsVariant(variantId: string): void {
    const workspace = this.panelState.workspace?.type === 'contacts' && !this.panelState.storyReplay?.completed
      ? this.panelState.workspace
      : this.openContactsWorkspace(variantId, false);
    workspace.selectedVariantId = variantId;
    workspace.conversationVariantId = variantId;
    this.panelState.selectedVariantId = variantId;
    this.panelState.conversationVariantId = variantId;
    this.panelState.rightTab = 'character';
    this.commands.activateStorySpace(variantId);
  }

  /** 进入正式 StoryWorkspace；owner 只作为对话 sandbox key。 */
  openStoryWorkspace(options: {
    selectedEntryId?: string | null;
    conversationOwner?: string | null;
    mode?: StoryWorkspaceState['mode'];
    origin?: StoryWorkspaceState;
  } = {}): StoryWorkspaceState {
    const current = options.origin??(this.panelState.workspace?.type === 'story' ? this.panelState.workspace : undefined);
    const owner = options.conversationOwner === undefined
      ? current?.conversationOwner ?? null
      : options.conversationOwner;
    const workspace: StoryWorkspaceState = {
      type: 'story',
      navPath: current?.navPath.slice() ?? [],
      directoryEntryId: current?.directoryEntryId,
      subroute: 'overview',
      selectedEntryId: options.selectedEntryId === undefined ? current?.selectedEntryId ?? null : options.selectedEntryId,
      conversationOwner: owner,
      mode: options.mode ?? current?.mode ?? 'overview',
      returnContext: current?.returnContext ?? this.createWorkspaceReturnContext(),
    };
    if(options.origin){
      this.panelState.workspaceNavigation=createWorkspaceNavigation({kind:'story',sessionId:owner??undefined},options.origin.returnContext);
      this.panelState.service='game';
    }else if (current) this.replaceWorkspaceRoute({ kind: 'story', sessionId: owner ?? undefined });
    else this.enterWorkspaceRoute({ kind: 'story', sessionId: owner ?? undefined });
    this.panelState.workspace = workspace;
    this.panelState.leftTab = 'area';
    this.panelState.centerTab = 'chat';
    this.panelState.rightTab = 'spot';
    this.panelState.storyNavPath = workspace.navPath.slice();
    this.panelState.conversationVariantId = owner;
    this.panelState.storyGate = null;
    return workspace;
  }

  /** 进入独立 Operation Surface；只保存稳定 Run ID 和返回位置，不复制 Runtime View。 */
  openOperationWorkspace(runId: string): OperationWorkspaceState {
    const current = this.panelState.workspace?.type === 'operation' ? this.panelState.workspace : undefined;
    const workspace: OperationWorkspaceState = {
      type: 'operation',
      runId,
      returnContext: current?.returnContext ?? this.createWorkspaceReturnContext(),
    };
    if (current) this.replaceWorkspaceRoute({ kind: 'operation', runId });
    else this.enterWorkspaceRoute({ kind: 'operation', runId });
    this.panelState.workspace = workspace;
    this.panelState.service = 'game';
    this.panelState.leftTab = 'area';
    this.panelState.centerTab = 'chat';
    this.panelState.rightTab = 'spot';
    this.panelState.storyGate = null;
    this.operationFocusAfterRender = 'commit';
    return workspace;
  }

  /** 进入角色服务工作区；角色列表、故事流与成长面板由该工作区统一接管。 */
  openCharacterWorkspace(variantId: string): void {
    const current = this.panelState.workspace;
    const returnContext = current?.type === 'character'
      ? current.returnContext
      : {
          leftTab: this.panelState.leftTab,
          centerTab: this.panelState.centerTab,
          rightTab: this.panelState.rightTab,
          selectedVariantId: this.panelState.selectedVariantId,
          conversationVariantId: this.panelState.conversationVariantId,
        };
    if (current?.type === 'character') this.replaceWorkspaceRoute({ kind: 'character', variantId });
    else this.enterWorkspaceRoute({ kind: 'character', variantId });
    this.panelState.workspace = {
      type: 'character',
      variantId,
      conversationVariantId: variantId,
      returnContext,
    };
    this.panelState.selectedVariantId = variantId;
    this.panelState.conversationVariantId = variantId;
  }

  openSpotShopModal(spotId: string): void {
    openSpotShopModalImpl(this, spotId);
  }

  openUserThemeEditor(): void { openUserThemeEditorImpl(this); }

  /** Player preference, actually mounted page and independent editor experiment. */
  gamePagePreference:GamePagePreference=readGamePagePreference();
  private mountedGamePage?:GamePageResolution;
  private mountedPageNavigation?:Pick<PanelState,'service'|'workspace'|'workspaceNavigation'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'|'nextAreaSpotId'|'nextGacha'>;
  private editorNextPreference=false;
  private mountedNextPage?:NextGamePageScope;
  private screenMotion?:NextPlayMotion;
  private nextScreenOrigin?:{x:number;y:number;source:HTMLElement};
  private nextGachaReturn?:{owner:string;location:WorkspaceLocation;navigation:PanelState['workspaceNavigation'];workspace:PanelState['workspace']};
  private nextInventoryReturn?:{owner:string;location:WorkspaceLocation;navigation:PanelState['workspaceNavigation'];workspace:PanelState['workspace']};
  /** A small trail only for the four system pages (not general game history). */
  private nextSystemSources:NextSystemSource[]=[];
  private nextSystemResume?:Pick<NextSystemSource,'owner'|'scrolls'>;
  private nextInventoryScroll?:{owner:string;top:number;detailTop:number;selectedId:string|null;secondaryOpen:boolean};
  private nextPlayResume?:{scene:NextPlayScene;scrolls:Map<string,number>};
  get gamePageRenderer(){return this.root.querySelector('[data-next-selector-page]')?'next':this.mountedGamePage?.renderer??'legacy';}
  get preferredNextTheme():boolean{return this.activeEditorTheme()?this.editorNextPreference:this.gamePagePreference==='next';}
  isNextGachaPageMounted():boolean{
    const host=this.mountedNextPage?.root;
    return Boolean(host?.hasAttribute('data-next-gacha-page')&&this.root.contains(host));
  }
  isNextShopPageMounted():boolean {
    const host=this.mountedNextPage?.root;
    return Boolean(host?.hasAttribute('data-next-shop-page')&&this.root.contains(host));
  }
  isNextInventoryPageMounted():boolean{
    const host=this.mountedNextPage?.root;
    return Boolean(host?.hasAttribute('data-next-inventory-page')&&this.root.contains(host));
  }
  isNextAreaPageMounted():boolean {
    const host=this.mountedNextPage?.root;
    return Boolean(host?.hasAttribute('data-next-area-page')&&this.root.contains(host));
  }
  private resolveGamePage(preference=this.gamePagePreference):GamePageResolution{
    const route=resolveAppRoute(this.panelState);
    if(!this.started&&route.kind==='game')return {renderer:'legacy',preference,route};
    return selectGamePage(preference,route,undefined,this.panelState);
  }
  private reconcileNextAreaNavigation():void {
    const state=this.panelState;
    if(this.gamePagePreference!=='next'&&!state.nextAreaSpotId)return;
    const route=resolveAppRoute(state), areaId=this.game.getView().currentAreaId;
    if(this.gamePagePreference==='next'&&route.kind==='area'){
      if(areaId!==route.areaId||!getForegroundInteractionStatus(this.game,state,'openAreaOverview').allowed){
        this.returnFromAreaWorkspace();
        return;
      }
    }
    if((route.kind==='game'||route.kind==='area')&&state.nextAreaEnhancementId&&
      !nextVisibleEnhancementIds(createUIContext(this.game)).includes(state.nextAreaEnhancementId)){
      state.nextAreaEnhancementId=undefined;state.nextAreaEnhancementFeedback=undefined;
    }
    const resume=this.nextPlayResume;
    if(resume&&(route.kind==='game'||route.kind==='area')){
      if(resume.scene.owner!==this.nextGameOwner())this.nextPlayResume=undefined;
      else if(resume.scene.areaId===areaId&&route.kind==='area'&&!state.nextAreaSpotId&&resume.scene.mode==='area')state.nextAreaSpotId=resume.scene.focusId||undefined;
    }
    if(route.kind==='contacts'&&state.workspace?.type==='contacts'&&!state.storyReplay?.replayId){
      const ctx=createUIContext(this.game),w=state.workspace;
      if(w.selectedVariantId&&!nextContactValid(ctx,w.selectedVariantId))w.selectedVariantId=state.selectedVariantId=null;
      if(w.conversationVariantId&&!nextContactValid(ctx,w.conversationVariantId)){w.conversationVariantId=state.conversationVariantId=null;this.commands.activateStorySpace(null);}
    }
    const spotId=state.nextAreaSpotId;
    if(spotId){
      const spot=this.game.world.spots.get(spotId);
      if(route.kind!=='area'||route.areaId!==areaId||!spot||spot.areaId!==areaId
        ||getSpotReveal(createUIContext(this.game),spot).stage==='invisible')state.nextAreaSpotId=undefined;
    }
  }
  /** Only new view intents; all play commands/stream inputs remain the existing action bindings. */
  private bindNextAreaActions(root:HTMLElement):()=>void {
    if(!root.hasAttribute('data-next-area-page'))return ()=>{};
    const click=(event:MouseEvent)=>{
      const el=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-spot-back],button[data-workspace-navigation="contacts"],button[data-workspace-navigation="story"],button[data-next-legacy-tool],button[data-next-area-right-tab],button[data-next-enhancement-open]'):null;
      if(!el||!root.contains(el)||!el.isConnected||el.disabled||el.getAttribute('aria-disabled')==='true')return;
      const route=resolveAppRoute(this.panelState);
      if(el.dataset.nextAreaRightTab){
        const tab=el.dataset.nextAreaRightTab,scope=this.mountedNextPage;
        if((tab!=='spot'&&tab!=='enh')||this.panelState.rightTab===tab)return;
        const scroll=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
        if(scope?.scene&&scroll)scope.scrolls.set(nextPlayScrollKey(scope.scene,scroll.dataset.uiScrollKey!),scroll.scrollTop);
        this.panelState.rightTab=tab;
        this.refreshMountedNextGamePage(undefined,['right']);
        const updated=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
        if(updated&&scope?.scene)updated.scrollTop=scope.scrolls.get(nextPlayScrollKey(scope.scene,updated.dataset.uiScrollKey!))??0;
        scope?.motion?.playLocal(updated);return;
      }
      if(el.dataset.nextEnhancementOpen){
        const id=el.dataset.nextEnhancementOpen;
        if(this.panelState.rightTab!=='enh'||!nextVisibleEnhancementIds(createUIContext(this.game)).includes(id))return;
        this.panelState.nextAreaEnhancementId=this.panelState.nextAreaEnhancementId===id?undefined:id;
        this.panelState.nextAreaEnhancementFeedback=undefined;
        this.refreshMountedNextGamePage(undefined,['right']);
        this.mountedNextPage?.motion?.playLocal(root.querySelector<HTMLElement>('[data-next-enhancement-detail]'));
        return;
      }
      if(el.hasAttribute('data-next-spot-back')){
        if(route.kind==='area'&&this.panelState.nextAreaSpotId){this.panelState.nextAreaSpotId=undefined;this.render();}
        return;
      }
      if(el.dataset.nextLegacyTool){
        if(route.kind==='area')this.returnFromAreaWorkspace();
        const tool=el.dataset.nextLegacyTool;
        if(tool==='log')this.panelState.centerTab='log';
        else if(['character','other'].includes(tool))this.panelState.rightTab=tool;
        else return;
        this.render();return;
      }
      if(!getForegroundInteractionStatus(this.game,this.panelState,'openAreaOverview',{confirmation:this.modal.isOpen()}).allowed)return;
      if(el.dataset.workspaceNavigation==='story'){this.openStoryWorkspace();this.render();return;}
      if(el.dataset.workspaceNavigation==='contacts'){
        this.openContactsWorkspace();this.render();return;
      }
      const areaId=this.game.getView().currentAreaId, spot=this.game.world.spots.get(el.dataset.nextSpotFocus??'');
      if(!areaId||!spot||spot.areaId!==areaId||getSpotReveal(createUIContext(this.game),spot).stage==='invisible')return;
      if(route.kind!=='area')this.enterWorkspaceRoute({kind:'area',areaId});
      if(resolveAppRoute(this.panelState).kind!=='area')return;
      if(this.panelState.nextAreaSpotId===spot.id)return;
      this.panelState.nextAreaSpotId=spot.id;
      this.render();
    };
    const capture=(event:MouseEvent)=>{
      const scope=this.mountedNextPage;
      if(!scope||scope.root!==root||!event.isTrusted)return;
      scope.origin=undefined;
      const target=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-spot-back],button[data-area-workspace-open],button[data-area-workspace-leave],button[data-area],button[data-workspace-navigation="contacts"],button[data-contacts-workspace-leave],button[data-select-variant],button[data-entity-presentation-select]'):null;
      if(!target||target.disabled||target.getAttribute('aria-disabled')==='true'||event.detail===0)return;
      const point={x:event.clientX,y:event.clientY,expiresAt:Date.now()+1500};
      // The game batches visible updates after a command. Clear on the next
      // actual pointer intent or matching scene commit, not the first microtask.
      if(target.dataset.area)scope.origin={...point,kind:'travel',areaId:target.dataset.area};
      else if(target.hasAttribute('data-entity-presentation-select'))scope.origin={...point,kind:'appearance'};
      else{
        const returning=target.hasAttribute('data-contacts-workspace-leave')&&this.panelState.workspace?.type==='contacts'?this.panelState.workspace.returnContext:undefined;
        const returningArea=returning&&typeof returning.route==='object'&&returning.route.kind==='area';
        const mode=target.dataset.workspaceNavigation==='contacts'||target.hasAttribute('data-select-variant')?'contacts':returning?returningArea?'area':'chat':target.hasAttribute('data-area-workspace-leave')?'chat':'area';
        scope.origin={...point,kind:'scene',mode,focusId:returningArea?returning.nextAreaSpotId??'':target.dataset.nextSpotFocus??'',selectedVariantId:target.dataset.selectVariant};
      }
    };
    root.addEventListener('click',capture,true);root.addEventListener('click',click);
    return ()=>{root.removeEventListener('click',capture,true);root.removeEventListener('click',click);};
  }
  private sameMountedNextPage(page:GamePageResolution):boolean {
    const old=this.mountedGamePage, scope=this.mountedNextPage;
    return page.renderer==='next'&&old?.renderer==='next'&&old.implementation===page.implementation
      &&scope?.ownerKey===this.nextGameOwner()&&Boolean(scope.root&&this.root.contains(scope.root))
      &&(isNextPlayPage(page)&&isNextPlayPage(old)||sameWorkspaceRoute(old.route,page.route)
        &&(!scope.root?.hasAttribute('data-next-area-page')||scope.root.dataset.nextAreaId===this.game.getView().currentAreaId));
  }
  private nextGameOwner():string{
    const {progressId,worldProgressId,activeInit}=this.game.state;
    return nextPlayOwnerKey({progressId,worldProgressId,activeInit,generation:this.game.getWorldGeneration(),revision:this.host.packs.getRunningPackRevision?.()});
  }
  private nextScopeFor(page:GamePageResolution):NextGamePageScope|undefined{
    return page.renderer==='next'?(this.sameMountedNextPage(page)?this.mountedNextPage:{cache:new ConsumerThemeCache(),ownerKey:this.nextGameOwner(),scrolls:new Map()}):undefined;
  }
  private readonly selectorColorCache=new ConsumerThemeCache();
  private selectorRecipe?:Recipe;
  private selectorPalette?:readonly Slot[];
  nextSelectorContext(kind:import('../presentation/selector-theme').SelectorNodeKind,id:string|undefined,overview:boolean):UIContext{
    const raw=this.themeSession.raw({kind,id,resumed:!overview&&Boolean(this.game.state.activeInit),sceneOnly:overview});
    return createNextUIContext(this.game,withRecipePalette(raw,this.selectorPalette),{includeResumedArea:!overview},undefined,undefined,this.selectorRecipe,this.selectorColorCache);
  }
  createNextGamePageContext(selector?:UIContext['selectorThemePolicy'],flow?:UIContext['mapFlow'],view?:Parameters<typeof createUIContext>[5],scope=this.mountedNextPage):UIContext{
    const route=resolveAppRoute(this.panelState);
    const displaysStory=route.kind==='game'||route.kind==='area'||route.kind==='contacts'||route.kind==='story';
    const session=displaysStory&&this.panelState.storyReplay?currentStoryPresentation(this.game,this.panelState):undefined;
    const scene=session?.context?.type==='area'&&!this.panelState.storyReplay?.completed?this.game.registry.areas.get(session.context.areaId):undefined;
    const display=scene?{currentAreaId:scene.id,activeInit:scene.initId}:undefined;
    return createNextUIContext(this.game,withRecipePalette(this.themeSession.raw(undefined,true),scope?.palette),selector,flow,view??display,scope?.recipe,scope?.cache);
  }
  refreshMountedNextGamePage(ctx?:UIContext,parts?:readonly NextPagePart[],factsOnly=false,targetVariantId?:string):boolean {
    this.reconcileNextAreaNavigation();
    const scope=this.mountedNextPage,page=this.resolveGamePage();
    if(page.renderer!=='next'||!scope?.root||!page.implementation.refresh||!this.sameMountedNextPage(page))return false;
    const play=isNextPlayPage(page);
    if(this.screenMotion?.pending||play&&scope.nativeScenePending&&!scope.motion?.updating)return true;
    // A newer projection supersedes a still-uncommitted appearance-only frame.
    if(play&&scope.nativeAppearancePending&&!scope.motion?.updating)scope.motion?.cancel();
    try{
      if(play&&scope.scene&&scope.motion&&!scope.motion.updating&&!this.modal.isOpen()){
        const previous=scope.scene;
        const target=nextPlayScene(scope.ownerKey,this.game.getView().currentAreaId,page.route,this.panelState,currentStoryPresentation(this.game,this.panelState));
        const changes=compareNextPlayScenes(previous,target);
        const intent=scope.origin&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined;
        const matched=intent&&(intent.kind==='travel'&&changes.areaChanged&&target.areaId===intent.areaId
          ||intent.kind==='scene'&&target.mode===intent.mode&&target.focusId===intent.focusId&&(!intent.selectedVariantId||intent.selectedVariantId===target.selectedVariantId));
        const contactsModeChange=changes.modeChanged&&(target.mode==='contacts'||previous.mode==='contacts');
        if(intent&&matched&&(changes.areaChanged||contactsModeChange)){
          scope.origin=undefined;
          scope.nativeScenePending=true;
          const alive=()=>!this.destroyed&&this.mountedNextPage===scope&&Boolean(scope.root?.isConnected);
          const valid=()=>alive()&&this.sameMountedNextPage(this.resolveGamePage());
          const perform=()=>{
            scope.nativeScenePending=false;
            if(!valid()){if(!this.destroyed)this.scheduleRender();return;}
            const latest=this.resolveGamePage();
            if(latest.renderer!=='next'||!isNextPlayPage(latest))return;
            const actual=nextPlayScene(scope.ownerKey,this.game.getView().currentAreaId,latest.route,this.panelState,currentStoryPresentation(this.game,this.panelState));
            // The captured old scene is still valid, but a newer target may
            // supersede the original navigation. Commit the latest once, without old animation.
            if(compareNextPlayScenes(target,actual).sceneChanged)scope.motion?.cancel();
            const dirty=scope.nativeChatDirty;
            scope.nativeChatDirty=false;
            try{
              const chatReplaced=actual.mode!=='area'&&(compareNextPlayScenes(previous,actual).chatChanged||previous.mode!==actual.mode||previous.areaId!==actual.areaId);
              if(dirty&&!chatReplaced)this.syncStoryForPageRender();
              this.projectMountedNextPage(scope,latest);
              if(dirty&&!chatReplaced&&actual.mode!=='area')this.refreshChatPanel();
            }catch(error){
              console.warn('Next Play retained refresh failed; rebuilding the current scene',error);
              this.retireNextGamePage();this.scheduleRender();
            }
          };
          if(scope.motion.runWave(intent,perform,alive))return true;
          scope.nativeScenePending=false;
        }
      }
      return this.projectMountedNextPage(scope,page,ctx,parts,factsOnly,targetVariantId);
    }
    catch(error){
      if(!play)throw error;
      // A failed retained projection is no authority for the next scene. The
      // normal mount path consumes current game facts; never replay travel.
      console.warn('Next Play retained refresh failed; rebuilding the current scene',error);
      this.retireNextGamePage();this.scheduleRender();
      return false;
    }
  }
  private projectMountedNextPage(scope:NextGamePageScope,page:Extract<GamePageResolution,{renderer:'next'}>,ctx?:UIContext,parts?:readonly NextPagePart[],factsOnly=false,targetVariantId?:string):boolean{
    const root=scope.root!,play=isNextPlayPage(page);
    const previous=scope.scene;
    const scene=play?nextPlayScene(scope.ownerKey,this.game.getView().currentAreaId,page.route,this.panelState,currentStoryPresentation(this.game,this.panelState)):undefined;
    const changes=scene?compareNextPlayScenes(previous,scene):undefined;
    const newChat=scene?.mode!=='area'&&!!(changes?.modeChanged||changes?.areaChanged||changes?.chatChanged);
    if(changes?.sceneChanged&&!scope.motion?.updating)scope.motion?.cancel();
    const intent=scope.origin&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined;
    const matched=scene&&intent&&(intent.kind==='travel'&&changes?.areaChanged&&scene.areaId===intent.areaId
      ||intent.kind==='scene'&&scene.mode===intent.mode&&scene.focusId===intent.focusId&&(!intent.selectedVariantId||intent.selectedVariantId===scene.selectedVariantId));
    const origin=changes?.sceneChanged?(matched?intent:undefined):intent?.kind==='appearance'?intent:undefined;
    if(changes?.sceneChanged||!intent)scope.origin=undefined;
    if(changes?.sceneChanged&&previous){
      captureNextPlayScrolls(root,previous,scope.scrolls);
      if(previous.mode!=='area'&&(changes.modeChanged||changes.areaChanged||changes.chatChanged)){
        this.scroll.captureChat(root);this.scroll.releaseChat(root);
      }
      if(changes.areaChanged){
        this.panelState.nextAreaEnhancementId=undefined;this.panelState.nextAreaEnhancementFeedback=undefined;
        this.closeNextPagePortal(scope);
        this.themeTool.retireGamePagePreview();
        scope.recipe=undefined;scope.palette=undefined;scope.cache.clear();
        ctx=undefined;
      }
    }
    if(newChat)this.syncStoryForPageRender();
    const context=ctx??this.createNextGamePageContext();
    if(page.route.kind==='service'&&(page.route.page==='settings'||page.route.page==='datapack'))this.ensureDatapackWorkspaceState();
    if(page.route.kind==='service'&&page.route.page==='settings')this.panelState.nextSettingsCanPersist=this.host.progress.hasPersistentSession;
    const model=page.implementation.refresh!(root,context,{
      state:this.panelState,route:page.route,parts:changes?.areaChanged||changes?.modeChanged||changes?.chatChanged||changes?.selectionChanged?undefined:changes?.focusChanged?['center','right']:parts,
      previousScene:previous,scene,includeChat:newChat,factsOnly:factsOnly&&!changes?.sceneChanged,targetVariantId:changes?.sceneChanged?undefined:targetVariantId,
      beforeRemove:node=>this.popovers.dismissBeforeRootMutation(node),
      bindRegion:node=>this.bindColumnActions(node),
    });
    if(scene){
      if(changes?.sceneChanged){
        restoreNextPlayScrolls(root,scene,scope.scrolls);
        if(newChat){
          this.scroll.restoreChat(root,{centerTab:this.panelState.centerTab,conversationVariantId:this.panelState.conversationVariantId,activeStreamLength:this.activeStream().length});
          this.scroll.observeChatStream(root);
        }
      }
      this.reconcileNextPortal(scope);
      if(model){
        scope.sceneMotion=!!changes?.sceneChanged;
        try{scope.visual?.update(context,model,{replaceSources:!!(changes?.areaChanged||changes?.presentationChanged),immediate:changes?.sceneChanged,origin,factsOnly});scope.visualInitialized=true;}
        finally{scope.sceneMotion=false;}
      }
      if(!scope.motion?.updating&&origin&&previous&&!changes?.areaChanged&&(changes?.modeChanged||changes?.focusChanged||changes?.chatChanged||changes?.selectionChanged)){
        const detail=root.querySelector<HTMLElement>('.next-area-detail-body')??root.querySelector<HTMLElement>('.next-contact-profile')??root.querySelector<HTMLElement>('.next-area-chat-title');
        if(detail)scope.motion?.playLocal(detail);
      }
      scope.scene=scene;
      if(root.dataset.gamePageKey!==gamePageKey(page.route))root.dataset.gamePageKey=gamePageKey(page.route);
      if((!factsOnly&&(!model?.visualVariantId||scene.chatOwner===model.visualVariantId))||changes?.sceneChanged)this.publishMountedNextTheme(context,root);
    }
    if(!scene&&scope.visual){
      scope.visual.update(context,model||undefined,{factsOnly});
      scope.visualInitialized=true;
      if(!factsOnly)this.publishMountedNextTheme(context,root);
    }
    this.mountedGamePage=page;
    this.rememberMountedPageNavigation();
    this.reflectGamePageMode();
    if(changes?.sceneChanged){
      this.surfaceRuntime.sync(this.panelState);
      if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
    }
    this.popovers.retainIfAnchored();
    return true;
  }
  private reflectGamePageMode():void{
    if(this.root.dataset.gamePageRenderer!==this.gamePageRenderer)this.root.dataset.gamePageRenderer=this.gamePageRenderer;
    if(this.root.dataset.gamePagePreference!==this.gamePagePreference)this.root.dataset.gamePagePreference=this.gamePagePreference;
    const editor=Boolean(this.activeEditorTheme()), show=this.gamePageRenderer==='legacy'&&this.gamePagePreference==='next'&&!editor;
    const existing=this.root.querySelector('[data-game-page-fallback]');
    if(!show)existing?.remove();
    else if(!existing){
      const bar=this.root.querySelector('.topbar-right');
      if(bar){const label=this.root.ownerDocument.createElement('small');label.className='game-page-fallback';label.dataset.gamePageFallback='';label.textContent='Legacy · 当前内容仍用旧界面';bar.prepend(label);}
    }
  }
  private closeNextPagePortal(scope:NextGamePageScope):void {
    const panel=scope.portal?.querySelector('.modal-panel');
    if(panel?.isConnected&&this.modal.owns(panel))this.modal.close();
    scope.portal=undefined;scope.portalOwner=undefined;scope.portalOpener=undefined;
  }
  private reconcileNextPortal(scope:NextGamePageScope):void{
    if(!scope.portal?.isConnected){scope.portal=undefined;scope.portalOwner=undefined;scope.portalOpener=undefined;return;}
    if(scope.portalOpener&&!scope.portalOpener.isConnected){
      const live=this.modal.presentationOpener(scope.portal);
      if(live&&scope.root?.contains(live))scope.portalOpener=live;
      else{this.closeNextPagePortal(scope);return;}
    }
    if(scope.portalOwner&&scope.portalOwner.kind==='spot'){
      const spot=this.game.world.spots.get(scope.portalOwner.id);
      if(!spot||spot.areaId!==this.game.getView().currentAreaId||getSpotReveal(createUIContext(this.game),spot).stage==='invisible')this.closeNextPagePortal(scope);
    }
  }
  private paintNextPortal(scope:NextGamePageScope,context:UIContext):void{
    this.reconcileNextPortal(scope);
    if(scope.portal)applyNextPagePaint(scope.portal,scope.portalOwner?buildNextEntityPaint(context,scope.portalOwner):buildNextPagePaint(context));
  }
  private retireNextGamePage():void {
    const scope=this.mountedNextPage;
    if(!scope)return;
    if(scope.scene&&scope.root){
      captureNextPlayScrolls(scope.root,scope.scene,scope.scrolls);
      this.nextPlayResume={scene:scope.scene,scrolls:new Map(scope.scrolls)};
    }
    scope.disposeHud?.();scope.disposeHud=undefined;scope.disposeAreaActions?.();scope.disposeAreaActions=undefined;
    this.closeNextPagePortal(scope);
    scope.motion?.dispose();scope.motion=undefined;
    scope.visual?.dispose();scope.visual=undefined;scope.visualInitialized=false;
    if(scope.root?.hasAttribute('data-next-inventory-page')){
      this.nextInventoryScroll={owner:scope.ownerKey,top:scope.root.querySelector<HTMLElement>('[data-next-inventory-scroll]')?.scrollTop??0,
        detailTop:scope.root.querySelector<HTMLElement>('[data-next-inventory-detail]')?.scrollTop??0,
        selectedId:this.panelState.inventoryWorkspace?.selectedItemId??null,
        secondaryOpen:scope.root.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]')?.open??false};
    }
    if(scope.root&&scope.scene){this.scroll.captureChat(scope.root);this.scroll.releaseChat(scope.root);}
    scope.scene=undefined;scope.scrolls.clear();
    this.themeTool.retireGamePagePreview();
    scope.cache.clear();
    scope.recipe=undefined;scope.palette=undefined;
    scope.root=undefined;
    this.mountedNextPage=undefined;
  }
  /** No mutation until detached markup including its paint was prepared. */
  prepareGamePageMount(page:GamePageResolution,editorNext=false,nextScope?:NextGamePageScope):void{
    if(this.root.querySelector('[data-next-selector-page]')){this.selectorPage.releaseMounted();this.selectorRecipe=undefined;this.selectorPalette=undefined;this.selectorColorCache.clear();}
    if(this.nextTheme&&!editorNext){this.themeSession.stop();this.nextTheme=false;}
    const previous=this.mountedNextPage;
    if(previous&&previous!==nextScope)this.retireNextGamePage();
    else if(previous){
      if(previous.root&&previous.scene)captureNextPlayScrolls(previous.root,previous.scene,previous.scrolls);
      previous.disposeHud?.();previous.disposeHud=undefined;previous.disposeAreaActions?.();previous.disposeAreaActions=undefined;
      this.closeNextPagePortal(previous);
      previous.motion?.dispose();previous.motion=undefined;
      previous.visual?.dispose();previous.visual=undefined;previous.visualInitialized=false;previous.scene=undefined;
    }
    if(page.renderer==='next'&&this.gamePageRenderer!=='next'){
      this.modal.close();
      const doc=this.root.ownerDocument;
      clearInjectedThemeVars(doc.documentElement.style);
      doc.documentElement.removeAttribute('data-theme-next');
      doc.getElementById('ui-background-layer')?.remove();
    }
  }
  commitGamePageMount(page:GamePageResolution,editorNext=false,nextScope?:NextGamePageScope,nextRoot?:HTMLElement):void{
    this.mountedGamePage=page;this.nextTheme=editorNext;
    this.mountedNextPage=nextScope;
    const owner=nextScope?.ownerKey??this.nextGameOwner();
    this.scroll.useChatOwner(owner);
    if(this.nextPlayResume&&this.nextPlayResume.scene.owner!==owner)this.nextPlayResume=undefined;
    if(nextScope&&nextRoot){
      nextScope.root=nextRoot;nextScope.disposeHud=bindNextGameHud(nextRoot);
      if(isNextPlayPage(page)){
        nextScope.disposeAreaActions=this.bindNextAreaActions(nextRoot);
        nextScope.scene=nextPlayScene(nextScope.ownerKey,this.game.getView().currentAreaId,page.route,this.panelState,currentStoryPresentation(this.game,this.panelState));
        const resume=this.nextPlayResume;
        this.nextPlayResume=undefined;
        if(resume&&resume.scene.owner===nextScope.scene.owner){
          for(const [key,value] of resume.scrolls)nextScope.scrolls.set(key,value);
        }
        restoreNextPlayScrolls(nextRoot,nextScope.scene,nextScope.scrolls);
        nextScope.motion=new NextPlayMotion(nextRoot);
        nextScope.visual=new NextAreaVisualRuntime(nextRoot,{
          paintPortal:ctx=>this.paintNextPortal(nextScope,ctx),
          flushPendingPresentation:()=>{
            if(nextScope.nativeAppearancePending&&!nextScope.motion?.updating)nextScope.motion?.cancel();
          },
          deferCommit:(change,apply)=>{
            const motion=nextScope.motion,origin=change.origin;
            if(!motion||motion.updating||nextScope.sceneMotion||nextScope.nativeScenePending||!change.parts.includes('page-color'))return false;
            if(!origin||nextScope.origin!==origin||this.modal.isOpen()){
              motion.cancel();return false;
            }
            nextScope.origin=undefined;
            nextScope.nativeAppearancePending=true;
            const alive=()=>!this.destroyed&&this.mountedNextPage===nextScope&&Boolean(nextScope.root?.isConnected);
            const valid=()=>alive()&&this.sameMountedNextPage(this.resolveGamePage());
            const accepted=motion.runWave(origin,()=>{
              nextScope.nativeAppearancePending=false;
              if(valid())apply();
            },alive);
            if(!accepted)nextScope.nativeAppearancePending=false;
            return accepted;
          },
        });
      }else if(page.renderer==='next'&&page.implementation.visualModel){
        nextScope.visual=new NextAreaVisualRuntime(nextRoot,{paintPortal:ctx=>this.paintNextPortal(nextScope,ctx)});
        if(nextRoot.hasAttribute('data-next-shop-page'))nextScope.disposeAreaActions=bindNextShopActions(this,nextRoot);
        if(nextRoot.hasAttribute('data-next-gacha-page'))nextScope.disposeAreaActions=bindNextGachaActions(this,nextRoot);
        if(nextRoot.hasAttribute('data-next-inventory-page')){
          nextScope.disposeAreaActions=bindNextInventoryActions(this,nextRoot);
          const resume=this.nextInventoryScroll;
          if(resume&&resume.owner===owner){
            const grid=nextRoot.querySelector<HTMLElement>('[data-next-inventory-scroll]'),detail=nextRoot.querySelector<HTMLElement>('[data-next-inventory-detail]'),filters=nextRoot.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]');
            if(grid)grid.scrollTop=resume.top;
            if(detail&&this.panelState.inventoryWorkspace?.selectedItemId===resume.selectedId)detail.scrollTop=resume.detailTop;
            if(filters)filters.open=resume.secondaryOpen;
          }
        }
      }
      if(page.renderer==='next'&&page.implementation.bind){
        const previous=nextScope.disposeAreaActions, local=page.implementation.bind(nextRoot,this);
        nextScope.disposeAreaActions=()=>{previous?.();local();};
      }
      const resume=this.nextSystemResume;this.nextSystemResume=undefined;
      if(resume?.owner===owner)for(const el of nextRoot.querySelectorAll<HTMLElement>('[data-ui-scroll-key]')){
        const top=resume.scrolls.get(el.dataset.uiScrollKey!);if(top!==undefined)el.scrollTop=top;
      }
    }
    this.rememberMountedPageNavigation();
    this.reflectGamePageMode();
  }
  private rememberMountedPageNavigation():void{
    const {service,workspace,workspaceNavigation,leftTab,centerTab,rightTab,selectedVariantId,conversationVariantId,nextAreaSpotId,nextGacha}=this.panelState;
    this.mountedPageNavigation={service,workspace,workspaceNavigation,leftTab,centerTab,rightTab,selectedVariantId,conversationVariantId,nextAreaSpotId,nextGacha};
  }
  private failNextPagePreparation(error:unknown):never{
    // No previous DOM, columns or color pipeline have been replaced.
    if(this.mountedPageNavigation){Object.assign(this.panelState,this.mountedPageNavigation);this.surfaceRuntime.sync(this.panelState);this.surfaceRuntime.markMounted();}
    throw new NextGamePagePreparationError(error);
  }
  applyMountedNextPageTheme(context?:UIContext):void{
    const native=this.root.querySelector<HTMLElement>('[data-next-selector-page]');
    if(native){this.selectorPage.repaintTheme();const ctx=this.nextSelectorContext(this.selectorPage.currentKind,this.selectorPage.selectedNode?.entityId,!!this.selectorPage.previewedInitId);this.themeSource='Next · 世界星图';this.themeTool.publish(true,this.themeSource,css(ctx.next!.root.roles.primary.value),ctx.next!.input,[],true);return;}
    const scope=this.mountedNextPage,page=scope?.root;
    if(!scope||!page||!this.root.contains(page)||this.gamePageRenderer!=='next')return;
    if(this.screenMotion?.pending||scope.nativeScenePending&&!scope.motion?.updating)return;
    const ctx=context??this.createNextGamePageContext();
    if(scope.visual){
      scope.visual.update(ctx,scope.visualInitialized?undefined:!scope.scene&&this.mountedGamePage?.renderer==='next'&&this.mountedGamePage.implementation.visualModel?this.mountedGamePage.implementation.visualModel(ctx,this.panelState):scope.scene?.mode==='contacts'?renderNextContactRegions(ctx,this.panelState,false).model:buildNextAreaModel(ctx,this.panelState,{parts:['right']}),{origin:scope.origin?.kind==='appearance'&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined});
      scope.visualInitialized=true;
    }
    else {applyNextPagePaint(page,buildNextPagePaint(ctx));this.paintNextPortal(scope,ctx);}
    this.publishMountedNextTheme(ctx,page);
  }
  private publishMountedNextTheme(ctx:UIContext,page:HTMLElement):void{
    this.themeSource='Next · '+(page.querySelector('h1')?.textContent??'游戏页面');
    this.themeTool.publish(true,this.themeSource,css(ctx.next!.root.roles.primary.value),this.themeSession.raw(undefined,true),[],true);
  }
  gamePagePortalDecorator(owner?:{kind:'spot';id:string;opener?:HTMLElement}):((panel:HTMLElement)=>void)|undefined{
    const scope=this.mountedNextPage, page=this.mountedGamePage;
    if(!scope||page?.renderer!=='next')return;
    return panel=>{
      if(this.mountedNextPage!==scope||!scope.root||!this.root.contains(scope.root))return;
      const context=this.createNextGamePageContext();
      scope.portalOwner=owner?{kind:owner.kind,id:owner.id,hostId:'card.action'}:undefined;
      scope.portalOpener=owner?.opener;
      scope.portal=paintNextPagePortal(panel,scope.portalOwner?buildNextEntityPaint(context,scope.portalOwner):buildNextPagePaint(context),gamePageKey(this.mountedGamePage?.route??page.route));
    };
  }
  readonly themeTool = new ThemeTool();
  requestThemePipeline(next: boolean): void {
    if(this.destroyed||this.packInteractionBlocked())throw Error('当前无法切换管线');
    this.screenMotion?.cancel();
    if(this.activeEditorTheme()){
      if(this.nextTheme===next)return;
      if(next){this.themeSession.refresh();this.nextTheme=true;this.editorNextPreference=true;}
      else{
        this.nextTheme=false;this.editorNextPreference=false;
        try{this.themeSession.handToLegacy(()=>this.applyTheme());}
        catch(error){this.nextTheme=true;this.editorNextPreference=true;throw error;}
      }
      return;
    }
    const previous=this.gamePagePreference, preference=next?'next':'legacy';
    if(previous===preference)return;
    if(!next&&this.panelState.nextGacha)this.returnFromNextGacha(false);
    this.gamePagePreference=preference;
    const selector=Boolean(this.root.querySelector('.selector-shell'));
    const page=this.resolveGamePage(preference);
    try{
      if(selector){if(this.selectorPage.currentKind==='global-enh')this.renderGlobalEnhancementSelect();else this.renderInitSelect();}
      else if(page.renderer==='legacy'&&this.gamePageRenderer==='legacy'){
        this.reflectGamePageMode();
        publishLegacyTheme(this,selector?this.selectorPage.currentTheme()??uiTheme(this):uiTheme(this));
      }else this.renderApp();
    }catch(error){this.gamePagePreference=previous;this.reflectGamePageMode();throw error;}
    if(!rememberGamePagePreference(preference))this.toast.show('当前界面已切换，但浏览器未能记住此偏好。','info');
  }
  requestThemeRecipe(recipe?: Recipe, palette?:readonly Slot[]):void {
    if(this.destroyed){if(recipe)throw Error('当前页面已关闭');return;}
    if(this.root.querySelector('[data-next-selector-page]')){const previous=[this.selectorRecipe,this.selectorPalette] as const;this.selectorRecipe=recipe;this.selectorPalette=palette;try{this.applyMountedNextPageTheme();}catch(error){[this.selectorRecipe,this.selectorPalette]=previous;throw error;}return;}
    if(this.mountedNextPage&&this.gamePageRenderer==='next'){
      const scope=this.mountedNextPage, previous=[scope.recipe,scope.palette] as const;
      scope.recipe=recipe;scope.palette=palette;
      try{this.applyMountedNextPageTheme();}catch(error){[scope.recipe,scope.palette]=previous;throw error;}
      return;
    }
    if(!this.nextTheme){if(recipe)throw Error('当前页面不使用 Next 配色');return;}
    this.themeSession.setRecipe(recipe,palette);
  }
  /** Compatibility scanner is reserved for the independent editor lab. */
  nextTheme = false;
  readonly themeSession = new NextThemeSession(this);
  themeSource = '';
  refreshTheme(): void { this.applyTheme(); }
}
