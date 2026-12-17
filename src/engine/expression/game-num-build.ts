// ============================================================
// engine/expression/game-num-build.ts — GameNumSystem 树构建
// 从 game-num.ts 拆出：buildAll / buildResourceGain（显式四级层级树）
//   / buildZoneNode / rebuildZoneIndex / registerZoneNode
//   / attachAffectorFlow / scopeTags / setParent / collect
//
// Phase 6 起每资源一棵显式层级树（tree-design.md §2）：
//   primitiveGain:<res> = globalProduct + globalFlat + globalFlows
//   globalProduct = (Σ initFull) × globalMulZone（决策项 2：乘完整值）
//   initFull  = (Σ areaProduct) × initMulZone + initExtra
//   areaFull  = (Σ spotProduct) × areaMulZone + areaExtra
//   spotFull  = spotBase × spotMulZone + spotExtra
// 乘区只乘下一级 base 链（spotProduct / areaProduct 进上级 base 和，逐级连乘）；
// flat / 普通 flows 不进乘区，经 spotExtra / areaExtra / initExtra 直加到总产出；
// Spot 功能生成的主产出 flow 进入 spotProduct 的 base 链。
// spotFull / areaFull / initFull 为层级视图节点，额外项经 Extra 节点进入上级。
// ============================================================

import type { Value, ValueExpression } from '../types';
import type { GameEvent } from '../types/index';
import type { GameNumState } from '../contracts/state-query';
import type { AffectorFlow, AffectorFlowTarget } from '../contracts/affector';
import type { GameNumSystem } from './game-num';
import { zoneReaderKey, type GameNum, type ZoneNode } from './game-num-internal';
import { qualifyTagPath, TagPath } from '../core/tag';
import { EntityRef, zoneRoutesFor } from './tag-effect';
import { markDirty, syncAffectorProjection } from './game-num-tag';
import { ANY_RESOURCE_INPUT, type ResourceInput } from './resource-readers';

type SpotDefinitionChangedEvent = Extract<GameEvent, { type: 'spotDefinitionChanged' }>;

// ---- 构建 ----

export function clearGraph(system: GameNumSystem): void {
  system.state = undefined;
  system.gains.clear();
  system.spotSubtrees.clear();
  system.spotResourceSubtrees.clear();
  system.zoneIndex.clear();
  system.parents.clear();
  system.allNodes.clear();
  system.zoneNodes = [];
  system.zoneRows.clear();
  system.zoneRowsByMount.clear();
  system.zoneReaders.clear();
  system.spotProductNodes.clear();
  system.spotFullNodes.clear();
  system.spotExtraNodes.clear();
  system.areaExtraNodes.clear();
  system.initExtraNodes.clear();
  system.flowsNodeById.clear();
  system.nodeReaders.clear();
  system.flowNodesByInstance.clear();
  system.affectorFlowSources.clear();
  system.resourceOrder = Object.freeze([]);
  zoneNodeMaps.delete(system);
}

export function buildAll(system: GameNumSystem, state?: GameNumState): void {
  clearGraph(system);
  system.state = state;
  const resourceSet = new Set<string>();
  if (system.registry.resourceDefinitions) for (const r of system.registry.resourceDefinitions.keys()) resourceSet.add(r);
  if (state?.resources) for (const r of Object.keys(state.resources)) resourceSet.add(r);
  if (state?.globalResources) for (const r of Object.keys(state.globalResources)) resourceSet.add(r);
  for (const resource of system.affectorEngine.getFlowResources?.() ?? []) resourceSet.add(resource);
  for (const spot of system.registry.spots.values()) {
    for (const fn of spot.functionalities ?? []) {
      if ((fn.kind === 'flow' || fn.kind === 'linearYield') && fn.resource) resourceSet.add(fn.resource);
    }
  }
  for (const enhancement of system.registry.enhancements.values()) {
    for (const fn of enhancement.addsFunctionalities ?? []) {
      if ((fn.kind === 'flow' || fn.kind === 'linearYield') && fn.resource) resourceSet.add(fn.resource);
    }
  }
  for (const res of resourceSet) {
    system.gains.set(res, buildResourceGain(system, res));
  }
  rebuildSpotSubtreeIndex(system);
  if (state) syncAffectorProjection(system);
  updateResourceOrder(system);
}

