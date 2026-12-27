import type { UIContext } from '../runtime/context';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import { collectDefinitionReferences } from '../../data-services/registry/runtime-content-reference-rules';
import { isFrozenDocument } from '../../data-services/datapack/source-snapshot';
import { storyEntries, type StoryDraftDocument, type StoryEditorState, type StoryEditorTarget } from './model';

export interface StoryCall {
  from: StoryEditorTarget;
  to: StoryEditorTarget;
  label: string;
  path: string;
}
export interface StoryRelations {
  stories: ReadonlyMap<string, StoryDef | StoryDraftDocument>;
  entries: ReadonlyMap<string, StoryEntryDef>;
  calls: readonly StoryCall[];
  entryRows?: readonly (readonly [StoryEditorTarget, StoryEntryDef])[];
}
export const storyRelationKey = (target: StoryEditorTarget): string =>
  target.recordId ? JSON.stringify([target.recordId, target.kind === 'story' ? 'stories' : target.table, target.id])
    : `${target.kind}:${target.id}`;
export const sameStoryRelationTarget = (a: StoryEditorTarget, b: StoryEditorTarget): boolean =>
  storyRelationKey(a) === storyRelationKey(b);
const key = storyRelationKey;
export const relationStory = (relations: StoryRelations, target: StoryEditorTarget) =>
  relations.stories.get(target.recordId ? key(target) : target.id);
export const relationEntry = (relations: StoryRelations, target: StoryEditorTarget) =>
  relations.entries.get(target.recordId ? key(target) : target.id);
export function storyRelationTarget(state: StoryEditorState, target: StoryEditorTarget): StoryEditorTarget {
  return state.authorRelations?.resolve(target).target ?? target;
}


/** Derive both directions from live author content; never persist a second set of references. */
export function buildStoryRelations(state: StoryEditorState, sourceStories: ReadonlyMap<string, StoryDef>, sourceEntries: ReadonlyMap<string, StoryEntryDef>): StoryRelations {
  const stories = new Map<string, StoryDef | StoryDraftDocument>(sourceStories);
  for (const draft of state.drafts) if (!draft.entryOnly || !stories.has(draft.document.id)) stories.set(draft.document.id, draft.document);
  const entries = storyEntries(state, sourceEntries);
  return collectStoryRelations(
    [...stories.values()].map(story => [{ kind: 'story', id: story.id }, story] as const),
    [...entries.values()].map(entry => [{ kind: 'entry', id: entry.id }, entry] as const),
  );
}

const declaredReferences = new WeakMap<object,ReturnType<typeof collectDefinitionReferences>>();
function storyReferences(definitionKind:'stories'|'storyEntries',value:StoryDef|StoryDraftDocument|StoryEntryDef) {
  if(!isFrozenDocument(value))return collectDefinitionReferences({definitionKind,fullId:value.id},value,[]);
  let refs=declaredReferences.get(value);
  if(!refs){refs=collectDefinitionReferences({definitionKind,fullId:value.id},value,[]);declaredReferences.set(value,refs);}
  return refs;
}
export function collectStoryRelations(
  storyRows: readonly (readonly [StoryEditorTarget, StoryDef | StoryDraftDocument])[],
  entryRows: readonly (readonly [StoryEditorTarget, StoryEntryDef])[],
  resolve: (from: StoryEditorTarget, to: StoryEditorTarget, tables?: readonly string[]) => StoryEditorTarget = (_, to) => to,
): StoryRelations {
  const stories = new Map(storyRows.map(([target, story]) => [target.recordId ? key(target) : target.id, story]));
  const entries = new Map(entryRows.map(([target, entry]) => [target.recordId ? key(target) : target.id, entry]));
  const calls: StoryCall[] = [];
  for (const [from, story] of storyRows) {
    for (const ref of storyReferences('stories',story)) {
      if (ref.scope !== 'global' || ref.confidence !== 'declared') continue;
      const kind = ref.path.endsWith('.transfer.storyId') ? 'story' : ref.path.endsWith('.request.entryId') ? 'entry' : undefined;
      if (!kind) continue;
      const nodeIndex = ref.path.match(/^\$\.nodes\[(\d+)\]/)?.[1];
      const node = nodeIndex === undefined ? undefined : story.nodes[Number(nodeIndex)];
      calls.push({ from, to: resolve(from, { kind, id: ref.value }, ref.targetKinds), label: `${ref.relation}${node ? ` · 节点 ${node.id}` : ''}`, path: ref.path });
    }
  }
  for (const [from, entry] of entryRows) {
    for (const ref of storyReferences('storyEntries',entry)) {
      if (ref.scope !== 'global' || ref.confidence !== 'declared') continue;
      const kind = ref.path === '$.storyId' ? 'story'
        : ref.targetKinds?.some(kind => kind === 'activeStories' || kind === 'passiveStories') ? 'entry' : undefined;
      if (kind) calls.push({ from, to: resolve(from, { kind, id: ref.value }, ref.targetKinds), label: ref.path === '$.storyId' ? '起始 Story' : ref.relation, path: ref.path });
    }
  }
  // Legacy cards resolve their target through the starting Entry, including transferred documents.
  for (const [start, entry] of entryRows) {
    if (!entry.kizuna?.entryId) continue;
    const pending = [resolve(start, { kind: 'story', id: entry.storyId })], visited = new Set<string>();
    const cardTarget = resolve(start, { kind: 'entry', id: entry.kizuna.entryId });
    while (pending.length) {
      const owner = pending.pop()!, id = key(owner);
      if (visited.has(id)) continue;
      visited.add(id);
      for (const call of calls) if (sameStoryRelationTarget(call.from, owner) && call.to.kind === 'story') pending.push(call.to);
      const story = relationStory({ stories, entries, calls }, owner);
      if (!Array.isArray(story?.nodes)) continue;
      story.nodes.forEach((node, index) => {
        if (node.type !== 'click' || node.interaction?.kind !== 'kizunaCard') return;
        const path = `$.nodes[${index}].interaction`;
        if (!calls.some(call => sameStoryRelationTarget(call.from, owner) && sameStoryRelationTarget(call.to, cardTarget) && call.path === path)) {
          calls.push({ from: owner, to: cardTarget, label: `羁绊入口 · 节点 ${node.id}`, path });
        }
      });
    }
  }
  return { stories, entries, calls, entryRows };
}

