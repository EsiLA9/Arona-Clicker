import type { StoryPressAddress } from '../../contracts/runtime/story-node-playback';
import { hashUtf8Uint32, isUint32, splitMix64Unit } from '../../../engine/core/seeded-random';

/** Pinned independently of Gacha's streams and of process-local Story IDs. */
export const STORY_PRESS_RANDOM_ALGORITHM = 'ac-story-press-address-v1' as const;

export function storyPressUnit(root: number, worldProgressId: string, address: StoryPressAddress): number {
  if (!isUint32(root) || !worldProgressId || !address.historyId || !address.storyId || !address.nodeId
      || !Number.isSafeInteger(address.waitSequence) || address.waitSequence < 1
      || !Number.isSafeInteger(address.drawOrdinal) || address.drawOrdinal < 0
      || address.purpose !== 'button-press-count') throw new Error('InvalidStoryPressAddress');
  const seed = hashUtf8Uint32(JSON.stringify([
    STORY_PRESS_RANDOM_ALGORITHM, root, worldProgressId, address.historyId, address.storyId, address.nodeId,
    address.purpose, address.waitSequence,
  ]));
  return splitMix64Unit(seed, address.drawOrdinal);
}
