import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { Registry } from '../../../data-services/registry/registry';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { Effect } from '../../../engine/types/expression';
import type { PlayerState } from '../../types/state';
import type { RewardOrigin } from '../../types/story-state';
import type { StoryMutationPort } from '../../contracts/runtime/mutation';
import type { PassiveOrigin } from '../../../engine/contracts/story-playback-state';

export type RewardItem = Readonly<{ origin: RewardOrigin; effect: Effect }>;
export type RewardPlan = Readonly<{ wasFirst: boolean; matched: readonly number[]; items: readonly RewardItem[] }>;

export function planCompletionReward(
  entry: StoryEntryDef, settlementStoryId: string, state: PlayerState, conditions: ConditionSystem,
): RewardPlan {
  const wasFirst = !state.storyLog.some(row => row.settlementStoryId === settlementStoryId);
  const kind = wasFirst ? 'first' : 'repeat';
  const items: RewardItem[] = (entry.completionReward?.[kind] ?? []).map((effect,index) => ({ origin:{ kind,index }, effect }));
  const matched: number[] = [];
  if (entry.completionStrategy === 'conditional') {
    for (const [groupIndex, group] of (entry.conditionalRewards ?? []).entries()) {
      if (!conditions.evaluateGroup(group.condition, state)) continue;
      matched.push(groupIndex);
      for (const [index,effect] of group.effects.entries()) items.push({ origin:{ kind:'conditional',groupIndex,index }, effect });
    }
  }
  return { wasFirst, matched, items };
}

export const entryCooldownKey = (entryId: string) => JSON.stringify(['entry', entryId]);
export const poolCooldownKey = (poolId: string) => JSON.stringify(['pool', poolId]);
export const edgeCooldownKey = (poolId: string, childKind: 'pool' | 'entry', childId: string) =>
  JSON.stringify(['edge', poolId, childKind, childId]);

export function recordPassiveFacts(
  mutations: Pick<StoryMutationPort,'setPassiveCooldowns'|'setStudentBlock'>,
  registry: Registry, state: PlayerState, entry: StoryEntryDef, origin?: PassiveOrigin,
): void {
  if (entry.activation.kind === 'active') return;
  const keys: string[] = [];
  if (entry.activation.cooldownFrames) keys.push(entryCooldownKey(entry.id));
  for (const { poolId, childId, childKind } of origin?.path ?? []) {
    const pool = registry.passivePools.get(poolId);
    const child = pool?.children.find(candidate => candidate.id === childId);
    if (!pool || !child) throw new Error('StoryPassivePathChanged');
    if (pool.cooldownFrames) keys.push(poolCooldownKey(poolId));
    if (child.cooldownFrames) keys.push(edgeCooldownKey(poolId, childKind, childId));
  }
  if (keys.length) mutations.setPassiveCooldowns({
    ...state.passiveCooldowns,
    ...Object.fromEntries(keys.map(key => [key, state.totalFrames])),
  });
  const owner = origin?.owner ?? entry.owner;
  if (entry.block) {
    if (!owner) throw new Error('StoryStudentBlockRequiresOwner');
    mutations.setStudentBlock(owner, entry.id);
  }
}