/** Use the same relation collector for a declaration preview without substituting current values. */
export function storyRelationsForView(ctx: UIContext, state: StoryEditorState): StoryRelations {
  if (state.authorRelations) return state.authorRelations.relations;
  return state.historical ? collectStoryRelations([], [])
    : buildStoryRelations(state, ctx.game.registry.stories, ctx.game.registry.storyEntries);
}

/** Entry requests start separate sessions. Only Story transfers connect a Story's Entry contexts. */
export function storyTransferContext(relations: StoryRelations, start: string | StoryEditorTarget, direction: 'incoming' | 'both' = 'incoming') {
  const target = typeof start === 'string' ? {kind:'story' as const, id:start} : start;
  const neighbors = new Map<string, StoryEditorTarget[]>();
  const add = (from: StoryEditorTarget, to: StoryEditorTarget) => {
    const rows = neighbors.get(key(from));
    if (rows) rows.push(to); else neighbors.set(key(from), [to]);
  };
  for (const { from, to } of relations.calls) {
    if (from.kind !== 'story' || to.kind !== 'story') continue;
    add(to, from);
    if (direction === 'both') add(from, to);
  }
  const reached = new Map([[key(target), target]]);
  for (const ref of reached.values()) for (const next of neighbors.get(key(ref)) ?? []) reached.set(key(next), next);
  const storyIds = new Set([...reached.values()].map(ref => ref.id));
  const entries = (relations.entryRows ?? [...relations.entries.values()].map(entry =>
    [{kind:'entry' as const,id:entry.id}, entry] as const)).filter(([entry, definition]) => target.recordId
      ? relations.calls.some(call => call.path === '$.storyId' && sameStoryRelationTarget(entry, call.from) && reached.has(key(call.to)))
      : storyIds.has(definition.storyId));
  return { storyIds, storyTargets: [...reached.values()], entries: entries.map(([, entry]) => entry), entryRows: entries };
}

/** All declared branches are possible; the visited set bounds cycles and deduplicates targets. */
export function potentialStoryCalls(relations: StoryRelations, start: StoryEditorTarget, allLocations = false): readonly StoryCall[] {
  const outgoing = new Map<string, StoryCall[]>();
  for (const call of relations.calls) {
    const source = key(call.from);
    const rows = outgoing.get(source) ?? [];
    rows.push(call); outgoing.set(source, rows);
  }
  const pending = [start], visited = new Set([key(start)]), result: StoryCall[] = [];
  for (let index = 0; index < pending.length; index++) {
    for (const call of outgoing.get(key(pending[index])) ?? []) {
      if (allLocations) result.push(call);
      if (visited.has(key(call.to))) continue;
      visited.add(key(call.to)); if (!allLocations) result.push(call); pending.push(call.to);
    }
  }
  return result;
}
