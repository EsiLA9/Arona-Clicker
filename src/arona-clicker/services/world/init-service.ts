import type { OfflineWindow } from '../../contracts/runtime/save-checkpoint';
import { closeOfflineWindow, sameOfflineOwner } from './offline-window';
import { describeEffectOperation } from '../../../engine/contracts/effect-runtime';
import type { TimedAffectorRestorePlan } from '../../../engine/contracts/timed-affector';
import { timedAffectorOwnerPresent } from '../../runtime/owned-affector-sources';
import type { PaymentAuthorization, PaymentConfirmation, PaymentQuote, PaymentRow } from '../../contracts/economy/payment';
import { paymentRow, resourceAccount, PaymentFault } from '../economy/payment-authorization';
import { paymentBlocker } from '../economy/payment-accounts';
import type { CommerceDecisionWindow } from '../economy/commerce-decision-window';
import { rejected, type CommandCommitPort, type CommandOutcome, type CommandPreparation } from '../../contracts/runtime/command-outcome';
import { detachReceipt, ready, type CommandDecision } from '../../runtime/command-commit';
import { readResourceAmount } from '../../state/resource-balances';
// ============================================================
// arona-clicker/services/init-service.ts — 世界线生命周期 / 区域移动 / 重启
//
// 从 GameInstance 拆出：进入世界线、区域可达性移动、进入条目、
// 世界线专属 Trigger 挂载、购买/解锁世界线、三种重启、per-Init
// 快照的保存/恢复/清除。GameInstance 以门面形式委托本服务。
// ============================================================

import type {
  AreaId,
} from '../../../engine/types/index';
import type { EntryEffectDef } from '../../../data-services/contracts/world';
import type { VisibilitySnapshot } from '../../../engine/contracts/reveal';
import type { PlayerState } from '../../types/state';
import type { TravelResult, TravelOutcome, TravelReceipt, TravelDenial } from '../../contracts/runtime/results';
import { Registry } from '../../../data-services/registry/registry';
import { EventBus } from '../../../engine/core/event-bus';
import { ConditionSystem } from '../../../engine/expression/condition-system';
import { EffectEngine } from '../../../engine/effect/effect-engine';
import type { InitMutationPort } from '../../contracts/runtime/mutation';
import { StatsService } from '../../../engine/stats/stats';
import { AffectorEngine } from '../../../engine/effect/affector-engine';
import { TriggerSystem } from '../../../engine/effect/trigger-system';
import { VisibilityEngine } from '../../../engine/visibility/visibility-engine';
import { DevLog } from '../../../engine/core/dev-log';
import { StoryService } from '../story/story-service';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import { progressOwner, type ProgressOwner } from '../../state/progress-owner';
import { InitSavepoint } from '../../state/init-savepoint';
import { extra, mergeExtra } from '../../../engine/extra/index';
import { mountInitTriggers, unmountInitTriggers, type InitTriggerGroupState } from './init-mount';
import type { StoryEntryReactionMount } from '../story/story-entry-reaction-mount';
import type { CommerceLedgerRow } from '../../contracts/economy/commerce-history';
import type { StoryFollowUpMount } from '../story/story-follow-up-mount';
import type { StoryAvailabilityDeliveryMount } from '../story/story-availability-delivery-mount';
import type { InformationRevealAdapter } from './information-reveal-adapter';
import type { MilestoneAdapter } from './milestone-adapter';
import { areaInformationKnown, AreaTravelGraph, buildAreaTravelRoutes } from './area-travel-routes';

export type WorldEntryMode = 'new' | 'enter';
export type WorldTransitionMode = WorldEntryMode | 'park' | 'retire';
/** Host freezes one clock and formal source revision before staging a world transfer. */
export type WorldTransitionTiming = Readonly<{
  sampledNow: number; departureWindow: OfflineWindow | null;
}>;
type RunOwner = Extract<ProgressOwner, { scope: 'InitRun' }>;
type RetirementBlocker = 'no-run' | 'pending-progress' | 'stale-preview' | 'transition-rejected';
export type RunRetirementPreview =
  | Readonly<{ status: 'blocked'; reason: RetirementBlocker }>
  | Readonly<{ status: 'ready'; owner: RunOwner; revision: number; location: 'active' | 'parked';
      retain: readonly string[]; remove: readonly string[]; unclaimedOffline: boolean }>;
export type RunRetirementResult = Readonly<{ status: 'retired'; owner: RunOwner }>
  | Readonly<{ status: 'rejected'; reason: RetirementBlocker }>;
export type InitPurchaseIntent = Readonly<{ initId: string }>;
export type InitQuote = PaymentQuote<InitPurchaseIntent, readonly PaymentRow[]>;
export type InitConfirmation = PaymentConfirmation<InitPurchaseIntent, readonly PaymentRow[]>;
export type InitPurchaseDenial = Readonly<{ quote: InitQuote }>;
export type InitSettlement = Readonly<{
  initId: string; unlocked: true; payment: PaymentAuthorization; applied: readonly PaymentRow[]; ledger: readonly CommerceLedgerRow[];
}>;

