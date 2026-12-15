import type { WitnessContribution } from '../contracts/witness';
import type { AffectorInstance } from '../contracts/affector';
import type { GameNumFlowSource } from '../contracts/evaluation-context';
import type { GameNumSystem } from './game-num';
import { zoneReaderKey, type GameNum } from './game-num-internal';
import type { ResourceInput } from './resource-readers';
import { tagKey } from '../core/tag';
import { entityZoneRoute, tagZoneRoute, type TagEffectRecord, type ZoneModifierDecl } from './tag-effect';
import { attachAffectorFlow, exprResourceDepsOf } from './game-num-build';
import { flowBucketKey } from './game-num-eval';

type FlowNode = Extract<GameNum, { kind: 'affectorFlows' }>;

export interface ProjectedZoneRow extends TagEffectRecord {
  readonly route: string;
  readonly resourceDeps: ReadonlySet<ResourceInput>;
  readonly readerKey: string;
  readonly order: readonly [mount: string, entry: number, slot: number];
}

function contributionId(instanceId: string, entryId: string, kind: 'flow' | 'zone', slot: number): string {
  return JSON.stringify([instanceId, entryId, kind, slot]);
}

function witnessContribution(instance: AffectorInstance, row: string, entry: string, slot: number): WitnessContribution {
  return Object.freeze({ row, rule: instance.packId, source: instance.source, host: instance.host, entry, slot,
    ...(instance.serial === undefined ? {} : { serial: instance.serial }) });
}

function registerZoneModifier(
  system: GameNumSystem, instance: AffectorInstance, entryId: string, order: ProjectedZoneRow['order'],
  modifier: ZoneModifierDecl, defaultModName: string,
): ProjectedZoneRow {
  const id = contributionId(instance.instanceId, entryId, 'zone', order[2]);
  const value = typeof modifier.value === 'number'
    ? { id, kind: 'const' as const, value: modifier.value }
    : { id, kind: 'expr' as const, expr: modifier.value };
  const resourceDeps = value.kind === 'expr' && modifier.category !== 'bound'
    ? exprResourceDepsOf(value.expr) : new Set<ResourceInput>();
  const route = modifier.target.kind === 'tag'
    ? tagZoneRoute(tagKey(modifier.target.tag, defaultModName))
    : entityZoneRoute(modifier.target.ref);
  const readerKey = zoneReaderKey(route, modifier.category === 'flat' ? 'flat' : 'mul', modifier.resource);
  const row: ProjectedZoneRow = {
    id, route, readerKey, value, resourceDeps, order, witness: witnessContribution(instance, id, entryId, order[2]), source: instance.instanceId, category: modifier.category,
    multiplierId: modifier.multiplierId, resource: modifier.resource, min: modifier.min, max: modifier.max,
  };
  const bucket = system.zoneRows.get(route) ?? [];
  bucket.push(row);
  bucket.sort((a, b) => compareKey(a.order[0], b.order[0]) || a.order[1] - b.order[1] || a.order[2] - b.order[2]);
  system.zoneRows.set(route, bucket);
  system.zoneReaders.update(readerKey, resourceDeps, 1);
  markZoneDirty(system, readerKey);
  return row;
}

function removeProjection(system: GameNumSystem, instanceId: string): void {
  for (const row of system.zoneRowsByMount.get(instanceId) ?? []) {
    const bucket = system.zoneRows.get(row.route)!;
    const at = bucket.indexOf(row);
    if (at === -1) throw new Error('GameNum zone row missing from its indexed route');
    bucket.splice(at, 1);
    if (bucket.length === 0) system.zoneRows.delete(row.route);
    system.zoneReaders.update(row.readerKey, row.resourceDeps, -1);
    markZoneDirty(system, row.readerKey);
  }
  system.zoneRowsByMount.delete(instanceId);

  for (const node of system.flowNodesByInstance.get(instanceId) ?? []) {
    const key = flowBucketKey(node.resource, node.target, node.lane);
    const bucket = system.affectorFlowSources.get(key)!;
    for (const previous of bucket.get(instanceId) ?? []) system.nodeReaders.update(node, previous.resourceDeps, -1);
    bucket.delete(instanceId);
    if (bucket.size === 0) system.affectorFlowSources.delete(key);
    markDirty(system, node);
  }
  system.flowNodesByInstance.delete(instanceId);
}

