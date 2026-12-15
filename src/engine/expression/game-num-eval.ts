// ============================================================
// engine/game-num-eval.ts — GameNum 节点纯求值
// evaluateGameNum：按节点语义递归求值（const/expr/add/sub/mul/owned/
// zone/affectorFlows）。从 game-num.ts 抽出，便于对最末端求值语义独立测试。
//
// 节点级运行时字段（挂载在 GameNum 上，由宿主 GameNumSystem 维护）：
//   dirty    标记该节点是否需要重算（源变动时由宿主标记，读取到 dirty 才重算）
//   cached   上次求值结果缓存（仅 dirty===false 时有效）
//
// zone 和 flow 节点从 Affector 的局内投影取贡献，业务状态只提供表达式求值输入。
//
// 侵入点（动态数据）都作为参数传入：
//   state   PlayerState（懒读取，不缓存）
//   其余上下文由宿主注入（valueSystem / registry / zoneRows / affectorFlowSources）。
// ============================================================

import type { WitnessStepKey, WitnessWriter } from '../contracts/witness';
import { witnessNumber } from '../core/engine-witness';
import { ValueExpression, AffectorFlow } from '../types';
import type { GameNumState } from '../contracts/state-query';
import { ValueSystem } from './value-system';
import type { AffectorFlowTarget } from '../contracts/affector';
import type { GameNumFlowSource } from '../contracts/evaluation-context';
import type { GameNumRegistryContext } from '../contracts/evaluation-context';
import { qualifyTagPath, TagPath } from '../core/tag';
import { EntityRef, TagEffectRecord, zoneRoutesFor } from './tag-effect';

/** 乘区上下限夹取区间（bound 记录合并结果，zone 求值时对 mul 结果夹取）。 */
export interface ZoneBound {
  min: number;
  max: number;
  source?: string;
}

export interface GNAttrs {
  /** 节点级脏位：true 表示下次读取需重算。 */
  dirty?: boolean;
  /** 上次求值缓存（dirty===false 时有效）。 */
  cached?: number;
}

/** GameNum 节点类型。
 * 组合算子：add/sub/mul（多叉，从左到右折叠）。
 * 叶子：const/expr/owned/affectorFlows/
 * zone（按作用目标聚合的 flat 区 / mul 区，求值统一走挂载投影 aggregateZone）。
 * 整棵树必须为无环图（节点仅持子节点引用，无反向引用）。 */
export type GameNum =
  | (GNAttrs & { id: string; kind: 'const'; value: number })
  | (GNAttrs & { id: string; kind: 'expr'; expr: ValueExpression })
  | (GNAttrs & { id: string; kind: 'add' | 'sub' | 'mul'; children: GameNum[] })
  | (GNAttrs & { id: string; kind: 'owned'; spotId: string })
  | (GNAttrs & { id: string; kind: 'affectorFlows'; resource: string; target: AffectorFlowTarget; lane: 'product' | 'extra' })
  | (GNAttrs & { id: string; kind: 'zone'; scope: EntityRef; part: 'flat' | 'mul'; resource?: string });

export interface GameNumEvalDeps {
  valueSystem: ValueSystem;
  registry: GameNumRegistryContext;
  affectorFlowSources: ReadonlyMap<string, ReadonlyMap<string, readonly GameNumFlowSource[]>>;
  zoneRows: ReadonlyMap<string, readonly TagEffectRecord[]>;
}

/** 取实体 tags（spot 按「有效 tags」= 声明 + 运行时增撤，docs-824/08 T6；其余读声明；自下而上聚合用）。 */
const entityTagsOf = (ref: EntityRef, deps: GameNumEvalDeps, state: GameNumState): TagPath[] => {
  if (ref.kind === 'spot') {
    return deps.registry.effectiveSpotTags(ref.id, state.spotTagOverrides);
  }
  let def: { tags?: TagPath[] } | undefined;
  switch (ref.kind) {
    case 'area':
      def = deps.registry.areas.get(ref.id) as { tags?: TagPath[] } | undefined;
      break;
    case 'init':
      def = deps.registry.inits.get(ref.id) as { tags?: TagPath[] } | undefined;
      break;
    case 'enhancement':
      def = deps.registry.enhancements.get(ref.id) as { tags?: TagPath[] } | undefined;
      break;
  }
  return (def?.tags ?? []).map(tag => qualifyTagPath(tag, deps.registry.tagOwnerOf?.(ref.id) ?? 'base'));
};

/** 把 TagEffectRecord.value（number 或 const/expr 节点）解析为数值。 */
function resolveRecordValue(v: number | GameNum | undefined, state: GameNumState, vs: ValueSystem, writer?: WitnessWriter): number {
  if (typeof v === 'number') return v;
  if (v && v.kind === 'const') return v.value;
  if (v && v.kind === 'expr') return vs.evaluate(v.expr, state, writer);
  return 0;
}