export interface InitServiceOptions {
  registry: Registry;
  conditionSystem: ConditionSystem;
  effectEngine: EffectEngine;
  mutations: InitMutationPort;
  commandCommit: CommandCommitPort;
  commerce: CommerceDecisionWindow;
  statsService: StatsService;
  eventBus: EventBus;
  devLog: DevLog;
  storyService: StoryService;
  triggerSystem: TriggerSystem;
  storyEntryReactions: StoryEntryReactionMount;
  storyFollowUps: StoryFollowUpMount;
  storyAvailabilityDeliveries: StoryAvailabilityDeliveryMount;
  informationRevealAdapter: InformationRevealAdapter;
  milestoneAdapter: MilestoneAdapter;
  affectorEngine: AffectorEngine;
  visibilityEngine: VisibilityEngine;
  /** 读取当前 PlayerState。 */
  getState: () => PlayerState;
  getVisibility: () => VisibilitySnapshot;
  /** 整体替换当前 PlayerState（New Game / load / reset 等重建时使用）。 */
  setState: (next: PlayerState) => void;
  /** 通知可见性引擎重置（引擎以 EventBus 事件驱动增量更新）。 */
  resetVisibility: () => void;
  /** 通知可见性引擎清空本地 spots/areas（世界线切换）。 */
  clearLocalVisibility: () => void;
  /** 用当前 state 重算可见性并落盘。 */
  refreshVisibility: () => void;
  recheckStudentBlocks: () => void;
  assertUnpublishedOwner: () => void;
  readTransitionRevision: () => number | null | 'indeterminate';
  noteTransition: () => void;
  /** 停止 tick 循环。 */
  stop: () => void;
  /** 生成一份新的默认 PlayerState。 */
  createDefaultState: () => PlayerState;
  /** 使旧局中已排队的计时回调失效。 */
  invalidateTimerLease: () => void;
  /** 查询静态、Runtime Overlay 与 Affector 合并后的真实连接快照。 */
  getAreaGraph: () => AreaTravelGraph;
}

interface WorldSessionRecovery {
  /** Two-stage handoff: snapshot preparation must not retire the source owner. */
  preparePark(state: Readonly<PlayerState>): () => void;
  prepareResume(proposed: PlayerState): () => void;
  retireActive(): void;
  discard(worldProgressId?: string): void;
}

export class InitService {
  /** 当前已挂载的世界线 Trigger 分组状态（init:<initId>；null = 未挂载）。 */
  private readonly initTriggerGroup: InitTriggerGroupState = { group: null };
  /** per-Init 快照操作（保存/恢复/清除/播种）。 */
  private readonly savepoint: InitSavepoint;
  private runtimeGeneration = 0;
  private worldSessions?: WorldSessionRecovery;
  private routeWorldEntry?: (mode: WorldTransitionMode, initId: string) => boolean | Promise<boolean> | undefined;
  private readonly retirementPreviews = new WeakSet<RunRetirementPreview>();

  /** Bound once by an owning host. Undefined means an explicitly temporary standalone session. */
  bindWorldEntryRoute(route: NonNullable<InitService['routeWorldEntry']>): void {
    if (this.routeWorldEntry) throw new Error('WorldEntryRouteAlreadyBound');
    this.routeWorldEntry = route;
  }

  private routeImmediateWorldTransition(mode: Exclude<WorldTransitionMode, 'enter'>, initId: string): boolean | undefined {
    const result = this.routeWorldEntry?.(mode, initId);
    if (result !== undefined && typeof result !== 'boolean') throw new Error('UnexpectedDeferredWorldTransition');
    return result;
  }

  applyStagedWorldTransition(mode: WorldTransitionMode, initId: string, timing: WorldTransitionTiming): boolean {
    this.opts.assertUnpublishedOwner();
    switch (mode) {
      case 'new': return this.startNewGameOwned(initId, true);
      case 'enter': return this.enterSelectedWorld(initId, true, timing);
      case 'park': return this.state.activeInit === initId && this.parkActive(timing);
      case 'retire': return this.retireSelectedRun(initId);
    }
  }

  bindWorldSessions(recovery: WorldSessionRecovery): void {
    if (this.worldSessions) throw new Error('WorldSessionOwnerAlreadyBound');
    this.worldSessions = recovery;
  }

  constructor(private readonly opts: InitServiceOptions) {
    this.savepoint = new InitSavepoint(opts.registry, opts.getState, {
      captureTimedEffects: frame => opts.affectorEngine.captureTimedEffects(frame),
      storyCursors: {
        capture: () => opts.storyService.saveCursors(),
        clear: () => opts.storyService.resetPlayback(),
        restore: collection => opts.storyService.restoreCursors(collection),
      },
    });
  }

  private get state(): PlayerState {
    return this.opts.getState();
  }

  getRuntimeGeneration(): number {
    return this.runtimeGeneration;
  }

  setObservedAreaMapIds(mapIds: readonly string[]): void { this.opts.informationRevealAdapter.setObservedAreaMapIds(mapIds); }
  getObservedAreaMapIds(): readonly string[] { return this.opts.informationRevealAdapter.getObservedAreaMapIds(); }

  isRuntimeGenerationCurrent(generation: number): boolean {
    return generation === this.runtimeGeneration;
  }

  invalidateRuntimeGeneration(): number {
    this.runtimeGeneration += 1;
    return this.runtimeGeneration;
  }

