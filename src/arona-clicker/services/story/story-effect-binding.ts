import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { StoryNodeDocument } from '../../../data-services/contracts/story-node';
import type { StorySourceTable } from '../../../data-services/datapack/content-build';
import type { StoryEffectBinding, StoryEffectStart } from '../../types/story-state';
import { canonicalStoryValue } from './story-playback-snapshot';

export const STORY_START_QUEUE_LIMIT = 64;
export const STORY_START_CHAIN_LIMIT = 64;
export const STORY_START_TURN_LIMIT = 8;
export const STORY_START_SCAN_LIMIT = 16;
export const STORY_START_DIAGNOSTIC_LIMIT = 64;
export const STORY_START_QUEUE_BYTES = 4 * 1024 * 1024;

type Source = (table: StorySourceTable, id: string) => string | undefined;

/**
 * A durable, exact comparison, not a short fingerprint or an Entry ID alone.
 * Directory positions, card paint, and title/description at the document/Entry
 * level are display-only. Lower-level fields (even text/pacing), author extra,
 * gates, transfer branches and rewards remain part of the comparison.
 */
export function storyEffectBinding(entry: StoryEntryDef, documents: ReadonlyMap<string, StoryNodeDocument>, source: Source): StoryEffectBinding | undefined {
  const from = source(entry.activation.kind === 'active' ? 'activeStories' : 'passiveStories', entry.id);
  if (!from) return;
  const { catalog, directoryPlacements, publicDescription, cardGradient, openingTitle, ...entryRules } = entry;
  const found = new Map<string, { origin: string; value: unknown }>();
  const pending = [entry.storyId];
  while (pending.length) {
    const id = pending.pop()!;
    if (found.has(id)) continue;
    if (found.size >= 4096) throw new Error('StoryStartDocumentLimitExceeded');
    const doc = documents.get(id);
    const winner = source('stories', id);
    if (!doc || !winner || doc.id !== id) return;
    const { name, publicDescription, cardGradient, initId, hierarchyString, directoryId, stages, ...documentRules } = doc;
    found.set(id, { origin: winner, value: documentRules });
    for (const node of doc.nodes) if (node.type === 'transfer') pending.push(node.transfer.storyId);
  }
  const ordered = [...found].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return {
    format: 'story-start-binding-1',
    rootStoryId: entry.storyId,
    source: canonicalStoryValue([from, ordered.map(([id, row]) => [id, row.origin])]),
    definition: canonicalStoryValue([entryRules, ordered.map(([id, row]) => [id, row.value])]),
  };
}

export function storyStartQueueFits(queue: readonly StoryEffectStart[]): boolean {
  return queue.length <= STORY_START_QUEUE_LIMIT &&
    // Reserve the worst-case retry policy for every row so a known failure can always be sealed.
    new TextEncoder().encode(canonicalStoryValue(queue.map(row => ({ ...row, retryPolicy: 'explicit-only' })))).byteLength <= STORY_START_QUEUE_BYTES;
}

export function sameStoryBinding(left: StoryEffectBinding, right: StoryEffectBinding): boolean {
  return left.format === right.format && left.rootStoryId === right.rootStoryId &&
    left.source === right.source && left.definition === right.definition;
}