function updateResourceOrder(system: GameNumSystem): void {
  const declared = [...(system.registry.resourceDefinitions?.keys() ?? [])];
  const known = new Set(declared);
  const extras = [...system.gains.keys()].filter(id => !known.has(id)).sort();
  system.resourceOrder = Object.freeze([...declared, ...extras]);
}

/**
 * 每资源一棵层级树。spot 子树在所有资源树中统一构建（无跨树 DAG 共享）：
 * Spot 的基础资源产出已经统一移入 Affector flows；每棵资源树都建立所有 Spot
 * 的零基础子树，以便挂载到 Spot 的跨资源 flows 能进入对应的层级节点。
 */
export function buildResourceGain(system: GameNumSystem, resource: string): GameNum {
  const root: GameNum = { id: `primitiveGain:${resource}`, kind: 'add', children: [] };

  const globalMulZone = buildZoneNode(system, { kind: 'global', id: '*' }, 'mul', resource);
  const initSum: GameNum = { id: `initSum:${resource}`, kind: 'add', children: [] };
  const globalProduct: GameNum = {
    id: `globalProduct:${resource}`,
    kind: 'mul',
    children: [initSum, globalMulZone],
  };
  const globalFlatZone = buildZoneNode(system, { kind: 'global', id: '*' }, 'flat', resource);
  const globalFlows = createFlowsNode(system, { kind: 'root' }, resource);
  root.children.push(globalProduct, globalFlatZone, globalFlows);
  setParent(system, initSum, globalProduct);
  setParent(system, globalMulZone, globalProduct);
  setParent(system, globalProduct, root);
  setParent(system, globalFlatZone, root);
  setParent(system, globalFlows, root);

  for (const init of system.registry.inits?.values() ?? []) {
    initSum.children.push(buildInitNode(system, init.id, resource, initSum));
  }
  // 孤儿 spot（无 area/init 链，registry 可只声明 spots）：Spot 级 Extra 直挂根。
  for (const spot of system.registry.spots.values()) {
    if (system.spotFullNodes.has(`${spot.id}@${resource}`)) continue;
    const built = buildSpotNode(system, spot.id, resource);
    root.children.push(built.spotProduct, built.spotExtra);
    setParent(system, built.spotProduct, root);
    setParent(system, built.spotExtra, root);
  }
  collect(system, root);
  return root;
}

function buildInitNode(system: GameNumSystem, initId: string, resource: string, initSum: GameNum): GameNum {
  const initBase: GameNum = { id: `initBase:${initId}:${resource}`, kind: 'add', children: [] };
  const initMulZone = buildZoneNode(system, { kind: 'init', id: initId }, 'mul', resource);
  const initProduct: GameNum = {
    id: `initProduct:${initId}:${resource}`,
    kind: 'mul',
    children: [initBase, initMulZone],
  };
  const initFlatZone = buildZoneNode(system, { kind: 'init', id: initId }, 'flat', resource);
  const initExtra: GameNum = { id: `initExtra:${initId}:${resource}`, kind: 'add', children: [initFlatZone] };
  system.initExtraNodes.set(`${initId}@${resource}`, initExtra);
  const initFull: GameNum = {
    id: `init:${initId}:${resource}`,
    kind: 'add',
    children: [initProduct, initExtra],
  };
  setParent(system, initBase, initProduct);
  setParent(system, initMulZone, initProduct);
  setParent(system, initProduct, initFull);
  setParent(system, initFlatZone, initExtra);
  setParent(system, initExtra, initFull);
  setParent(system, initFull, initSum);
  collect(system, initFull);

  for (const area of system.registry.areas?.values() ?? []) {
    if (area.initId !== initId) continue;
    initBase.children.push(buildAreaNode(system, area.id, resource, initBase, initExtra));
  }
  return initFull;
}