  withdrawInformationRevealWatches(): void {
    this.opts.informationRevealAdapter.withdrawAll();
    this.opts.milestoneAdapter.withdrawAll();
  }

  reconcileInformationRevealWatches(settle = true): void {
    this.opts.informationRevealAdapter.reconcileCurrent(settle);
    this.opts.milestoneAdapter.reconcileCurrent(settle);
  }

  /**
   * Init / Area 热 CRUD 后修复当前定位。
   * 这里只做运行时依赖重挂载和位置修复，不重放 Init 进入效果，也不重置玩家进度。
   */
  reconcileAfterWorldDefinitionChange(deferInformationReveal = false): void {
    const state = this.state;
    const activeInitId = state.activeInit;
    if (!activeInitId) {
      if (!deferInformationReveal) this.withdrawInformationRevealWatches();
      this.opts.refreshVisibility();
      return;
    }

    const init = this.opts.registry.inits.get(activeInitId);
    if (!init) {
      this.returnToInitSelection('当前世界线已被编辑删除，请重新选择世界线', deferInformationReveal);
      return;
    }

    const currentArea = state.currentAreaId ? this.opts.registry.areas.get(state.currentAreaId) : undefined;
    if (!currentArea || currentArea.initId !== activeInitId) {
      const fallbackArea = init.defaultAreas
        .map(areaId => this.opts.registry.areas.get(areaId))
        .find(area => area?.initId === activeInitId);
      if (!fallbackArea) {
        this.returnToInitSelection('当前世界线没有可用默认区域，请重新选择世界线', deferInformationReveal);
        return;
      }
      state.currentAreaId = fallbackArea.id;
      const visitedAreas = state.visitedAreas ?? [];
      if (!visitedAreas.includes(fallbackArea.id)) state.visitedAreas = [...visitedAreas, fallbackArea.id];
      for (const spotId of fallbackArea.defaultSpots ?? []) {
        if ((state.spotLevels[spotId] ?? 0) === 0) this.opts.mutations.setSpotLevel(spotId, 1);
      }
      this.opts.mutations.setState(state);
      this.unmountInitTriggers();
      this.mountInitTriggers(activeInitId);
      this.opts.refreshVisibility();
      this.opts.affectorEngine.recheckAll();
      if (!deferInformationReveal) this.reconcileInformationRevealWatches();
      this.opts.devLog.record(`当前位置已失效，已回到 ${fallbackArea.name}`, {
        source: 'area',
        level: 'warning',
        details: 'runtime-world-hot-crud-fallback',
      });
      return;
    }

    // 当前定位仍有效：重新挂载定义驱动的 Init Trigger，刷新派生表，但保留位置和 PlayerState。
    this.unmountInitTriggers();
    this.mountInitTriggers(activeInitId);
    this.opts.refreshVisibility();
    this.opts.affectorEngine.recheckAll();
    if (!deferInformationReveal) this.reconcileInformationRevealWatches();
  }

  private returnToInitSelection(reason: string, deferInformationReveal = false): void {
    const state = this.state;
    if (!deferInformationReveal) this.withdrawInformationRevealWatches();
    this.unmountInitTriggers();
    this.opts.storyService.clearAllCurrentStories();
    this.opts.clearLocalVisibility();
    state.activeInit = '';
    state.worldProgressId = undefined;
    state.currentAreaId = undefined;
    this.opts.mutations.setState(state);
    this.opts.affectorEngine.setState(state);
    this.opts.affectorEngine.reconcileMounts();
    this.opts.refreshVisibility();
    this.opts.devLog.record(reason, {
      source: 'init',
      level: 'warning',
      details: 'runtime-world-hot-crud-fallback',
    });
  }

  // --- 公开 API（GameInstance 门面委托） ---

  /** 与 StateMutationService.resourceBucket 使用同一扣款账户。 */
  getResourceAmount(resourceId: string): number {
    return readResourceAmount(this.opts.registry, resourceId, this.state);
  }

  unlockInit(initId: string): void {
    this.opts.mutations.assertWriteAuthorized();
    if (this.state.unlockedInits.includes(initId)) return;
    this.opts.mutations.unlockInit(initId);
  }

  /**
   * 进入一个 Init：清理非本世界线 Spot，定位默认 Area，解锁默认 Spot，
   * 自动展开起始剧情，执行进入条目，挂载世界线专属 Trigger。
   */
  initializeDefaultWorld(initId: string): void {
    this.opts.mutations.assertWriteAuthorized();
    if (!this.admitsTemporaryWorldEntry(initId, false)) throw new Error('WorldEntryRequiresPreparedOwner');
    if (this.state.activeInit || this.state.visitedInits?.length) throw new Error('DefaultWorldAlreadyInitialized');
    this.enterInitOwned(initId, false);
  }

