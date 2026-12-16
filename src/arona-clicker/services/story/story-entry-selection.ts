import { passivePoolUnit } from '../../../engine/core/seeded-random';
import type { PassiveOrigin } from '../../../engine/contracts/story-playback-state';
import { entryCooldownKey } from './story-rewards';
import type { PassiveStoryEntry, StoryEntryDef, BranchGuard } from '../../../data-services/contracts/story-entry';
import type { Registry } from '../../../data-services/registry/registry';
import type { PlayerState } from '../../types/state';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { StoryCursorSnapshot } from '../../../engine/contracts/story-cursor';
import type { StoryStartResult } from '../../contracts/runtime/results';
import { PassivePoolSystem } from '../economy/passive-pool-system';

export interface StoryEntrySelectionContext {
  readonly registry: Registry;
  readonly conditionSystem: ConditionSystem;
  readonly passivePools: PassivePoolSystem;
  readonly getState: () => PlayerState;
  readonly hasCompletedStory: (storyId: string) => boolean;
  readonly getCurrentStoryId: (owner?: string | null) => string | null;
  readonly startStory: (storyId: string, expectedType: 'active' | 'passive', owner?: string | null, opts?: { force?: boolean; skipConditions?: boolean; passiveOrigin?: PassiveOrigin }) => StoryStartResult;
}

/** Ready affection steps and tails, in their established priority order. */
export function readyStepIds(ctx: StoryEntrySelectionContext, owner: string): string[] {
  const state = ctx.getState();
  const level = ctx.conditionSystem.affectionLevelReader(owner, state);
  const blocked = !!state.studentBlocks?.[owner];
  const activeEntryId = ctx.getCurrentStoryId(owner);
  const tails: string[] = [];
  const steps: { id: string; required: number }[] = [];
  for (const entry of ctx.registry.passiveStories.values()) {
    if (entry.activation.kind !== 'affection') continue;
    if (!isReadyStep(ctx, entry, owner, level, blocked, activeEntryId)) continue;
    if (entry.activation.when.kind === 'after-story') tails.push(entry.id);
    else steps.push({id:entry.id,required:entry.activation.when.level});
  }
  steps.sort((a, b) => a.required - b.required);
  return [...tails, ...steps.map(step => step.id)];
}

export function pickAffectionStep(ctx: StoryEntrySelectionContext, owner: string): string | null {
  return readyStepIds(ctx, owner)[0] ?? null;
}

export function triggerAffectionPush(ctx: StoryEntrySelectionContext, owner: string): StoryStartResult {
  if (ctx.getCurrentStoryId(owner) !== null) return { success: false, error: 'AlreadyActive' };
  const selectedId = pickAffectionStep(ctx, owner);
  if (!selectedId) return { success: false, error: 'NoAvailableStory' };
  return ctx.startStory(selectedId, 'passive', owner);
}

type DrawFailure = Extract<StoryStartResult, { success: false }>;
type PassiveDrawChoice = { selected: PassiveOrigin; world: string; cursor: number } | { failure: DrawFailure };

export function selectPassiveDraw(ctx: StoryEntrySelectionContext, initId = ctx.getState().activeInit, owner?: string | null): PassiveDrawChoice {
  const denied = (error: DrawFailure['error'], detail?: string): PassiveDrawChoice =>
    ({ failure: { success: false, error, ...(detail ? { detail } : {}) } });
  if (ctx.getCurrentStoryId(owner) !== null) return denied('AlreadyActive');
  const state = ctx.getState();
  const world = state.worldProgressId;
  const cursor = state.passiveDrawCursor ?? 0;
  if (!world || initId !== state.activeInit) return denied('ConditionNotMet');
  if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor >= Number.MAX_SAFE_INTEGER) return denied('PlaybackFailed', 'PassiveDrawCursorExhausted');
  const selected = ctx.passivePools.pickPath(state, entry => {
    if (entry.activation.kind !== 'random' || entry.activation.weight <= 0) return false;
    if (entry.availableInits.length > 0 && !entry.availableInits.includes(initId)) return false;
    if (entry.triggerCondition && !ctx.conditionSystem.evaluateGroup(entry.triggerCondition, state)) return false;
    if (!entry.activation.repeatable && ctx.hasCompletedStory(entry.storyId)) return false;
    return true;
  }, {
    owner: owner ?? null,
    cooldowns: state.passiveCooldowns ?? {},
    blocks: state.studentBlocks ?? {},
    random:()=>passivePoolUnit(state.gachaSeed,world,cursor),
  });
  if (!selected) return denied('NoAvailableStory');
  return { selected, world, cursor };
}

