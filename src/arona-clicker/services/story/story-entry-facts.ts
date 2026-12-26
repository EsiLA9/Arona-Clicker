import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { PlayerState } from '../../types/state';

export function availableInInit(entry: Pick<StoryEntryDef, 'availableInits'>, initId: string): boolean {
  return entry.availableInits.length === 0 || entry.availableInits.includes(initId);
}

/** Stable source of the explicitly configured availability offer. */
export const availabilityDeliverySource = (entryId: string): string => 'story-availability:' + entryId;

/** Entry completion and settlement-story completion are different facts. */
export function completedEntry(state: Pick<PlayerState, 'storyLog'>, entryId: string): boolean {
  return state.storyLog.some(row => row.entryId === entryId);
}
export function completedSettlementStory(state: Pick<PlayerState, 'storyLog'>, storyId: string): boolean {
  return state.storyLog.some(row => row.settlementStoryId === storyId);
}
export function repeatableRandomEntry(entry: StoryEntryDef): boolean {
  return entry.activation.kind === 'random' && entry.activation.repeatable;
}