  private enterInitOwned(initId: string, staged: boolean, timedRestore?: TimedAffectorRestorePlan, installSessions?: () => void, returning = false): void {
    this.opts.mutations.assertWriteAuthorized();
    const state = this.state;
    const init = this.opts.registry.inits.get(initId);
    if (!init) {
      this.opts.devLog.record(`进入世界线失败：${initId}`, { source: 'init', level: 'error', details: 'NotFound' });
      return;
    }
    this.withdrawInformationRevealWatches();

    // 世界线隔离：清理不属于当前 Init 的 Spot 持有状态与 Manager。
    // global Spot（SpotDef.global=true）是跨世界线共享设施，等级/管理角色不随世界线隔离。
    const ownedInThisInit = new Set(this.opts.registry.spotsOfInit(initId));
    for (const spotId of Object.keys(state.spotLevels)) {
      if (ownedInThisInit.has(spotId)) continue;
      const spotDef = this.opts.registry.spots.get(spotId);
      if (spotDef?.global) continue;
      delete state.spotLevels[spotId];
      delete state.spotManagers[spotId];
    }

    if (!state.worldProgressId || (state.activeInit && state.activeInit !== initId)) {
      state.worldProgressId = globalThis.crypto.randomUUID();
    }
    state.activeInit = initId;
    const visitedInits = state.visitedInits ?? [];
    const isFirstEnter = !visitedInits.includes(initId);
    if (isFirstEnter) {
      state.visitedInits = [...visitedInits, initId];
    }
    installSessions?.();
    this.opts.statsService.bindRun();
    this.opts.affectorEngine.reconcileMounts(true);
    if (timedRestore) this.opts.affectorEngine.restoreTimedEffects(timedRestore);
    this.mountInitTriggers(initId);
    if (!staged) this.opts.eventBus.emit({ type: 'initEntered', initId });

    if (returning && state.currentAreaId && this.opts.registry.areas.get(state.currentAreaId)?.initId === initId) {
      // It is a world custody transfer, not another visit to the spawn Area.
    } else if (init.defaultAreas.length > 0) {
      state.currentAreaId = init.defaultAreas[0];
      const first = init.defaultAreas[0];
      const visited = state.visitedAreas ?? [];
      if (!visited.includes(first)) {
        state.visitedAreas = [...visited, first];
      }
      this.opts.informationRevealAdapter.grantOnVisitArea(first);
    } else {
      state.currentAreaId = undefined;
    }
    const newlyUnlockedSpots: string[] = [];
    for (const areaId of init.defaultAreas) {
      const area = this.opts.registry.areas.get(areaId);
      if (!area) continue;
      for (const spotId of area.defaultSpots) {
        // A parked explicit zero is player progress, not a missing starter fixture.
        if (state.spotLevels[spotId] !== undefined) continue;
        this.opts.mutations.setSpotLevel(spotId, 1);
        const spot = this.opts.registry.spots.get(spotId);
        newlyUnlockedSpots.push(spot?.name ?? spotId);
      }
    }

    if (staged) {
      const entry = this.opts.commandCommit.execute('init.enter', () => {
        // Entrance Story reserves the first slot before Init event rules and the authored effect list create other requests.
        if (init.startStoryId) this.opts.storyService.prepareInitStart(init.startStoryId);
        this.opts.eventBus.emit({ type: 'initEntered', initId });
        this.applyEntryEffects(init.enterEffects, isFirstEnter);
        this.opts.affectorEngine.reconcileMounts();
        this.reconcileInformationRevealWatches();
        this.opts.storyAvailabilityDeliveries.reconcileCurrentArea();
        this.opts.recheckStudentBlocks();
        return ready({ initId, worldProgressId: this.state.worldProgressId, firstVisit: isFirstEnter });
      });
      if (entry.status !== 'committed') throw new Error(entry.status === 'rejected'
        ? entry.diagnostic?.message ?? entry.reason : entry.reason);
    } else {
      // Tools can own independent scenarios without a formal adoption slot.
      this.opts.storyService.resumePlayback();
      if (init.startStoryId) {
        const startEntry = this.opts.registry.activeStories.get(init.startStoryId);
        const completedStoryId = startEntry?.storyId ?? init.startStoryId;
        if (!this.opts.storyService.hasCompletedStory(completedStoryId)) {
          this.opts.storyService.startStory(init.startStoryId, 'active');
        }
      }
      this.applyEntryEffects(init.enterEffects, isFirstEnter);
    }

    // 初始状态/切换世界线不经事件路径（itemCollected 等）：按当前状态对账重挂载 Affector
    if (!staged) this.opts.affectorEngine.reconcileMounts();

    this.opts.refreshVisibility();
    if (!staged) {
      this.reconcileInformationRevealWatches();
      this.opts.storyAvailabilityDeliveries.reconcileCurrentArea();
    }
    this.opts.devLog.record(`进入 ${init.name}：解锁内容`, {
      source: 'init',
      level: 'info',
      details: [
        `定位 ${init.defaultAreas.length} 个起始区域`,
        newlyUnlockedSpots.length > 0 ? `新解锁设施：${newlyUnlockedSpots.join('、')}` : '无新解锁设施',
        init.startStoryId ? '自动展开起始剧情' : undefined,
        isFirstEnter ? '首次进入' : undefined,
        init.enterEffects ? `进入条目 ${init.enterEffects.length} 项` : undefined,
      ].filter(Boolean).join(' · '),
    });
  }

  /**
   * 执行进入条目：按声明顺序逐个评估 first / condition，满足则应用其 effects。
   */
  private applyEntryEffects(defs: EntryEffectDef[] | undefined, isFirstEnter: boolean): void {
    if (!defs) return;
    for (const def of defs) {
      if (def.first && !isFirstEnter) continue;
      if (def.condition && !this.opts.conditionSystem.evaluateExpr(def.condition, this.state)) continue;
      this.opts.effectEngine.applyEffects(def.effects);
    }
  }