function buildAreaNode(
  system: GameNumSystem,
  areaId: string,
  resource: string,
  initBase: GameNum,
  initExtra: Extract<GameNum, { children: GameNum[] }>,
): GameNum {
  const areaBase: GameNum = { id: `areaBase:${areaId}:${resource}`, kind: 'add', children: [] };
  const areaMulZone = buildZoneNode(system, { kind: 'area', id: areaId }, 'mul', resource);
  const areaProduct: GameNum = {
    id: `areaProduct:${areaId}:${resource}`,
    kind: 'mul',
    children: [areaBase, areaMulZone],
  };
  const areaFlatZone = buildZoneNode(system, { kind: 'area', id: areaId }, 'flat', resource);
  const areaExtra: GameNum = { id: `areaExtra:${areaId}:${resource}`, kind: 'add', children: [areaFlatZone] };
  system.areaExtraNodes.set(`${areaId}@${resource}`, areaExtra);
  initExtra.children.push(areaExtra);
  const areaFull: GameNum = {
    id: `area:${areaId}:${resource}`,
    kind: 'add',
    children: [areaProduct, areaExtra],
  };
  setParent(system, areaBase, areaProduct);
  setParent(system, areaMulZone, areaProduct);
  setParent(system, areaProduct, areaFull);
  setParent(system, areaProduct, initBase);
  setParent(system, areaFlatZone, areaExtra);
  setParent(system, areaExtra, areaFull);
  setParent(system, areaExtra, initExtra);
  collect(system, areaFull);

  for (const spot of system.registry.spots.values()) {
    if (spot.areaId !== areaId) continue;
    const built = buildSpotNode(system, spot.id, resource);
    areaBase.children.push(built.spotProduct);
    setParent(system, built.spotProduct, areaBase);
    areaExtra.children.push(built.spotExtra);
    setParent(system, built.spotExtra, areaExtra);
  }
  return areaProduct;
}

interface BuiltSpot {
  spotProduct: GameNum;
  spotExtra: GameNum;
}

export function buildSpotNode(system: GameNumSystem, spotId: string, resource: string): BuiltSpot {
  const owned: GameNum = { id: `owned:${spotId}`, kind: 'owned', spotId };
  const spotBase: GameNum = { id: `spotBase:${spotId}:${resource}`, kind: 'add', children: [] };

  const spotMulZone = buildZoneNode(system, { kind: 'spot', id: spotId }, 'mul', resource);
  const spotProduct: GameNum = {
    id: `spotProduct:${spotId}:${resource}`,
    kind: 'mul',
    children: [spotBase, spotMulZone],
  };
  // Spot 区表 flat 受 owned 门控；Spot-mounted flow 在求值时按 mount 的 Spot 等级门控。
  const spotExtraChildren: GameNum[] = [];
  const spotFlatZone = buildZoneNode(system, { kind: 'spot', id: spotId }, 'flat', resource);
  const gatedFlat: GameNum = {
    id: `spotFlatGated:${spotId}:${resource}`,
    kind: 'mul',
    children: [owned, spotFlatZone],
  };
  setParent(system, owned, gatedFlat);
  setParent(system, spotFlatZone, gatedFlat);
  spotExtraChildren.push(gatedFlat);
  const spotExtra: GameNum = { id: `spotExtra:${spotId}:${resource}`, kind: 'add', children: spotExtraChildren };
  setParent(system, spotExtraChildren[0], spotExtra);
  const spotFull: GameNum = {
    id: `spot:${spotId}:${resource}`,
    kind: 'add',
    children: [spotProduct, spotExtra],
  };
  setParent(system, spotBase, spotProduct);
  setParent(system, spotMulZone, spotProduct);
  setParent(system, spotProduct, spotFull);
  setParent(system, spotExtra, spotFull);
  collect(system, spotFull);
  system.spotFullNodes.set(`${spotId}@${resource}`, spotFull);
  system.spotProductNodes.set(`${spotId}@${resource}`, spotProduct);
  system.spotExtraNodes.set(`${spotId}@${resource}`, spotExtra);
  system.spotResourceSubtrees.set(`${spotId}@${resource}`, spotFull);
  return { spotProduct, spotExtra };
}

function rebuildSpotSubtreeIndex(system: GameNumSystem): void {
  system.spotSubtrees.clear();
  const bySpot = new Map<string, GameNum[]>();
  for (const [key, node] of system.spotResourceSubtrees) {
    const at = key.lastIndexOf('@');
    const spotId = at >= 0 ? key.slice(0, at) : key;
    const list = bySpot.get(spotId) ?? [];
    list.push(node);
    bySpot.set(spotId, list);
  }
  for (const [spotId, nodes] of bySpot) {
    if (nodes.length === 1) {
      system.spotSubtrees.set(spotId, nodes[0]);
      continue;
    }
    const aggregate: GameNum = { id: `spotTotal:${spotId}`, kind: 'add', children: nodes };
    system.spotSubtrees.set(spotId, aggregate);
    collect(system, aggregate);
    for (const node of nodes) setParent(system, node, aggregate);
  }
}