export function selectTailPush(ctx:StoryEntrySelectionContext, owner:string, storyId:string):PassiveStoryEntry|undefined {
  const state = ctx.getState();
  const level = ctx.conditionSystem.affectionLevelReader(owner,state);
  const blocked = !!state.studentBlocks?.[owner];
  return [...ctx.registry.passiveStories.values()].find(entry=>entry.activation.kind === 'affection'
    && entry.activation.when.kind === 'after-story' && entry.activation.when.storyId === storyId
    && isReadyStep(ctx,entry,owner,level,blocked,null));
}

export function triggerTailPush(ctx: StoryEntrySelectionContext, owner: string, storyId: string): StoryStartResult {
  if (ctx.getCurrentStoryId(owner) !== null) return { success: false, error: 'AlreadyActive' };
  const tail = selectTailPush(ctx,owner,storyId);
  if (!tail) return { success:false,error:'NoAvailableStory' };
  return ctx.startStory(tail.id,'passive',owner);
}

function isReadyStep(
  ctx: StoryEntrySelectionContext,
  entry: PassiveStoryEntry,
  owner: string,
  level: number,
  blocked: boolean,
  activeEntryId: string | null,
): boolean {
  if (entry.activation.kind !== 'affection' || entry.owner !== owner || blocked || entry.id === activeEntryId) return false;
  const when = entry.activation.when;
  if (when.kind === 'after-story' ? !ctx.hasCompletedStory(when.storyId) : when.level > level) return false;
  if (ctx.hasCompletedStory(entry.storyId)) return false;
  const state = ctx.getState();
  if (entry.availableInits.length > 0 && !entry.availableInits.includes(state.activeInit)) return false;
  if (entry.triggerCondition && !ctx.conditionSystem.evaluateGroup(entry.triggerCondition, state)) return false;
  const last = state.passiveCooldowns?.[entryCooldownKey(entry.id)];
  if (last !== undefined && entry.activation.cooldownFrames && state.totalFrames - last < entry.activation.cooldownFrames) return false;
  return true;
}

/** Replay branch guards use Talklet ordinals; Click and Operation nodes are not counted. */
export function guardPrereqsMet(registry: Registry, state: PlayerState, guard: BranchGuard): boolean {
  return guard.prerequisites.every(prerequisite => guardPrerequisiteMet(registry, state, prerequisite));
}

export function guardPrerequisiteMet(registry: Registry, state: PlayerState, { storyId, talkletIndex }: BranchGuard['prerequisites'][number]): boolean {
  const log = state.storyReadLogs?.[storyId];
  if (!log) return false;
  if (talkletIndex !== -1) return log.readTalkletIndexes.includes(talkletIndex);
  const story = registry.stories.get(storyId);
  return Boolean(story?.nodes.filter(node => node.type === 'talklet').every((_, index) => log.readTalkletIndexes.includes(index)));
}

/** Determines whether a source owner has a valid checkpoint shape before replay restore. */
export function isStoryCursorSnapshot(value: unknown): value is StoryCursorSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<StoryCursorSnapshot>;
  return !!snapshot.playback && snapshot.playback.format === 'story-nodes-v2' && !!snapshot.output
    && typeof snapshot.isReplay === 'boolean'
    && Number.isSafeInteger(snapshot.lastChoiceIndex)
    && (snapshot.lastChoiceStoryId === null
      || typeof snapshot.lastChoiceStoryId === 'string' && snapshot.lastChoiceStoryId.trim().length > 0)
    && Array.isArray(snapshot.flags) && snapshot.flags.every(flag => typeof flag === 'string');
}

export function storyHasDisplayNodes(entry: StoryEntryDef, registry: Registry): boolean {
  const story = registry.stories.get(entry.storyId);
  return !!story && story.nodes.some(node => node.type === 'talklet' || node.type === 'click');
}
