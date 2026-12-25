import { FieldTripInteraction } from './field-trip-interaction';
import { createUIContext, UIContext } from "../runtime/context";

import type { OperationWorkspaceState } from "../workspace/workspace-state";
import { bindOperationActions, disposeOperationActions } from "./operation-actions";
import type { GameplayBActionHost, OperationFocusTarget } from "./gameplay-b-action-port";
import { MapRelationInteraction, MapLocationSelectionIntent } from "../workspace/map-relation-interaction";
import { mapLocationObjectKey } from "../cards/card-host";
import type { OperationView } from "../../arona-clicker/contracts/operation/operation-view";
import { getSpotReveal } from "../components/tooltip/tooltip";
import { renderOperationWorkspace } from "../components/operation/operation-workspace";
import { renderMapWorkspace } from "../components/map/map-workspace";
import { renderMapEntryWorkspace } from "../components/map/map-entry-workspace";
import { patchMapDOM } from "../workspace/map-dom-updates";
import { FlowScroll } from "../flow/flow-scroll";
import { MapFlowModel, MapFlowTextPort } from "../flow/map-flow-model";
import type { FlowEntry } from "../flow/flow-entry";
import type { MapRunWorkspaceView } from "../../arona-clicker/contracts/runtime/runtime";
import { currentWorkspaceRoute, returnFromMapEntry, returnFromRoute } from "../workspace/workspace-navigation";
import { UIUpdateExecutor, regionReceipt } from "../update/ui-update-executor";
import { updateMapEntry, updateMapRegion } from "../update/map-region-updates";
import { createWorkspaceNavigation } from "../workspace/workspace-router";

import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { SurfaceStyleLoader } from '../utilities/surface-styles';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { WorkspaceReturnContext } from '../workspace/workspace-state';
import type { GameplayBCommands } from './gameplay-b-action-port';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { MapEntrySourceBinding,PanelState } from '../workspace/panel-state';
import type { ModalManager } from '../interaction/modal';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';
import type { UISurfaceToken } from '../update/ui-surface';
interface GameplayBPagePort {
  root:HTMLElement;state():PanelState;read():RuntimeUiReadModel;
  commands:GameplayBCommands&Pick<GameCommands,'moveMap'|'setMapPreparedCardTarget'|'startFieldTrip'|'aimFieldTrip'|'swapFieldTrip'|'advanceFieldTrip'|'abandonFieldTrip'>;
  loadSurfaceStyles?:SurfaceStyleLoader;modal:ModalManager;popovers:PopoverManager;toast:ToastService;
  context(flow?:UIContext['mapFlow']):UIContext;
  render():void;applyTheme(sync:boolean):void;
  requestUIUpdate(request:UIUpdateRequest):void;flushUIUpdates():void;
  getCurrentSurfaceToken():UISurfaceToken;isSurfaceCurrent(token:UISurfaceToken):boolean;
  stageNavigation():void;afterNavigationMount(action:()=>void):void;supersedePendingNavigation():void;
  enterWorkspaceRoute(route:WorkspaceRoute):boolean;replaceWorkspaceRoute(route:WorkspaceRoute):boolean;
  permitWorkspaceRoute(route:WorkspaceRoute):boolean;applyWorkspaceRoute(route:WorkspaceRoute,replace:boolean):void;
  currentWorkspaceRoute():WorkspaceRoute;setWorkspaceRouteMirror(route:WorkspaceRoute):void;setNavigationTarget(route:WorkspaceRoute):void;
  disposeWorkspace():void;createWorkspaceReturnContext():WorkspaceReturnContext;
}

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