/** Full rebuild and narrow updates publish the same projection; one mount is applied at most once. */
export function syncAffectorProjection(system: GameNumSystem, changedIds?: readonly string[]): void {
  const affector = system.affectorEngine;
  const previousIds = changedIds ? new Set(changedIds) : new Set([
    ...system.flowNodesByInstance.keys(), ...system.zoneRowsByMount.keys(),
  ]);
  for (const instanceId of previousIds) removeProjection(system, instanceId);
  const active = changedIds
    ? [...previousIds].map(id => affector.getInstance(id))
    : affector.getActiveInstances();

  const changedFlowBuckets = new Set<string>();
  for (const instance of active) {
    if (!instance || instance.state !== 'Active') continue;
    const pack = affector.getMountPack(instance.instanceId);
    if (!pack) throw new Error('GameNum projection encountered an unbound active Affector');
    const packModName = pack.id.includes(':') ? pack.id.split(':')[0] : 'base';
    const mountOrder = affector.getMountOrder(instance.instanceId);
    const nodes = new Set<FlowNode>();
    const rows: ProjectedZoneRow[] = [];
    const activeEntries = new Set(instance.activeEntryIds);
    for (const [entryIndex, entry] of pack.entries.entries()) {
      if (!activeEntries.has(entry.id)) continue;
      for (const [slot, modifier] of (entry.zoneModifiers ?? []).entries()) {
        rows.push(registerZoneModifier(system, instance, entry.id, [mountOrder, entryIndex, slot], modifier, packModName));
      }
      for (const [slot, flow] of (entry.flows ?? []).entries()) {
        if (!flow.resource) continue;
        const node = attachAffectorFlow(system, flow);
        if (!node) continue;
        nodes.add(node);
        const key = flowBucketKey(node.resource, node.target, node.lane);
        const resourceDeps = typeof flow.value === 'number' ? new Set<ResourceInput>() : exprResourceDepsOf(flow.value);
        const bucket = system.affectorFlowSources.get(key) ?? new Map<string, GameNumFlowSource[]>();
        const flows = bucket.get(instance.instanceId) ?? [];
        const id = contributionId(instance.instanceId, entry.id, 'flow', slot);
        flows.push({ id, flow, resourceDeps, witness: witnessContribution(instance, id, entry.id, slot) });
        bucket.set(instance.instanceId, flows);
        system.affectorFlowSources.set(key, bucket);
        changedFlowBuckets.add(key);
        system.nodeReaders.update(node, resourceDeps, 1);
        markDirty(system, node);
      }
    }
    if (nodes.size > 0) system.flowNodesByInstance.set(instance.instanceId, nodes);
    if (rows.length > 0) system.zoneRowsByMount.set(instance.instanceId, rows);
  }
  for (const key of changedFlowBuckets) {
    const bucket = system.affectorFlowSources.get(key)!;
    system.affectorFlowSources.set(key, new Map(
      [...bucket].map(([id, rows]) => ({ order: affector.getMountOrder(id), item: [id, rows] as const }))
        .sort((a, b) => compareKey(a.order, b.order)).map(result => result.item),
    ));
  }
}

function compareKey(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

export function markZoneDirty(system: GameNumSystem, readerKey: string): void {
  for (const node of system.zoneIndex.get(readerKey) ?? []) markDirty(system, node);
}

export function markAllDirty(system: GameNumSystem): void {
  for (const node of system.allNodes) {
    node.dirty = true;
    node.cached = undefined;
  }
}

export function markDirty(system: GameNumSystem, node: GameNum): void {
  const stack: GameNum[] = [node];
  while (stack.length) {
    const next = stack.pop()!;
    if (next.dirty === true) continue;
    next.dirty = true;
    next.cached = undefined;
    for (const parent of system.parents.get(next) ?? []) stack.push(parent);
  }
}
