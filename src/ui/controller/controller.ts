import { EditorApplication } from '../editor-application/application';

import type { SelectorMountIdentity, SelectorNodeKind } from '../navigation/selector-contracts';
import { NavigationCommit } from '../workspace/navigation-commit';
import { resetPanelSessionState } from '../workspace/panel-state';
import { refreshRecordAchievementGroups,renderAchievementGroups } from '../components/shared/service-workspace';
import { type ShopActionPort } from "./controller-actions-shop";
import { type GachaActionPort } from "./controller-actions-gacha";
import { type GachaOfferPort } from "./controller-gacha-feedback";
import { type VariantTrainingActionPort } from "./controller-actions-variant-training";
import { type InventoryActionPort } from "./controller-actions-inventory";
import { type AreaActionPort } from "./controller-actions-area";
import { type SpotActionPort } from "./controller-actions-spot";
import { createInventoryWorkspaceState } from "../utilities/inventory-view";
import { type StoryActionPort } from "./controller-actions-story";
import { runConfirmedStoryReplay } from "./story-replay-delivery";
import { type ContactActionPort } from "./controller-actions-contacts";
import { bindContactsActions } from "./controller-actions-contacts";
import { type GrowthActionPort } from "./controller-actions-growth";
import { bindGrowthActions } from "./controller-actions-growth";
import { bindCommerceEntries } from "./controller-actions-gacha";
import { bindLegacyShopActions } from "./controller-actions-shop";
import { nextContactBlocked } from "../components/character/next-contacts-page";
import { patchCharacterCultivation } from "../components/character/character-cultivation";
import { type AreaMapHost } from "../workspace/area-map-controller";
import { renderAreaNavigationContent } from "../columns/area-navigation";
import { reconcileAreaMapDOM } from "../workspace/area-map-dom";

import { handleSave, handleLoad, type SaveActionPorts } from "./controller-save";
import { type NextSavesPorts } from "./next-saves-actions";
import { type NextDatapackPorts } from "../components/shared/next-datapack-page";
import { type DatapackBindingPorts } from "./controller-actions-datapack";
import { nextScrollOwner, createNextScrollMemory } from "../workspace/next-scroll";
import { runtimeEditorHasUnsavedChanges } from "../runtime-editor/state";
import { openAuthorDiagnosticReview } from "../workspace/author-diagnostic-review";
import { type NextPageBindings } from "../workspace/game-page-contracts";
import { bindNextAreaActions } from "./controller-actions-next-area";
import { bindNextShopActions } from "./controller-actions-shop";
import { bindNextGachaActions } from "./controller-actions-gacha";
import { bindNextInventoryPage } from "./controller-actions-inventory";
import { bindNextStoryWorkspace } from "../components/story/next-story-workspace";
import { bindNextSettingsPage } from "../components/settings/next-settings-page";
import { bindNextDatapackPage } from "../components/shared/next-datapack-page";
import { bindNextSavesPage } from "./next-saves-actions";
import { bindNextRecordsActions } from "../components/shared/next-records-page";
import { bindNextAreaMapPositions } from "../components/map/next-area-map-page";
import { bindNextShopPositions } from "../components/inventory/next-shop-page";
import { bindNextGachaPositions } from "../components/character/next-gacha-page";


import { bindRuntimeDatapackEditorActions,syncRuntimeEditorCreateActions } from '../runtime-editor/actions';
import { openCollectionModal } from '../components/inventory/collection-modal';
import { handleResetSavedGame } from './controller-save';
import { openUserThemeEditor as openUserThemeEditorImpl } from './user-theme-dialog';
import { mountWorkspacePage } from '../workspace/page-mount-transaction';
import { refreshBoundRegion, repaintRegionRows, type RegionRefreshPort } from '../workspace/player-region-refresh';
import { ChatSurfaceCoordinator, restoreFormalStoryChannel } from '../presentation/chat-surface-coordinator';
import { syncEditorThemeControls } from './editor-theme-controls';
import { SettingsPackSelection, prepareServicePageFacts } from '../workspace/system-page-state';
import { UiSessionLifetime, releaseUiResources } from './ui-session-lifetime';
import { gamePageRenderers } from '../workspace/game-page-renderers';
import { createPanelState } from '../workspace/panel-state';
import { resolveAppRoute } from '../workspace/app-route';
import {NextPageHost,NextGamePagePreparationError,type NextGamePageScope} from '../workspace/next-page-host';
import { currentStoryPresentation,resolveStoryPresentationSession } from '../workspace/story-presentation-session';
import { NextThemeSession, type NextThemeSessionHost } from './next-theme-session';
import type { Recipe, Slot } from '../../engine/theme-next';
import { ThemeTool } from './theme-lab';
import { withRecipePalette } from './theme-lab-draft';
import { gamePageKey, isNextPlayPage, selectGamePage } from '../workspace/game-page-policy';
import { readGamePagePreference, rememberGamePagePreference } from '../workspace/game-page-preference';
import type { GamePageResolution, GamePagePreference, NextPageRefresh, NextPagePart } from '../workspace/game-page-contracts';
import { NextPagePortals, applyMountedPageAppearance } from '../workspace/next-page-appearance';
import { nextPlayOwnerKey, nextPlayScene } from '../workspace/next-play-scene';
import { refreshMountedPage, type PageProjectionPorts } from '../workspace/retained-page-projection';
import type { NextPlayScene } from '../workspace/next-play-scene-contract';
import { NextPlayMotion } from '../workspace/next-play-motion';
import { nextContactValid } from '../components/character/next-contacts-page';
import { css } from '../../engine/theme-next/color';

import { offlineFeedbackToast } from '../components/world/offline-report';

import { PackConfigurationSession } from '../../arona-clicker/services/runtime/pack-configuration-session';

import { bindDatapackActions } from './controller-actions-datapack';

import { EditorWorkspaceTheme } from '../workspace/editor-workspace-appearance';

import { type WorldEntityRef } from '../runtime-editor/world-browser';

import { refreshEditorExplorerColumn } from '../workspace/editor-explorer-column';

import { editorLayout } from '../workspace/editor-workspace';

import { captureEditorReturn, discardEditorReturn, restoreEditorReturn } from '../workspace/editor-return';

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
import { renderAppShell } from '../components/shared/app-shell';
import type { PanelState, MapEntrySourceBinding } from '../workspace/panel-state';
import type { ContactsWorkspaceState, OperationWorkspaceState, StoryWorkspaceState, WorkspaceReturnContext } from '../workspace/workspace-state';
import type { InitSelectMode } from '../components/world/init-select';
import type { ChatEntry } from '../flow/flow-entry';
import { ToastService } from '../components/shared/toast';
import { ModalManager } from '../interaction/modal';
import { PopoverManager } from '../interaction/popovers';
import { ChatStream } from '../presentation/chat-stream';
import { ScrollManager } from '../interaction/scroll';
import { workspaceColumnScrollTargets } from '../interaction/workspace-scroll';
import { WorkspaceColumns, type ColumnToken } from '../workspace/workspace-columns';

import { renderWorkspaceFrame, workspaceColumns, workspaceScope, columnInstanceId } from '../components/shared/workspace-frame';
import type { WorkspaceFrameSpec } from '../workspace/workspace-frame-contracts';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';
import { packWorkNeedsApply } from '../workspace/pack-work-state';
import { openPackWorkingFiles, type WorkbenchContentRuntime } from '../workspace/pack-working-files';