  /** Player command owns a single authoritative arrival receipt. */
  travelToArea(areaId: AreaId): TravelOutcome {
    return this.opts.commandCommit.execute('area.travel', context => this.prepareTravel(context, areaId));
  }

  /** Story owner bypasses the manual movement gate and topology, not rule execution or atomicity. */
  travelToStoryArea(areaId: AreaId, source?: StoryNodeSource, updateScene = true): TravelOutcome {
    return this.opts.commandCommit.execute('area.travel', context => this.prepareTravel(context, areaId, { source, updateScene }));
  }

  /** Join only the explicit parent's private preparation; never recursively execute a command. */
  prepareTravel(context: CommandPreparation, areaId: AreaId, story?: Readonly<{ source?: StoryNodeSource; updateScene?: boolean }>): CommandDecision<TravelReceipt, TravelDenial> {
    this.opts.commandCommit.assertPreparation(context);
    const admission = this.getAreaTravelStatus(areaId, story !== undefined, story === undefined);
    if (!admission.success) return rejected('denied', admission.error, admission);
    const state = this.state;
    if (!state.worldProgressId) throw new Error('AreaTravelWorldUnavailable');
    const area = this.opts.registry.areas.get(areaId)!;
    const fromAreaId = admission.fromAreaId;
    const priorRequests = new Set(state.storyEffectStarts?.map(request => request.requestId));

    this.opts.storyService.prepareAreaTransition(context, areaId, story?.source, story?.updateScene);
    state.currentAreaId = areaId;
    const visitedAreas = state.visitedAreas ?? [];
    const firstVisit = !visitedAreas.includes(areaId);
    if (firstVisit) state.visitedAreas = [...visitedAreas, areaId];
    this.opts.informationRevealAdapter.grantOnVisitArea(areaId);
    for (const spotId of area.defaultSpots ?? []) {
      if ((state.spotLevels[spotId] ?? 0) > 0) continue;
      this.opts.mutations.setSpotLevel(spotId, 1);
    }
    this.opts.eventBus.emit({ type: 'areaEntered', areaId, fromAreaId });
    this.applyEntryEffects(area.enterEffects, firstVisit);
    this.opts.affectorEngine.recheckAll();
    this.opts.milestoneAdapter.reconcileCurrent();
    this.opts.recheckStudentBlocks();
    // Prepare the derived view from the draft; rollback rebuilds it from published state.
    this.opts.visibilityEngine.recomputeAll(state);
    context.afterCommit('area-arrival-log', () => this.opts.devLog.record(`已移动到 ${area.name}`, {
      source: 'area', level: 'success',
    }));
    return ready({
      areaId, fromAreaId, worldProgressId: state.worldProgressId, firstVisit,
      method: admission.method ?? (story ? 'story' : 'adjacent'),
      storyRequestIds: (state.storyEffectStarts ?? []).filter(row => !priorRequests.has(row.requestId)).map(row => row.requestId),
    });
  }

  /** Read-only admission snapshot. The command reruns this exact chain before effects. */
  getAreaTravelStatus(areaId: AreaId, allowDuringStory = false, checkAdjacency = true): TravelResult {
    return this.createAreaTravelQuery(allowDuringStory, checkAdjacency)(areaId);
  }

  /** Navigation includes direct exits (including locked ones) and explored-route destinations. */
  reachableAreaIds(): string[] {
    const state = this.state, graph = this.opts.getAreaGraph();
    const direct = state.currentAreaId ? graph.neighbours(state.currentAreaId) : [];
    return [...new Set([...direct, ...buildAreaTravelRoutes(graph, state, this.opts.conditionSystem).keys()])];
  }

  /** A fresh domain snapshot for one Map/UI batch; the command creates a new one at commit time. */
  createAreaTravelQuery(allowDuringStory = false, checkAdjacency = true): (areaId: AreaId) => TravelResult {
    const state = this.state;
    const routes = checkAdjacency ? buildAreaTravelRoutes(this.opts.getAreaGraph(), state, this.opts.conditionSystem) : undefined;
    return areaId => this.checkAreaTravel(areaId, allowDuringStory, routes);
  }

  private checkAreaTravel(areaId: AreaId, allowDuringStory: boolean, routes?: ReadonlyMap<string, 'adjacent' | 'visited' | 'transit' | 'mapDirect'>): TravelResult {
    const state = this.state;
    const area = this.opts.registry.areas.get(areaId);
    if (!area) {
      return { success: false, areaId, error: 'NotFound' };
    }
    if (area.initId !== state.activeInit) {
      return { success: false, areaId, error: 'NotInThisInit' };
    }

    if (!allowDuringStory && this.opts.storyService.isBlockingMovement()) {
      return { success: false, areaId, error: 'StoryBlocked' };
    }

    const fromAreaId = state.currentAreaId ?? null;
    if (fromAreaId === areaId) {
      return { success: false, areaId, error: 'AlreadyThere' };
    }
    if (!areaInformationKnown(state, area, 'existence') || area.enterCondition
      && !this.opts.conditionSystem.evaluateExpr(area.enterCondition, state)) {
      return { success: false, areaId, error: 'Locked' };
    }
    const method = routes?.get(areaId);
    if (routes && fromAreaId !== null && !method) return { success: false, areaId, error: 'NotAdjacent' };

    return { success: true, areaId, fromAreaId, ...(method ? { method } : {}) };
  }