/** 在当前资源树的一个 zone 上按确定顺序折叠已挂接的行。 */
function aggregateZone(
  records: Iterable<TagEffectRecord>,
  state: GameNumState,
  resource: string | undefined,
  part: 'flat' | 'mul',
  vs: ValueSystem,
  writer?: WitnessWriter,
): number {
  if (part === 'flat') {
    let sum = 0;
    for (const r of records) {
      if (r.category !== 'flat' || (r.resource !== undefined && r.resource !== resource)) continue;
      const operand = resolveRecordValue(r.value, state, vs, writer);
      const next = sum + operand;
      if (writer) writer.step({ kind: 'fold', op: 'add', lane: 'flat', before: witnessNumber(sum), operand: witnessNumber(operand),
        after: witnessNumber(next), route: r.route, contributedBy: r.witness });
      sum = next;
    }
    return sum;
  }
  let lo = -Infinity;
  let hi = Infinity;
  let addMulSum = 0;
  const customGroups = new Map<string, number>();
  for (const r of records) {
    if (r.resource !== undefined && r.resource !== resource) continue;
    if (r.category === 'mul') {
      const value = resolveRecordValue(r.value, state, vs, writer);
      const next = addMulSum + (value - 1);
      if (writer) writer.step({ kind: 'fold', op: 'add-increment-from-factor', lane: 'default-multiplier',
        before: witnessNumber(addMulSum), operand: witnessNumber(value), after: witnessNumber(next), route: r.route, contributedBy: r.witness });
      addMulSum = next;
    } else if (r.category === 'custom' && r.multiplierId) {
      const value = resolveRecordValue(r.value, state, vs, writer);
      const prior = customGroups.get(r.multiplierId) ?? 1;
      const next = prior * value;
      if (writer) writer.step({ kind: 'fold', op: 'mul', lane: 'custom-group', group: r.multiplierId,
        before: witnessNumber(prior), operand: witnessNumber(value), after: witnessNumber(next), route: r.route, contributedBy: r.witness });
      customGroups.set(r.multiplierId, next);
    } else if (r.category === 'bound') {
      lo = Math.max(lo, r.min ?? -Infinity);
      hi = Math.min(hi, r.max ?? Infinity);
      if (writer) writer.step({ kind: 'bound', route: r.route ?? r.id, contributedBy: r.witness,
        min: r.min === undefined ? undefined : witnessNumber(r.min), max: r.max === undefined ? undefined : witnessNumber(r.max) });
    }
  }
  let product = 1 + addMulSum;
  if (writer) writer.step({ kind: 'fold', op: 'add', lane: 'default-to-factor', before: 1, operand: witnessNumber(addMulSum), after: witnessNumber(product) });
  for (const [group, value] of customGroups) {
    const next = product * value;
    if (writer) writer.step({ kind: 'fold', op: 'mul', lane: 'group-combine', group,
      before: witnessNumber(product), operand: witnessNumber(value), after: witnessNumber(next) });
    product = next;
  }
  const conflict = lo > hi;
  const result = conflict ? product : Math.min(Math.max(product, lo), hi);
  if (writer && (lo !== -Infinity || hi !== Infinity)) writer.step({
    kind: 'clamp', before: witnessNumber(product), after: witnessNumber(result),
    min: lo === -Infinity ? undefined : witnessNumber(lo), max: hi === Infinity ? undefined : witnessNumber(hi),
    ...(conflict ? { conflict: true } : {}),
  });
  return result;
}

/** Keep references to other worlds valid but dormant. No missing/cross-world target falls back to root. */
function inProductionWorld(target: EntityRef | AffectorFlowTarget, state: GameNumState, registry: GameNumRegistryContext): boolean {
  const current = state.activeInit;
  if (current === undefined) return true; // explicit standalone engine fixture
  if (target.kind === 'root' || target.kind === 'global') return !!current;
  switch (target.kind) {
    case 'init': return current === target.id;
    case 'area': return registry.areas.get(target.id)?.initId === current;
    case 'spot': {
      const area = registry.spots.get(target.id)?.areaId;
      return area !== undefined && registry.areas.get(area)?.initId === current;
    }
    default: return false;
  }
}