// ---- flows 节点动态创建（Affector 挂载 → 层级分发，Phase 6） ----

type FlowNode = Extract<GameNum, { kind: 'affectorFlows' }>;

function createFlowsNode(
  system: GameNumSystem, target: AffectorFlowTarget, resource: string, lane: 'product' | 'extra' = 'extra',
): FlowNode {
  const targetId = target.kind === 'root' ? null : target.id;
  const id = JSON.stringify(['flows', target.kind, targetId, resource, lane]);
  const existing = system.flowsNodeById.get(id);
  if (existing) return existing;
  const node: FlowNode = { id, kind: 'affectorFlows', resource, target, lane };
  system.flowsNodeById.set(id, node);
  return node;
}

/** The declaration controls placement. An unavailable target must never contribute at the root. */
export function attachAffectorFlow(system: GameNumSystem, flow: AffectorFlow): FlowNode | undefined {
  const { resource, target = { kind: 'root' }, lane = 'extra' } = flow;
  if (!system.gains.has(resource)) {
    const gain = buildResourceGain(system, resource);
    system.gains.set(resource, gain);
    updateResourceOrder(system);
    for (const spotId of system.registry.spots.keys()) {
      const next = system.spotResourceSubtrees.get(`${spotId}@${resource}`);
      if (!next) continue;
      const current = system.spotSubtrees.get(spotId);
      if (!current) system.spotSubtrees.set(spotId, next);
      else if (current.id === `spotTotal:${spotId}`) appendChild(system, current, next);
      else {
        const aggregate: GameNum = { id: `spotTotal:${spotId}`, kind: 'add', children: [current, next] };
        system.spotSubtrees.set(spotId, aggregate);
        setParent(system, current, aggregate);
        setParent(system, next, aggregate);
        collect(system, aggregate);
      }
    }
  }
  const node = createFlowsNode(system, target, resource, lane);
  if (system.parents.get(node)?.size) return node;
  let parent: GameNum | undefined;
  if (target.kind === 'root') parent = system.gains.get(resource);
  else {
    const childKey = `${target.id}@${resource}`;
    switch (target.kind) {
      case 'spot':
        if (lane === 'product') {
          const product = system.spotProductNodes.get(childKey);
          parent = product?.kind === 'mul' ? product.children.find(child => child.id.startsWith('spotBase:')) : undefined;
        } else parent = system.spotExtraNodes.get(childKey);
        break;
      case 'area': parent = system.areaExtraNodes.get(childKey); break;
      case 'init': parent = system.initExtraNodes.get(childKey); break;
    }
  }
  if (!parent) return undefined;
  appendChild(system, parent, node);
  collect(system, node);
  return node;
}

// ---- zone 节点 ----

/** zone 节点 id -> 节点去重表（仅 build 模块内部；按 system 隔离，buildAll 重建时整表换新。
 * 运行期 buildZoneNode 复用同一表，保证 UI/测试读到与树内相同的节点实例）。 */
const zoneNodeMaps = new WeakMap<GameNumSystem, Map<string, ZoneNode>>();

function zoneNodeMap(system: GameNumSystem): Map<string, ZoneNode> {
  let map = zoneNodeMaps.get(system);
  if (!map) {
    map = new Map();
    zoneNodeMaps.set(system, map);
  }
  return map;
}

export function buildZoneNode(system: GameNumSystem, scope: EntityRef, part: 'flat' | 'mul', resource?: string): ZoneNode {
  const id = JSON.stringify(['zone', scope.kind, scope.id, part, resource ?? null]);
  const byId = zoneNodeMap(system);
  const existing = byId.get(id);
  if (existing) return existing;
  const node: ZoneNode = {
    id,
    kind: 'zone' as const,
    scope,
    part,
    ...(resource ? { resource } : {}),
  };
  registerZoneNode(system, node);
  system.allNodes.add(node);
  system.zoneNodes.push(node);
  byId.set(id, node);
  return node;
}

export function rebuildZoneIndex(system: GameNumSystem, state?: GameNumState): void {
  system.zoneIndex.clear();
  for (const n of system.zoneNodes) registerZoneNode(system, n, state);
}

