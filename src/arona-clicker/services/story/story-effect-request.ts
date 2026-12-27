import type { StoryEntryDef, PassiveStoryEntry } from '../../../data-services/contracts/story-entry';
import type { StoryEffectStart, StoryEffectBinding, CompletionId } from '../../types/story-state';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import type { Effect } from '../../../engine/types/expression';
import { availableInInit, repeatableRandomEntry } from './story-entry-facts';
import { STORY_START_CHAIN_LIMIT } from './story-effect-binding';

interface StageRequest {
  owner(entry: StoryEntryDef, requested: string | null): string | null;
  binding(entry: StoryEntryDef): StoryEffectBinding | undefined;
  stage(request: StoryEffectStart): boolean;
}
export interface EffectRequestFacts extends StageRequest {
  worldProgressId(): string | undefined;
  entry(id: string): StoryEntryDef | undefined;
  source(): StoryNodeSource | undefined;
  isQuarantined(): boolean;
  activeInit(): string;
  meetsTrigger(entry: StoryEntryDef): boolean;
  meetsActivation(entry: StoryEntryDef, owner: string | null): boolean;
  completedEntry(id: string): boolean;
  requestId(): string;
}

/** Rule-phase admission owns durable request identity, not a live player. */
export function prepareEffectRequest(effect: Effect, facts: EffectRequestFacts): { requestId: string } | { error: string } {
    const worldProgressId = facts.worldProgressId();
    const entry = facts.entry(effect.target);
    const source = facts.source();
    if (!worldProgressId || !entry || facts.isQuarantined()) return {error:'StoryEffectTargetUnavailable'};
    if (source?.isReplay || source?.parentHistoryId) return {error:'NestedStoryCall'};
    const owner = facts.owner(entry, effect.owner ?? null);
    if (entry.owner && entry.owner !== (effect.owner ?? null)) return {error:'StoryEffectOwnerMismatch'};
    if (!availableInInit(entry, facts.activeInit())) return {error:'StoryEffectWorldMismatch'};
    if (!facts.meetsTrigger(entry) || !facts.meetsActivation(entry, effect.owner ?? null)) return {error:'StoryEffectConditionNotMet'};
    if (facts.completedEntry(entry.id) && !repeatableRandomEntry(entry)) {
      return {error:'StoryEffectAlreadyCompleted'};
    }
    const handoffCount = (source?.handoffCount ?? 0) + 1;
    if (handoffCount > STORY_START_CHAIN_LIMIT) return {error:'StoryHandoffLimitExceeded'};
    const binding = facts.binding(entry);
    if (!binding) return {error:'StoryEffectSourceUnavailable'};
    const requestId = facts.requestId();
    if (!facts.stage({
      requestId, entryId:entry.id, owner, worldProgressId, binding,
      causalChainId:source?.causalChainId ?? requestId, handoffCount,
    })) return {error:'StoryEffectRequestConflict'};
    return {requestId};
}

/** Completion tail uses its own committed operation identity and the same queue admission. */
export function prepareCompletionTailRequest(source: StoryNodeSource, settlementStoryId: string, completionId: CompletionId, operationId: string,
  facts: StageRequest & { selectTail(owner: string, storyId: string): PassiveStoryEntry | undefined }): void {
    const [worldProgressId, historyId] = completionId;
    const handoffCount = (source.handoffCount ?? 0) + 1;
    if (source.owner !== null && !source.parentHistoryId && handoffCount <= STORY_START_CHAIN_LIMIT) {
      const tail = facts.selectTail(source.owner, settlementStoryId);
      if (tail) {
        const requestId = operationId + ':tail';
        const binding = facts.binding(tail);
        if (!binding || !facts.stage({
          requestId,entryId:tail.id,owner:facts.owner(tail, source.owner),worldProgressId,binding,
          causalChainId:source.causalChainId ?? historyId,handoffCount,
        })) throw new Error('StoryTailRequestConflict');
      }
    }
}