  quotePurchase(initId: string): InitQuote { return detachReceipt(this.quoteForState(initId)); }

  private quoteForState(initId: string): InitQuote {
    const init = this.opts.registry.inits.get(initId);
    if (!init) return { status: 'blocked', reason: 'NotFound' };
    if (this.state.unlockedInits.includes(initId)) return { status: 'blocked', reason: 'AlreadyUnlocked' };
    try {
      const price = (init.purchaseCost ?? []).map(({ resourceId, amount }) => paymentRow({
        lineId: initId, account: resourceAccount(this.opts.registry, resourceId), origin: 'price', quantity: 1, flow: 'debit',
      }, amount));
      const payment = this.opts.mutations.authorizePayment(price, this.state);
      return payment.payable
        ? { status: 'ready', terms: { stamp: this.opts.commerce.stamp(), intent: { initId }, price }, payment }
        : { status: 'blocked', reason: paymentBlocker(payment.accounts), payment };
    } catch (error) {
      if (error instanceof PaymentFault) return { status: 'blocked', reason: error.code };
      throw error;
    }
  }

  purchaseInit(confirmation: InitConfirmation): CommandOutcome<InitSettlement, InitPurchaseDenial> {
    const kind = 'init.purchase';
    const historical = this.opts.commerce.compare<InitSettlement>(kind, confirmation?.accepted);
    if (historical) return historical;
    return this.opts.commandCommit.execute<InitSettlement, InitPurchaseDenial>(kind, ctx => {
      const accepted = confirmation.accepted;
      const initId = accepted.intent.initId;
      const quote = this.quoteForState(initId);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.opts.commerce.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const ledger = this.opts.mutations.commitInitSettlement(initId, quote.payment);
      const receipt = { initId, unlocked: true, payment: quote.payment, applied: quote.terms.price, ledger } as const;
      this.opts.commerce.prepare(kind, accepted, ctx.operationId, receipt);
      this.opts.commerce.remember(ctx.operationId, { kind, initId, ledger });
      return ready(receipt);
    });
  }

  /** 开启新游戏并进入指定世界线，返回是否成功。 */
  startNewGame(initId: string): boolean {
    this.opts.mutations.assertWriteAuthorized();
    const routed = this.routeImmediateWorldTransition('new', initId);
    if (routed !== undefined) return routed;
    return this.admitsTemporaryWorldEntry(initId, true) && this.startNewGameOwned(initId, false);
  }

  private startNewGameOwned(initId: string, staged: boolean): boolean {
    const state = this.state;
    const init = this.opts.registry.inits.get(initId);
    if (!init) return false;

    const cost = init.purchaseCost ?? [];
    const isFree = cost.length === 0;
    if (!isFree && !state.unlockedInits.includes(initId)) {
      this.opts.devLog.record(`无法开始世界线：${init.name}（尚未购买）`, {
        source: 'init',
        level: 'warning',
        details: cost.map(c => `${c.amount} ${c.resourceId}`).join('、'),
      });
      return false;
    }

    this.disposeRuntimeForTransition();
    this.worldSessions?.discard();
    const next = this.opts.createDefaultState();
    // 选择大厅允许先购买 GlobalEnh；此时尚未进入任何 Init，进入首个 Init
    // 不应清除刚刚获得的全局资产。已有世界线重新开始仍保持完整清空语义。
    if (!state.activeInit && !state.visitedInits?.length && !Object.keys(state.initSnapshots ?? {}).length) {
      next.progressId = state.progressId;
      next.gachaSeed = state.gachaSeed;
      next.recentCommerce = state.recentCommerce;
      next.globalResources = { ...(state.globalResources ?? {}) };
      next.unlockedInits = [...state.unlockedInits];
      next.unlockedEnhancements = state.unlockedEnhancements.filter(
        enhancementId => this.opts.registry.enhancements.get(enhancementId)?.attachment?.kind === 'global',
      );
    }
    next.extras = mergeExtra(extra.dict({}), this.opts.registry.extras);
    next.initExtras = mergeExtra(extra.dict({}), init.extra ?? extra.dict({}));
    this.opts.setState(next);

    this.opts.invalidateTimerLease();
    this.opts.mutations.setState(next);
    this.opts.statsService.setState(next);
    this.opts.statsService.reset();
    this.opts.affectorEngine.setState(next);
    this.opts.triggerSystem.setState(next);
    this.opts.resetVisibility();
    this.opts.storyService.clearAllCurrentStories();
    this.opts.devLog.clear();

    // 新游戏不继承旧的 Global；当前选择的 Init 通过写入口成为新状态自身的起点登记。
    this.unlockInit(initId);
    this.enterInitOwned(initId, staged);
    this.logInitReachability('世界线可及性：新建世界');
    this.opts.devLog.record(`新的开始：${init.name}`, { source: 'init', level: 'success' });
    return true;
  }

