// ============================================================
// engine/expression/game-num.ts — GameNumSystem（GameNum 数值树宿主 + 区表）
//
// 职责（门面层）：
// - 构造：子系统注入 + 事件订阅（enhancementAdded/Removed、spotTag/Level 变更、
//   extra/resource 变更 → 失效重建）。
// - 状态字段：价值树（gains）、spot 子树、zone 节点、
//   parents / allNodes / zoneNodes 等索引（供 build/tag 模块读写）。
// - 求值入口：evaluate / getGainNode / getResources /
//   evaluateResourceGain /
//   evaluateSpotYield（层级视图含自身 flat/flows；getSpotMultiplier 已删，UI 经
//   buildZoneNode 精确读区节点）。
//
// 树构建见 ./game-num-build.ts，区表维护与 Affector 桥接见 ./game-num-tag.ts，
// 纯求值见 ./game-num-eval.ts。
// ============================================================

import type { GameEvent } from '../types';
import type { GameNumState } from '../contracts/state-query';
import type { EventBus } from '../core/event-bus';
import type { GameNumRegistryContext, GameNumFlowSource } from '../contracts/evaluation-context';
import type { GameNumAffectorContext } from '../contracts/evaluation-context';
import { ResourceReaders } from './resource-readers';
import { ValueSystem } from './value-system';
import type { EngineWitness } from '../core/engine-witness';
import { witnessNumber } from '../core/engine-witness';
import type { WitnessWriter } from '../contracts/witness';
import type { GameNum } from '../contracts/game-num-node';
import type { GameNumEvalDeps } from './game-num-eval';
import { evaluateGameNum } from './game-num-eval';
import type { EntityRef } from './tag-effect';
import type { ZoneNode } from './game-num-internal';
import type { ProjectedZoneRow } from './game-num-tag';
import {
  buildBaseGraph,
  updateResourceOrder,
  buildZoneNode as buildZoneNodeImpl,
  clearGraph,
  rebuildZoneIndex as rebuildZoneIndexImpl,
} from './game-num-build';
import { syncAffectorProjection } from './game-num-tag';
import { markAllDirty, markDirty, markZoneDirty } from './game-num-invalidation';

export type { GameNum } from '../contracts/game-num-node';

type SpotDefinitionChangedEvent = Extract<GameEvent, { type: 'spotDefinitionChanged' }>;

/** GameNumSystem 构造上下文（宿主注入系统与可选事件总线）。 */
export interface GameNumContext {
  valueSystem: ValueSystem;
  registry: GameNumRegistryContext;
  affectorEngine: GameNumAffectorContext;
  eventBus?: EventBus;
  readRuleState?: () => GameNumState;
  witness?: EngineWitness;
}

export class GameNumSystem {
  readonly bus?: EventBus;
  readonly registry: GameNumRegistryContext;
  readonly valueSystem: ValueSystem;
  readonly affectorEngine: GameNumAffectorContext;
  private readonly unsubscribers: (() => void)[] = [];
  private disposed = false;
  private readonly readRuleState?: () => GameNumState;
  private readonly witness?: EngineWitness;

  /** 资源 -> 该资源 primitiveGain 根节点（add 树）。 */
  gains = new Map<string, GameNum>();
  /** spot -> 其多资源产出子树聚合根（spotFull = spotProduct + spotExtra；evaluateSpotYields 用）。 */
  spotSubtrees = new Map<string, GameNum>();
  /** `<spotId>@<resource>` -> Spot 在该资源树中的子树。 */
  spotResourceSubtrees = new Map<string, GameNum>();

  /** Typed target, output and part → actual zone nodes reading that row. */
  zoneIndex = new Map<string, Set<ZoneNode>>();
  /** Node identity, not its debug name, owns outgoing references to parents. */
  parents = new Map<GameNum, Set<GameNum>>();
  /** 所有节点（整树失效用）。 */
  readonly allNodes = new Set<GameNum>();
  /** 所有 zone 节点（rebuildZoneIndex 重建反路由用）。 */
  zoneNodes: ZoneNode[] = [];

  // ---- Phase 6 显式层级树的节点索引（buildAll 填充，key 均为 `<entityId>@<resource>`） ----
  /** spotId@res -> spotFull（flows 挂载点）。 */
  spotFullNodes = new Map<string, GameNum>();
  /** spotId@res -> spotProduct（进上级 areaBase 的 base 链节点）。 */
  spotProductNodes = new Map<string, GameNum>();
  /** spotId@res -> spotExtra（spotFlat + 不进入乘区的 Spot flows）。 */
  spotExtraNodes = new Map<string, GameNum>();
  /** areaId@res -> areaExtra（areaFlat + areaFlows + Σ spotExtra）。 */
  areaExtraNodes = new Map<string, GameNum>();
  /** initId@res -> initExtra（initFlat + initFlows + Σ areaExtra）。 */
  initExtraNodes = new Map<string, GameNum>();
  /** flows 节点 id -> 节点（ensureFlowsNodes 幂等创建用）。 */
  flowsNodeById = new Map<string, Extract<GameNum, { kind: 'affectorFlows' }>>();
  /** 已挂接的连续贡献。存档与业务工作态不持有这些可重建的行。 */
  readonly zoneRows = new Map<string, ProjectedZoneRow[]>();
  readonly zoneRowsByMount = new Map<string, ProjectedZoneRow[]>();

