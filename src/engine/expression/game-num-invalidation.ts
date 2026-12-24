import type { GameNum, ZoneNode } from './game-num-internal';

/** Cache ownership remains with GameNumSystem; invalidation only needs its graph indexes. */
interface GameNumInvalidationGraph {
  readonly zoneIndex: ReadonlyMap<string, ReadonlySet<ZoneNode>>;
  readonly allNodes: ReadonlySet<GameNum>;
  readonly parents: ReadonlyMap<GameNum, ReadonlySet<GameNum>>;
}

export function markZoneDirty(system: GameNumInvalidationGraph, readerKey: string): void {
  for (const node of system.zoneIndex.get(readerKey) ?? []) markDirty(system, node);
}

export function markAllDirty(system: GameNumInvalidationGraph): void {
  for (const node of system.allNodes) {
    node.dirty = true;
    node.cached = undefined;
  }
}

export function markDirty(system: GameNumInvalidationGraph, node: GameNum): void {
  const stack: GameNum[] = [node];
  while (stack.length) {
    const next = stack.pop()!;
    if (next.dirty === true) continue;
    next.dirty = true;
    next.cached = undefined;
    for (const parent of system.parents.get(next) ?? []) stack.push(parent);
  }
}