  /** Explicitly give up the active slot. Merely opening the selector never parks. */
  parkInit(): boolean {
    this.opts.mutations.assertWriteAuthorized();
    const initId = this.state.activeInit;
    if (!initId || typeof this.opts.readTransitionRevision() !== 'number') return false;
    try { return this.routeImmediateWorldTransition('park', initId) ?? this.parkActive(); }
    catch (error) {
      if (error instanceof Error && error.message.startsWith('WorldTransitionIndeterminate:')) throw error;
      this.opts.devLog.record('无法停放当前轮', { source: 'init', level: 'warning', details: String(error) });
      return false;
    }
  }

  private parkActive(timing?: WorldTransitionTiming): boolean {
    const initId = this.state.activeInit;
    const owner = progressOwner(this.state, 'InitRun', initId);
    if (!initId || owner?.scope !== 'InitRun') return false;
    if (timing?.departureWindow && !sameOfflineOwner(owner, timing.departureWindow.owner)) return false;
    // All recoverable session validation happens before any active slot is changed.
    const parkSessions = this.worldSessions?.preparePark(this.state);
    // A late candidate failure cannot publish this anchor or the detached session snapshot.
    const offline = timing ? timing.departureWindow : this.state.offline ?? null;
    this.savepoint.save(initId);
    this.state.initSnapshots![initId]!.offline = offline;
    parkSessions?.();
    this.discardActiveSlot();
    this.opts.noteTransition();
    return true;
  }

  enterInit(initId: string): boolean | Promise<boolean> {
    this.opts.mutations.assertWriteAuthorized();
    if (typeof this.opts.readTransitionRevision() !== 'number') return false;
    if (this.state.activeInit === initId) return true;
    const routed = this.routeWorldEntry?.('enter', initId);
    if (routed !== undefined) return routed;
    return this.admitsTemporaryWorldEntry(initId, false) && this.enterSelectedWorld(initId, false);
  }

  /** Direct temporary worlds do not own an alternative world image to install. */
  private admitsTemporaryWorldEntry(initId: string, fresh: boolean): boolean {
    const init = this.opts.registry.inits.get(initId);
    if (!init) return true; // The ordinary NotFound path owns that diagnostic.
    const first = fresh || !(this.state.visitedInits ?? []).includes(initId);
    const authored = (init.enterEffects ?? []).filter(block => !block.first || first).flatMap(block => block.effects);
    const rules = [...(init.triggers ?? []), ...this.opts.triggerSystem.getDefinitions()].flatMap(trigger =>
      trigger.on.kind === 'init' && (!trigger.on.initId || trigger.on.initId === initId) ? trigger.effects : []);
    const needsOwner = [...authored, ...rules].find(effect => {
      const dispatch = describeEffectOperation(effect.op)?.dispatch;
      return !dispatch || dispatch === 'story-request' || dispatch === 'timed-grant' || dispatch === 'story-operation' || dispatch === 'unavailable';
    });
    if (!needsOwner) return true;
    this.opts.devLog.record('当前临时会话无法准备该世界线；原局未切换。', { source: 'init', level: 'warning',
      details: `WorldEntryRequiresPreparedOwner:${initId}:${needsOwner.op}` });
    return false;
  }

  private enterSelectedWorld(initId: string, staged: boolean, timing?: WorldTransitionTiming): boolean {
    const init = this.opts.registry.inits.get(initId);
    if (!init) {
      this.opts.devLog.record(`恢复世界线失败：${initId}`, { source: 'init', level: 'error', details: 'NotFound' });
      return false;
    }

    // Validate proposed holder/clock/rules before discarding the current world's projection.
    if (this.state.activeInit === initId) return true;
    const parked = this.state.initSnapshots?.[initId];
    const pendingOffline = parked && timing ? closeOfflineWindow(parked.offline, timing.sampledNow) : parked?.offline;
    let timedRestore: TimedAffectorRestorePlan | undefined;
    let installSessions: (() => void) | undefined;
    try {
      const proposed = parked && this.savepoint.preview(initId, parked);
      if (proposed) installSessions = this.worldSessions?.prepareResume(proposed);
      const savedTiming = parked?.timedEffects;
      if (savedTiming) {
        timedRestore = this.opts.affectorEngine.prepareTimedRestore(savedTiming, initId, proposed!.totalFrames,
          source => timedAffectorOwnerPresent(proposed!, source));
      }
    } catch (error) {
      this.opts.devLog.record('世界线的活动或限时效果无法恢复，当前进度保留', {
        source: 'init', level: 'error', details: error instanceof Error ? error.message : String(error),
      });
      return false;
    }

    try {
      if (this.state.activeInit) {
        if (!this.parkActive(timing)) return false;
      } else this.invalidateRuntimeGeneration();
    } catch (error) {
      this.opts.devLog.record('无法停放当前轮，未切换世界线', { source: 'init', level: 'warning', details: String(error) });
      return false;
    }

    const snapshots = this.state.initSnapshots ?? {};
    const snapshot = snapshots[initId];

    if (snapshot) {
      this.savepoint.restore(initId, snapshot);
      this.state.offline = pendingOffline ?? null;
      this.opts.devLog.record(`回到世界线：${init.name}（恢复进度）`, { source: 'init', level: 'success' });
    } else {
      this.savepoint.clear();
      this.savepoint.seed(init);
      this.opts.devLog.record(`进入世界线：${init.name}`, { source: 'init', level: 'success' });
    }

    this.opts.invalidateTimerLease();
    this.opts.mutations.setState(this.state);
    this.opts.statsService.setState(this.state);
    this.opts.affectorEngine.setState(this.state);
    this.opts.triggerSystem.setState(this.state);

    this.unlockInit(initId);
    this.enterInitOwned(initId, staged, timedRestore, installSessions, Boolean(snapshot));
    this.logInitReachability('世界线可及性：切换世界');
    return true;
  }