function zoneValue(node: GameNum & { kind: 'zone' }, state: GameNumState, deps: GameNumEvalDeps, writer?: WitnessWriter): number {
  if (!inProductionWorld(node.scope, state, deps.registry)) {
    if (writer) writer.step({ kind: 'not-run', reason: 'zone-outside-world' });
    return node.part === 'flat' ? 0 : 1;
  }
  const tags = entityTagsOf(node.scope, deps, state);
  const routes = zoneRoutesFor(node.scope, tags);
  function* records() {
    for (const route of routes) yield* deps.zoneRows.get(route) ?? [];
  }
  return aggregateZone(records(), state, node.resource, node.part, deps.valueSystem, writer);
}

/** One actual evaluator. The optional recorder can never force a cache miss or an extra node read. */
export function evaluateGameNum(node: GameNum, state: GameNumState, deps: GameNumEvalDeps, useCache = true,
  writer?: WitnessWriter, cacheEvidence?: WeakMap<object, WitnessStepKey>): number {
  if (useCache && node.dirty === false && node.cached !== undefined) {
    if (writer) writer.step({ kind: 'cache', node: node.id, value: witnessNumber(node.cached), origin: cacheEvidence?.get(node) ?? 'not-recorded' });
    return node.cached;
  }
  const value = switchEval(node, state, deps, useCache, writer, cacheEvidence);
  const at = writer?.step({ kind: 'node', node: node.id, op: node.kind, value: witnessNumber(value) });
  if (useCache) {
    node.cached = value;
    node.dirty = false;
    if (cacheEvidence) {
      if (at) cacheEvidence.set(node, at); else cacheEvidence.delete(node);
    }
  }
  return value;
}

function switchEval(node: GameNum, state: GameNumState, deps: GameNumEvalDeps, useCache: boolean,
  writer?: WitnessWriter, cacheEvidence?: WeakMap<object, WitnessStepKey>): number {
  switch (node.kind) {
    case 'const': return node.value;
    case 'expr': return deps.valueSystem.evaluate(node.expr, state, writer);
    case 'add': case 'sub': case 'mul': {
      const op = node.kind;
      let value = op === 'mul' ? 1 : 0;
      const children = node.children;
      let start = 0;
      if (op === 'sub' && children.length > 0) {
        value = evaluateGameNum(children[0], state, deps, useCache, writer, cacheEvidence);
        start = 1;
      }
      for (let index = start; index < children.length; index++) {
        const operand = evaluateGameNum(children[index], state, deps, useCache, writer, cacheEvidence);
        const next = op === 'add' ? value + operand : op === 'mul' ? value * operand : value - operand;
        if (writer) writer.step({ kind: 'fold', op, lane: 'node', node: node.id, before: witnessNumber(value),
          operand: witnessNumber(operand), after: witnessNumber(next) });
        value = next;
      }
      return value;
    }
    case 'owned': {
      const level = state.spotLevels[node.spotId] ?? 0;
      if (writer) writer.step({ kind: 'input', source: 'spotLevel', key: node.spotId, value: witnessNumber(level) });
      return level > 0 ? 1 : 0;
    }
    case 'zone': return zoneValue(node, state, deps, writer);
    case 'affectorFlows': return evaluateAffectorFlowsNode(node, state, deps, writer);
  }
}

/** 只读已生效的投影。不存在索引桶表示没有贡献，不扫描挂载兜底。 */
export function evaluateAffectorFlowsNode(node: GameNum & { kind: 'affectorFlows' }, state: GameNumState, deps: GameNumEvalDeps,
  writer?: WitnessWriter): number {
  if (!inProductionWorld(node.target, state, deps.registry)) {
    if (writer) writer.step({ kind: 'not-run', reason: 'target-outside-world' });
    return 0;
  }
  let sum = 0;
  const key = flowBucketKey(node.resource, node.target, node.lane);
  const sources = deps.affectorFlowSources.get(key);
  if (!sources && writer) writer.step({ kind: 'not-run', reason: 'no-active-contributors' });
  for (const flows of sources?.values() ?? []) {
    for (const { flow, witness } of flows) {
      const operand = resolveFlowValue(flow, state, deps.valueSystem, writer);
      const next = sum + operand;
      if (writer) writer.step({ kind: 'fold', op: 'add', lane: node.lane, before: witnessNumber(sum),
        operand: witnessNumber(operand), after: witnessNumber(next), route: key, contributedBy: witness, target: node.target });
      sum = next;
    }
  }
  return sum;
}

/** A Spot and Area with the same text ID do not share a bucket. */
export function flowBucketKey(resource: string, target: AffectorFlowTarget, lane: 'product' | 'extra'): string {
  return JSON.stringify([resource, target.kind, target.kind === 'root' ? null : target.id, lane]);
}

export function resolveFlowValue(flow: AffectorFlow, state: GameNumState, valueSystem: ValueSystem, writer?: WitnessWriter): number {
  const value = flow.value;
  if (typeof value === 'number') return value;
  return valueSystem.evaluate(value, state, writer);
}