/** A structural content change invalidates the graph; resource writes never enter this path. */
export function applySpotDefinitionChange(system: GameNumSystem, _event: SpotDefinitionChangedEvent): void {
  buildAll(system, system.state);
}

function appendChild(system: GameNumSystem, parent: GameNum, child: GameNum): void {
  if (parent.kind !== 'add' || parent.children.includes(child)) return;
  parent.children.push(child);
  setParent(system, child, parent);
}

function registerZoneNode(system: GameNumSystem, node: ZoneNode, state = system.state): void {
  function add(key: string) {
    let nodes = system.zoneIndex.get(key);
    if (!nodes) system.zoneIndex.set(key, nodes = new Set());
    nodes.add(node);
  }
  for (const route of zoneRoutesFor(node.scope, scopeTags(system, node.scope, state))) {
    add(zoneReaderKey(route, node.part));
    if (node.resource !== undefined) add(zoneReaderKey(route, node.part, node.resource));
  }
}

function scopeTags(system: GameNumSystem, scope: EntityRef, state?: GameNumState): TagPath[] {
  interface TaggedDef { tags?: TagPath[] }
  // Spot 按「有效 tags」派生（声明 + 运行时增撤，docs-824/08 T6）；其余实体仍读声明
  if (scope.kind === 'spot') {
    return system.registry.effectiveSpotTags(scope.id, state?.spotTagOverrides);
  }
  let def: TaggedDef | undefined;
  switch (scope.kind) {
    case 'area': def = system.registry.areas.get(scope.id) as TaggedDef | undefined; break;
    case 'init': def = system.registry.inits.get(scope.id) as TaggedDef | undefined; break;
    case 'enhancement': def = system.registry.enhancements.get(scope.id) as TaggedDef | undefined; break;
    case 'global': break;
  }
  return (def?.tags ?? []).map(tag => qualifyTagPath(tag, system.registry.tagOwnerOf?.(scope.id) ?? 'base'));
}

export function setParent(system: GameNumSystem, child: GameNum, parent: GameNum): void {
  const parents = system.parents.get(child) ?? new Set<GameNum>();
  if (parents.has(parent)) return;
  parents.add(parent);
  system.parents.set(child, parents);
  // This is a new edge, even if the child was already dirty.
  if (system.allNodes.has(parent)) markDirty(system, parent);
}

export function collect(system: GameNumSystem, node: GameNum): void {
  if (system.allNodes.has(node)) return;
  system.allNodes.add(node);
  if (node.kind === 'expr') system.nodeReaders.update(node, exprResourceDepsOf(node.expr), 1);
  const kids: GameNum[] = node.kind === 'add' || node.kind === 'sub' || node.kind === 'mul' ? node.children : [];
  for (const c of kids) collect(system, c);
}

// ---- 内部：表达式输入资源提取 ----

/** Resource IDs are canonical account inputs. Unknown Funclet dependencies remain conservative. */
function valueResourceDeps(val: Value, out: Set<ResourceInput>): void {
  // shortcut: funclets invalidate on any resource change until their dependencies are indexed.
  if (val.source === 'funclet') out.add(ANY_RESOURCE_INPUT);
  if (val.source !== 'res') return;
  const id = String(val.params.resource ?? '');
  if (id) out.add(id);
}

/** ValueExpression 的资源依赖（类型化遍历，funclet 参数为字面量不展开其 calc）。 */
function exprResourceDeps(expr: ValueExpression, out: Set<ResourceInput>): void {
  switch (expr.type) {
    case 'const':
      return;
    case 'value':
      valueResourceDeps(expr.value, out);
      return;
    case 'floor':
    case 'ceil':
    case 'round':
      exprResourceDeps(expr.expr, out);
      return;
    case 'clamp':
      exprResourceDeps(expr.expr, out);
      exprResourceDeps(expr.min, out);
      exprResourceDeps(expr.max, out);
      return;
    default:
      exprResourceDeps(expr.left, out);
      exprResourceDeps(expr.right, out);
  }
}

/** ValueExpression 的资源依赖集合（区记录 / flows 动态值登记定向失效用）。 */
export function exprResourceDepsOf(expr: ValueExpression): Set<ResourceInput> {
  const out = new Set<ResourceInput>();
  exprResourceDeps(expr, out);
  return out;
}