/** The mounted map and Operation UI own ephemeral flow, gestures, focus and region updates. Domain run authority remains in the game. */
export class GameplayBPageOwner {
private pendingOperationRefresh: {
    view: OperationView | null;
    focus: OperationFocusTarget | null;
    notice: string | null;
  } | null = null;

private pendingMapRefreshRunId: string | null = null;

private operationFocusAfterRender: 'commit' | { eventId: string | null } | null = null;

private mapFlow: { readonly runId: string; readonly model: MapFlowModel } | null = null;

private readonly mapFeedScroll = new FlowScroll();

private readonly mapRelations: MapRelationInteraction;
private readonly trip: FieldTripInteraction;

requestOperationWorkspaceRefresh(
    view: OperationView | null,
    focus: OperationFocusTarget | null,
    notice: string | null = null,
  ): void {
    const workspace = this.port.state().workspace;
    if (workspace?.type !== 'operation' || (view && view.runId !== workspace.runId)) return;
    this.pendingOperationRefresh = { view, focus, notice };
    this.port.requestUIUpdate({
      type: 'region',
      destination: { kind: 'host' },
      hostId: OPERATION_WORKSPACE_REGION_HOST_ID,
      reason: 'operation-command',
    });
    this.port.flushUIUpdates();
  }

toggleMapOverview(runId: string): boolean {
    const route = this.port.state().workspaceNavigation?.current;
    if (this.port.state().workspace || this.port.state().service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return false;
    const view = this.port.read().mapRun.getWorkspaceView(runId);
    if (!view || view.kind !== 'active') return false;
    const context = this.port.context();
    const flow = this.ensureMapFlow(runId, context);
    flow.sync(view);
    flow.toggleMapOverview(view);
    this.requestMapWorkspaceRefresh(runId, true);
    return true;
  }

commitMapLocationFromFlow(intent: MapLocationSelectionIntent): { readonly moved: true } | { readonly moved: false; readonly message: string } {
    const { ref, objectKey, fromNodeId, baseStep } = intent;
    const reject = (message: string) => {
      this.requestMapWorkspaceRefresh(ref.runId);
      return { moved: false as const, message };
    };
    const route = this.port.state().workspaceNavigation?.current;
    if (this.port.state().workspace || this.port.state().service !== 'game'
      || route?.kind !== 'map' || route.runId !== ref.runId) {
      return { moved: false, message: '地图位置已变化，请重新打开当前路线。' };
    }
    const view = this.port.read().mapRun.getWorkspaceView(ref.runId);
    if (!view || view.kind !== 'active' || view.run.currentNodeId !== fromNodeId
      || baseStep !== view.run.step || ref.runId !== view.run.runId || ref.mapId !== view.map.id
      || ref.kind !== 'mapNode' || objectKey !== mapLocationObjectKey(ref)) {
      return reject('来源地点或地图状态已变化，请根据当前候选重新选择。');
    }
    if (view.run.status !== 'inProgress' || view.run.activeEncounter !== null
      || view.run.activeActivity !== null || view.activities.some(activity => !activity.completed)) {
      return reject('当前遭遇或地点活动尚未结束，暂时不能移动。');
    }
    const edge = view.map.edges.find(candidate => candidate.fromNodeId === fromNodeId && candidate.toNodeId === ref.nodeId);
    const from = view.map.nodes.find(node => node.id === fromNodeId);
    const to = view.map.nodes.find(node => node.id === ref.nodeId);
    if (!edge || !from || !to) return reject('该地点已不在当前可达路线中，请重新选择。');
    if (edge.condition && !edge.condition.satisfied) return reject('当前路线条件未满足，该地点无法到达。');

    const context = this.port.context();
    const flow = this.ensureMapFlow(ref.runId, context);
    flow.sync(view);
    try {
      const moved = this.port.commands.moveMap(ref.runId,ref.nodeId,baseStep);
      if (moved.currentNodeId !== ref.nodeId) return reject('地点移动未完成，请检查当前路线状态。');
    } catch {
      return reject('路线条件或地点状态已变化，移动未执行。请检查当前候选。');
    }
    flow.recordMovement(from, to);
    this.requestMapWorkspaceRefresh(ref.runId);
    return { moved: true };
  }

requestMapWorkspaceRefresh(runId: string, forceWorkspace = false): void {
    if(this.trip.refresh())return;
    const route = this.port.state().workspaceNavigation?.current;
    if (route?.kind === 'map-entry') {
      this.requestMapEntryWorkspaceRefresh('map-run-change');
      return;
    }
    if (this.port.state().workspace || this.port.state().service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return;
    const current = [...this.port.root.querySelectorAll<HTMLElement>('[data-map-workspace-region]')]
      .find(region => region.dataset.mapRunId === runId);
    const view = this.port.read().mapRun.getWorkspaceView(runId);
    const currentNodeId = current?.querySelector<HTMLElement>('[data-map-current-node]')?.dataset.mapCurrentNode;
    const refreshEncounterOnly = !forceWorkspace && view?.kind === 'active'
      && view.run.runId === runId
      && view.currentEncounter !== null
      && currentNodeId === view.currentEncounter.nodeId;
    this.pendingMapRefreshRunId = runId;
    this.port.requestUIUpdate({
      type: 'region',
      destination: { kind: 'host' },
      hostId: refreshEncounterOnly ? MAP_ENCOUNTER_REGION_HOST_ID : MAP_WORKSPACE_REGION_HOST_ID,
      reason: 'map-command',
    });
    this.port.flushUIUpdates();
  }

requestMapEntryWorkspaceRefresh(reason: string): void {
    if(this.trip.refresh())return;
    const route = this.port.state().workspaceNavigation?.current;
    if (this.port.state().workspace || this.port.state().service !== 'game' || route?.kind !== 'map-entry') return;
    this.port.requestUIUpdate({ type: 'region', destination: { kind: 'host' }, hostId: MAP_ENTRY_WORKSPACE_REGION_HOST_ID, reason });
    this.port.flushUIUpdates();
  }

isMapEntrySourceAvailable(mapId: string): boolean {
    const source = this.port.state().mapEntrySource;
    if (!source || source.mapId !== mapId) return false;
    const spot = this.port.read().world.spots.get(source.spotId);
    if (!spot || spot.areaId !== this.port.read().getView().currentAreaId) return false;
    const context = this.port.context();
    if (!getSpotReveal(context, spot).utilityKnown) return false;
    const functionality = this.port.read().spotFunctionalitySystem.functionalitiesOf(spot, this.port.read().state)
      .find(fn => fn.id === source.functionalityId && fn.kind === 'mapEntry' && fn.mapId === mapId);
    return Boolean(functionality
      && (!functionality.condition || this.port.read().conditionSystem.evaluateGroup(functionality.condition, this.port.read().state)));
  }

private refreshOperationWorkspaceRegion(): boolean {
    const pending = this.pendingOperationRefresh;
    const workspace = this.port.state().workspace;
    if (!pending || workspace?.type !== 'operation' || (pending.view && pending.view.runId !== workspace.runId)) return false;
    const current = this.port.root.querySelector<HTMLElement>('[data-workspace-frame="operation"]');
    if (!current) return false;

    const context = this.port.context();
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
    this.port.popovers.dismissBeforeRootMutation(current);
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
    this.port.applyTheme(false);
    return true;
  }

private refreshMapEntryWorkspaceRegion(mapId: string): boolean {
    const route = this.port.state().workspaceNavigation?.current;
    if (this.port.state().workspace || this.port.state().service !== 'game'
      || route?.kind !== 'map-entry' || route.mapId !== mapId) return false;
    const current = [...this.port.root.querySelectorAll<HTMLElement>('[data-map-entry-workspace]')]
      .find(region => region.dataset.mapId === mapId);
    if (!current) return false;
    const context = this.port.context();
    const view = this.port.read().mapRun.getEntryView(mapId);
    const template = document.createElement('template');
    template.innerHTML = renderMapEntryWorkspace(context, mapId, view, this.port.state()).trim();
    const next = template.content.querySelector<HTMLElement>('[data-map-entry-workspace]');
    if (!next || next.dataset.mapId !== mapId) return false;

    const scrollPositions = [...current.querySelectorAll<HTMLElement>('[data-scroll-owner="content-region"]')]
      .map(element => ({ element, top: element.scrollTop, left: element.scrollLeft }));
    const active = document.activeElement;
    const focusWasInside = active instanceof HTMLElement && current.contains(active);
    const focusKey = focusWasInside ? active.dataset.mapFocusKey : undefined;

    patchMapDOM(current, next, range => this.port.popovers.dismissBeforeRootMutation(range));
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
    this.port.popovers.retainIfAnchored();
    this.port.applyTheme(false);
    return true;
  }

private refreshMapWorkspaceRegion(): boolean {
    const runId = this.pendingMapRefreshRunId;
    const route = this.port.state().workspaceNavigation?.current;
    if (!runId || this.port.state().workspace || this.port.state().service !== 'game'
      || route?.kind !== 'map' || route.runId !== runId) return false;
    const current = [...this.port.root.querySelectorAll<HTMLElement>('[data-map-workspace-region]')]
      .find(region => region.dataset.mapRunId === runId);
    if (!current) return false;

    // One detached snapshot supplies all consumers across the three columns.
    const context = this.port.context({
      entriesFor: (targetRunId, targetView, ctx) => this.syncMapFlow(targetRunId, targetView, ctx),
    });
    const view = this.port.read().mapRun.getWorkspaceView(runId);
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

    patchMapDOM(current, next, range => this.port.popovers.dismissBeforeRootMutation(range));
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
    this.port.popovers.retainIfAnchored();
    this.port.applyTheme(false);
    this.mapRelations.reconcile();
    return true;
  }

private refreshMapEncounterRegion(): string | null {
    return this.refreshMapWorkspaceRegion() ? null : 'workspace-region-missing';
  }

private ensureMapFlow(runId: string, port: MapFlowTextPort): MapFlowModel {
    if (this.mapFlow?.runId !== runId) {
      this.mapFlow?.model.dispose();
      this.mapFlow = { runId, model: new MapFlowModel(runId, port) };
    }
    return this.mapFlow.model;
  }

syncMapFlow(runId: string, view: MapRunWorkspaceView, ctx: UIContext): readonly FlowEntry[] {
    return this.ensureMapFlow(runId, ctx).sync(view);
  }

disposeMapFlow(): void {
    this.mapRelations.reset();
    this.mapFlow?.model.dispose();
    this.mapFlow = null;
    this.mapFeedScroll.reset();
  }

private gameplayBActionHost?: GameplayBActionHost;

private createGameplayBActionHost(): GameplayBActionHost {
    const owner=this;
    return {root:owner.port.root,loadSurfaceStyles:owner.port.loadSurfaceStyles,
      game:{
        get state(){return owner.port.read().state;},
        get mapRun(){return owner.port.read().mapRun;},
        get operationEntry(){return owner.port.read().operationEntry;},
        get spotFunctionalitySystem(){return owner.port.read().spotFunctionalitySystem;},
        get conditionSystem(){return owner.port.read().conditionSystem;},
        get story(){return owner.port.read().story;},
        world:{get spots(){return owner.port.read().world.spots;}},getView:()=>owner.port.read().getView(),
      },
      commands:{get operation(){return owner.port.commands.operation;},
        abandonMap:(...args)=>owner.port.commands.abandonMap(...args),
        clearMapActionOverride:(...args)=>owner.port.commands.clearMapActionOverride(...args),
        commitMapEncounterRound:(...args)=>owner.port.commands.commitMapEncounterRound(...args),
        completeMapEncounter:(...args)=>owner.port.commands.completeMapEncounter(...args),
        issueMapPlayerCommand:(...args)=>owner.port.commands.issueMapPlayerCommand(...args),
        leaveMapShop:(...args)=>owner.port.commands.leaveMapShop(...args),
        purchaseMapShopOffer:(...args)=>owner.port.commands.purchaseMapShopOffer(...args),
        restartMap:(...args)=>owner.port.commands.restartMap(...args),
        setMapAbilityAdditionalTarget:(...args)=>owner.port.commands.setMapAbilityAdditionalTarget(...args),
        setMapAbilityDraft:(...args)=>owner.port.commands.setMapAbilityDraft(...args),
        setMapItemAdditionalTarget:(...args)=>owner.port.commands.setMapItemAdditionalTarget(...args),
        setMapItemDraft:(...args)=>owner.port.commands.setMapItemDraft(...args),
        setMapPreparedAdditionalTarget:(...args)=>owner.port.commands.setMapPreparedAdditionalTarget(...args),
        setMapPreparedEnemyTarget:(...args)=>owner.port.commands.setMapPreparedEnemyTarget(...args),
        setMapPreparedTarget:(...args)=>owner.port.commands.setMapPreparedTarget(...args),
        startMap:(...args)=>owner.port.commands.startMap(...args),
        swapMapPreparedAction:(...args)=>owner.port.commands.swapMapPreparedAction(...args),
      },
      panelState:{
        get mapEntrySource(){return owner.port.state().mapEntrySource;},
        get openingBanner(){return owner.port.state().openingBanner;},
        get sendGate(){return owner.port.state().sendGate;},
        get service(){return owner.port.state().service;},
        get storyGate(){return owner.port.state().storyGate;},
        get workspace(){return owner.port.state().workspace;},
        get workspaceNavigation(){return owner.port.state().workspaceNavigation;},
        get mapEntrySubmitting(){return owner.port.state().mapEntrySubmitting;},
        set mapEntrySubmitting(value){owner.port.state().mapEntrySubmitting=value;},
      },
      modal:{open:spec=>owner.port.modal.open(spec),close:()=>owner.port.modal.close(),isOpen:()=>owner.port.modal.isOpen()},
      toast:{show:(...args)=>owner.port.toast.show(...args)},
      spotUtilityKnown:spot=>getSpotReveal(createUIContext(owner.port.read()),spot).utilityKnown,
      resourceName:id=>createUIContext(owner.port.read()).nameOf('resource',id),
      getCurrentSurfaceToken:()=>owner.port.getCurrentSurfaceToken(),isSurfaceCurrent:token=>owner.port.isSurfaceCurrent(token),
      render:()=>owner.port.render(),disposeWorkspace:()=>owner.port.disposeWorkspace(),enterMapEntry:source=>owner.enterMapEntry(source),
      returnFromMapEntry:()=>owner.returnFromMapEntry(),returnFromMapWorkspace:id=>owner.returnFromMapWorkspace(id),
      returnMapToEntry:(runId,mapId)=>owner.returnMapToEntry(runId,mapId),replaceWorkspaceRoute:route=>owner.port.replaceWorkspaceRoute(route),
      openOperationWorkspace:id=>owner.openOperationWorkspace(id),toggleMapOverview:id=>owner.toggleMapOverview(id),
      requestMapWorkspaceRefresh:(id,force)=>owner.requestMapWorkspaceRefresh(id,force),
      requestOperationWorkspaceRefresh:(view,focus,notice)=>owner.requestOperationWorkspaceRefresh(view,focus,notice),
    };
  }

enterMapEntry(source: MapEntrySourceBinding): void {
    if(!this.port.enterWorkspaceRoute({ kind: 'map-entry', mapId: source.mapId }))return;
    this.port.state().mapEntrySource = Object.freeze({ ...source });
  }

returnMapToEntry(runId: string, mapId: string): boolean {
    const navigation = this.port.state().workspaceNavigation ?? createWorkspaceNavigation(this.port.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map' || navigation.current.runId !== runId) return false;
    const run = this.port.read().mapRun.getFieldTrip(runId)??this.port.read().mapRun.getSnapshot();
    if (!run || run.runId !== runId || run.status !== 'inProgress' || run.mapId !== mapId) return false;
    if(!this.port.replaceWorkspaceRoute({ kind: 'map-entry', mapId }))return false;
    this.port.afterNavigationMount(()=>{this.disposeMapFlow();this.pendingMapRefreshRunId=null;});
    return true;
  }

returnFromMapEntry(): boolean {
    if(this.port.currentWorkspaceRoute().kind!=='map-entry')return false;
    this.port.stageNavigation();
    const target=returnFromMapEntry(this.port.state());
    if(!target)return false;
    this.port.setWorkspaceRouteMirror(target);
    return true;
  }

returnFromMapWorkspace(runId: string): boolean {
    const navigation = this.port.state().workspaceNavigation ?? createWorkspaceNavigation(this.port.currentWorkspaceRoute());
    if (navigation.current.kind !== 'map' || navigation.current.runId !== runId) return false;
    this.port.stageNavigation();
    this.port.afterNavigationMount(()=>this.disposeMapFlow());
    const target=returnFromRoute(this.port.state(),navigation);
    this.port.setWorkspaceRouteMirror(target);
    this.pendingMapRefreshRunId = null;
    return true;
  }

openOperationWorkspace(run: string | (() => string)): OperationWorkspaceState | undefined {
    this.port.supersedePendingNavigation();
    // The lazy command supplies an ID only after departure was allowed.
    if (!this.port.permitWorkspaceRoute({kind:'operation',runId:typeof run==='string'?run:''})) return;
    const runId=typeof run==='string'?run:run();
    const current = this.port.state().workspace?.type === 'operation' ? this.port.state().workspace : undefined;
    const workspace: OperationWorkspaceState = {
      type: 'operation',
      runId,
      returnContext: current?.returnContext ?? this.port.createWorkspaceReturnContext(),
    };
    this.port.applyWorkspaceRoute({ kind: 'operation', runId }, !!current);
    this.port.setNavigationTarget({kind:'operation',runId});
    workspace.returnContext=this.port.state().workspaceNavigation?.returnTo??workspace.returnContext;
    this.port.state().workspace = workspace;
    this.port.state().service = 'game';
    this.port.state().leftTab = 'area';
    this.port.state().centerTab = 'chat';
    this.port.state().rightTab = 'spot';
    this.port.state().storyGate = null;
    this.operationFocusAfterRender = 'commit';
    return workspace;
  }

  constructor(private readonly port:GameplayBPagePort){
    this.trip = new FieldTripInteraction({
      root:port.root,context:()=>port.context(),state:()=>port.state(),commands:{
        startFieldTrip:(...args)=>port.commands.startFieldTrip(...args),
        aimFieldTrip:(...args)=>port.commands.aimFieldTrip(...args),
        swapFieldTrip:(...args)=>port.commands.swapFieldTrip(...args),
        advanceFieldTrip:(...args)=>port.commands.advanceFieldTrip(...args),
        abandonFieldTrip:(...args)=>port.commands.abandonFieldTrip(...args),
      },route:()=>port.currentWorkspaceRoute(),entryAvailable:id=>this.isMapEntrySourceAvailable(id),
      replaceRoute:r=>port.replaceWorkspaceRoute(r),permitRoute:r=>port.permitWorkspaceRoute(r),
      back:id=>this.returnFromMapWorkspace(id),entry:(id,map)=>this.returnMapToEntry(id,map),render:()=>port.render(),
      beforeRemove:node=>port.popovers.dismissBeforeRootMutation(node),
      notify:text=>port.toast.show(text,'info'),
      confirmAbandon:action=>port.modal.open({title:'结束调查？',body:'<p>将结束本次旅程，随行物品和局内进度不会计入长期资产。</p>',footer:'<button type="button" class="modal-close">继续调查</button><button type="button" class="primary-button" data-modal-action="trip-abandon">确认撤离</button>',onAction:id=>{if(id==='trip-abandon'){port.modal.close();action();}}})
    });

    this.mapRelations = new MapRelationInteraction({
      root:port.root,
      query: runId => {
        const route = this.port.state().workspaceNavigation?.current;
        if (this.port.state().workspace || this.port.state().service !== 'game' || route?.kind !== 'map' || route.runId !== runId) return [];
        const view = port.read().mapRun.getWorkspaceView(runId);
        return view?.kind === 'active' ? view.relations : [];
      },
      previewReplacement: (relation, actionId) =>
        port.read().mapRun.previewReplacement(relation.scope.runId, relation.source.id, actionId, relation.draft),
      sendIntent: ({ relation, target }) => {
        const { runId } = relation.scope;
        if (relation.source.kind === 'preparedAction') {
          if (target.kind === 'card') this.port.commands.setMapPreparedCardTarget(runId, relation.source.id, target, relation.draft);
          else if (target.kind === 'enemy') this.port.commands.setMapPreparedEnemyTarget(runId, relation.source.id, target.id, relation.draft);
          else this.port.commands.setMapPreparedTarget(runId, relation.source.id, target.id, relation.draft);
        } else if ((relation.source.kind === 'ability' || relation.source.kind === 'item') && target.kind !== 'card') {
          const selected = target.kind === 'enemy' ? { kind: 'enemy' as const, enemyId: target.id } : { kind: 'partyCharacter' as const, characterId: target.id };
          if (relation.source.kind === 'ability') this.port.commands.setMapAbilityDraft(runId, relation.source.actionId, selected, relation.draft);
          else this.port.commands.setMapItemDraft(runId, relation.source.id, selected, relation.draft);
        } else return;
        this.requestMapWorkspaceRefresh(runId);
      },
      commitLocation: intent => this.commitMapLocationFromFlow(intent),
    });
  }
  restoreFocus():void{
    const focusAfterRender = this.operationFocusAfterRender;
    this.operationFocusAfterRender = null;
    const operationFocus = focusAfterRender === 'commit'
      ? this.port.root.querySelector<HTMLElement>('[data-operation-commit]:not(:disabled)')
        ?? this.port.root.querySelector<HTMLElement>('[data-operation-commit-dock]')
      : focusAfterRender
        ? [...this.port.root.querySelectorAll<HTMLElement>('[data-operation-resume-run]:not(:disabled), [data-operation-start]:not(:disabled)')]
          .find(button => (button.dataset.operationEventId ?? button.dataset.operationStart) === focusAfterRender.eventId) ?? null
        : null;
    if (operationFocus) {
      if (!operationFocus.hasAttribute('tabindex') && operationFocus.matches('[data-operation-commit-dock]')) operationFocus.tabIndex = -1;
      operationFocus.focus({ preventScroll: true });
    }
  }
  registerRegions(executor:UIUpdateExecutor):void{
    const route=()=>!this.port.state().workspace&&this.port.state().service==='game'?this.port.state().workspaceNavigation?.current??null:null;
    executor.region(update=>update.hostId===MAP_ENTRY_WORKSPACE_REGION_HOST_ID,()=>updateMapEntry({
      route,isAvailable:id=>this.isMapEntrySourceAvailable(id),back:()=>{this.returnFromMapEntry();},
      refresh:id=>this.refreshMapEntryWorkspaceRegion(id),render:()=>this.port.render(),
    }));
    executor.region(update=>update.hostId===MAP_WORKSPACE_REGION_HOST_ID||update.hostId===MAP_ENCOUNTER_REGION_HOST_ID,update=>updateMapRegion({
      route,pendingRun:()=>this.pendingMapRefreshRunId,clearPending:()=>{this.pendingMapRefreshRunId=null;},
      refresh:()=>this.refreshMapWorkspaceRegion(),encounter:()=>this.refreshMapEncounterRegion(),render:()=>this.port.render(),
    },update.hostId===MAP_ENCOUNTER_REGION_HOST_ID));
    executor.region(update=>this.port.state().workspace?.type==='operation'&&update.hostId===OPERATION_WORKSPACE_REGION_HOST_ID,()=>{
      const applied=this.refreshOperationWorkspaceRegion();
      return regionReceipt(applied,applied?undefined:'operation-region-missing');
    });

  }
  bind():void{bindOperationActions(this.gameplayBActionHost??=this.createGameplayBActionHost());this.trip.reconcile();}
  reconcile():void{this.trip.reconcile();this.mapRelations.reconcile();}
  dispose():void{this.trip.dispose();this.mapRelations.dispose();if(this.gameplayBActionHost)disposeOperationActions(this.gameplayBActionHost);this.disposeMapFlow();}
  stageRelease():void{this.port.afterNavigationMount(()=>this.trip.reconcile());if(this.mapFlow){const source=this.mapFlow;this.port.afterNavigationMount(()=>{if(this.mapFlow===source)this.disposeMapFlow();});}}
  leavingOperation(runId:string):void{this.operationFocusAfterRender={eventId:this.port.read().operationEntry.getView(runId)?.eventId??null};}
  refreshVariantPresentation(reason:string):boolean{
    const route=this.port.state().workspaceNavigation?.current;
    if(route?.kind==='map'){this.requestMapWorkspaceRefresh(route.runId,true);return true;}
    if(route?.kind==='map-entry'){this.requestMapEntryWorkspaceRefresh(reason);return true;}
    return false;
  }
  reconcileEntry():void{const route=this.port.state().workspaceNavigation?.current;if(route?.kind==='map-entry'&&!this.isMapEntrySourceAvailable(route.mapId))this.returnFromMapEntry();}

}
