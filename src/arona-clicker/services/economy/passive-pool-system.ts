import type { PassiveOrigin } from '../../../engine/contracts/story-playback-state';
import { edgeCooldownKey, entryCooldownKey, poolCooldownKey } from '../story/story-rewards';
import type { GameEvent } from '../../../engine/types/index';
import type { PassiveStoryEntry } from '../../../data-services/contracts/story-entry';
import type { PlayerState } from '../../types/state';
import { Registry } from '../../../data-services/registry/registry';
import { ConditionSystem } from '../../../engine/expression/condition-system';
import { EventDrivenReactor } from '../../../engine/effect/event-driven-reactor';
import { CONDITION_DEP_EVENT_TYPES, ConditionDepIndex } from '../../../engine/expression/condition-deps';
import { EventBus } from '../../../engine/core/event-bus';

export class PassivePoolSystem extends EventDrivenReactor {
  private readonly condDeps = new ConditionDepIndex<string>();
  private readonly dirty = new Set<string>();
  private readonly gateCache = new Map<string, boolean>();

  constructor(
    private readonly registry: Registry,
    private readonly conditionSystem: ConditionSystem,
    eventBus?: EventBus,
  ) {
    super(eventBus ?? new EventBus());
    this.rebuildIndex();
    this.subscribeTo(CONDITION_DEP_EVENT_TYPES);
  }

  rebuildIndex(): void {
    this.condDeps.clear();
    this.dirty.clear();
    this.gateCache.clear();
    for (const pool of this.registry.passivePools.values()) {
      if (!pool.condition) continue;
      this.condDeps.register(pool.id, pool.condition);
      this.dirty.add(pool.id);
    }
  }

  isAvailable(poolId: string, state: PlayerState): boolean {
    const pool = this.registry.passivePools.get(poolId);
    if (!pool?.condition) return true;
    if (this.dirty.has(poolId)) {
      const next = this.conditionSystem.evaluateGroup(pool.condition, state);
      const prev = this.gateCache.get(poolId);
      this.gateCache.set(poolId, next);
      this.dirty.delete(poolId);
      if (prev !== undefined && prev !== next) this.eventBus.emit({ type: 'poolGateChanged', poolId, available: next });
    }
    return this.gateCache.get(poolId) ?? true;
  }

  pick(state:PlayerState, eligible:(entry:PassiveStoryEntry)=>boolean,
    opts: { owner?:string|null; cooldowns?:Record<string,number>; blocks?:Record<string,unknown> } = {}): string|null {
    return this.pickPath(state,eligible,opts)?.entryId ?? null;
  }

  pickPath(
    state: PlayerState,
    eligible: (entry: PassiveStoryEntry) => boolean,
    opts: { owner?: string | null; cooldowns?: Record<string, number>; blocks?: Record<string, unknown>; random?:()=>number } = {},
  ): PassiveOrigin | null {
    const { owner = null, cooldowns = {}, blocks = {} } = opts;
    const frame = state.totalFrames;
    const cooling = (key: string, duration?: number): boolean => {
      const last = cooldowns[key];
      return !!duration && last !== undefined && frame - last < duration;
    };
    const ownerOk = (effectiveOwner?: string): boolean => (effectiveOwner ?? null) === owner;
    const leaves: { origin: PassiveOrigin; weight: number }[] = [];
    const active = new Set<string>();
    const walk = (nodeId:string, weight:number, inheritedOwner:string|undefined, path:PassiveOrigin['path']):void => {
      const pool = this.registry.passivePools.get(nodeId);
      if (pool) {
        if (active.has(nodeId) || active.size >= 32) return;
        const effectiveOwner = pool.owner ?? inheritedOwner;
        if (pool.owner && !ownerOk(pool.owner) || effectiveOwner && blocks[effectiveOwner]
          || cooling(poolCooldownKey(pool.id),pool.cooldownFrames) || !this.isAvailable(nodeId,state)) return;
        active.add(nodeId);
        for (const child of pool.children) {
          const childKind = this.registry.passivePools.has(child.id) ? 'pool' : 'entry';
          if (cooling(edgeCooldownKey(pool.id,childKind,child.id),child.cooldownFrames)) continue;
          walk(child.id, weight * (child.weight ?? 1), effectiveOwner, [...path, {poolId:pool.id,childId:child.id,childKind}]);
        }
        active.delete(nodeId);
        return;
      }
      const entry = this.registry.passiveStories.get(nodeId);
      if (!entry || entry.activation.kind !== 'random' || !eligible(entry)) return;
      const effectiveOwner = entry.owner ?? inheritedOwner;
      if (!ownerOk(effectiveOwner) || effectiveOwner && blocks[effectiveOwner] || cooling(entryCooldownKey(entry.id),entry.activation.cooldownFrames)) return;
      const effectiveWeight = weight * entry.activation.weight;
      if (Number.isFinite(effectiveWeight) && effectiveWeight > 0) leaves.push({
        weight:effectiveWeight, origin:{entryId:entry.id,owner:effectiveOwner ?? null,path},
      });
    };
    const referenced = this.referencedEntryIds();
    for (const rootId of this.rootPoolIds()) walk(rootId,1,undefined,[]);
    for (const entry of this.registry.passiveStories.values()) if (!referenced.has(entry.id)) walk(entry.id,1,undefined,[]);
    const total = leaves.reduce((sum,leaf) => sum + leaf.weight,0);
    if (!Number.isFinite(total) || total <= 0) return null;
    const unit = (opts.random ?? Math.random)();
    if (!(unit >= 0 && unit < 1)) throw new Error('InvalidPassivePoolRandomValue');
    let roll = unit * total;
    for (const leaf of leaves) {
      roll -= leaf.weight;
      if (roll < 0) return leaf.origin;
    }
    return leaves[leaves.length - 1]!.origin;
  }

  private rootPoolIds(): string[] {
    const childRefs = new Set<string>();
    for (const pool of this.registry.passivePools.values()) {
      for (const child of pool.children) if (this.registry.passivePools.has(child.id)) childRefs.add(child.id);
    }
    const all = [...this.registry.passivePools.keys()];
    const roots = all.filter(id => !childRefs.has(id));
    return roots.length > 0 ? roots : all;
  }

  private referencedEntryIds(): Set<string> {
    const refs = new Set<string>();
    for (const pool of this.registry.passivePools.values()) for (const child of pool.children) refs.add(child.id);
    return refs;
  }

  protected onEvent(_type: GameEvent['type'], event: GameEvent): void {
    for (const poolId of this.condDeps.affected(event)) this.dirty.add(poolId);
  }
}
