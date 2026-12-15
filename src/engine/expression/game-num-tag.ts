import type { AffectorInstance } from '../contracts/affector';
import type { GameNumFlowSource } from '../contracts/evaluation-context';
import type { GameNumSystem } from './game-num';
import type { GameNum } from './game-num-internal';
import { tagKey } from '../core/tag';
import { entityZoneRoute, tagZoneRoute, type TagEffectRecord, type ZoneModifierDecl } from './tag-effect';
import { attachAffectorFlow, exprResourceDepsOf } from './game-num-build';
import { flowBucketKey } from './game-num-eval';

type FlowNode = Extract<GameNum, { kind: 'affectorFlows' }>;

export interface ProjectedZoneRow extends TagEffectRecord {
  readonly route: string;
  readonly resourceDeps: ReadonlySet<string>;
}

function contributionId(instanceId: string, entryId: string, kind: 'flow' | 'zone', slot: number): string {
  return JSON.stringify([instanceId, entryId, kind, slot]);
}

function registerZoneModifier(
  system: GameNumSystem, instance: AffectorInstance, entryId: string, slot: number,
  modifier: ZoneModifierDecl, defaultModName: string,
): ProjectedZoneRow {
  const id = contributionId(instance.instanceId, entryId, 'zone', slot);
  const value = typeof modifier.value === 'number'
    ? { id, kind: 'const' as const, value: modifier.value }
    : { id, kind: 'expr' as const, expr: modifier.value };
  const resourceDeps = value.kind === 'expr' ? exprResourceDepsOf(value.expr) : new Set<string>();
  const route = modifier.target.kind === 'tag'
    ? tagZoneRoute(tagKey(modifier.target.tag, defaultModName))
    : entityZoneRoute(modifier.target.ref);
  const row: ProjectedZoneRow = {
    id, route, value, resourceDeps, source: instance.instanceId, category: modifier.category,
    multiplierId: modifier.multiplierId, resource: modifier.resource, min: modifier.min, max: modifier.max,
  };
  const bucket = system.zoneRows.get(route) ?? [];
  bucket.push(row);
  system.zoneRows.set(route, bucket);
  system.zoneReaders.update(route, resourceDeps, 1);
  markZoneDirty(system, route);
  return row;
}

function removeProjection(system: GameNumSystem, instanceId: string): void {
  for (const row of system.zoneRowsByMount.get(instanceId) ?? []) {
    const bucket = system.zoneRows.get(row.route)!;
    const at = bucket.indexOf(row);
    if (at === -1) throw new Error('GameNum zone row missing from its indexed route');
    bucket.splice(at, 1);
    if (bucket.length === 0) system.zoneRows.delete(row.route);
    system.zoneReaders.update(row.route, row.resourceDeps, -1);
    markZoneDirty(system, row.route);
  }
  system.zoneRowsByMount.delete(instanceId);

  for (const node of system.flowNodesByInstance.get(instanceId) ?? []) {
    const key = flowBucketKey(node.resource, node.mount, node.applySpotMultiplier);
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

  for (const instance of active) {
    if (!instance || instance.state !== 'Active') continue;
    const pack = affector.getPack(instance.packId);
    if (!pack) throw new Error('GameNum projection encountered an unbound active Affector');
    const packModName = pack.id.includes(':') ? pack.id.split(':')[0] : 'base';
    const nodes = new Set<FlowNode>();
    const rows: ProjectedZoneRow[] = [];
    for (const entry of pack.entries) {
      if (!(instance.activeEntryIdSet?.has(entry.id) ?? instance.activeEntryIds.includes(entry.id))) continue;
      for (const [slot, modifier] of (entry.zoneModifiers ?? []).entries()) {
        rows.push(registerZoneModifier(system, instance, entry.id, slot, modifier, packModName));
      }
      for (const [slot, flow] of (entry.flows ?? []).entries()) {
        if (!flow.resource) continue;
        const node = attachAffectorFlow(system, instance.mountEntityId, flow);
        nodes.add(node);
        const key = flowBucketKey(node.resource, node.mount, node.applySpotMultiplier);
        const resourceDeps = typeof flow.value === 'number' ? new Set<string>() : exprResourceDepsOf(flow.value);
        const bucket = system.affectorFlowSources.get(key) ?? new Map<string, GameNumFlowSource[]>();
        const flows = bucket.get(instance.instanceId) ?? [];
        flows.push({ id: contributionId(instance.instanceId, entry.id, 'flow', slot), flow, resourceDeps });
        bucket.set(instance.instanceId, flows);
        system.affectorFlowSources.set(key, bucket);
        system.nodeReaders.update(node, resourceDeps, 1);
        markDirty(system, node);
      }
    }
    if (nodes.size > 0) system.flowNodesByInstance.set(instance.instanceId, nodes);
    if (rows.length > 0) system.zoneRowsByMount.set(instance.instanceId, rows);
  }
}

export function markZoneDirty(system: GameNumSystem, route: string): void {
  const entry = system.zoneIndex.get(route);
  if (!entry) return;
  for (const node of entry.flat) markDirty(system, node);
  for (const node of entry.mul) markDirty(system, node);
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
    for (const parent of system.parents.get(next.id) ?? []) stack.push(parent);
  }
}