  /** 区表按键路由到当前标签，表达式和 flow 直接指向叶子。 */
  readonly zoneReaders = new ResourceReaders<string>();
  readonly nodeReaders = new ResourceReaders<GameNum>();
  flowNodesByInstance = new Map<string, Set<Extract<GameNum, { kind: 'affectorFlows' }>>>();
  /** (resource, typed target, lane) → indexed, ordered contribution rows by mount. */
  affectorFlowSources = new Map<string, Map<string, GameNumFlowSource[]>>();

  /** 已登记资源集合（Datapack/Affector 产出 + state.resources）。 */
  resourceOrder: readonly string[] = Object.freeze([]);
  state?: GameNumState;

  constructor(ctx: GameNumContext) {
    this.bus = ctx.eventBus;
    this.registry = ctx.registry;
    this.valueSystem = ctx.valueSystem;
    this.affectorEngine = ctx.affectorEngine;
    this.readRuleState = ctx.readRuleState;
    this.witness = ctx.witness;

    if (this.bus) {
      const invalidate = () => this.invalidateProduction();
      this.unsubscribers.push(
        this.bus.on('enhancementAdded', invalidate),
        this.bus.on('enhancementRemoved', invalidate),
        this.bus.on('spotTagChanged', () => {
          this.rebuildZoneIndex(this.readRuleState?.() ?? this.state);
          invalidate();
        }),
        this.bus.on('spotLevelChanged', invalidate),
        this.bus.on('spotDefinitionChanged', event => this.onSpotDefinitionChanged(event)),
        this.bus.on('extraChanged', invalidate),
        this.bus.on('initEntered', invalidate),
      );
    }
    // The actual mutation writer owns resource invalidation; this bus does not repeat it.
    this.unsubscribers.push(this.affectorEngine.setProjectionSink(ids => this.onAffectorInstancesChanged(ids)));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.unsubscribers.splice(0).reverse()) unsubscribe();
    clearGraph(this);
  }

  onResourceChanged(resource: string): void {
    this.zoneReaders.visit(resource, key => markZoneDirty(this, key));
    this.nodeReaders.visit(resource, node => markDirty(this, node));
  }

  /**
   * Affector 实例变化只更新该来源的区记录、flow 与缓存。
   */
  onAffectorInstancesChanged(instanceIds: readonly string[]): void {
    if (!this.state) return;
    syncAffectorProjection(this, instanceIds);
  }

  /** Registry 已提交单个 Spot 后，重建整个数值图。 */
  onSpotDefinitionChanged(_event: SpotDefinitionChangedEvent): void {
    if (!this.disposed) this.rebuildGraph(this.state);
  }

  private evalDeps(): GameNumEvalDeps {
    return {
      valueSystem: this.valueSystem,
      registry: this.registry,
      affectorFlowSources: this.affectorFlowSources,
      zoneRows: this.zoneRows,
    };
  }

  // ---------------- 构建（委托 ./game-num-build.ts） ----------------

  buildAll(state?: GameNumState): void {
    if (!this.disposed) this.rebuildGraph(state);
  }

  private rebuildGraph(state?: GameNumState): void {
    buildBaseGraph(this, state);
    if (state) syncAffectorProjection(this);
    updateResourceOrder(this);
  }

  buildZoneNode(scope: EntityRef, part: 'flat' | 'mul', resource?: string): ZoneNode {
    return buildZoneNodeImpl(this, scope, part, resource);
  }

  rebuildZoneIndex(state = this.state): void {
    if (!this.disposed) rebuildZoneIndexImpl(this, state);
  }

  // ---------------- 脏位 ----------------

  /** 整表失效（结构变化调用）。 */
  invalidateProduction(): void {
    markAllDirty(this);
  }

  // ---------------- 求值入口 ----------------

  evaluate(node: GameNum, state: GameNumState, writer?: WitnessWriter): number {
    // A draft must not write a published cache, nor may a reentrant read of the
    // published state clear dirty bits that protect the pending installation.
    const useCache = !this.disposed && state === this.state && this.allNodes.has(node) && !this.bus?.preparing;
    return evaluateGameNum(node, state, this.evalDeps(), useCache, writer, this.witness?.cache);
  }

  getGainNode(resource: string): GameNum | undefined {
    return this.gains.get(resource);
  }

  /** 当前已构建产出的资源清单（tick-system 遍历用）。 */
  getResources(): readonly string[] {
    return this.resourceOrder;
  }

  evaluateResourceGain(resource: string, state: GameNumState, purpose: 'production' | 'query' = 'query', productionWriter?: WitnessWriter): number {
    const writer = purpose === 'production' ? productionWriter : this.witness?.numeric(resource, 'query');
    const node = this.gains.get(resource);
    if (!node && writer) writer.step({ kind: 'not-run', reason: 'no-resource-node' });
    const value = node ? this.evaluate(node, state, writer) : 0;
    if (purpose === 'query' && writer) writer.finish(witnessNumber(value));
    return value;
  }

  evaluateSpotYield(spotId: string, state: GameNumState): number {
    const node = this.spotSubtrees.get(spotId);
    if (!node) return 0;
    return this.evaluate(node, state);
  }

  evaluateSpotYields(spotId: string, state: GameNumState): Readonly<Record<string, number>> {
    const result: Record<string, number> = {};
    for (const [key, node] of this.spotResourceSubtrees) {
      if (!key.startsWith(`${spotId}@`)) continue;
      const resource = key.slice(spotId.length + 1);
      const writer = this.witness?.numeric(resource, 'query', spotId);
      const value = this.evaluate(node, state, writer);
      if (writer) writer.finish(witnessNumber(value));
      if (value !== 0) result[resource] = value;
    }
    return result;
  }

  }