  previewRetireInitRun(initId: string): RunRetirementPreview {
    const owner = progressOwner(this.state, 'InitRun', initId);
    if (owner?.scope !== 'InitRun') return { status: 'blocked', reason: 'no-run' };
    const revision = this.opts.readTransitionRevision();
    if (typeof revision !== 'number') return { status: 'blocked', reason: 'pending-progress' };
    const offline = (this.state.activeInit === initId ? this.state : this.state.initSnapshots?.[initId])?.offline;
    const preview = Object.freeze({
      status: 'ready' as const, owner: Object.freeze(owner), revision,
      location: this.state.activeInit === initId ? 'active' as const : 'parked' as const,
      retain: Object.freeze(['全局资产和生涯统计', '世界线解锁和长期记录', '其他世界线及其轮次']),
      remove: Object.freeze(['本轮余额、设施及当前位置', '本轮统计、道具、剧情及活动会话']),
      unclaimedOffline: Boolean(offline && (offline.open || offline.eligibleMs || offline.remainderMs)),
    });
    this.retirementPreviews.add(preview);
    return preview;
  }

  confirmRetireInitRun(preview: RunRetirementPreview): RunRetirementResult {
    this.opts.mutations.assertWriteAuthorized();
    if (preview.status !== 'ready') return { status: 'rejected', reason: preview.reason };
    if (!this.retirementPreviews.delete(preview)) return { status: 'rejected', reason: 'stale-preview' };
    const revision = this.opts.readTransitionRevision();
    if (typeof revision !== 'number') return { status: 'rejected', reason: 'pending-progress' };
    const owner = progressOwner(this.state, 'InitRun', preview.owner.initId);
    if (owner?.scope !== 'InitRun' || owner.progressId !== preview.owner.progressId
        || owner.worldProgressId !== preview.owner.worldProgressId || revision !== preview.revision
        || (this.state.activeInit === owner.initId) !== (preview.location === 'active')) {
      return { status: 'rejected', reason: 'stale-preview' };
    }
    const retired = this.routeImmediateWorldTransition('retire', owner.initId) ?? this.retireSelectedRun(owner.initId);
    return retired ? { status: 'retired', owner } : { status: 'rejected', reason: 'transition-rejected' };
  }

  private retireSelectedRun(initId: string): boolean {
    const owner = progressOwner(this.state, 'InitRun', initId);
    if (owner?.scope !== 'InitRun') return false;
    this.worldSessions?.discard(owner.worldProgressId);
    this.opts.statsService.retireRun(owner.worldProgressId);
    if (this.state.activeInit === initId) this.discardActiveSlot();
    else delete this.state.initSnapshots![initId];
    this.opts.noteTransition();
    return true;
  }

  private discardActiveSlot(): void {
    this.disposeRuntimeForTransition();
    this.opts.invalidateTimerLease();
    this.savepoint.clear();
    this.resetPerInitSubsystems();
  }

  // --- 世界线专属 Trigger ---

  /** @see init-mount.mountInitTriggers */
  mountInitTriggers(initId: string): void {
    mountInitTriggers(this.opts, this.initTriggerGroup, initId);
  }

  /** @see init-mount.unmountInitTriggers */
  unmountInitTriggers(): void {
    unmountInitTriggers(this.opts, this.initTriggerGroup);
  }

  // --- Init 切换辅助 ---
  /** 重置依赖 Init 局部数据的运行时子系统（不碰 PlayerState）。 */
  private resetPerInitSubsystems(): void {
    this.opts.affectorEngine.setState(this.state);
    this.opts.triggerSystem.setState(this.state);
    this.unmountInitTriggers();
    this.opts.eventBus.clearQueue();
    this.opts.clearLocalVisibility();
    this.opts.storyService.clearAllCurrentStories();
    this.opts.devLog.clear();
  }

  private disposeRuntimeForTransition(): void {
    this.worldSessions?.retireActive();
    this.withdrawInformationRevealWatches();
    this.invalidateRuntimeGeneration();
    this.opts.stop();
    this.unmountInitTriggers();
    this.opts.affectorEngine.disposeRuntime();
    this.opts.eventBus.clearQueue();
    this.opts.storyService.clearAllCurrentStories();
  }

  /** 盘点所有世界线的可及性（解锁 + 可见），用于日志审计。 */
  logInitReachability(title: string): void {
    const rows = [...this.opts.registry.inits.values()].map(init => {
      const unlocked = this.state.unlockedInits.includes(init.id);
      const visible = this.opts.getVisibility().inits[init.id] ?? false;
      return `${init.name}${unlocked ? '·已解锁' : '·未解锁'}${visible ? '' : '·不可见'}`;
    });
    this.opts.devLog.record(title, {
      source: 'init',
      level: 'info',
      details: rows.join(' | '),
    });
  }
}