import { hasDatapackWorkspaceChanges } from '../workspace/datapack-workspace-state';
import { SelectorPage } from '../navigation/selector-page';
import type { SelectorMountPlan } from '../navigation/selector-contracts';
import { ImportExportService } from '../utilities/import-export';
import {
  computeRevealFingerprint,
  trimHistory as trimHistoryImpl,
  withHistories as withHistoriesImpl,
  restoreHistories as restoreHistoriesImpl,
  MAX_CHAT_HISTORY,
} from './controller-core';
import {
  type CommercePortalHost,
  openGachaModal as openGachaModalImpl,
  openSpotGachaModal as openSpotGachaModalImpl,
  openSpotShopModal as openSpotShopModalImpl,
  bindGachaButtons as bindGachaButtonsImpl,
  openEnhancementManager as openEnhancementManagerImpl,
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
import { type ThemeProjectionHost, refreshPresentationHostElements, applyTheme as applyThemeImpl, clearInjectedThemeVars, createLegacyUIContext, createThemedUIContext, publishLegacyTheme, restoreThemeFloat as restoreThemeFloatImpl, selectorBaseBackgroundView, selectorBasePresentationView, syncRuntimeTheme as syncRuntimeThemeImpl, uiTheme } from './controller-theme';
import { bindSaveActions } from './controller-save';
import { bindTopBarActions,navigateFromTopbar,type TopbarActionPort } from './controller-actions-topbar';
import { bindThemeActions, type ThemeActionHost } from './controller-actions-theme';
import { bindEntityPresentationActions, createEntityPresentationActions } from './controller-actions-presentation';
import { bindStoryActions } from './controller-actions-story';
import { bindInventoryActions } from './controller-actions-inventory';
import { bindAreaActions, bindAreaTravelButton } from './controller-actions-area';
import { bindSpotActions } from './controller-actions-spot';
import { bindVariantTrainingActions } from './controller-actions-variant-training';
import { AreaMapController, AREA_MAP_REGION } from '../workspace/area-map-controller';
import { bindOperationActions, disposeOperationActions } from './controller-actions-operation';
import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import { MapRelationInteraction, type MapLocationSelectionIntent } from '../workspace/map-relation-interaction';
import { mapLocationObjectKey } from '../cards/card-host';
import type { GameCommands } from '../../arona-clicker/contracts/index';

import { connectPackConfiguration } from '../../app/pack-configuration';
import type { OperationView } from '../../arona-clicker/contracts/operation/operation-view';
import { renderAreaNavItem, type SemanticColumnSpec } from '../columns';
import { getForegroundInteractionStatus, isReplayPresentationActive } from '../workspace/foreground-interaction';
import { renderLogContent } from '../columns/chat-content';

import { renderSpotCard } from '../components/shared/production';
import { getSpotReveal } from '../components/tooltip/tooltip';
import { renderEnhancementCard, visibleEnhancementCardIds } from '../components/inventory/enhancements';
import { nextVisibleEnhancementIds } from '../components/world/next-area-enhancements';
import { renderShopWorkspace } from '../components/inventory/shop';
import { renderOperationWorkspace } from '../components/operation/operation-workspace';
import { renderMapWorkspace } from '../components/map/map-workspace';
import { renderMapEntryWorkspace } from '../components/map/map-entry-workspace';
import { patchMapDOM } from '../workspace/map-dom-updates';
import { FlowScroll } from '../flow/flow-scroll';
import { MapFlowModel, type MapFlowTextPort } from '../flow/map-flow-model';
import type { FlowEntry } from '../flow/flow-entry';
import type { MapRunWorkspaceView } from '../../arona-clicker/contracts/runtime/runtime';
import { createDefaultUIBehaviorRegistry, createUIBehaviorQueries, type UIBehaviorRegistry } from '../update/ui-behaviors';
import { CodexReadingSession } from '../runtime-editor/codex/reading-session';
import { UISurfaceRuntime, type UISurfaceToken } from '../update/ui-surface';
import { currentWorkspaceRoute, captureWorkspaceLocation, captureNextReturnSource, restoreNextReturnSource, enterNavigation, replaceNavigation, returnFromMapEntry, returnFromAreaWorkspace, returnFromRoute, restoreClosedWorkspace, type NextReturnSource } from '../workspace/workspace-navigation';
import { UIUpdateExecutor, UIUpdateObservations, regionReceipt, type UIRefreshObservation } from '../update/ui-update-executor';
import { updateMapEntry, updateMapRegion } from '../update/map-region-updates';
import { UIUpdateDispatcher, type UIUpdateSink } from '../update/ui-update-dispatcher';
import type { UIBehaviorId, UIElementTarget, UIUpdate, UIUpdateApplyResult, UIUpdateDropReason, UIUpdateMergeReason, UIUpdateRequest } from '../update/ui-update-types';
import {
} from '../workspace/datapack-workspace-state';
import { flushRuntimeEditorDraft, openRuntimeEditingPack, prepareRuntimeEditorRecovery, runtimeEditorRecoveryItems } from '../runtime-editor/actions';
import { withSurfaceStyles } from '../utilities/surface-styles';
import type { SurfaceStyleLoader } from '../utilities/surface-styles';
import { restoreRuntimeEditorDraft } from '../runtime-editor/debug';
import { RuntimeEditorDraftPersistence } from '../runtime-editor/persistence';
import { STORY_EDITOR_REGION } from '../story-editor/controller';

import { EditorWorkbench } from '../workspace/editor-workbench';
import {
  createWorkspaceNavigation,
  NextServiceTrail,
  replaceWorkspaceNavigation,
  routeFromLegacyState,
  type WorkspaceLocation,
  type WorkspaceRoute,
  type WorkspaceServicePage,
} from '../workspace/workspace-router';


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

export type { UIRefreshObservation } from '../update/ui-update-executor';

const saveActions=new WeakMap<object,SaveActionPorts>();
const savePositions=createNextScrollMemory<object>();
const packPositions=createNextScrollMemory<object>();

export class UIController {
  // Local composition roots: only scoped leaf ports leave the controller.
  createShopActions():ShopActionPort {
    const ctrl=this;
  return {
    root:ctrl.root, currentShop:()=>ctrl.panelState.workspace?.type==='shop'?ctrl.panelState.workspace:undefined,
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    checkout:confirmation=>ctrl.commands.checkoutShop(confirmation),
    getShop:id=>ctrl.game.shopService.getShop(id),
    availability:(shop,spot,entry)=>ctrl.game.shopService.availability(shop,spot,entry),
    toast:(...args)=>ctrl.toast.show(...args), requestRefresh:(...args)=>ctrl.requestShopWorkspaceRefresh(...args),
    flush:()=>ctrl.flushUIUpdates(), leave:()=>ctrl.disposeShopWorkspace(),
  };
}

  createGachaOfferActions():GachaOfferPort {
    const ctrl=this;
  return {pull:confirmation=>ctrl.commands.pullGacha(confirmation),
    variantName:id=>ctrl.game.rosterSystem.getVariant(id)?.displayName,
    toast:(...args)=>ctrl.toast.show(...args), pushChat:entry=>ctrl.pushChat(entry)};
}

  createGachaActions():GachaActionPort {
    const ctrl=this;
  return {...ctrl.createGachaOfferActions(),root:ctrl.root,currentVisit:()=>ctrl.panelState.nextGacha,
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    mounted:()=>ctrl.isNextPageMounted('gacha'),modalOpen:()=>ctrl.modal.isOpen(),
    leave:()=>ctrl.returnFromNextGacha(),render:()=>ctrl.render(),
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),worldProgressId:()=>ctrl.game.state.worldProgressId??null};
}

  createVariantTrainingActions():VariantTrainingActionPort {
    const ctrl=this;
  return {root:ctrl.root,withStyles:(button,open)=>withSurfaceStyles(ctrl,'map',button,open),
    spot:id=>ctrl.game.world.spots.get(id),currentAreaId:()=>ctrl.game.getView().currentAreaId,
    utilityKnown:spot=>getSpotReveal(createUIContext(ctrl.game),spot).utilityKnown,
    functionalities:spot=>ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot,ctrl.game.state),
    conditionMet:condition=>ctrl.game.conditionSystem.evaluateGroup(condition,ctrl.game.state),
    enter:(spotId,functionalityId)=>ctrl.commands.enterVariantTraining(spotId,functionalityId),
    showMap:runId=>{ctrl.panelState.mapEntrySource=undefined;ctrl.enterWorkspaceRoute({kind:'map',runId});ctrl.render();},
    toast:(...args)=>ctrl.toast.show(...args)};
}

  createInventoryActions():InventoryActionPort {
    const ctrl=this;
  return {
    root:ctrl.root,
    workspace:()=>ctrl.panelState.inventoryWorkspace??=createInventoryWorkspaceState(),
    items:()=>ctrl.game.registry.items,inventory:()=>ctrl.game.getView().inventory,
    itemVisible:id=>ctrl.game.getView().visibility.items[id]!==false,
    canUse:id=>{
      const item=ctrl.game.registry.items.get(id);
      return !!item&&item.type==='consumable'&&(ctrl.game.state.inventory[id]??0)>0&&
        (!item.useCondition||ctrl.game.conditionSystem.evaluateGroup(item.useCondition,ctrl.game.state));
    },
    useItem:id=>ctrl.commands.useItem(id),
    modal:{isOpen:()=>ctrl.modal.isOpen(),open:options=>ctrl.modal.open(options),close:()=>ctrl.modal.close()},
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),mounted:()=>ctrl.isNextPageMounted('service:inventory'),
    openInventory:()=>{if(ctrl.panelState.workspace)ctrl.disposeWorkspace();ctrl.navigateToService('inventory');ctrl.render();},
    toast:(...args)=>ctrl.toast.show(...args),render:()=>ctrl.render(),
    refreshItemColumn:button=>{if(!ctrl.refreshColumnContaining(button))ctrl.refreshPanels(['right']);},
  };
}

  createAreaActions():AreaActionPort {
    const ctrl=this;
  return {root:ctrl.root,state:{
    get service(){return ctrl.panelState.service;},
    get workspaceNavigation(){return ctrl.panelState.workspaceNavigation;},
    get conversationVariantId(){return ctrl.panelState.conversationVariantId;},
    set conversationVariantId(value){ctrl.panelState.conversationVariantId=value;},
    get centerTab(){return ctrl.panelState.centerTab;},set centerTab(value){ctrl.panelState.centerTab=value;},
    get storyGate(){return ctrl.panelState.storyGate;},set storyGate(value){ctrl.panelState.storyGate=value;},
  },
    hasWorkspace:()=>!!ctrl.panelState.workspace,
    allowed:intent=>getForegroundInteractionStatus(ctrl.game,ctrl.panelState,intent,
      intent==='openAreaOverview'?{confirmation:ctrl.modal.isOpen()}:{}).allowed,
    currentAreaId:()=>ctrl.game.getView().currentAreaId,areaName:id=>ctrl.game.world.areas.get(id)?.name,
    playback:owner=>ctrl.game.story.getPlaybackView(owner),deliveries:id=>ctrl.game.story.getAreaStoryDeliveries(id),
    activeChannel:()=>ctrl.game.story.getActiveStoryChannel(),
    commands:{
      travelToArea:id=>ctrl.commands.travelToArea(id),
      acceptAreaStoryDelivery:(...args)=>ctrl.commands.acceptAreaStoryDelivery(...args),
      recordUiDiagnostic:(...args)=>ctrl.commands.recordUiDiagnostic(...args),
    },toast:(...args)=>ctrl.toast.show(...args),pushTravel:notice=>ctrl.pendingTravelChats.push(notice),
    refreshPanels:parts=>ctrl.refreshPanels(parts),refreshChatPanel:()=>ctrl.refreshChatPanel(),
    enterWorkspaceRoute:route=>{ctrl.enterWorkspaceRoute(route);},
    returnFromAreaWorkspace:()=>ctrl.returnFromAreaWorkspace(),
    returnFromAreaWorkspaceForStory:owner=>ctrl.returnFromAreaWorkspaceForStory(owner),
    render:()=>ctrl.render(),deliverPendingRewardsBeforeStory:()=>ctrl.deliverPendingRewardsBeforeStory(),
    scheduleRender:()=>ctrl.scheduleRender(),forceToBottom:()=>ctrl.scroll.forceToBottom(),
  };
}

  createSpotActions():SpotActionPort {
    const ctrl=this;
  return {root:ctrl.root,state:{
    get workspaceNavigation(){return ctrl.panelState.workspaceNavigation;},
    get nextAreaEnhancementId(){return ctrl.panelState.nextAreaEnhancementId;},
    get nextAreaEnhancementFeedback(){return ctrl.panelState.nextAreaEnhancementFeedback;},
    set nextAreaEnhancementFeedback(value){ctrl.panelState.nextAreaEnhancementFeedback=value;},
  },facts:()=>{
      const {progressId,worldProgressId,currentAreaId,spotLevels,activeInit}=ctrl.game.state;
      return {progressId,worldProgressId,currentAreaId,spotLevels,activeInit};
    },
    spotName:id=>ctrl.game.world.spots.get(id)?.name,enhancementName:id=>ctrl.game.registry.enhancements.get(id)?.name,
    spotLevel:id=>ctrl.game.getView().spotLevels[id]??0,hasFunctionality:(id,kind)=>{
      const spot=ctrl.game.world.spots.get(id);
      return !!spot&&ctrl.game.spotFunctionalitySystem.hasFunctionality(spot,ctrl.game.state,kind);
    },
    paymentOptions:(id,action)=>ctrl.game.spot.getPaymentOptions(id,action),
    labelContext:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    modal:{closeIfOriginLost:()=>ctrl.modal.closeIfOriginLost(),open:options=>ctrl.modal.open(options),
      owns:button=>ctrl.modal.owns(button),close:()=>ctrl.modal.close()},
    decoratePortal:owner=>ctrl.gamePagePortalDecorator(owner),
    commands:{unlockSpot:(...args)=>ctrl.commands.unlockSpot(...args),upgradeSpot:(...args)=>ctrl.commands.upgradeSpot(...args),
      purchaseEnhancement:id=>ctrl.commands.purchaseEnhancement(id),collectSpotResource:(...args)=>ctrl.commands.collectSpotResource(...args)},
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:(token,mounted)=>ctrl.isSurfaceCurrent(token,mounted),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),toast:(...args)=>ctrl.toast.show(...args),
    refreshCurrentAreaNav:reason=>ctrl.refreshCurrentAreaNav(reason),
    refreshCurrentSpotCards:reason=>ctrl.refreshCurrentSpotCards(reason),
    refreshCurrentEnhancementCards:reason=>ctrl.refreshCurrentEnhancementCards(reason),
    refreshColumnContaining:button=>ctrl.refreshColumnContaining(button),refreshPanels:parts=>ctrl.refreshPanels(parts),
    isNextPlayPageMounted:()=>ctrl.isNextPlayPageMounted(),openEnhancementManager:()=>ctrl.openEnhancementManager(),
    openGlobalEnhancementSelect:()=>ctrl.openGlobalEnhancementSelect(),parkInit:()=>ctrl.parkInit(),
    previewRetireInitRun:id=>ctrl.previewRetireInitRun(id),
  };
}

  createStoryActions():StoryActionPort {
    const ctrl=this;
  return {root:ctrl.root,
    conversationOwner:()=>ctrl.panelState.conversationVariantId,
    selectConversation:owner=>{ctrl.panelState.conversationVariantId=owner;},
    gate:{get:()=>ctrl.panelState.storyGate,set:value=>{ctrl.panelState.storyGate=value;}},
    workspace:()=>ctrl.panelState.workspace?.type==='story'?ctrl.panelState.workspace:undefined,
    hasActiveReplay:()=>!!ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed,
    allowedChannel:(owner,replayId)=>{
      if(!ctrl.panelState.storyReplay||ctrl.panelState.storyReplay.completed)return !replayId;
      const session=resolveStoryPresentationSession(ctrl.game,ctrl.panelState,owner);
      return !!replayId&&session.replayId===replayId&&session.kind!=='unavailable'&&!session.readOnly;
    },
    bannerBlocking:(owner,replayId)=>ctrl.chat.bannerBlocking({...ctrl.panelState,conversationVariantId:owner},replayId),
    activeGate:(owner,replayId)=>!!ctrl.chat.activeGate({...ctrl.panelState,conversationVariantId:owner},replayId),
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),storyEntry:id=>ctrl.game.registry.storyEntries.get(id),
    startContext:id=>ctrl.game.registry.stories.get(id)?.startContext,
    playback:owner=>ctrl.game.story.getPlaybackView(owner),replayPlayback:id=>ctrl.game.story.getReplayPlaybackView(id),
    replayView:id=>ctrl.game.story.getReplayStoryView(id),
    storyView:owner=>owner?ctrl.game.getStoryView(owner):ctrl.game.getView().currentStory,
    replayStatus:id=>ctrl.game.story.getStoryReplayStatus(id),storyDirectory:()=>ctrl.game.story.getStoryDirectory(),
    activeInit:()=>ctrl.game.getView().activeInit??undefined,
    commands:{
      recordUiDiagnostic:(...args)=>ctrl.commands.recordUiDiagnostic(...args),
      startActiveStory:(...args)=>ctrl.commands.startActiveStory(...args),
      startCardStory:(...args)=>ctrl.commands.startCardStory(...args),
      startReplayEntry:(...args)=>ctrl.commands.startReplayEntry(...args),
      triggerPassiveStory:(...args)=>ctrl.commands.triggerPassiveStory(...args),
      clickSend:(...args)=>ctrl.commands.clickSend(...args),continueStory:(...args)=>ctrl.commands.continueStory(...args),
      submitStoryInput:(...args)=>ctrl.commands.submitStoryInput(...args),
      accelerateStoryPresentation:(...args)=>ctrl.commands.accelerateStoryPresentation(...args),
      continueReplayStory:(...args)=>ctrl.commands.continueReplayStory(...args),
      submitReplayStoryInput:(...args)=>ctrl.commands.submitReplayStoryInput(...args),
      accelerateReplayStoryPresentation:(...args)=>ctrl.commands.accelerateReplayStoryPresentation(...args),
    },
    confirmReplay:(id,owner)=>runConfirmedStoryReplay(ctrl,()=>ctrl.deliverPendingRewardsBeforeStory(),()=>ctrl.commands.replayStory(id,owner)),
    disposeWorkspace:()=>ctrl.disposeWorkspace(),openStoryWorkspace:options=>!!ctrl.openStoryWorkspace(options),
    refreshPanels:panels=>ctrl.refreshPanels(panels),refreshChatPanel:()=>ctrl.refreshChatPanel(),
    flushUIUpdates:()=>ctrl.flushUIUpdates(),deliverPendingRewardsBeforeStory:()=>ctrl.deliverPendingRewardsBeforeStory(),
    render:()=>ctrl.render(),toast:(...args)=>ctrl.toast.show(...args),
  };
}

  createContactActions():ContactActionPort {
    const ctrl=this;
  return {root:ctrl.root,state:{
    get leftTab(){return ctrl.panelState.leftTab;},set leftTab(value){ctrl.panelState.leftTab=value;},
    get centerTab(){return ctrl.panelState.centerTab;},set centerTab(value){ctrl.panelState.centerTab=value;},
    get rightTab(){return ctrl.panelState.rightTab;},set rightTab(value){ctrl.panelState.rightTab=value;},
    get conversationVariantId(){return ctrl.panelState.conversationVariantId;},
    set conversationVariantId(value){ctrl.panelState.conversationVariantId=value;},
    get selectedVariantId(){return ctrl.panelState.selectedVariantId;},
    set selectedVariantId(value){ctrl.panelState.selectedVariantId=value;},
    get storyGate(){return ctrl.panelState.storyGate;},set storyGate(value){ctrl.panelState.storyGate=value;},
    get workspace(){const w=ctrl.panelState.workspace;return w?.type==='contacts'||w?.type==='story'?w:w?{type:w.type}:undefined;},
  },commands:{
    activateStorySpace:(...args)=>ctrl.commands.activateStorySpace(...args),
    triggerAffectionPush:id=>ctrl.commands.triggerAffectionPush(id),markChatRead:id=>ctrl.commands.markChatRead(id),
  },
    modalOpen:()=>ctrl.modal.isOpen(),valid:id=>nextContactValid(createUIContext(ctrl.game),id),
    blocked:()=>!!nextContactBlocked(createUIContext(ctrl.game),ctrl.panelState),
    isOwned:id=>ctrl.game.rosterSystem.isOwned(ctrl.game.state,id),hasStory:id=>!!ctrl.game.getStoryView(id),
    readyStepCount:id=>ctrl.game.story.readyStepCount(id),selectContactsVariant:id=>ctrl.selectContactsVariant(id),
    openCharacterWorkspace:id=>ctrl.openCharacterWorkspace(id),disposeWorkspace:()=>ctrl.disposeWorkspace(),
    forceToBottom:()=>ctrl.scroll.forceToBottom(),refreshPanels:panels=>ctrl.refreshPanels(panels),
    refreshWorkspace:()=>ctrl.refreshWorkspace(),render:()=>ctrl.render(),
  };
}

  createGrowthActions():GrowthActionPort {
    const ctrl=this;
  return {root:ctrl.root,selectedVariant:()=>ctrl.panelState.selectedVariantId,
    isNextContacts:()=>ctrl.isNextPlayPageMounted()&&ctrl.panelState.workspace?.type==='contacts',
    cultivation:id=>ctrl.game.rosterSystem.cultivationOf(ctrl.game.state,id),
    level:id=>ctrl.game.rosterSystem.getOwned(ctrl.game.state,id)?.level??0,
    affection:id=>ctrl.game.rosterSystem.affectionLevelOf(ctrl.game.state,id),
    patchCultivation:(host,id,view)=>patchCharacterCultivation(createUIContext(ctrl.game),host,id,view),
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    commands:{
      equipEquipment:(...args)=>ctrl.commands.equipEquipment(...args),unequipEquipment:id=>ctrl.commands.unequipEquipment(id),
      equipGear:(...args)=>ctrl.commands.equipGear(...args),feedGearExp:(...args)=>ctrl.commands.feedGearExp(...args),
      upgradeGearTier:(...args)=>ctrl.commands.upgradeGearTier(...args),addExp:(...args)=>ctrl.commands.addExp(...args),
      addAffectionExp:(...args)=>ctrl.commands.addAffectionExp(...args),
      quoteStar:id=>ctrl.commands.quoteStar(id),breakthroughStar:confirmation=>ctrl.commands.breakthroughStar(confirmation),
    },surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token),
    toast:(...args)=>ctrl.toast.show(...args),refreshCharacterColumns:id=>ctrl.refreshCharacterColumns(id),
    refreshPanels:panels=>ctrl.refreshPanels(panels),
  };
}

  bindCharacterCommerceActions(scope:ParentNode=this.root):void {
    const ctrl=this;
  bindContactsActions(ctrl.createContactActions(),scope);
  bindGrowthActions(ctrl.createGrowthActions(),scope);
  bindCommerceEntries({openGacha:()=>ctrl.openGachaModal(),openSpotGacha:(id,button)=>ctrl.openSpotGachaModal(id,button),
    openSpotShop:id=>ctrl.openSpotShopModal(id),bindLegacyPulls:buttons=>ctrl.bindGachaButtons(buttons)},scope);
  bindLegacyShopActions({...ctrl.createShopActions(),surface:()=>ctrl.getCurrentSurfaceToken(),
    isCurrent:token=>ctrl.isSurfaceCurrent(token),modal:{open:options=>ctrl.modal.open(options),close:()=>ctrl.modal.close()}},scope);
}

  createAreaMapHost():AreaMapHost {
    const c=this;
  return {get root(){return c.root;},get started(){return c.started;},panelState:{
    get areaMapSession(){return c.panelState.areaMapSession;},set areaMapSession(v){c.panelState.areaMapSession=v;},
    get workspaceNavigation(){return c.panelState.workspaceNavigation;},set workspaceNavigation(v){c.panelState.workspaceNavigation=v;},
    get nextAreaSpotId(){return c.panelState.nextAreaSpotId;},set nextAreaSpotId(v){c.panelState.nextAreaSpotId=v;},
    get service(){return c.panelState.service;},set service(v){c.panelState.service=v;},
    get leftTab(){return c.panelState.leftTab;},set leftTab(v){c.panelState.leftTab=v;},
    get centerTab(){return c.panelState.centerTab;},set centerTab(v){c.panelState.centerTab=v;},
    get rightTab(){return c.panelState.rightTab;},set rightTab(v){c.panelState.rightTab=v;},
    get selectedVariantId(){return c.panelState.selectedVariantId;},set selectedVariantId(v){c.panelState.selectedVariantId=v;},
    get conversationVariantId(){return c.panelState.conversationVariantId;},set conversationVariantId(v){c.panelState.conversationVariantId=v;},
    hasWorkspace:()=>!!c.panelState.workspace,clearWorkspace:()=>{c.panelState.workspace=undefined;},
  },get areaMap(){return c.game.areaMap;},generation:()=>c.game.getWorldGeneration(),
  locationFacts:()=>({currentAreaId:c.game.state.currentAreaId,activeInit:c.game.state.activeInit}),
  spot:id=>{const spot=c.game.world.spots.get(id);return spot?{id:spot.id,areaId:spot.areaId}:undefined;},
  spotVisible:id=>{const spot=c.game.world.spots.get(id);return !!spot&&getSpotReveal(createUIContext(c.game),spot).stage!=='invisible';},
  areaName:id=>c.game.world.areas.get(id)?.name,playback:owner=>c.game.story.getPlaybackView(owner),
  commands:{openAreaMapFromArea:id=>c.commands.openAreaMapFromArea(id),openCollectedAreaMap:index=>c.commands.openCollectedAreaMap(index),
    closeAreaMapSession:()=>c.commands.closeAreaMapSession(),observeAreaMapSession:ids=>c.commands.observeAreaMapSession(ids),
    openAreaMapFromNode:(...args)=>c.commands.openAreaMapFromNode(...args),travelToArea:id=>c.commands.travelToArea(id)},
  admission:(intent,submitting)=>getForegroundInteractionStatus(c.game,c.panelState,intent,{confirmation:c.modal.isOpen(),submitting}).allowed,
  isNextPageMounted:key=>c.isNextPageMounted(key),isNextPlayPageMounted:()=>c.isNextPlayPageMounted(),packInteractionBlocked:()=>c.packInteractionBlocked(),
  workspaceLocation:()=>c.workspaceLocation(),enterWorkspaceRoute:route=>c.enterWorkspaceRoute(route),
  beginNavigation:()=>c.stageNavigation(),abortNavigation:()=>{c.cancelNavigation();},
  afterNavigationMount:action=>c.afterNavigationMount(action),undoOnFailure:action=>c.undoOnNavigationFailure(action),render:()=>c.render(),
  scheduleRender:()=>c.scheduleRender(),flushUIUpdates:()=>c.flushUIUpdates(),requestUIUpdate:request=>c.requestUIUpdate(request),
  refreshNext:(parts,factsOnly)=>c.refreshMountedNextGamePage(undefined,parts,factsOnly),
  reconcileLegacy:(session,allowed)=>reconcileAreaMapDOM(c.root,createUIContext(c.game),c.panelState,session,c.popovers,allowed),
  renderLeft:()=>renderAreaNavigationContent(createUIContext(c.game),c.panelState),
  bindLeft:element=>{bindInventoryActions(c.createInventoryActions(),element);bindAreaActions(c.createAreaActions(),element);bindSpotActions(c.createSpotActions(),element);bindEntityPresentationActions(createEntityPresentationActions(c),element);},
  dismiss:node=>c.popovers.dismissBeforeRootMutation(node),retain:()=>c.popovers.retainIfAnchored(),
  withStyles:(trigger,open)=>withSurfaceStyles(c,'area-map',trigger,open),pushTravel:notice=>{c.pendingTravelChats.push(notice);}};
}

  saveActionPorts():SaveActionPorts {
    const ctrl=this;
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

  nextSavesPorts(bindDetailActions:(target:HTMLElement)=>void):NextSavesPorts {
    const ctrl=this;
  const actions=ctrl.saveActionPorts();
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

  datapackBindingPorts():DatapackBindingPorts {
    const ctrl=this;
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
    packHasLocalInput:id=>ctrl.editor.packHasLocalInput(id),
    subscribeWorkState:runtime?(id,observer)=>{
      const editing=runtime.workingCopies.subscribe(id,observer),saving=runtime.workingCopies.subscribePersistence(id,observer);
      return ()=>{editing?.();saving?.();};
    }:undefined,
    openWorkingFiles:runtime?(id,canOpen)=>openPackWorkingFiles(ctrl.editor.createAuthorFileActions(),runtime,id,undefined,canOpen):undefined,
    openDiagnosticReview:runtime?.openWorkingContentQuery?(id,selection,canOpen)=>openAuthorDiagnosticReview(ctrl.editor.createAuthorDiagnosticActions(),runtime,id,selection,canOpen):undefined,
    openAdoption:ctrl.host.adoption?current=>ctrl.openWorkspaceAdoption(false,current):undefined,
    hasUnsavedPack:id=>{const editor=ctrl.panelState.runtimeDatapackEditor;return editor?.packRecordId===id&&runtimeEditorHasUnsavedChanges(editor);},
    refreshDatapackWorkspace:(workbench,panels)=>ctrl.refreshDatapackWorkspace(workbench,panels),
    resetDatapackDraft:()=>ctrl.resetDatapackDraft(),
    reconcileOpenedPackSources:(id,digest)=>ctrl.reconcileOpenedPackSources(id,digest),
    withDatapackSurface:(trigger,open)=>ctrl.withDatapackSurface('runtime',trigger,open),
    openPackRecordEditor:id=>ctrl.openPackRecordEditor(id),
  };
}

  nextDatapackPorts():NextDatapackPorts {
    const ctrl=this;
  const packs=ctrl.host.packs,session=ctrl.packConfiguration;
  return {
    positions:packPositions(ctrl.panelState,nextScrollOwner(ctrl.game)),
    packs:{getPackCatalog:packs.getPackCatalog,getPackCombinations:packs.getPackCombinations},
    packConfiguration:{read:()=>session.read(),refillCombination:(...args)=>session.refillCombination(...args),report:result=>session.report(result)},
    modal:{open:(...args)=>ctrl.modal.open(...args),close:(...args)=>ctrl.modal.close(...args)},toast:{show:(...args)=>ctrl.toast.show(...args)},
    current:root=>ctrl.root.contains(root)&&ctrl.panelState.service==='datapack',
    selectedDatapackWorkspace:()=>ctrl.selectedDatapackWorkspace(false),
    refreshDatapackWorkspace:parts=>ctrl.refreshDatapackWorkspace(false,parts),
    bindPart:(part,root,signal)=>bindDatapackActions(ctrl.datapackBindingPorts(),part,undefined,{root,signal}),
  };
}

  developmentNavigationPort() {
    return {root:this.root,route:()=>this.panelState.workspaceNavigation?.current??{kind:'game' as const},
      workbenchOpen:()=>this.editor.workbench.isOpen,browseInstances:this.editor.browseInstances,storyEditor:this.editor.storyEditor,
      prepareWorkbenchNavigation:()=>this.editor.editorNavigation.prepareWorkbenchNavigation(),loadSurfaceStyles:this.loadSurfaceStyles,
      activateEditorBrowseInstance:(id:string)=>this.editor.editorNavigation.activateEditorBrowseInstance(id),
      goToGame:()=>this.navigateToService('game',false),openStoryEditor:()=>this.editor.openStoryEditor(),openWorldBrowser:()=>this.editor.openWorldBrowser(),
      canNavigateToWorldEntity:(ref:WorldEntityRef,source?:string)=>this.editor.canNavigateToWorldEntity(ref,source),
      navigateToWorldEntity:(ref:WorldEntityRef,source?:string)=>this.editor.navigateToWorldEntity(ref,source)};
  }

  createNextPageBindings(scope:NextGamePageScope):NextPageBindings {
    const ctrl=this;
  return {
    area:root=>bindNextAreaActions({
      state:ctrl.panelState,route:()=>ctrl.committedWorkspaceRoute(),
      refreshRight:()=>ctrl.refreshMountedNextGamePage(undefined,['right']),
      visibleEnhancements:()=>nextVisibleEnhancementIds(createUIContext(ctrl.game)),
      returnFromArea:()=>ctrl.returnFromAreaWorkspace(),
      canOpenArea:()=>getForegroundInteractionStatus(ctrl.game,ctrl.panelState,'openAreaOverview',{confirmation:ctrl.modal.isOpen()}).allowed,
      openStory:()=>!!ctrl.openStoryWorkspace(),openContacts:()=>!!ctrl.openContactsWorkspace(),
      visibleSpot:id=>{const areaId=ctrl.game.getView().currentAreaId,spot=ctrl.game.world.spots.get(id);
        return areaId&&spot&&spot.areaId===areaId&&getSpotReveal(createUIContext(ctrl.game),spot).stage!=='invisible'?{id:spot.id,areaId}:null;},
      enterArea:areaId=>ctrl.enterWorkspaceRoute({kind:'area',areaId}),render:()=>ctrl.render(),
    },root,scope),
    areaMap:(root,own)=>{own(bindNextAreaMapPositions(root,ctrl.panelState.areaMapSession,nextScrollOwner(ctrl.game)));return ctrl.areaMaps.bindMountedNextPage(root);},
    gacha:(root,own)=>{own(bindNextGachaPositions(root,ctrl.panelState.nextGacha,nextScrollOwner(ctrl.game)));return bindNextGachaActions(ctrl.createGachaActions(),root);},
    shop:(root,own)=>{own(bindNextShopPositions(root,ctrl.panelState.workspace?.type==='shop'?ctrl.panelState.workspace:undefined,nextScrollOwner(ctrl.game)));return bindNextShopActions(ctrl.createShopActions(),root);},
    inventory:root=>bindNextInventoryPage(ctrl.createInventoryActions(),root,scope.ownerKey),
    settings:root=>bindNextSettingsPage(root,{
      state:ctrl.panelState,owner:nextScrollOwner(ctrl.game),
      changeRenderer:next=>ctrl.requestThemePipeline(next),
      report:error=>{ctrl.toast.show(String(error),'error');},
      refresh:(parts,reason)=>{ctrl.refreshMountedNextGamePage(undefined,parts,false,undefined,reason);},
    }),
    records:root=>bindNextRecordsActions(root,()=>ctrl.createNextGamePageContext(),(parts,reason)=>ctrl.refreshMountedNextGamePage(undefined,parts,false,undefined,reason)),
    datapack:root=>bindNextDatapackPage(root,ctrl.nextDatapackPorts()),
    saves:root=>bindNextSavesPage(ctrl.nextSavesPorts(target=>bindTopBarActions(ctrl.topbarActionHost(),target)),root),
    story:root=>bindNextStoryWorkspace(root,ctrl.panelState.workspace?.type==='story'?ctrl.panelState.workspace.returnContext:undefined,nextScrollOwner(ctrl.game)),
  };
}

  /** UI 写操作的能力边界；迁移期由 AronaClickerRuntime 直接实现。 */
  readonly commands: GameCommands;
  readonly areaMaps = new AreaMapController(this.createAreaMapHost());
  /** 每个聊天沙盒（含一般聊天）持久化的历史条数上限。 */
  static readonly MAX_CHAT_HISTORY = MAX_CHAT_HISTORY;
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
  panelState: PanelState = createPanelState();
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
  get pendingRewardChats() { return this.chatSurfaceCoordinator.rewards; }
  get pendingTravelChats() { return this.chatSurfaceCoordinator.travel; }
  notificationFallbackRendered = false;
  private chatSurface?: ChatSurfaceCoordinator;
  private readonly lifetime = new UiSessionLifetime();
  private get destroyed():boolean{return this.lifetime.destroyed;}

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
  private readonly refreshObservations = new UIUpdateObservations();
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
  readonly codexReading=new CodexReadingSession();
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

  private captureEditorOuterChange(){
    const {workspaceNavigation:navigation,workspace,service,nextAreaSpotId}=this.panelState;
    const serviceTheme=this.serviceThemeOverride;
    return {
      commit:(entering:boolean)=>{
        if(entering){
          this.ensureWorkbenchAuthoring();
          const route=this.panelState.workspaceNavigation?.current;
          if(route)this.releaseWorkspaceForRoute(route,navigation?.current);
          this.areaMaps.beforeRender();
        }
        if(this.panelState.workspaceNavigation!==navigation)this.finishEditorRouteChange();
      },
      restore:()=>{
        this.panelState.workspaceNavigation=navigation;this.panelState.workspace=workspace;
        this.panelState.nextAreaSpotId=nextAreaSpotId;this.panelState.service=service;this.serviceThemeOverride=serviceTheme;
      },
    };
  }

  private readonly runtimeEditorPageHideHandler = (): void => {
    flushRuntimeEditorDraft(this);
    this.editor.storyEditor.save(false, false);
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

  readonly editor:EditorApplication;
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
    try {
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
    const owner=this;
    this.editor=new EditorApplication({
      root:this.root,game:this.game,host:{packs:this.host.packs,events:this.host.events},commands:this.commands,
      modal:this.modal,get popovers(){return owner.popovers;},toast:this.toast,columns:this.columns,columnFrames:this.columnFrames,packConfiguration:this.packConfiguration,
      get workbenchContentRuntime(){return owner.workbenchContentRuntime;},get nextTheme(){return owner.nextTheme;},get legacyAuthoringRetired(){return owner.legacyAuthoringRetired;},
      alive:()=>!this.destroyed,packInteractionBlocked:()=>this.packInteractionBlocked(),
      datapackWorkspace:()=>this.panelState.datapackWorkspace,datapackBindingPorts:()=>this.datapackBindingPorts(),
      ensureDatapackWorkspaceState:()=>this.ensureDatapackWorkspaceState(),preserveRuntimeDraftBeforeWorkingCopy:id=>this.preserveRuntimeDraftBeforeWorkingCopy(id),
      recoveryItems:()=>runtimeEditorRecoveryItems(this),prepareRecovery:request=>prepareRuntimeEditorRecovery(this,request),
      createPanelUIContext:()=>this.createPanelUIContext(),themedContext:()=>createThemedUIContext(this.themeProjectionHost()),
      withStoryStyles:(trigger,open)=>withSurfaceStyles(this,'story',trigger,open),
      render:()=>this.render(),renderApp:(...args)=>this.renderApp(...args),requestUIUpdate:request=>this.requestUIUpdate(request),
      flushUIUpdates:()=>this.flushUIUpdates(),applyTheme:sync=>this.applyTheme(sync),refreshTheme:()=>this.refreshTheme(),
      toggleThemeFloat:()=>{this.themeFloatOpen=!this.themeFloatOpen;this.restoreThemeFloat();},
      openPackManager:()=>{this.navigateToService('datapack');this.render();},
      enterEditorRoute:(...args)=>this.enterEditorRoute(...args),closeEditorWorkspace:()=>this.closeEditorWorkspace(),
      currentRoute:()=>this.panelState.workspaceNavigation?.current,
      confirmMount:preserve=>{const surface=this.surfaceRuntime.sync(this.panelState);if(!preserve||!this.surfaceRuntime.isCurrent(surface))this.surfaceRuntime.markMounted();},
      captureOuterChange:()=>this.captureEditorOuterChange(),
    });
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
      onMerge: (update, reason: UIUpdateMergeReason) => this.refreshObservations.record(update, 'merged', reason),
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
      selectorContext: () => this.mountedSelector?.renderer==='next'?this.selectorPage.currentNextContext() : this.nextTheme ? this.themeSession.selectorContext({includeResumedArea:Boolean(this.game.state.activeInit)}) : createUIContext(
        this.game,
        selectorBaseBackgroundView(this.themeProjectionHost()),
        selectorBasePresentationView(this.themeProjectionHost()),
        { includeResumedArea: Boolean(this.game.state.activeInit) },
      ),
      nextThemeInput:(kind,id,overview)=>this.themeSession.raw({kind,id,resumed:!overview&&Boolean(this.game.state.activeInit),sceneOnly:overview}),
      publishNextTheme:ctx=>{
        this.themeSource='Next · '+(this.selectorPage.previewedInitId?'世界线概览':this.selectorPage.currentKind==='global-enh'?'全局强化':'世界星图');
        this.themeTool.publish(true,this.themeSource,css(ctx.next!.root.roles.primary.value),ctx.next!.input,[],true);
      },
      projectNextNavigation: project=>this.projectNextNavigation(project),
      returnToGame: ()=>this.render(),
      applyIndependentTheme: () => { if(!this.nextTheme)return false;this.themeSession.refresh();return true; },
      publishLegacyTheme: theme => publishLegacyTheme(this.themeProjectionHost(), theme),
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
      onPackImported: packId => this.selectDatapackPack(packId),
      render: () => this.render(),
    });
      if (!this.panelState.runtimeDatapackEditor) {
        const draft = restoreRuntimeEditorDraft(this.runtimeEditorPersistence.load(),
          () => this.game.getView().currentAreaId ?? this.game.registry.areas.keys().next().value ?? null);
        if (draft.status === 'invalid') this.toast.show(draft.reason, 'error');
        if (draft.status === 'restored') {
          this.panelState.runtimeDatapackEditor = draft.editor;
          this.runtimeEditorDraftRestored = true;
        }
      }
      if (!packConfiguration) this.disconnectLocalPackConfiguration = connectPackConfiguration(this.packConfiguration, this.host.packs);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /** 统一持有事件订阅，包括不使用 mount() 的开发／测试会话。 */
  bindEvents(): void {
    this.lifetime.bind(()=>bindEvents(this));
  }

  /** Resources acquired by the app bootstrap for this controller, not the borrowed Runtime. */
  ownBootstrapCleanup(release: () => void): void {
    this.lifetime.own(release);
  }

  mount(): void {
    if (!this.lifetime.beginMount()) return;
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
      this.lifetime.startRefresh(()=>{
        if(this.started&&!this.packInteractionBlocked())this.refreshLightProjection();
      });
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  destroy(): void {
    if (!this.lifetime.retire()) return;
    releaseUiResources([
      ()=>{try{this.screenMotion?.dispose();}finally{this.screenMotion=undefined;this.nextScreenOrigin=undefined;}},
      ()=>this.pageHost.retire(),
      ()=>this.themeTool.close(),
      ()=>this.themeSession.dispose(),
      ()=>this.editor?.workbench.invalidateIntent(),
      ()=>this.updates?.dispose(),
    ]);
    this.lifetime.abort();
    this.chatSurface?.dispose();
    this.chat.onChange = null;
    releaseUiResources([
      ...this.lifetime.releaseCallbacks(),
      () => this.disconnectLocalPackConfiguration?.(),
      () => this.editor?.storyEditor.dispose(),
      () => this.endEditorSession(),
      () => this.editor?.disposeDocuments(),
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
      () => {if(this.gameplayBActionHost)disposeOperationActions(this.gameplayBActionHost);},
      () => this.disposeMapFlow(),
      () => flushRuntimeEditorDraft(this),
      () => this.codexReading.detach(),
      () => this.runtimeEditorPersistence.dispose(),
      () => this.root.replaceChildren(),
    ]);
    this.columnFrames.clear();
  }

  /**
   * 奖励通知延迟入流（Story 末尾留一拍）：排队后等一小拍统一落账并重渲染。
   * 落账前校验活跃流演出已彻底结束（游标清空）——完结瞬间被推送的尾巴等内容
   * 仍在播放时顺延重试，避免奖励行插在后续剧情内容中间。
   */
  private get chatSurfaceCoordinator(): ChatSurfaceCoordinator {
    return this.chatSurface ??= new ChatSurfaceCoordinator({
      root:this.root,state:()=>{const p=this.panelState;return {storyReplay:p.storyReplay,studentChats:p.studentChats,chatEntries:p.chatEntries,
        studentChatTexts:p.studentChatTexts,chatTexts:p.chatTexts,storyGate:p.storyGate,sendGate:p.sendGate,
        openingBanner:p.openingBanner,workspace:p.workspace,conversationVariantId:p.conversationVariantId,centerTab:p.centerTab};},
      story:{getSendState:owner=>this.game.story.getSendState(owner),getPlaybackView:owner=>this.game.story.getPlaybackView(owner),
        getReplayPlaybackView:id=>this.game.story.getReplayPlaybackView(id),getReplaySendState:id=>this.game.story.getReplaySendState(id)},
      hasStory:owner=>!!(owner?this.game.getStoryView(owner):this.game.getView().currentStory),
      chat:this.chat,scroll:{captureChat:root=>this.scroll.captureChat(root),releaseChat:pane=>this.scroll.releaseChat(pane),
        restoreChat:(...args)=>this.scroll.restoreChat(...args),observeChatStream:root=>this.scroll.observeChatStream(root)},
      scheduleRefresh:()=>this.refreshChatPanel(),destroyed:()=>this.destroyed,
      context:()=>this.gamePageRenderer==='next'?this.createNextGamePageContext():createThemedUIContext(this.themeProjectionHost()),
      mountedChatRoots:()=>this.columns.ids().flatMap(id=>{
        const root=this.columns.node(id);return root?.isConnected&&root.querySelector('[data-chat-owner]')?[root]:[];
      }),
      nextChatRoots:targetVariantId=>{
        const roots:HTMLElement[]=[];
        const storyRoot=this.gamePageRenderer==='next'&&this.pageHost.scope?.root?.hasAttribute('data-next-story-workspace')?this.pageHost.scope.root:undefined;
        if(storyRoot){const hadChat=storyRoot.querySelector('[data-chat-owner]');this.refreshMountedNextGamePage(undefined,['center','right']);if(hadChat?.isConnected)roots.push(storyRoot);}
        const areaRoot=this.isNextPlayPageMounted()?this.pageHost.scope?.root:undefined;
        if(areaRoot){const hadChat=areaRoot.querySelector('[data-chat-owner]');
          this.refreshMountedNextGamePage(undefined,this.panelState.workspace?.type==='contacts'?['left','center','right']:['left','center'],false,targetVariantId);
          if(hadChat?.isConnected&&areaRoot.querySelector('[data-chat-owner]'))roots.push(areaRoot);}
        return roots;
      },
      mapEntryGate:()=>{if(this.panelState.workspaceNavigation?.current.kind==='map-entry')this.requestMapEntryWorkspaceRefresh('map-entry-gate');},
      dismissBeforeMutation:pane=>this.popovers.dismissBeforeRootMutation(pane),
      bindStory:pane=>bindStoryActions(this.createStoryActions(),pane),applyTheme:()=>this.applyTheme(false),
      setPresentation:(gate,banner)=>{this.panelState.sendGate=gate;this.panelState.openingBanner=banner;},
    },UIController.REWARD_REVEAL_DELAY_MS);
  }

  deliverPendingRewardsBeforeStory():void {if(this.pendingRewardChats.length)this.chatSurfaceCoordinator.flushRewards();}

  /** 揭示状态指纹：计算全部实体的当前揭示级别（委托 controller-core）。 */
  private refreshAchievementRows():boolean {
  if(!this.started||this.panelState.service!=='records')return false;
  if(this.gamePageRenderer==='next')return this.refreshMountedNextGamePage();
  return refreshRecordAchievementGroups(
    this.root.querySelector<HTMLElement>('[data-workspace-frame="service-records"] [data-achievement-groups]'),
    createUIContext(this.game),renderAchievementGroups,node=>this.popovers.dismissBeforeRootMutation(node),
  );
}

  computeRevealFingerprint(): string {
    return computeRevealFingerprint(this.game);
  }

  /** EventBus 事件驱动的揭示刷新（委托 controller-core）。 */
  refreshRevealIfChanged(): void {
    this.areaMaps.refresh();
  if (!this.started) return;
  if (this.isContentRefreshBatchActive()) return;
  const now = Date.now();
  if (now - this.lastRevealCheck < 200) return; // 节流：tick 内多次事件只评估一次
  this.lastRevealCheck = now;
  const fp = this.computeRevealFingerprint();
  if (fp !== this.revealFingerprint) {
    this.revealFingerprint = fp;
    // 揭示变化只影响区域/故事列表与右侧设施/强化列表；顶部栏和聊天流保持不动。
    if (this.panelState.workspace?.type === 'shop') {
      this.requestShopWorkspaceRefresh([
        'centerPanel.shop.catalog',
        'rightPanel.shop.settlement',
      ], 'reveal-changed');
    }
    // 左侧区域导航、右侧设施/强化卡片在集合未变化时只替换单元素，
    // 这样其它卡片的 hover / tooltip 不会因揭示状态更新而被打断。
    const gameRoute = this.panelState.service === 'game' && !this.panelState.workspace
      && (this.panelState.workspaceNavigation?.current.kind ?? 'game') === 'game';
    if (!this.refreshCurrentAreaNav('reveal-changed') && gameRoute) this.refreshPanels(['left']);
    const facilitiesUpdated = this.refreshCurrentSpotCards('reveal-changed');
    const enhancementsUpdated = this.refreshCurrentEnhancementCards('reveal-changed');
    if (!facilitiesUpdated && !enhancementsUpdated && gameRoute) this.refreshPanels(['right']);
  }
  }

  /** 轻量刷新：每 Tick 只更新资源数字节点，不重建 #app DOM（委托 controller-core）。 */
  private refreshLightProjection():void {
    const areaMapActive = this.areaMaps.refresh();
  // 兜底：奖励/移动通知排队后若没有后续聊天刷新，由下一 Tick 补一次聊天范围刷新
  if (!areaMapActive && (this.pendingRewardChats.length > 0 || this.pendingTravelChats.length > 0)) {
    if (!this.notificationFallbackRendered) {
      this.notificationFallbackRendered = true;
      this.refreshChatPanel();
    }
    return;
  }
  this.notificationFallbackRendered = false;
  // Spot 产出与资源行为都由 dispatcher 统一落到当前 Surface；若工作区刚切换，
  // token/generation 校验会阻止旧 DOM 更新。
  this.applyUIBehavior('spot.yield', '*', 'tick.spot-yield');
  this.applyUIBehavior('resource.value', '*', 'tick.resources');
  this.applyUIBehavior('resource.gain', '*', 'tick.gains');
  this.applyUIBehavior('spot.click', '*', 'tick.click-availability');
  // Price/shortage/ability to buy are settled facts too. Refresh only the retained
  // Next right ledger at the existing 1 Hz UI cadence; chat and unchanged nodes remain.
  if (!areaMapActive && this.isNextPlayPageMounted()) this.refreshMountedNextGamePage(undefined, this.panelState.workspaceNavigation?.current.kind==='area'?['right','center']:['right'],true);
  if(this.isNextPageMounted('service:inventory','gacha'))this.refreshMountedNextGamePage(undefined,undefined,true);
  if(this.panelState.service==='saves'&&this.gamePageRenderer==='next')this.refreshMountedNextGamePage(undefined,undefined,true);
  }

  refreshLight(): void {
    this.requestAchievementRefresh(true);
    this.refreshStats.lightRefreshes += 1;
    this.publishRefreshStats();
    this.refreshLightProjection();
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
    const context = createThemedUIContext(this.themeProjectionHost());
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

    const context = createThemedUIContext(this.themeProjectionHost());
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
    const context = createThemedUIContext(this.themeProjectionHost());
    if (!getSpotReveal(context, spot).utilityKnown) return false;
    const functionality = this.game.spotFunctionalitySystem.functionalitiesOf(spot, this.game.state)
      .find(fn => fn.id === source.functionalityId && fn.kind === 'mapEntry' && fn.mapId === mapId);
    return Boolean(functionality
      && (!functionality.condition || this.game.conditionSystem.evaluateGroup(functionality.condition, this.game.state)));
  }

  /** 立即执行单个行为补丁；Tick 等高频路径使用它避免重建 DOM。 */
  applyUIBehavior(behavior: UIBehaviorId, key: string, reason: string, hostId?: string): UIUpdateApplyResult {
    // The pending scene callback will read the latest settled resource/spot facts.
    if(this.screenMotion?.pending||this.pageHost.scope?.nativeScenePending&&!this.pageHost.scope.motion?.updating)return 'applied';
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
    if(this.isNextPlayPageMounted()&&this.panelState.workspace?.type==='contacts')return this.refreshMountedNextGamePage(undefined,['left','right'],false,variantId);
    const entries = this.visibleColumnEntries('character').filter(({ root }) =>
      root.dataset.columnBinding === variantId && Boolean(root.querySelector('[data-character-owner]')));
    return entries.length > 0 && this.refreshSemanticColumns(entries, createThemedUIContext(this.themeProjectionHost()));
  }

  /** Resolve the owning mounted column for an interaction before requesting its content refresh. */
  refreshColumnContaining(target: Element): boolean {
    const root = target.closest<HTMLElement>('[data-column-instance]');
    const id = root?.dataset.columnInstance;
    return Boolean(id && this.refreshColumnInstances([id]));
  }

  /** 将当前区域内的 Spot 卡片按每个可见设施栏分别刷新；集合变化时交给栏级 fallback。 */
  private regionRefreshPort(definition:string,target:'spot.card'|'area.nav'|'enhancement.card',hostId:string,reason:string):RegionRefreshPort {
    return {columns:()=>this.visibleColumnEntries(definition),context:()=>createThemedUIContext(this.themeProjectionHost()),
      rebuild:(rows,context)=>this.refreshSemanticColumns(rows,context),rebuildOne:(id,context)=>this.refreshSemanticColumn(id,context),
      repaint:(key,id)=>this.applyUIElement(target,key,reason,hostId,id)==='applied'};
  }
  refreshCurrentSpotCards(reason:string):boolean {
    if(this.isNextPlayPageMounted())return this.refreshMountedNextGamePage(undefined,['right','center']);
    const area=this.game.getView().currentAreaId;if(!area)return false;
    return refreshBoundRegion(this.regionRefreshPort('facilities','spot.card','rightPanel.spot',reason),{
      binding:area,marker:'[data-ui-spot-card]',key:node=>node.dataset.uiSpotCard,
      expected:ctx=>this.game.world.spotsOfArea(area).filter(id=>{const spot=this.game.world.spots.get(id);return !!spot&&getSpotReveal(ctx,spot).stage!=='invisible';}),
    });
  }
  refreshCurrentAreaNav(reason:string):boolean {
    if(this.isNextPlayPageMounted())return this.refreshMountedNextGamePage(undefined,['left','center']);
    const view=this.game.getView(),area=view.currentAreaId;
    if(!area||!this.game.world.areas.has(area))return false;
    return refreshBoundRegion(this.regionRefreshPort('area-navigation','area.nav','leftPanel.area',reason),{
      binding:area,marker:'[data-ui-area-nav]',key:node=>node.dataset.uiAreaNav,ordered:true,
      expected:()=>this.game.reachableAreaIds().filter(id=>this.game.world.areas.get(id)?.initId===view.activeInit).map(id=>`reachable:${id}`).sort(),
    });
  }
  refreshCurrentEnhancementCards(reason:string):boolean {
    if(this.isNextPlayPageMounted())return this.refreshMountedNextGamePage(undefined,['right','center'],true);
    return refreshBoundRegion(this.regionRefreshPort('enhancements','enhancement.card','rightPanel.enh',reason),{
      binding:this.game.getView().activeInit,marker:'[data-ui-enhancement-card]',key:node=>node.dataset.uiEnhancementCard,ordered:true,
      expected:ctx=>visibleEnhancementCardIds(ctx).sort(),
    });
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
    if(this.isNextPlayPageMounted()){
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
      const context = createThemedUIContext(this.themeProjectionHost());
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
      const context = createThemedUIContext(this.themeProjectionHost());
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
        if (navigationColumns.length) this.refreshSemanticColumns(navigationColumns, createThemedUIContext(this.themeProjectionHost()));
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
        if (column) this.refreshSemanticColumn(column, createThemedUIContext(this.themeProjectionHost()));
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
    if(this.isNextPageMounted('shop')){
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
    return this.refreshObservations.snapshot();
  }

  /** 同步当前聊天门控状态后，仅刷新中心聊天面板。 */
  private restoreStoryChannel():void {
    restoreFormalStoryChannel({current:()=>this.panelState.storyReplay,channel:()=>this.game.story.getActiveStoryChannel(),
      set:value=>{this.panelState.storyReplay=value;},route:context=>routeToStoryContext(this,context,true),
      activate:(owner,replayId)=>this.afterNavigationMount(()=>this.commands.activateStorySpace(owner,replayId))});
  }

  /** Existing story delivery/gating is shared by full mount and retained chat re-entry. */
  refreshChatPanel(targetVariantId?:string): void {
    if (this.destroyed) return;
    this.restoreStoryChannel();
    this.reconcileNextAreaNavigation();
    if(this.started&&this.isNextPlayPageMounted()&&!this.sameMountedNextPage(this.resolveGamePage())){
      this.scheduleRender();return;
    }
    const pendingScene=this.pageHost.scope;
    if(pendingScene?.nativeScenePending&&!pendingScene.motion?.updating){
      pendingScene.nativeChatDirty=true;return;
    }
    if (this.editor.storyEditor.isOpen() && !this.columns.ids().some(id => {
      const root = this.columns.node(id);
      return root?.isConnected && root.querySelector('[data-chat-owner]');
    })) return;
    this.areaMaps.refresh();
    if (!this.started) {
      this.render();
      return;
    }
    this.chatSurfaceCoordinator.refresh(targetVariantId);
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
    const context = createThemedUIContext(this.themeProjectionHost());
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
    if(this.mountedSelector?.renderer==='next'){this.selectorPage.refreshWorkbench();return;}
    if (this.editor.storyEditor.isOpen()) { this.editor.storyEditor.requestRefresh(); this.flushUIUpdates(); return; }
    if (this.areaMaps.refresh(true)) return;
    this.reconcileNextAreaNavigation();
    if(this.started){
      const desired=this.resolveGamePage();
      const next=desired.renderer==='next';
      if(next!== (this.gamePageRenderer==='next')||next&&!this.sameMountedNextPage(desired)){
        this.render();return;
      }
      if(next&&(desired.route.kind==='service'||desired.route.kind==='story')&&this.refreshMountedNextGamePage(undefined,panels))return;
      if(this.isNextPlayPageMounted()){
        const hadChat=this.pageHost.scope?.root?.querySelector('[data-chat-owner]');
        if(this.refreshMountedNextGamePage(undefined,panels)){
          if(panels.includes('center')&&hadChat?.isConnected&&this.pageHost.scope?.root?.querySelector('[data-chat-owner]'))this.refreshChatPanel();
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
    bindTopBarActions(this.topbarActionHost(), root);
    this.bindCharacterCommerceActions(root);
    bindThemeActions(this.themeActionHost(), root);
    bindEntityPresentationActions(createEntityPresentationActions(this), root);
    bindStoryActions(this.createStoryActions(), root);
    bindInventoryActions(this.createInventoryActions(), root); bindAreaActions(this.createAreaActions(), root); bindSpotActions(this.createSpotActions(), root);
    bindSaveActions(this.saveActionPorts(), root);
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
          bindDefault('[data-workspace-navigation="contacts"]', () => { if(this.openContactsWorkspace()) this.render(); });
          bindDefault('[data-workspace-navigation="story"]', () => { if(this.openStoryWorkspace()) this.render(); });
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
    const hostId = this.editor.storyEditor.isOpen() && instanceId.startsWith('editor-workbench/') ? STORY_EDITOR_REGION : instanceId;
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
    if(page && !editorNext)return createLegacyUIContext(this.themeProjectionHost(),undefined,flow,view);
    if(page && editorNext)return this.themeSession.context(undefined,undefined,flow,view);
    return createThemedUIContext(this.themeProjectionHost(),undefined,flow,view);
  }

  refreshColumnInstances(ids: readonly string[], expected?: ColumnToken): boolean {
    if (this.destroyed || this.gamePageRenderer==='next' || expected && !this.columns.isCurrent(expected)) return false;
    if (this.editor.storyEditor.isOpen() && ids.length > 0 && ids.every(id => id.startsWith('editor-workbench/'))) {
      const ctx = createThemedUIContext(this.themeProjectionHost());
      return this.editor.storyEditor.refresh(ctx);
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
      if (shell) this.editor.workbench.reflectFileVersionView(shell);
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
        this.pageHost.page?.renderer==='next'&&!this.sameMountedNextPage(page)
        || this.mountedSelector?.renderer==='next');
      if(cross&&this.projectNextNavigation(()=>this.render()))return;
      this.renderApp();
    }
    catch(error){
      const source=this.pendingNavigation?.details.sourceRoot;
      if(this.cancelNavigation()){
        this.nextServiceTrail.abort();
        this.surfaceRuntime.sync(this.panelState);
        if(source&&!this.root.contains(source)){
          this.pageHost.retire();
          try{this.renderApp();}catch(recovery){this.toast.show('原页面恢复失败：'+String(recovery),'error');}
        }else if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
        this.toast.show('新页面无法打开：'+String(error),'error');
        return;
      }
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
    const owner=this.nextGameOwner(), intent=this.pendingNavigation?.id;
    return motion.runWave(origin,()=>{
      if(this.destroyed||owner!==this.nextGameOwner())return;
      if(intent!==undefined&&intent!==this.pendingNavigation?.id){
        // A newer request, if any, projects its own target instead of the obsolete closure.
        if(this.pendingNavigation)this.render();
        return;
      }
      project();
    },()=>!this.destroyed&&owner===this.nextGameOwner()&&this.gamePagePreference==='next'&&this.root.isConnected);
  }

  private renderApp(workbenchCommit?: () => void, retainStoryExplorer = false, verifyWorkbenchSource?: () => void,legacyRecovery=false): void {
    if (this.destroyed || this.packInteractionBlocked()) return;
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.nextGameOwner())this.discardObsoleteNavigation();
    this.sealNavigation();
    this.syncOfflineFeedback();
    this.restoreStoryChannel();
    if (!workbenchCommit) this.areaMaps.beforeRender();
    this.reconcileNextAreaNavigation();
    this.sealNavigation();
    this.surfaceRuntime.sync(this.panelState);
    // The mounted independent page updates only settled facts and paint.
    const earlyPage=this.resolveGamePage(legacyRecovery?'legacy':this.gamePagePreference);
    if(!workbenchCommit&&this.sameMountedNextPage(earlyPage)&&earlyPage.renderer==='next'&&earlyPage.implementation.refresh){
      const ctx=this.createNextGamePageContext();
      if(this.refreshMountedNextGamePage(ctx)){
        if(!isNextPlayPage(earlyPage)&&!this.pageHost.scope?.visual)this.applyMountedNextPageTheme(ctx);
        if(!this.pageHost.scope?.nativeScenePending&&!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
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
    if (!workbenchCommit && !this.editor.storyEditor.isOpen()) {
      this.chatSurfaceCoordinator.sync();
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
    const page=this.resolveGamePage(legacyRecovery?'legacy':this.gamePagePreference);
    const editorNext=(page.route.kind==='story-editor'||page.route.kind==='world-editor')&&this.editorNextPreference;
    if(page.renderer==='legacy'&&!editorNext)this.syncRuntimeTheme(true);
    this.preparePageState(page);
    const nextScope=this.nextScopeFor(page);
    let context:UIContext;
    try{context=this.createPanelUIContext(page,editorNext,nextScope);}
    catch(error){if(page.renderer==='next')this.failNextPagePreparation(error);throw error;}
    if (!this.started && this.panelState.service === 'game' && !this.panelState.workspace && !this.editor.workbench.isOpen && !this.editor.storyEditor.isOpen() && !this.editor.isWorldBrowserOpen()) {
      // activeInit 为空时，游戏页就是 Lobby/Init 选择页；服务页仍走通用 App Shell。
      this.columns.releaseWithin(this.root);
      renderInitSelectImpl(this);
      this.mapRelations.reconcile();
      return;
    }
    this.panelState.runtimeEditorPanelOpen = this.runtimeEditorPanelOpen;
    const previousFrames=new Map(this.columnFrames);
    this.collectColumns(context);
    const editorWorkbenchProjection = this.editor.workbench.isOpen ? this.editor.createEditorWorkbenchProjection(context) : undefined;
    const explorerPackRevision = this.host.packs.getRunningPackRevision?.();
    mountWorkspacePage({
      root:this.root,context,page,frames:this.columnFrames,previousFrames,columns:this.columns,
      workbench:{
        open:this.editor.workbench.isOpen,commit:workbenchCommit,verify:verifyWorkbenchSource,retainExplorer:retainStoryExplorer,
        reportCleanup:error=>this.editor.editorView.reportWorkbenchCleanup(error),
        beforeCommit:()=>this.popovers.dismissBeforeRootMutation(),
        refreshExplorer:root=>refreshEditorExplorerColumn(root,false),
      },
      renderMarkup:()=>renderAppShell(context,this.panelState,this.activeEditorTheme(),editorWorkbenchProjection,page),
      failPreparation:error=>this.failNextPagePreparation(error),
      prepareMount:()=>this.preparePageMount(page.renderer,editorNext,nextScope),
      commitMount:root=>this.commitGamePageMount(page,editorNext,nextScope,root),
      recoverMount:error=>this.pageHost.recoverFailedMount(error,page,this.panelState,()=>{this.nextServiceTrail.abort();return this.cancelNavigation();},
        legacy=>this.renderApp(undefined,false,undefined,legacy)),
      publishWorkbenchChrome:()=>this.editor.editorView.publishChrome(editorWorkbenchProjection?.chrome),
    });
    this.editor.markPackRevision(explorerPackRevision);
    this.surfaceRuntime.markMounted();
    this.lastLogEntryId = this.game.getDevLogs()[0]?.id ?? 0;
    this.popovers.bind();
    this.bindActions();
    this.areaMaps.bind();
    this.rememberMountedPageNavigation();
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
    restoreThemeFloatImpl(this.themeProjectionHost());
  }

  /**
   * 激活主题 → CSS 变量注入：场景栈合并 + 语义层展开（委托 controller-theme）。
   */
  private applyTheme(syncRuntime = true): void {
    this.refreshStats.themeApplications += 1;
    this.publishRefreshStats();
    applyThemeImpl(this.themeProjectionHost(), syncRuntime);
  }

  private readonly settingsPackSelection = new SettingsPackSelection();

  private preparePageState(page:GamePageResolution,reason?:NextPageRefresh['reason']):void {
    if(page.route.kind==='story-editor'||page.route.kind==='world-editor'){
      this.ensureDatapackWorkspaceState();
      return;
    }
    prepareServicePageFacts(page.route,reason==='local-detail',()=>this.ensureDatapackWorkspaceState(),
      ()=>{this.panelState.nextSettingsCanPersist=this.host.progress.hasPersistentSession;});
  }

  ensureDatapackWorkspaceState(): void {
    const catalog=this.host.packs.getPackCatalog?.();
    if(!catalog)return;
    this.editor.reconcilePackSelection(catalog.entries);
    this.panelState.datapackWorkspace=this.settingsPackSelection.project(catalog.entries,this.packConfiguration.read());
  }

  selectedDatapackWorkspace(workbench:boolean) {
    return workbench?this.editor.activePackManagementSelection():this.settingsPackSelection.current;
  }

  selectDatapackPack(packId:string):void { this.settingsPackSelection.select(packId); }

  resetDatapackDraft(): void {
    const host = this.host.packs;
    const catalog = host.getPackCatalog?.();
    if (!catalog) return;
    this.packConfiguration.reset(catalog.entries, host.getPackConfiguration?.());
    this.ensureDatapackWorkspaceState();
  }

  reconcileOpenedPackSources(recordId?: string, previousDigest?: string): void {
    if (recordId) this.editor.storyEditor.reconcilePackMetadata(recordId, previousDigest);
    else this.editor.storyEditor.reconcilePackConfiguration();
  }

  openPackRecordEditor(recordId: string): boolean {
    const runtime = this.workbenchContentRuntime;
    if (runtime && (runtime.workingCopies.owns(recordId) || runtime.canOpenAuthorFilePack?.(recordId))) {
      const workbench = this.editor.workbench.isOpen;
      const selection = this.selectedDatapackWorkspace(workbench);
      const service = this.panelState.service;
      const selectedId = selection?.selectedPackId;
      openPackWorkingFiles(this.editor.createAuthorFileActions(), runtime, recordId, undefined, () => !this.packInteractionBlocked()
        && this.editor.workbench.isOpen === workbench && this.panelState.service === service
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

  private updateExecutor?: UIUpdateExecutor;

  /** Explicit destination wiring; the executor observes writes, the existing dispatcher owns waves. */
  private createUpdateExecutor(): UIUpdateExecutor {
    const queries=createUIBehaviorQueries(this.game);
    const executor=new UIUpdateExecutor({
      blocked:()=>this.packInteractionBlocked(),
      behavior:update=>this.uiBehaviors.apply(update.behavior,{queries,root:this.root,token:update.token,key:update.key}),
      structure:()=>this.render(),
      metric:metric=>{this.refreshStats[metric]+=1;},
      publish:()=>this.publishRefreshStats(),
      observe:(update,outcome,reason)=>this.refreshObservations.record(update,outcome,reason),
    });
    const column=(update:Extract<UIUpdate,{type:'element'}>)=>update.destination.kind==='column'?update.destination.instanceId:undefined;
    executor.element('spot.card',update=>this.refreshSpotCard(update.key,column(update)));
    executor.element('enhancement.card',update=>this.refreshEnhancementCard(update.key,column(update)));
    executor.element('area.nav',update=>this.refreshAreaNavItem(update.key,column(update)));
    executor.region(update=>update.hostId===STORY_EDITOR_REGION,()=>{
      let applied=this.editor.storyEditor.refresh(createThemedUIContext(this.themeProjectionHost()));
      const recovery=!applied&&this.editor.storyEditor.isOpen();
      if(recovery){this.render();applied=true;}
      if(applied){this.refreshStats.regionRefreshes+=1;this.applyTheme(false);}
      return {outcome:applied?'applied':'not-found',reason:recovery?'story-editor-shell-recovery':undefined,publish:true};
    });
    executor.region(update=>update.destination.kind==='column',update=>{
      if(update.destination.kind!=='column')return {outcome:'unsupported'};
      const {instanceId,columnToken}=update.destination;
      const applied=this.refreshColumnInstances([instanceId],columnToken);
      return {outcome:applied?'applied':'not-found',reason:applied?undefined:'column-target-missing'};
    });
    executor.region(update=>update.hostId.startsWith('workspace.observations.'),update=>{
      if(update.hostId==='workspace.observations.chat-playback')this.refreshChatPanel();
      else if(update.hostId==='workspace.observations.area-navigation')this.refreshPanels(['left']);
      else if(update.hostId==='workspace.observations.achievement-records'){
        if(!this.refreshAchievementRows())return {outcome:'not-found',record:false};
      }else return {outcome:'unsupported',record:false};
      return {outcome:'applied'};
    });
    executor.region(update=>update.hostId.startsWith('workspace.editor-data.'),update=>{
      if(!this.editor.workbench.isOpen)return {outcome:'not-found',record:false};
      if(update.hostId==='workspace.editor-data.pack-status')this.editor.refreshWorkbenchPackStatus();
      else if(update.hostId==='workspace.editor-data.content-change')this.editor.refreshWorkbenchData(false);
      else if(update.hostId.startsWith('workspace.editor-data.record.')){
        this.editor.refreshWorkbenchData(false,update.hostId.slice('workspace.editor-data.record.'.length));
        if(update.reason==='author-source-ready'&&this.editor.storyEditor.isOpen())this.editor.storyEditor.requestRefresh();
      }else return {outcome:'unsupported',record:false};
      return {outcome:'applied'};
    });
    executor.region(update=>update.hostId===AREA_MAP_REGION,()=>{
      const applied=this.areaMaps.apply();
      if(!applied&&this.panelState.areaMapSession)this.render();
      return regionReceipt(applied,applied?undefined:'area-map-root-recovery');
    });
    const route=()=>!this.panelState.workspace&&this.panelState.service==='game'?this.panelState.workspaceNavigation?.current??null:null;
    executor.region(update=>update.hostId===MAP_ENTRY_WORKSPACE_REGION_HOST_ID,()=>updateMapEntry({
      route,isAvailable:id=>this.isMapEntrySourceAvailable(id),back:()=>{this.returnFromMapEntry();},
      refresh:id=>this.refreshMapEntryWorkspaceRegion(id),render:()=>this.render(),
    }));
    executor.region(update=>update.hostId===MAP_WORKSPACE_REGION_HOST_ID||update.hostId===MAP_ENCOUNTER_REGION_HOST_ID,update=>updateMapRegion({
      route,pendingRun:()=>this.pendingMapRefreshRunId,clearPending:()=>{this.pendingMapRefreshRunId=null;},
      refresh:()=>this.refreshMapWorkspaceRegion(),encounter:()=>this.refreshMapEncounterRegion(),render:()=>this.render(),
    },update.hostId===MAP_ENCOUNTER_REGION_HOST_ID));
    executor.region(update=>this.panelState.workspace?.type==='operation'&&update.hostId===OPERATION_WORKSPACE_REGION_HOST_ID,()=>{
      const applied=this.refreshOperationWorkspaceRegion();
      return regionReceipt(applied,applied?undefined:'operation-region-missing');
    });
    executor.region(update=>!this.panelState.workspace&&this.panelState.service==='game'&&update.hostId==='centerPanel.chat',()=>{
      this.refreshChatPanel();return regionReceipt(true);
    });
    executor.region(update=>this.panelState.workspace?.type==='shop'&&SHOP_REGION_HOST_IDS.includes(update.hostId as typeof SHOP_REGION_HOST_IDS[number]),update=>{
      const applied=this.refreshShopRegions([update.hostId]);
      return {outcome:applied?'applied':'not-found',reason:applied?undefined:'region-host-missing'};
    });
    return executor;
  }

  private applyUIUpdate(update: UIUpdate): UIUpdateApplyResult {
    return (this.updateExecutor??=this.createUpdateExecutor()).apply(update);
  }

  private onDroppedUIUpdate(update: UIUpdate, reason: UIUpdateDropReason): void {
    this.refreshStats.droppedUpdates += 1;
    // A rejected update must not touch even the live root's diagnostic attributes.
    this.refreshObservations.record(update, 'dropped', reason);
  }

  private repaintCard(id:string,instanceId:string|undefined,marker:string,key:(node:HTMLElement)=>string|undefined,markup:()=>string):boolean {
    const roots=instanceId?[this.columns.node(instanceId)].filter((root):root is HTMLElement=>!!root):[this.root];
    return repaintRegionRows({roots,fallbackRoot:this.root,selector:marker,key,id,markup,matches:elementMatchesMarkup,
      beforeReplace:node=>this.popovers.dismissBeforeRootMutation(node),bind:replacement=>{
        const enhancement=marker==='[data-ui-enhancement-card]';
        if(enhancement)this.bindCharacterCommerceActions(replacement);
        bindInventoryActions(this.createInventoryActions(),replacement);bindAreaActions(this.createAreaActions(),replacement);bindSpotActions(this.createSpotActions(),replacement);
        if(!enhancement)this.bindCharacterCommerceActions(replacement);
        bindEntityPresentationActions(createEntityPresentationActions(this),replacement);return true;
      },after:()=>this.applyTheme(false)});
  }
  private refreshSpotCard(spotId:string,instanceId?:string):boolean {
    return this.repaintCard(spotId,instanceId,'[data-ui-spot-card]',node=>node.dataset.uiSpotCard,
      ()=>renderSpotCard(createThemedUIContext(this.themeProjectionHost()),spotId));
  }
  private refreshEnhancementCard(enhancementId:string,instanceId?:string):boolean {
    return this.repaintCard(enhancementId,instanceId,'[data-ui-enhancement-card]',node=>node.dataset.uiEnhancementCard,
      ()=>renderEnhancementCard(createThemedUIContext(this.themeProjectionHost()),enhancementId));
  }
  private refreshAreaNavItem(key:string,instanceId?:string):boolean {
    const separator=key.indexOf(':');if(separator<=0||key.slice(0,separator)!=='reachable')return false;
    const areaId=key.slice(separator+1),roots=instanceId?[this.columns.node(instanceId)].filter((root):root is HTMLElement=>!!root):[this.root];
    return repaintRegionRows({roots,fallbackRoot:this.root,selector:'[data-ui-area-nav]',key:node=>node.dataset.uiAreaNav,id:key,
      markup:()=>renderAreaNavItem(this.createPanelUIContext(),areaId,isReplayPresentationActive(this.panelState)),matches:elementMatchesMarkup,
      beforeReplace:node=>this.popovers.dismissBeforeRootMutation(node),bind:replacement=>{
        if(!(replacement instanceof HTMLButtonElement))return false;
        bindAreaTravelButton(this.createAreaActions(),replacement);return true;
      },after:()=>{}});
  }

  private refreshShopRegions(hostIds: readonly string[]): boolean {
    const workspace = this.panelState.workspace;
    if (workspace?.type !== 'shop') return false;
    const uniqueHostIds = [...new Set(hostIds)].filter(hostId =>
      SHOP_REGION_HOST_IDS.includes(hostId as typeof SHOP_REGION_HOST_IDS[number]),
    );
    if (uniqueHostIds.length === 0) return false;

    const context = createThemedUIContext(this.themeProjectionHost());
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
        this.bindCharacterCommerceActions(replacement);
        bindEntityPresentationActions(createEntityPresentationActions(this), replacement);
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

    const context = createThemedUIContext(this.themeProjectionHost());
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
    const context = createThemedUIContext(this.themeProjectionHost());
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
    const context = createThemedUIContext(this.themeProjectionHost(), undefined, {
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
    syncRuntimeThemeImpl(this.themeProjectionHost(),forceLegacy);
  }

  /** Init 选择界面模式：由当前流程决定（新建 vs 重启/重选），替代从 activeInit 推断。 */
  initSelectMode(): InitSelectMode {
    return initSelectModeImpl(this);
  }

  private recoveringSelector=false;
  beginSelectorNavigation(kind:SelectorNodeKind):boolean {
    if(this.recoveringSelector||!this.root.firstElementChild)return true;
    if(!this.pendingNavigation&&this.mountedSelector?.currentKind===kind)return true;
    if(!this.editor.workbench.leaveForNavigation())return false;
    this.stageNavigation();
    if(this.pendingNavigation)this.pendingNavigation.selectorTarget=kind;
    return true;
  }

  recoverSelectorNavigation(error:unknown,replaced:boolean):boolean {
    const pending=this.pendingNavigation;
    if(!pending||this.recoveringSelector)return false;
    const source=pending.details.sourceSelector;
    this.nextServiceTrail.abort();
    this.cancelNavigation();
    if(replaced){
      this.pageHost.retire();
      this.recoveringSelector=true;
      try{
        if(source){
          this.selectorPage.restoreInitSelection(source.previewedInitId??(source.selection?.kind==='init'?source.selection.entityId:null));
          if(source.currentKind==='global-enh')this.renderGlobalEnhancementSelect();
          else if(source.previewedInitId)this.renderInitOverview(source.previewedInitId);
          else this.renderInitSelect();
        }else this.renderApp();
      }catch(recovery){this.toast.show('原页面恢复失败：'+String(recovery),'error');}
      finally{this.recoveringSelector=false;}
    }
    this.toast.show('选择页无法打开：'+String(error),'error');
    return true;
  }

  /** 全量渲染选择页（节点图，默认聚焦世界线节点）。 */
  renderInitSelect(): void {
    renderInitSelectImpl(this);
  }

  /** 离开世界线后先停在该 Init 的概览，由玩家决定重新进入或返回星图。 */
  renderInitOverview(initId: string | null): void {
    if(!this.beginSelectorNavigation('init'))return;
    this.selectorPage.restoreInitSelection(initId);
    renderInitSelectImpl(this);
    if (initId&&this.mountedSelector?.currentKind==='init') this.selectorPage.openInitOverview(initId, { animate: false });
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
  private resetSessionProjection():void {
    this.nextServiceTrail.clear();this.nextGachaReturn=undefined;this.pageHost.discardResume();
    if(this.pendingNavigation){const pending=this.pendingNavigation;this.navigationCommit.take();if(pending.details.editor)this.editor.workbench.commitNavigationLeave(error=>this.editor.editorView.reportWorkbenchCleanup(error));}
    if (this.panelState.storyReplay?.replayId) this.commands.cancelReplayStory(this.panelState.storyReplay.replayId);
  this.areaMaps.release();
  this.endEditorSession();
  resetPanelSessionState(this.panelState);
  this.chat.reset();
  this.scroll.reset();
  }

  resetSessionPanel(): void {
    this.disposeShopWorkspace();
    this.disposeMapFlow();
    this.themeFloatOpen = false;
    this.nextServiceTrail.clear();this.nextGachaReturn=undefined;this.panelState.nextSettingsSection=undefined;
    this.resetSessionProjection();
  }

  /** 截断聊天历史到上限（保留最近 N 条）。 */
  trimHistory(entries: ChatEntry[]): ChatEntry[] {
    return trimHistoryImpl(entries);
  }

  /** 保存前：把各聊天沙盒 + 一般聊天历史（限 N 条）写入 SaveData。 */
  withHistories<T extends Pick<SaveData, 'chatHistories'>>(data: T): T {
    this.chatSurfaceCoordinator.flushRewards(); // 存档前先落账，延迟中的奖励通知不丢
    return withHistoriesImpl(this.panelState, data);
  }

  /** 读档后：把持久化的聊天历史恢复到各沙盒（需在 resetSessionPanel 清空之后调用）。 */
  restoreHistories(data: Pick<SaveData, 'chatHistories'>): void {
    restoreHistoriesImpl(this.panelState,data,()=>this.chat.restoreHistoryState(this.panelState,this.game));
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
      this.resetSessionProjection();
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
    this.resetSessionProjection();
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
          if (!this.started) this.resetSessionProjection();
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
    this.editor.editorView.bindEditorWorkbench();
    bindTopBarActions(this.topbarActionHost());
    this.bindCharacterCommerceActions();
    bindThemeActions(this.themeActionHost());
    bindEntityPresentationActions(createEntityPresentationActions(this));
    bindStoryActions(this.createStoryActions());
    bindInventoryActions(this.createInventoryActions()); bindAreaActions(this.createAreaActions()); bindSpotActions(this.createSpotActions());
    bindVariantTrainingActions(this.createVariantTrainingActions());
    bindSaveActions(this.saveActionPorts(), this.root);
    bindOperationActions(this.gameplayBActionHost ??= this.createGameplayBActionHost());
  }

  private gameplayBActionHost?: GameplayBActionHost;
  private createGameplayBActionHost(): GameplayBActionHost {
    const owner=this;
    return {root:owner.root,loadSurfaceStyles:owner.loadSurfaceStyles,
      game:{
        get state(){return owner.game.state;},
        get mapRun(){return owner.game.mapRun;},
        get operationEntry(){return owner.game.operationEntry;},
        get spotFunctionalitySystem(){return owner.game.spotFunctionalitySystem;},
        get conditionSystem(){return owner.game.conditionSystem;},
        get story(){return owner.game.story;},
        world:{get spots(){return owner.game.world.spots;}},getView:()=>owner.game.getView(),
      },
      commands:{get operation(){return owner.commands.operation;},
        abandonMap:(...args)=>owner.commands.abandonMap(...args),
        clearMapActionOverride:(...args)=>owner.commands.clearMapActionOverride(...args),
        commitMapEncounterRound:(...args)=>owner.commands.commitMapEncounterRound(...args),
        completeMapEncounter:(...args)=>owner.commands.completeMapEncounter(...args),
        issueMapPlayerCommand:(...args)=>owner.commands.issueMapPlayerCommand(...args),
        leaveMapShop:(...args)=>owner.commands.leaveMapShop(...args),
        purchaseMapShopOffer:(...args)=>owner.commands.purchaseMapShopOffer(...args),
        restartMap:(...args)=>owner.commands.restartMap(...args),
        setMapAbilityAdditionalTarget:(...args)=>owner.commands.setMapAbilityAdditionalTarget(...args),
        setMapAbilityDraft:(...args)=>owner.commands.setMapAbilityDraft(...args),
        setMapItemAdditionalTarget:(...args)=>owner.commands.setMapItemAdditionalTarget(...args),
        setMapItemDraft:(...args)=>owner.commands.setMapItemDraft(...args),
        setMapPreparedAdditionalTarget:(...args)=>owner.commands.setMapPreparedAdditionalTarget(...args),
        setMapPreparedEnemyTarget:(...args)=>owner.commands.setMapPreparedEnemyTarget(...args),
        setMapPreparedTarget:(...args)=>owner.commands.setMapPreparedTarget(...args),
        startMap:(...args)=>owner.commands.startMap(...args),
        swapMapPreparedAction:(...args)=>owner.commands.swapMapPreparedAction(...args),
      },
      panelState:{
        get mapEntrySource(){return owner.panelState.mapEntrySource;},
        get openingBanner(){return owner.panelState.openingBanner;},
        get sendGate(){return owner.panelState.sendGate;},
        get service(){return owner.panelState.service;},
        get storyGate(){return owner.panelState.storyGate;},
        get workspace(){return owner.panelState.workspace;},
        get workspaceNavigation(){return owner.panelState.workspaceNavigation;},
        get mapEntrySubmitting(){return owner.panelState.mapEntrySubmitting;},
        set mapEntrySubmitting(value){owner.panelState.mapEntrySubmitting=value;},
      },
      modal:{open:spec=>owner.modal.open(spec),close:()=>owner.modal.close(),isOpen:()=>owner.modal.isOpen()},
      toast:{show:(...args)=>owner.toast.show(...args)},
      spotUtilityKnown:spot=>getSpotReveal(createUIContext(owner.game),spot).utilityKnown,
      resourceName:id=>createUIContext(owner.game).nameOf('resource',id),
      getCurrentSurfaceToken:()=>owner.getCurrentSurfaceToken(),isSurfaceCurrent:token=>owner.isSurfaceCurrent(token),
      render:()=>owner.render(),disposeWorkspace:()=>owner.disposeWorkspace(),enterMapEntry:source=>owner.enterMapEntry(source),
      returnFromMapEntry:()=>owner.returnFromMapEntry(),returnFromMapWorkspace:id=>owner.returnFromMapWorkspace(id),
      returnMapToEntry:(runId,mapId)=>owner.returnMapToEntry(runId,mapId),replaceWorkspaceRoute:route=>owner.replaceWorkspaceRoute(route),
      openOperationWorkspace:id=>owner.openOperationWorkspace(id),toggleMapOverview:id=>owner.toggleMapOverview(id),
      requestMapWorkspaceRefresh:(id,force)=>owner.requestMapWorkspaceRefresh(id,force),
      requestOperationWorkspaceRefresh:(view,focus,notice)=>owner.requestOperationWorkspaceRefresh(view,focus,notice),
    };
  }

  commercePortalHost():CommercePortalHost{
    const owner=this;
    return {
      root:this.root,game:this.game,modal:{
        open:options=>this.modal.open(options),close:()=>this.modal.close(),owns:node=>this.modal.owns(node),
        closeIfOriginLost:()=>this.modal.closeIfOriginLost(),
      },
      toast:{show:(message,level)=>this.toast.show(message,level)},
      commands:{removeEnhancement:id=>this.commands.removeEnhancement(id)},gachaOffer:this.createGachaOfferActions(),
      get nextTheme(){return owner.nextTheme;},mountEditorPortal:candidate=>this.themeSession.mountPortal(candidate),
      pagePortal:owner=>this.gamePagePortalDecorator(owner),
      currentSurface:()=>{const token=this.getCurrentSurfaceToken();return ()=>this.isSurfaceCurrent(token);},
      context:()=>this.nextTheme?createThemedUIContext(this.themeProjectionHost()):createUIContext(this.game),
      refreshPanels:panels=>this.refreshPanels(panels),refreshLight:()=>this.refreshLight(),
      clearEnhancementFeedback:id=>{if(this.panelState.nextAreaEnhancementFeedback?.id===id)this.panelState.nextAreaEnhancementFeedback=undefined;},
      render:()=>this.render(),
    };
  }

  /** 招募补给弹窗：卡池列表 + 抽取按钮（委托 controller-modals）。 */
  openGachaModal(): void {
    if(this.openNextGacha())return;
    openGachaModalImpl(this.commercePortalHost());
  }

  /** Spot 招募弹窗：专有卡池 / 通用卡池 经 Switch 切换（委托 controller-modals）。 */
  openSpotGachaModal(spotId: string,opener?:HTMLElement): void {
    if(this.openNextGacha(spotId,opener))return;
    openSpotGachaModalImpl(this.commercePortalHost(),spotId,'own',opener);
  }

  /** 绑定抽取按钮（root 内与弹窗内共用，委托 controller-modals）。 */
  bindGachaButtons(buttons: NodeListOf<HTMLButtonElement>): void {
    bindGachaButtonsImpl(this.commercePortalHost(), buttons);
  }

  /** 打开"当前游戏 · 强化管理"弹窗：查看 + 移除已购买的 Enhancement（委托 controller-modals）。 */
  openEnhancementManager(): void {
    openEnhancementManagerImpl(this.commercePortalHost());
  }

  disposeShopWorkspace(): void {
    this.disposeWorkspace();
  }

  private currentWorkspaceRoute(): WorkspaceRoute {
    return currentWorkspaceRoute(this.panelState);
  }

  private authorAdoptionActions():import('./controller-author-adoption').AuthorAdoptionActions {
    const packs=this.host.packs,configuration=this.packConfiguration,working=this.host.author?.workingCopies;
    return {
      adoption:this.host.adoption,packs:{readPackWorkStates:packs.readPackWorkStates,getPackCatalog:packs.getPackCatalog,
        getRunningPackRevision:packs.getRunningPackRevision,getRunningPackSources:packs.getRunningPackSources,getPackConfiguration:packs.getPackConfiguration},
      configuration:{read:()=>configuration.read(),begin:(...args)=>configuration.begin(...args),finish:(...args)=>configuration.finish(...args),apply:(...args)=>configuration.apply(...args)},
      working:working?{get:id=>working.get(id)}:undefined,choices:()=>this.host.author?.getAuthorContentSession?.()?.selections()??[],
      modal:{open:options=>this.modal.open(options),close:()=>this.modal.close()},toast:{show:(...args)=>this.toast.show(...args),showProgress:text=>this.toast.showProgress(text)},
      blocked:()=>this.packInteractionBlocked(),hasUnsubmittedAuthorInput:()=>this.editor.hasUnsubmittedAuthorInput(),lockWorkspaceAdoption:()=>this.lockWorkspaceAdoption(),
      reconcileAndRender:()=>{this.reconcileOpenedPackSources();this.render();},packHasLocalInput:id=>this.editor.packHasLocalInput(id),
      editorOpen:()=>this.editor.workbench.isOpen,openWorkspaceAdoption:back=>this.openWorkspaceAdoption(back),
    };
  }

  private editorReturnActions():import('../workspace/editor-return').EditorReturnActions {
    return {
      state:this.panelState,location:()=>this.workspaceLocation(),activeInit:()=>this.game.state.activeInit,owner:()=>this.nextGameOwner(),
      currentTheme:()=>this.serviceThemeOverride,setTheme:theme=>{this.serviceThemeOverride=theme;},
      owned:id=>this.game.rosterSystem.isOwned(this.game.state,id),areaAvailable:id=>this.game.world.areas.has(id),
      activeMap:id=>this.game.mapRun.getSnapshot()?.runId===id,mapEntryAvailable:id=>this.game.mapRun.getEntryView(id).reason!=='map-not-found',
      activeOperation:id=>Boolean(this.game.operationEntry.getView(id)),popTheme:id=>{this.commands.popEphemeralTheme(id);},
    };
  }

  workspaceLocation(): WorkspaceLocation {
    return captureWorkspaceLocation(this.panelState);
  }

  activeEditorTheme(): EditorWorkspaceTheme | undefined {
    return this.editor.workbench.activeTheme;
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
    if (this.editor.workbench.session) {
      if (!leavePrepared && !this.editor.storyEditor.beforeLeave()) return false;
      if (!deferCleanup) this.finishEditorRouteChange();
      const navigation = this.panelState.workspaceNavigation!;
      this.panelState.workspaceNavigation = replaceWorkspaceNavigation(navigation, route);
    } else {
      const returnTo = captureEditorReturn(this.editorReturnActions());
      const entryTheme = this.themeSession.readScene(true);
      const theme = new EditorWorkspaceTheme(this.game, () => this.selectorPage.currentTheme() ?? uiTheme(this.themeProjectionHost()),
        () => this.toast.show('编辑器主题加载失败，已切换到默认主题', 'error'),
        entryTheme.definition, () => this.nextTheme, entryTheme.override);
      if (deferCleanup) this.installWorkspaceRoute(route);
      else this.enterWorkspaceRoute(route);
      if (!this.editor.workbench.enter({ theme, returnTo })) return false;
      if (!deferCleanup) {
        this.ensureWorkbenchAuthoring();
        editorLayout.rememberSurface(true);
      }
    }
    this.panelState.workspace = undefined;
    return true;
  }

  private finishEditorRouteChange(): void {
    this.modal.close();
    this.editor.workbench.session?.theme.preview(null);
  }

  endEditorSession(restore = false, returnHandled = false): void {
    this.editor.workbench.endSession({
      destroying: this.destroyed,
      beforeLeave: () => {
        this.editor.editorNavigation.clearHistory();
        releaseUiResources([() => this.finishWorkbenchExit?.(), () => this.modal.close(), () => this.editor.editorView.captureActiveWorkbenchScroll()]);
      },
      releaseSources: () => this.releaseWorkbenchSources(),
      returnTo: session => {if(!returnHandled){ if(restore)restoreEditorReturn(this.editorReturnActions(), session.returnTo); else discardEditorReturn(this.editorReturnActions(), session.returnTo); }},
      releaseLease: () => this.releaseWorkbenchAuthoring(),
      report: error => this.editor.editorView.reportWorkbenchCleanup(error),
    });
  }

  readonly navigationCommit=new NavigationCommit<{
    editor:boolean;restore:boolean;theme:ReturnType<SelectorPage['currentTheme']>;
    sourceRoot:Element|null;surface:ReturnType<UISurfaceRuntime['checkpoint']>;
    sourceSelector?:SelectorMountIdentity;gachaReturn:NextReturnSource|undefined;
  }>();
  private get pendingNavigation(){return this.navigationCommit.pending;}

  /** The mounted source remains the public identity until the candidate is accepted.
   * Rendering explicitly uses the candidate's PanelState projection. */
  committedWorkspaceRoute():WorkspaceRoute{
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.nextGameOwner())return currentWorkspaceRoute(this.panelState);
    return this.navigationCommit.current(this.panelState);
  }

  /** Source resources remain owned by the accepted page while a candidate is built. */
  private stageNavigation(restoreEditor=false): void {
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.nextGameOwner())this.discardObsoleteNavigation();
    if(this.pendingNavigation)return;
    const session=this.editor.workbench.session;
    const pending=this.navigationCommit.begin(this.panelState,this.nextGameOwner(),{
      editor:!!session,restore:restoreEditor,theme:this.serviceThemeOverride,sourceRoot:this.root.firstElementChild,surface:this.surfaceRuntime.checkpoint(),sourceSelector:this.mountedSelector,gachaReturn:this.nextGachaReturn,
    });
    if(!session)return;
    this.editor.editorView.captureActiveWorkbenchScroll();
    this.editor.workbench.stageNavigationLeave();
    if(restoreEditor)restoreEditorReturn({...this.editorReturnActions(),popTheme:id=>pending.after.push(()=>this.commands.popEphemeralTheme(id))},session.returnTo);
  }

  private discardObsoleteNavigation(): void {
    const pending=this.pendingNavigation;
    if(!pending)return;
    if(pending.owner!==this.nextGameOwner()){
      // The adopted game is authoritative. Never recover the previous instance's UI.
      this.navigationCommit.take();
      if(pending.details.editor){
        this.editor.workbench.commitNavigationLeave(error=>this.editor.editorView.reportWorkbenchCleanup(error));
        this.endEditorSession();
      }
      this.nextServiceTrail.abort();
      return;
    }
    this.cancelNavigation();
    this.nextServiceTrail.abort();
  }

  /** Notifications that depend on a target cannot run until that target is accepted. */
  afterNavigationMount(action:()=>void): void {
    const pending=this.pendingNavigation;
    if(pending)pending.after.push(action);
    else action();
  }

  undoOnNavigationFailure(action:()=>void): void {
    this.pendingNavigation?.undo.push(action);
  }

  private cancelNavigation(): boolean {
    const pending=this.navigationCommit.cancel(this.panelState);
    if(!pending)return false;
    this.serviceThemeOverride=pending.details.theme;
    this.nextGachaReturn=pending.details.gachaReturn;
    if(pending.details.sourceRoot&&this.root.contains(pending.details.sourceRoot))this.surfaceRuntime.restore(pending.details.surface);
    if(pending.details.editor)this.editor.workbench.cancelNavigationLeave();
    for(const undo of pending.undo.reverse())try{undo();}catch(error){this.editor.editorView.reportWorkbenchCleanup(error);}
    return true;
  }

  private commitNavigation(): void {
    const pending=this.pendingNavigation;
    if(!pending)return;
    if(pending.owner!==this.nextGameOwner()){this.discardObsoleteNavigation();return;}
    this.navigationCommit.take();
    if(pending.details.editor){
      this.editor.workbench.commitNavigationLeave(error=>this.editor.editorView.reportWorkbenchCleanup(error));
      this.endEditorSession(false,pending.details.restore);
    }
    for(const action of pending.after)try{action();}catch(error){this.toast.show('页面已打开，但通知或收尾发生错误：'+String(error),'error');}
  }

  private releaseAuthoringLease?: () => void;
  private finishWorkbenchExit?: () => void;
  private applyingWorkbenchExit = false;
  private checkingWorkbenchReturn?: EditorWorkbench['session'];

  private releaseWorkbenchSources(): void {
    this.editor?.releaseSources();
  }

  packInteractionBlocked(): boolean {
    return this.host.packs.isPackInteractionBlocked?.() ?? false;
  }

  private ensureWorkbenchAuthoring(): void {
    if (this.releaseAuthoringLease) return;
    this.releaseAuthoringLease = this.commands.acquireWorkspaceAuthoring();
    this.editor.authorSources.prepareAuthoringSources();
  }

  private releaseWorkbenchAuthoring(): void {
    const release = this.releaseAuthoringLease;
    this.releaseAuthoringLease = undefined;
    release?.();
  }

  private finishAuthoringNavigation(newTest: boolean): void {
    if (this.destroyed || this.packInteractionBlocked()) return;
    if (this.editor.workbench.isOpen) {
      if (!this.editor.workbench.leaveForNavigation()) return;
      this.stageNavigation(!newTest);
    }
    if (newTest) {
      this.started = false;
      this.navigateToService('game', false);
      this.resetSessionProjection();
      this.selectorPage.restoreInitSelection(null);
    }
    this.render();
  }

  openWorkspaceAdoption(returnOnSuccess = false, triggerCurrent: () => boolean = () => true): void {
    if (this.destroyed || this.editor.workbench.transitionInProgress || this.applyingWorkbenchExit || this.packInteractionBlocked()) return;
    const session = this.editor.workbench.session;
    const service = this.panelState.service;
    const current = () => !this.destroyed && this.editor.workbench.session === session
      && (Boolean(session) || this.panelState.service === service);
    openAuthorAdoption(this.authorAdoptionActions(), { current, confirmCurrent: () => current() && triggerCurrent(),
      finish: newTest => this.finishAuthoringNavigation(newTest), returnOnSuccess });
  }

  lockWorkspaceAdoption(): (() => void) | undefined {
    if (this.destroyed || this.editor.workbench.transitionInProgress || this.applyingWorkbenchExit || this.packInteractionBlocked()) return;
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
    const session = this.editor.workbench.session;
    if (this.destroyed || !session || this.editor.workbench.transitionInProgress || this.applyingWorkbenchExit
      || this.checkingWorkbenchReturn === session) return;
    if (this.packInteractionBlocked()) {
      this.toast.show('当前窗口不能继续这份运行版本。请保留输入并重新打开正式游戏。', 'error');
      return;
    }
    const current = () => !this.destroyed && this.editor.workbench.session === session && !this.applyingWorkbenchExit;
    const author = this.workbenchContentRuntime;
    const selection = this.packConfiguration.read();
    const formal = this.host.packs.getPackConfiguration?.();
    if (selection?.busy) return;
    const pending = () => {
      const latest = this.packConfiguration.read();
      return { saves: Boolean(author?.workingCopies.hasUnsavedWork), local: this.editor.hasUnsubmittedAuthorInput(),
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

  refreshDatapackWorkspace(workbench: boolean, panels: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right']): void {
    if(!workbench){this.ensureDatapackWorkspaceState();this.refreshPanels(panels);return;}
    this.editor.refreshDatapackWorkspace(panels);
  }

  private setWorkspaceRouteMirror(route: WorkspaceRoute): void {
    this.panelState.service = route.kind === 'service' ? route.page : 'game';
    if (route.kind !== 'service') this.serviceThemeOverride = undefined;
  }

  /** Temporary system pages share one deduplicated return trail. Business
   * workspace state remains suspended, not disposed by a navigation gesture. */
  private captureNextReturn():NextReturnSource{
    const selector=this.mountedSelector;
    return captureNextReturnSource(this.panelState,this.nextGameOwner(),selector?{kind:selector.currentKind,preview:selector.previewedInitId}:undefined);
  }
  openNextSystemService(page:WorkspaceServicePage):boolean {
    const owner=this.nextGameOwner();
    this.nextServiceTrail.useOwner(owner);
    if(page==='inventory'&&this.gamePageRenderer!=='next'&&!this.nextServiceTrail.active)return false;
    if(this.gamePagePreference!=='next'&&!this.nextServiceTrail.active)return false;
    if(this.nextServiceTrail.transitioning||this.packInteractionBlocked()||this.screenMotion?.pending)return true;
    const current=this.committedWorkspaceRoute();
    if(current.kind==='service'&&current.page===page)return true;
    // The shop/gacha/map dedicated bag action still follows its existing explicit-leave contract.
    if(page==='inventory'&&current.kind!=='game'&&current.kind!=='area'&&current.kind!=='contacts'&&current.kind!=='service')return false;
    if(!this.editor.workbench.leaveForNavigation())return true;
    this.stageNavigation();
    const previous=this.nextServiceTrail.stageOpen(page,this.captureNextReturn());
    if(previous){this.restoreNextReturn(previous);return true;}
    if(page==='settings'&&current.kind!=='service')this.panelState.nextSettingsSection='home';
    this.panelState.workspace=undefined;
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.areaMapSession=undefined;
    this.panelState.nextGacha=undefined;
    this.panelState.workspaceNavigation=createWorkspaceNavigation({kind:'service',page});
    this.setWorkspaceRouteMirror({kind:'service',page});
    if(this.pendingNavigation)this.pendingNavigation.target={kind:'service',page};
    this.render();return true;
  }
  nextSystemReturnService():WorkspaceServicePage|undefined{
    this.nextServiceTrail.useOwner(this.nextGameOwner());
    return this.nextServiceTrail.returnService;
  }
  returnFromNextSystemService():boolean{
    const owner=this.nextGameOwner();
    this.nextServiceTrail.useOwner(owner);
    if(this.committedWorkspaceRoute().kind!=='service')return false;
    if(this.nextServiceTrail.transitioning||this.packInteractionBlocked()||this.screenMotion?.pending)return true;
    const saved=this.nextServiceTrail.stageBack();
    if(!saved)return false;
    this.restoreNextReturn(saved);return true;
  }
  private restoreNextReturn(source:NextReturnSource,render=true):void{
    if(source.owner!==this.nextGameOwner()){
      this.nextServiceTrail.clear();this.panelState.nextSettingsSection=undefined;
      this.navigateToService('game');if(render)this.render();return;
    }
    this.stageNavigation();
    const location=source.position;
    const {valid,isInvalid}=restoreNextReturnSource(this.panelState,source,this.game.getView().currentAreaId);
    if(isInvalid)this.afterNavigationMount(()=>this.nextServiceTrail.clear());
    this.setWorkspaceRouteMirror(valid);
    if(this.pendingNavigation)this.pendingNavigation.target=valid;
    if(source.selector&&!isInvalid){
      const show=()=>{
        try{
          source.selector!.kind==='global-enh'?this.renderGlobalEnhancementSelect():source.selector!.preview?this.renderInitOverview(source.selector!.preview):this.renderInitSelect();
        }catch(error){
          this.nextServiceTrail.abort();
          if(!this.cancelNavigation())this.pageHost.restoreNavigation(this.panelState);
          this.toast.show(String(error),'error');
        }
      };
      if(render&&!this.projectNextNavigation(show))show();return;
    }
    if(valid.kind==='game'||valid.kind==='area'||valid.kind==='contacts'){
      const session=resolveStoryPresentationSession(this.game,this.panelState,location.conversationVariantId);
      if(session.kind!=='unavailable')this.afterNavigationMount(()=>this.commands.activateStorySpace(location.conversationVariantId,session.replayId));
    }
    if(render)this.render();
  }

  /** Real recruitment is a temporary Next page, not a synthetic business area. */
  openNextGacha(spotId?:string,opener?:HTMLElement):boolean{
    if(this.gamePageRenderer!=='next')return false;
    const source=this.committedWorkspaceRoute();
    if(source.kind==='gacha')return true;
    if(source.kind!=='game'&&source.kind!=='area'&&source.kind!=='contacts'&&!(source.kind==='service'&&source.page==='records'))return false;
    if(this.modal.isOpen())return true;
    const spot=spotId?this.game.world.spots.get(spotId):undefined;
    if(spotId&&(!opener?.isConnected||!this.root.contains(opener)||opener.dataset.openSpotGacha!==spotId||
      !spot||spot.areaId!==this.game.getView().currentAreaId||!getSpotReveal(createUIContext(this.game),spot).utilityKnown||
      !this.game.spotFunctionalitySystem.hasFunctionality(spot,this.game.state,'gacha'))){
      this.toast.show('招募入口已失效，请从当前设施重新打开。','info');return true;
    }
    const returnSource=this.captureNextReturn();
    const id=crypto.randomUUID();
    if(!this.enterWorkspaceRoute({kind:'gacha',sessionId:id}))return true;
    this.nextGachaReturn=returnSource;
    this.panelState.workspace=undefined;
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.nextGacha={id,spotId,scope:spotId&&spot?.gachaPools?.length?'own':'global',poolId:null,recent:[],busy:false,uncertain:false};
    this.render();return true;
  }
  returnFromNextGacha(render=true):boolean{
    if(this.committedWorkspaceRoute().kind!=='gacha'||!this.panelState.nextGacha)return false;
    this.stageNavigation();
    const saved=this.nextGachaReturn;this.afterNavigationMount(()=>{this.nextGachaReturn=undefined;});this.panelState.nextGacha=undefined;
    if(!saved||saved.owner!==this.nextGameOwner()){
      this.navigateToService('game');if(render)this.render();return true;
    }
    this.restoreNextReturn(saved,render);return true;
  }
  navigateToService(service: NonNullable<PanelState['service']>, activateStorySpace = true): boolean {
    this.supersedePendingNavigation();
    if (!this.editor.workbench.leaveForNavigation()) return false;
    this.stageNavigation();
    this.afterNavigationMount(()=>{this.nextServiceTrail.clear();this.nextGachaReturn=undefined;});
    this.panelState.nextGacha=undefined;
    if(this.panelState.areaMapSession){const release=this.areaMaps.stageNavigationClose();if(release)this.afterNavigationMount(release);}
    if(this.mapFlow){const source=this.mapFlow;this.afterNavigationMount(()=>{if(this.mapFlow===source)this.disposeMapFlow();});}
    const route = routeFromLegacyState({ service, workspace: null });
    this.panelState.workspace = undefined;
    if (this.panelState.storyReplay?.completed) {const id=this.panelState.storyReplay.replayId;this.panelState.storyReplay=undefined;if(id)this.afterNavigationMount(()=>this.commands.cancelReplayStory(id));}
    if (service === 'game') this.serviceThemeOverride = undefined;
    else if (!this.nextTheme && this.mountedSelector) this.serviceThemeOverride = this.selectorPage.currentTheme();
    this.panelState.nextAreaSpotId=undefined;
    this.panelState.service = service;
    this.panelState.workspaceNavigation = createWorkspaceNavigation(route);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    if (service === 'game' && activateStorySpace) {const owner=this.panelState.conversationVariantId;this.afterNavigationMount(()=>this.commands.activateStorySpace(owner));}
    return true;
  }

  /** 进入新的 Workspace，并记录一个可选的单层返回位置。 */
  enterWorkspaceRoute(route: WorkspaceRoute): boolean {
    this.supersedePendingNavigation();
    if (!this.permitWorkspaceRoute(route)) return false;
    this.applyWorkspaceRoute(route, false);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    return true;
  }

  /** Permission and mutation are kept separate so a command that supplies a new
   * route identity cannot run before the source permits departure. */
  private supersedePendingNavigation(): void {
    if(this.pendingNavigation?.target)this.discardObsoleteNavigation();
  }

  private sealNavigation():void{
    this.navigationCommit.seal(this.panelState);
  }

  private permitWorkspaceRoute(route: WorkspaceRoute): boolean {
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.nextGameOwner())this.discardObsoleteNavigation();
    return route.kind === 'story-editor' || route.kind === 'world-editor' || this.editor.workbench.leaveForNavigation();
  }

  private applyWorkspaceRoute(route: WorkspaceRoute, replace: boolean): void {
    if (route.kind !== 'story-editor' && route.kind !== 'world-editor') this.stageNavigation();
    if (replace) {
      if (route.kind !== 'area-map' && this.panelState.areaMapSession) {const release=this.areaMaps.stageNavigationClose();if(release)this.afterNavigationMount(release);}
      replaceNavigation(this.panelState,route);
      this.setWorkspaceRouteMirror(route);
    } else {
      this.releaseWorkspaceForRoute(route, this.panelState.workspaceNavigation?.current);
      this.installWorkspaceRoute(route);
    }
  }

  private releaseWorkspaceForRoute(route: WorkspaceRoute, previousRoute?: WorkspaceRoute): void {
    if (route.kind !== 'area-map' && this.panelState.areaMapSession) {const release=this.areaMaps.stageNavigationClose();if(release)this.afterNavigationMount(release);}
    if ((previousRoute?.kind === 'map-entry' || previousRoute?.kind === 'map')
      && route.kind !== 'map-entry' && route.kind !== 'map') this.panelState.mapEntrySource = undefined;
    // 离开 Map 路由即丢弃该 Run 的 UI 临时流；重新进入只重建有权威来源的内容。
    if (route.kind !== 'map'&&this.mapFlow) {const source=this.mapFlow;this.afterNavigationMount(()=>{if(this.mapFlow===source)this.disposeMapFlow();});}
  }

  private installWorkspaceRoute(route: WorkspaceRoute): void {
    enterNavigation(this.panelState,route);
    this.setWorkspaceRouteMirror(route);
  }

  /** Opens the preparation route while retaining its UI-only Spot binding. */
  enterMapEntry(source: MapEntrySourceBinding): void {
    if(!this.enterWorkspaceRoute({ kind: 'map-entry', mapId: source.mapId }))return;
    this.panelState.mapEntrySource = Object.freeze({ ...source });
  }

  /** Replaces an active Map route with its preparation page without changing returnTo. */
  returnMapToEntry(runId: string, mapId: string): boolean {
    const navigation = this.panelState.workspaceNavigation ?? createWorkspaceNavigation(this.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map' || navigation.current.runId !== runId) return false;
    const run = this.game.mapRun.getSnapshot();
    if (!run || run.runId !== runId || run.status !== 'inProgress' || run.mapId !== mapId) return false;
    if(!this.replaceWorkspaceRoute({ kind: 'map-entry', mapId }))return false;
    this.afterNavigationMount(()=>{this.disposeMapFlow();this.pendingMapRefreshRunId=null;});
    return true;
  }

  /** Leaves the route-only preparation page and restores its original UI location. */
  returnFromMapEntry(): boolean {
    if(this.currentWorkspaceRoute().kind!=='map-entry')return false;
    this.stageNavigation();
    const target=returnFromMapEntry(this.panelState);
    if(!target)return false;
    this.setWorkspaceRouteMirror(target);
    return true;
  }

  /** 离开 Area Workspace 并恢复进入前的经典游戏页面位置。 */
  returnFromAreaWorkspace(changedAreaId?: string): boolean {
    const route=this.currentWorkspaceRoute();
    if(route.kind!=='area'||changedAreaId===route.areaId)return false;
    this.stageNavigation();
    return returnFromAreaWorkspace(this.panelState,changedAreaId,this.isNextPlayPageMounted());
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
    this.stageNavigation();
    this.afterNavigationMount(()=>this.disposeMapFlow());
    const target=returnFromRoute(this.panelState,navigation);
    this.setWorkspaceRouteMirror(target);
    this.pendingMapRefreshRunId = null;
    return true;
  }

  /** 在当前 Workspace 内替换轻量定位，不新增返回层。 */
  replaceWorkspaceRoute(route: WorkspaceRoute): boolean {
    this.supersedePendingNavigation();
    if (!this.permitWorkspaceRoute(route)) return false;
    this.applyWorkspaceRoute(route, true);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    return true;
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
    this.stageNavigation();
    if (workspace.type === 'story' && this.panelState.storyReplay?.completed) {
      const id=this.panelState.storyReplay.replayId;
      this.panelState.storyReplay = undefined;
      if(id)this.afterNavigationMount(()=>this.commands.cancelReplayStory(id));
    }
    if (workspace.type === 'operation') {
      this.operationFocusAfterRender = { eventId: this.game.operationEntry.getView(workspace.runId)?.eventId ?? null };
    }
    if (workspace.type === 'shop') this.afterNavigationMount(()=>{
      workspace.session.clear();this.commands.popEphemeralTheme(workspace.themeId);
    });
    const targetRoute=restoreClosedWorkspace(this.panelState,workspace,this.game.getView().currentAreaId);
    if (targetRoute.kind === 'game' || targetRoute.kind === 'contacts' || targetRoute.kind==='area') {const owner=this.panelState.conversationVariantId;this.afterNavigationMount(()=>this.commands.activateStorySpace(owner));}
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
  openContactsWorkspace(selectedVariantId?: string | null, activateStorySpace = true): ContactsWorkspaceState | undefined {
    this.supersedePendingNavigation();
    const current = this.panelState.workspace?.type === 'contacts' ? this.panelState.workspace : undefined;
    const selected = selectedVariantId === undefined ? current?.selectedVariantId ?? null : selectedVariantId;
    const conversation = selectedVariantId === undefined ? current?.conversationVariantId ?? null : selectedVariantId;
    const workspace: ContactsWorkspaceState = {
      type: 'contacts',
      selectedVariantId: selected,
      conversationVariantId: conversation,
      returnContext: current?.returnContext ?? this.createWorkspaceReturnContext(),
    };
    if (!(current ? this.replaceWorkspaceRoute({ kind: 'contacts' }) : this.enterWorkspaceRoute({ kind: 'contacts' }))) return;
    if (this.panelState.storyReplay?.completed) {
      const id=this.panelState.storyReplay.replayId;
      this.panelState.storyReplay = undefined;
      if(id)this.afterNavigationMount(()=>this.commands.cancelReplayStory(id));
    }
    workspace.returnContext=this.panelState.workspaceNavigation?.returnTo??workspace.returnContext;
    this.panelState.workspace = workspace;
    this.panelState.leftTab = 'area';
    this.panelState.centerTab = 'chat';
    this.panelState.rightTab = 'character';
    this.panelState.selectedVariantId = selected;
    this.panelState.conversationVariantId = conversation;
    this.panelState.storyGate = null;
    if (activateStorySpace) this.afterNavigationMount(()=>{if(this.panelState.workspace===workspace&&workspace.conversationVariantId===conversation)this.commands.activateStorySpace(conversation);});
    return workspace;
  }

  /** Contacts 内部选择学生；不会把页面升级为 CharacterWorkspace。 */
  selectContactsVariant(variantId: string): boolean {
    const workspace = this.panelState.workspace?.type === 'contacts' && !this.panelState.storyReplay?.completed
      ? this.panelState.workspace
      : this.openContactsWorkspace(variantId, false);
    if (!workspace) return false;
    workspace.selectedVariantId = variantId;
    workspace.conversationVariantId = variantId;
    this.panelState.selectedVariantId = variantId;
    this.panelState.conversationVariantId = variantId;
    this.panelState.rightTab = 'character';
    this.afterNavigationMount(()=>{if(this.panelState.workspace===workspace&&workspace.conversationVariantId===variantId)this.commands.activateStorySpace(variantId);});
    return true;
  }

  /** 进入正式 StoryWorkspace；owner 只作为对话 sandbox key。 */
  openStoryWorkspace(options: {
    selectedEntryId?: string | null;
    conversationOwner?: string | null;
    mode?: StoryWorkspaceState['mode'];
    origin?: StoryWorkspaceState;
  } = {}): StoryWorkspaceState | undefined {
    this.supersedePendingNavigation();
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
      if (!this.permitWorkspaceRoute({kind:'story',sessionId:owner??undefined})) return;
      this.stageNavigation();
      this.panelState.workspaceNavigation=createWorkspaceNavigation({kind:'story',sessionId:owner??undefined},options.origin.returnContext);
      this.panelState.service='game';
    } else if (!(current ? this.replaceWorkspaceRoute({ kind: 'story', sessionId: owner ?? undefined })
      : this.enterWorkspaceRoute({ kind: 'story', sessionId: owner ?? undefined }))) return;
    workspace.returnContext=this.panelState.workspaceNavigation?.returnTo??workspace.returnContext;
    this.panelState.workspace = workspace;
    this.panelState.leftTab = 'area';
    this.panelState.centerTab = 'chat';
    this.panelState.rightTab = 'spot';
    this.panelState.storyNavPath = workspace.navPath.slice();
    this.panelState.conversationVariantId = owner;
    this.panelState.storyGate = null;
    this.sealNavigation();
    return workspace;
  }

  /** 进入独立 Operation Surface；只保存稳定 Run ID 和返回位置，不复制 Runtime View。 */
  openOperationWorkspace(run: string | (() => string)): OperationWorkspaceState | undefined {
    this.supersedePendingNavigation();
    // The lazy command supplies an ID only after departure was allowed.
    if (!this.permitWorkspaceRoute({kind:'operation',runId:typeof run==='string'?run:''})) return;
    const runId=typeof run==='string'?run:run();
    const current = this.panelState.workspace?.type === 'operation' ? this.panelState.workspace : undefined;
    const workspace: OperationWorkspaceState = {
      type: 'operation',
      runId,
      returnContext: current?.returnContext ?? this.createWorkspaceReturnContext(),
    };
    this.applyWorkspaceRoute({ kind: 'operation', runId }, !!current);
    if(this.pendingNavigation)this.pendingNavigation.target={kind:'operation',runId};
    workspace.returnContext=this.panelState.workspaceNavigation?.returnTo??workspace.returnContext;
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
  openCharacterWorkspace(variantId: string): boolean {
    this.supersedePendingNavigation();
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
    if (!(current?.type === 'character' ? this.replaceWorkspaceRoute({ kind: 'character', variantId })
      : this.enterWorkspaceRoute({ kind: 'character', variantId }))) return false;
    this.panelState.workspace = {
      type: 'character',
      variantId,
      conversationVariantId: variantId,
      returnContext:this.panelState.workspaceNavigation?.returnTo??returnContext,
    };
    this.panelState.selectedVariantId = variantId;
    this.panelState.conversationVariantId = variantId;
    return true;
  }

  openSpotShopModal(spotId: string): void {
    openSpotShopModalImpl({
      game:this.game,commands:{pushEphemeralTheme:layer=>this.commands.pushEphemeralTheme(layer),popEphemeralTheme:id=>this.commands.popEphemeralTheme(id)},undoOnFailure:undo=>this.undoOnNavigationFailure(undo),gamePageRenderer:this.gamePageRenderer,
      isShopActive:()=>this.panelState.workspace?.type==='shop',disposeShopWorkspace:()=>this.disposeShopWorkspace(),
      workspaceLocation:()=>this.workspaceLocation(),enterWorkspaceRoute:route=>this.enterWorkspaceRoute(route),
      installWorkspace:workspace=>{workspace.returnContext=this.panelState.workspaceNavigation?.returnTo??workspace.returnContext;this.panelState.workspace=workspace;},
      refreshTheme:()=>this.refreshTheme(),render:()=>this.render(),
    }, spotId);
  }

  /** The controller owns portal creation, styles and shared load cancellation. */
  topbarActionHost():TopbarActionPort {
    return {
      root:this.root,
      requestEditor:(surface,trigger)=>{
        const token=this.getCurrentSurfaceToken();
        withSurfaceStyles(this,surface,trigger,()=>surface==='story'?this.editor.openStoryEditor():this.editor.openWorldBrowser(),()=>this.isSurfaceCurrent(token,false));
      },
      bindDatapack:scope=>bindDatapackActions(this.datapackBindingPorts(),scope),
      bindRuntimeEditor:scope=>bindRuntimeDatapackEditorActions(this,scope),
      syncRuntimeEditor:()=>syncRuntimeEditorCreateActions(this),
      navigate:service=>navigateFromTopbar({
        openNextSystemService:value=>this.openNextSystemService(value),
        returnFromNextSystemService:()=>this.returnFromNextSystemService(),hasWorkspace:()=>Boolean(this.panelState.workspace),
        disposeWorkspace:()=>this.disposeWorkspace(),navigateToService:value=>this.navigateToService(value),
        setRightTab:value=>{this.panelState.rightTab=value;},render:()=>this.render(),nextSystemReturnService:()=>this.nextSystemReturnService(),
        currentService:()=>this.panelState.service,hasUnappliedDatapackDraft:()=>Boolean(this.panelState.datapackWorkspace&&hasDatapackWorkspaceChanges(this.panelState.datapackWorkspace,this.host.packs.getPackConfiguration?.())),
        resetDatapackDraft:()=>this.resetDatapackDraft(),modal:{open:opts=>this.modal.open(opts),close:()=>this.modal.close()},
      },service),
      openWorldLines:()=>{
        if(!this.game.state.activeInit||!this.editor.storyEditor.beforeLeave())return;
        if(this.panelState.workspace&&this.gamePageRenderer!=='next')this.disposeWorkspace();
        if(this.gamePagePreference==='next'){
          this.selectorPage.restoreInitSelection(this.game.state.activeInit);
          if(!this.projectNextNavigation(()=>this.renderInitSelect()))this.renderInitSelect();
        }else this.renderInitOverview(this.game.state.activeInit);
      },
      requestCollection:trigger=>withSurfaceStyles(this,'collection',trigger,()=>openCollectionModal(this.modal,this.game,this.gamePagePortalDecorator())),
      toggleThemeFloat:open=>{
        this.themeFloatOpen=open??!this.themeFloatOpen;restoreThemeFloatImpl(this.themeProjectionHost());
        if(this.mountedSelector)this.selectorPage.refreshTopbarPresentation();
        else refreshPresentationHostElements(this.themeProjectionHost(),['header.button']);
      },
      moveThemeFloat:position=>{this.themeFloatPos=position;},modal:{open:opts=>this.modal.open(opts)},
      resetSavedGame:()=>{void handleResetSavedGame(this.saveActionPorts());},
    };
  }

  themeActionHost():ThemeActionHost {
    return {
      root:this.root,
      commands:{
        activateTheme:group=>this.commands.activateTheme(group),
        activateCustomTheme:id=>this.commands.activateCustomTheme(id),
        setEntityThemeSlot:(key,slot)=>this.commands.setEntityThemeSlot(key,slot),
      },
      toast:{show:(text,level)=>this.toast.show(text,level)},
      openLab:()=>this.openThemeLab(),
      requestUserTheme:trigger=>withSurfaceStyles(this,'theme',trigger,()=>this.openUserThemeEditor()),
      applyEditorTheme:intent=>this.activeEditorTheme()?.applyEditorTheme(intent),
      refreshTheme:()=>this.refreshTheme(),
      clearServiceTheme:()=>{this.serviceThemeOverride=undefined;},
      scheduleRender:()=>this.scheduleRender(),
    };
  }

  openUserThemeEditor():void {
    const owner=this;
    openUserThemeEditorImpl({
      root:this.root,
      modal:{open:options=>this.modal.open(options),close:()=>this.modal.close(),owns:node=>this.modal.owns(node),
        include:(panel,surface)=>this.modal.include(panel,surface),isTop:(panel,event)=>this.modal.isTop(panel,event)},
      commands:{applyUserTheme:(id,draft)=>this.commands.applyUserTheme(id,draft),beginUserThemeEdit:palette=>this.commands.beginUserThemeEdit(palette),
        discardUserThemeEdit:id=>this.commands.discardUserThemeEdit(id),setUserThemePreview:draft=>this.commands.setUserThemePreview(draft)},
      toast:{show:(text,level)=>this.toast.show(text,level)},activeEditorTheme:()=>this.activeEditorTheme(),
      context:()=>this.nextTheme?createThemedUIContext(this.themeProjectionHost()):createUIContext(this.game),
      themedContext:()=>createThemedUIContext(this.themeProjectionHost()),nextPageContext:()=>this.createNextGamePageContext(),
      get nextTheme(){return owner.nextTheme;},get gamePageRenderer(){return owner.gamePageRenderer;},
      get themeFloatOpen(){return owner.themeFloatOpen;},retainThemeFloat:()=>{this.themeFloatOpen=true;},
      legacyTheme:()=>uiTheme(this.themeProjectionHost()),selectorBaseTheme:()=>this.game.colorSystem.selectorBaseTheme(),
      clearServiceTheme:()=>{this.serviceThemeOverride=undefined;},capability:()=>this.game.userThemeService.capability(),
      pics:this.game.pics,refreshHosts:ids=>refreshPresentationHostElements(this.themeProjectionHost(),ids),
      refreshTheme:()=>this.refreshTheme(),render:()=>this.render(),
    });
  }

  /** Player preference, actually mounted page and independent editor experiment. */
  gamePagePreference:GamePagePreference=readGamePagePreference();
  private readonly pageHost=new NextPageHost({
    beforeDetach:(scope,mode)=>{
      const root=scope.root;
      if(!root)return;
      if(scope.scene){
        if(mode!=='failed'){
          this.scroll.captureChat(root);
        }
        this.scroll.releaseChat(root);
      }
    },
    closePortal:scope=>this.pagePortals.close(scope),
    retirePreview:()=>this.themeTool.retireGamePagePreview(),
  });
  private editorNextPreference=false;
  private screenMotion?:NextPlayMotion;
  private nextScreenOrigin?:{x:number;y:number;source:HTMLElement};
  private nextGachaReturn?:NextReturnSource;
  private readonly nextServiceTrail=new NextServiceTrail<NextReturnSource>();
  get mountedSelector(){return this.pageHost.selector;}
  get gamePageRenderer(){return this.pageHost.renderer;}
  get preferredNextTheme():boolean{return this.activeEditorTheme()?this.editorNextPreference:this.gamePagePreference==='next';}
  isNextPageMounted(...keys:readonly import('../workspace/game-page-contracts').GamePageKey[]):boolean{
    const {page,scope}=this.pageHost;
    return page?.renderer==='next'&&!!scope?.root&&this.root.contains(scope.root)&&keys.includes(gamePageKey(page.route));
  }
  isNextPlayPageMounted():boolean{
    const {page,scope}=this.pageHost;
    return !!page&&isNextPlayPage(page)&&!!scope?.root&&this.root.contains(scope.root);
  }
  private resolveGamePage(preference=this.gamePagePreference):GamePageResolution{
    const route=resolveAppRoute(this.panelState);
    if(!this.started&&route.kind==='game')return {renderer:'legacy',preference,route};
    return selectGamePage(preference,route,gamePageRenderers,this.panelState);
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
    const resume=this.pageHost.resume;
    if(resume&&(route.kind==='game'||route.kind==='area')){
      if(resume.scene.owner!==this.nextGameOwner())this.pageHost.discardResume();
      else if(resume.scene.areaId===areaId&&route.kind==='area'&&!state.nextAreaSpotId&&resume.scene.mode==='area')state.nextAreaSpotId=resume.scene.focusId||undefined;
    }
    if(route.kind==='contacts'&&state.workspace?.type==='contacts'&&!state.storyReplay?.replayId){
      const ctx=createUIContext(this.game),w=state.workspace;
      if(w.selectedVariantId&&!nextContactValid(ctx,w.selectedVariantId))w.selectedVariantId=state.selectedVariantId=null;
      if(w.conversationVariantId&&!nextContactValid(ctx,w.conversationVariantId)){w.conversationVariantId=state.conversationVariantId=null;this.afterNavigationMount(()=>{if(this.panelState.workspace===w&&w.conversationVariantId===null)this.commands.activateStorySpace(null);});}
    }
    const spotId=state.nextAreaSpotId;
    if(spotId){
      const spot=this.game.world.spots.get(spotId);
      if(route.kind!=='area'||route.areaId!==areaId||!spot||spot.areaId!==areaId
        ||getSpotReveal(createUIContext(this.game),spot).stage==='invisible')state.nextAreaSpotId=undefined;
    }
  }
  private sameMountedNextPage(page:GamePageResolution):boolean {
    if(page.renderer!=='next')return false;
    return this.pageHost.matches(page,this.nextGameOwner(),this.root);
  }
  private nextGameOwner():string{
    const {progressId,worldProgressId,activeInit}=this.game.state;
    return nextPlayOwnerKey({progressId,worldProgressId,activeInit,generation:this.game.getWorldGeneration(),revision:this.host.packs.getRunningPackRevision?.()});
  }
  private nextScopeFor(page:GamePageResolution):NextGamePageScope|undefined{
    if(page.renderer!=='next')return;
    return this.pageHost.forPage(page,this.nextGameOwner(),this.root);
  }
  createNextGamePageContext(selector?:UIContext['selectorThemePolicy'],flow?:UIContext['mapFlow'],view?:Parameters<typeof createUIContext>[5],scope=this.pageHost.scope):UIContext{
    if(!scope&&this.mountedSelector?.renderer==='next')return this.selectorPage.currentNextContext();
    const route=resolveAppRoute(this.panelState);
    const displaysStory=route.kind==='game'||route.kind==='area'||route.kind==='contacts'||route.kind==='story';
    const session=displaysStory&&this.panelState.storyReplay?currentStoryPresentation(this.game,this.panelState):undefined;
    const scene=session?.context?.type==='area'&&!this.panelState.storyReplay?.completed?this.game.registry.areas.get(session.context.areaId):undefined;
    const display=scene?{currentAreaId:scene.id,activeInit:scene.initId}:undefined;
    return createNextUIContext(this.game,withRecipePalette(this.themeSession.raw(undefined,true),scope?.palette),selector,flow,view??display,scope?.recipe,scope?.cache);
  }
  /** Stable callbacks; retained facts refresh never allocates a new host or port table. */
  private readonly retainedPagePorts:PageProjectionPorts={
      state:this.panelState,
      resolvePage:()=>this.resolveGamePage(),
      matches:page=>this.sameMountedNextPage(page),
      screenPending:()=>!!this.screenMotion?.pending,
      modalOpen:()=>this.modal.isOpen(),
      alive:()=>!this.destroyed,
      sceneFor:(page,owner)=>this.sceneForPage(page,owner),
      scheduleRender:()=>this.scheduleRender(),
      syncStory:()=>this.chatSurfaceCoordinator.sync(),
      refreshChat:()=>{this.refreshChatPanel();},
      captureChat:root=>this.scroll.captureChat(root),
      releaseChat:root=>this.scroll.releaseChat(root),
      restoreChat:root=>this.scroll.restoreChat(root,{centerTab:this.panelState.centerTab,conversationVariantId:this.panelState.conversationVariantId,activeStreamLength:this.activeStream().length}),
      observeChat:root=>this.scroll.observeChatStream(root),
      closePortal:scope=>this.pagePortals.close(scope),
      retirePreview:()=>this.themeTool.retireGamePagePreview(),
      context:()=>this.createNextGamePageContext(),
      preparePageState:(page,reason)=>this.preparePageState(page,reason),
      beforeRemove:node=>this.popovers.dismissBeforeRootMutation(node),
      bindRegion:node=>this.bindColumnActions(node),
      reconcilePortal:scope=>this.pagePortals.reconcile(scope),
      publishTheme:(context,root)=>this.publishMountedNextTheme(context,root),
      recordMount:()=>{this.rememberMountedPageNavigation();this.reflectGamePageMode();},
      syncSurface:()=>{
        this.surfaceRuntime.sync(this.panelState);
        if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
      },
      retainAnchors:()=>this.popovers.retainIfAnchored(),
    };
  refreshMountedNextGamePage(ctx?:UIContext,parts?:readonly NextPagePart[],factsOnly=false,targetVariantId?:string,reason?:NextPageRefresh['reason']):boolean {
    this.reconcileNextAreaNavigation();
    return refreshMountedPage(this.pageHost,this.retainedPagePorts,ctx,parts,factsOnly,targetVariantId,reason);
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
  private readonly pagePortals=new NextPagePortals({
    owns:target=>this.modal.owns(target),close:()=>this.modal.close(),
    presentationOpener:target=>this.modal.presentationOpener(target),
  },id=>{
    const spot=this.game.world.spots.get(id);
    return !!spot&&spot.areaId===this.game.getView().currentAreaId&&getSpotReveal(createUIContext(this.game),spot).stage!=='invisible';
  });
  /** No mutation until detached markup including its paint was prepared. */
  commitSelectorMount(plan:SelectorMountPlan,root:HTMLElement,bind:()=>void):void{
    this.nextTheme=false;
    const identity=this.selectorPage.beginMount(plan,root);
    this.pageHost.mountSelector(identity,root,()=>this.selectorPage.releaseMounted(),bind);
    this.rememberMountedPageNavigation();
    this.reflectGamePageMode();
  }
  preparePageMount(renderer:GamePagePreference,editorNext=false,nextScope?:NextGamePageScope):void{
    this.pageHost.prepareWorkspaceMount(this.root,renderer,nextScope,{
      handoffEditorTheme:()=>{if(this.nextTheme&&!editorNext){this.themeSession.stop();this.nextTheme=false;}},
      closeModal:()=>this.modal.close(),
      clearLegacyPaint:doc=>{
        clearInjectedThemeVars(doc.documentElement.style);
        doc.documentElement.removeAttribute('data-theme-next');
        doc.getElementById('ui-background-layer')?.remove();
      },
    });
  }
  private commitGamePageMount(page:GamePageResolution,editorNext=false,nextScope?:NextGamePageScope,nextRoot?:HTMLElement):void{
    this.nextTheme=editorNext;
    this.pageHost.commitWorkspaceMount(page,nextScope,nextRoot,{
      currentOwner:()=>this.nextGameOwner(),
      useChatOwner:owner=>this.scroll.useChatOwner(owner),
      sceneFor:(page,owner)=>this.sceneForPage(page,owner),
      paintPortal:(scope,ctx)=>this.pagePortals.paint(scope,ctx),
      modalOpen:()=>this.modal.isOpen(),
      alive:()=>!this.destroyed,
      currentPage:()=>this.sameMountedNextPage(this.resolveGamePage()),
      bindPage:(scope,root,page,own)=>{
        if(page.implementation.bind)own(page.implementation.bind(root,this.createNextPageBindings(scope),own));
      },
    });
    this.reflectGamePageMode();
  }
  private sceneForPage(page:GamePageResolution,owner:string):NextPlayScene{
    return nextPlayScene(owner,this.game.getView().currentAreaId,page.route,this.panelState,currentStoryPresentation(this.game,this.panelState));
  }
  private rememberMountedPageNavigation():void{
    try{this.navigationCommit.verify(this.nextGameOwner(),this.pageHost.page?.route,this.mountedSelector);}
    catch(error){throw new NextGamePagePreparationError(error);}
    this.nextServiceTrail.commit(this.nextGameOwner(),this.mountedSelector?{kind:'selector'}:{kind:'workspace',route:this.pageHost.page?.route??this.currentWorkspaceRoute()});
    this.pageHost.rememberNavigation(this.panelState);
    this.commitNavigation();
  }
  private failNextPagePreparation(error:unknown):never{
    return this.pageHost.failPreparation(error,this.panelState,()=>{this.nextServiceTrail.abort();return this.cancelNavigation();},()=>{
      this.surfaceRuntime.sync(this.panelState);if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
    });
  }
  applyMountedNextPageTheme(context?:UIContext):void{
    if(this.mountedSelector?.renderer==='next'){this.selectorPage.repaintTheme();return;}
    applyMountedPageAppearance({
      scope:this.pageHost.scope,root:this.root,next:this.gamePageRenderer==='next',screenPending:Boolean(this.screenMotion?.pending),
      context:()=>this.createNextGamePageContext(),model:ctx=>this.pageHost.page?.renderer==='next'?this.pageHost.page.implementation.visualModel?.(ctx,this.panelState):undefined,
      paintPortal:(scope,ctx)=>this.pagePortals.paint(scope,ctx),publish:(ctx,root)=>this.publishMountedNextTheme(ctx,root),
    },context);
  }
  private publishMountedNextTheme(ctx:UIContext,page:HTMLElement):void{
    this.themeSource='Next · '+(page.querySelector('h1')?.textContent??'游戏页面');
    this.themeTool.publish(true,this.themeSource,css(ctx.next!.root.roles.primary.value),this.themeSession.raw(undefined,true),[],true);
  }
  gamePagePortalDecorator(owner?:{kind:'spot';id:string;opener?:HTMLElement}):((panel:HTMLElement)=>void)|undefined{
    const scope=this.pageHost.scope,page=this.pageHost.page;
    if(!scope||page?.renderer!=='next')return;
    return this.pagePortals.decorator(scope,owner,{
      isCurrent:root=>this.pageHost.isCurrent(scope,root)&&this.root.contains(root),
      context:()=>this.createNextGamePageContext(),pageKey:()=>gamePageKey(this.pageHost.page?.route??page.route),
    });
  }
  themeProjectionHost():ThemeProjectionHost {
    const owner=this;
    return {
      root:this.root,game:this.game,
      commands:{activateStoryPresentation:channel=>this.commands.activateStoryPresentation(channel),
        syncSelectedTheme:(state,available,variant)=>this.commands.syncSelectedTheme(state,available,variant)},
      get panelState(){const {storyReplay,conversationVariantId,workspace}=owner.panelState;return {storyReplay,conversationVariantId,workspace};},
      get nextTheme(){return owner.nextTheme;},get gamePageRenderer(){return owner.gamePageRenderer;},
      get preferredNextTheme(){return owner.preferredNextTheme;},
      get themeFloatOpen(){return owner.themeFloatOpen;},get themeFloatPos(){return owner.themeFloatPos;},
      get serviceThemeOverride(){return owner.serviceThemeOverride;},
      activeEditorTheme:()=>this.activeEditorTheme(),
      applyMountedNextPageTheme:()=>this.applyMountedNextPageTheme(),
      createNextGamePageContext:(...args)=>this.createNextGamePageContext(...args),
      themeSession:{refresh:()=>this.themeSession.refresh(),context:(selector,...args)=>this.themeSession.context(selector,...args),readScene:()=>this.themeSession.readScene()},
      themeTool:{publish:(...args)=>this.themeTool.publish(...args)},
      setThemeSource:value=>{this.themeSource=value;},
      previewProjection:()=>this.editor.storyEditor.state.preview?.projection??null,
    };
  }
  openThemeLab():void{
    this.themeTool.open({
      sceneWorld:()=>this.game.world,
      selectSceneTheme:(display,selection)=>this.game.colorSystem.selectThemeInput(display,selection),
      requestThemePipeline:next=>this.requestThemePipeline(next),
      requestThemeRecipe:(recipe,palette)=>this.requestThemeRecipe(recipe,palette),
    });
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
    const selector=!!this.mountedSelector;
    const page=this.resolveGamePage(preference);
    try{
      if(selector){if(this.selectorPage.currentKind==='global-enh')this.renderGlobalEnhancementSelect();else this.renderInitSelect();}
      else if(page.renderer==='legacy'&&this.gamePageRenderer==='legacy'){
        this.reflectGamePageMode();
        publishLegacyTheme(this.themeProjectionHost(),selector?this.selectorPage.currentTheme()??uiTheme(this.themeProjectionHost()):uiTheme(this.themeProjectionHost()));
      }else this.renderApp();
    }catch(error){this.gamePagePreference=previous;this.reflectGamePageMode();throw error;}
    if(!rememberGamePagePreference(preference))this.toast.show('当前界面已切换，但浏览器未能记住此偏好。','info');
  }
  requestThemeRecipe(recipe?: Recipe, palette?:readonly Slot[]):void {
    if(this.destroyed){if(recipe)throw Error('当前页面已关闭');return;}
    if(this.mountedSelector?.renderer==='next'){this.selectorPage.requestThemeRecipe(recipe,palette);return;}
    if(this.pageHost.scope&&this.gamePageRenderer==='next'){
      const scope=this.pageHost.scope, previous=[scope.recipe,scope.palette] as const;
      scope.recipe=recipe;scope.palette=palette;
      try{this.applyMountedNextPageTheme();}catch(error){[scope.recipe,scope.palette]=previous;throw error;}
      return;
    }
    if(!this.nextTheme){if(recipe)throw Error('当前页面不使用 Next 配色');return;}
    this.themeSession.setRecipe(recipe,palette);
  }
  /** Compatibility scanner is reserved for the independent editor lab. */
  nextTheme = false;
  private nextThemeHost():NextThemeSessionHost {
    const owner=this;
    return {
      get root(){return owner.root;},get game(){return owner.game;},
      currentScene:includeReplay=>({
        owner:this.panelState.conversationVariantId??null,
        contactVariantId:this.panelState.workspace?.type==='contacts'?this.panelState.workspace.conversationVariantId:undefined,
        replay:includeReplay&&isReplayPresentationActive(this.panelState)?currentStoryPresentation(this.game,this.panelState):undefined,
      }),
      editorInput:()=>{
        const editor=this.activeEditorTheme();
        return editor?{revision:editor.revision,override:{sourceKind:'editor',sourceId:'editor:'+editor.selection,
          theme:editor.rawTheme(),group:editor.rawPreviewGroup(),...editor.rawOptions()}}:undefined;
      },
      selector:()=>({kind:this.selectorPage.currentKind,id:this.selectorPage.previewedInitId??this.selectorPage.selectedNode?.entityId??undefined,
        resumed:!this.selectorPage.previewedInitId&&Boolean(this.game.state.activeInit),sceneOnly:!!this.selectorPage.previewedInitId}),
      isSelectorMounted:()=>Boolean(this.mountedSelector),
      hasEditorTheme:()=>Boolean(this.activeEditorTheme()),nextActive:()=>this.nextTheme,
      contentRevision:()=>this.host.packs.getRunningPackRevision?.(),
      previewInput:()=>this.editor.storyEditor.state.preview?.projection?.themeInput,
      syncEditorControls:()=>syncEditorThemeControls(this.root,this.activeEditorTheme()?.controlSelection),
      modal:{owns:target=>this.modal.owns(target),presentationOpener:target=>this.modal.presentationOpener(target),
        closeIfOriginLost:()=>this.modal.closeIfOriginLost()},
      tool:{panel:()=>this.themeTool.panel,checkpoint:()=>this.themeTool.checkpoint(),
        publish:(next,source,primary,input,diagnostics)=>this.themeTool.publish(next,source,primary,input,diagnostics)},
      getSource:()=>this.themeSource,setSource:source=>{this.themeSource=source;},
      reportError:message=>this.toast.show(message,'error'),
    };
  }
  readonly themeSession = new NextThemeSession(this.nextThemeHost());
  themeSource = '';
  refreshTheme(): void { this.applyTheme(); }
}
