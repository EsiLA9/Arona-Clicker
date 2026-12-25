import type { StoryEffectStart } from '../types/story-state';
import { STORY_START_CHAIN_LIMIT, STORY_START_QUEUE_BYTES, STORY_START_QUEUE_LIMIT, storyStartQueueFits } from '../services/story/story-effect-binding';

import type { StoryCursorCollection, StoryCursorSnapshot } from '../../engine/contracts/story-cursor';
import { FLOW_COUNTERS, type PersistedStats } from '../../engine/contracts/stats';
import type { Json, JsonObject, SessionBinding, SessionDomain, SessionSlot, WorldCheckpoint } from '../contracts/runtime/save-checkpoint';
import type { MapCheckpoint } from '../contracts/runtime/field-trip-checkpoint';
import type { OperationRunSaveSnapshot } from '../contracts/operation/operation-save';
import { STORY_PRESS_RANDOM_ALGORITHM } from '../services/story/story-press-random';
import { edgeCooldownKey, entryCooldownKey, poolCooldownKey } from '../services/story/story-rewards';
import type { PlayerState } from '../types/state';
import { at, isJsonObject, readCheckpointJson, rejectInput } from './checkpoint-json';
import { checkpointIssue } from './current-save-codec';
import type { SavedStoryFacts } from './runtime-checkpoint-state';

export type SessionBindingLookup = (domain: SessionDomain, key: string) => SessionBinding | null;
export const EMPTY_SESSION: SessionSlot = Object.freeze({ kind: 'empty' });
export const EMPTY_TIMED_EFFECTS = Object.freeze({ nextSerial: 1, rows: [], pending: [] });
export const prepared = <P>(data: P) => ({ status: 'prepared' as const, data });
export const domainCheck = <P>(fn: () => P) => {
  try { return prepared(fn()); }
  catch (error) { return { status: 'rejected' as const, issue: checkpointIssue(error) }; }
};

type CursorSource = NonNullable<StoryCursorSnapshot['playback']['run']>['source'];
function mapCursorSources(value: StoryCursorCollection, sourceOf: (source: CursorSource) => CursorSource): StoryCursorCollection {
  const rewrite = (cursor: StoryCursorSnapshot): StoryCursorSnapshot => ({
    ...cursor,
    playback: { ...cursor.playback, run: cursor.playback.run && {
      ...cursor.playback.run, source: sourceOf(cursor.playback.run.source),
    } },
    ...(cursor.finishing ? { finishing: { ...cursor.finishing, source: sourceOf(cursor.finishing.source) } } : {}),
  });
  return {
    ...value, global: rewrite(value.global),
    chats: Object.fromEntries(Object.entries(value.chats).map(([key, cursor]) => [key, rewrite(cursor)])),
    ...(value.child ? { child: rewrite(value.child) } : {}),
  };
}

const withoutRuntimeLease = (source: CursorSource): CursorSource => {
  const { runId: _withheld, ...data } = source;
  if (!data.historyId) return rejectInput('story-history-id', '$.worlds.story', 'An active Story has no stable history identity.');
  return data;
};

function withValidationLease(source: CursorSource): CursorSource {
  if ('runId' in source || !source.historyId) {
    return rejectInput('story-history-id', '$.worlds.story', 'Checkpoint cannot supply a runtime Story lease.');
  }
  // The existing Story cursor validator expects a session token internally.
  // This derives a proof-local value; installation issues a new native lease.
  return { ...source, runId: 'checkpoint-validation:' + source.historyId };
}

export function captureStoryFacts(
  state: Pick<PlayerState, 'storyLog' | 'areaStoryDeliveries' | 'storyReadLogs' | 'storyEntryReads' | 'storyDirectoryPaths' | 'storyEffectStarts'>,
  storyCursors: StoryCursorCollection,
): SavedStoryFacts {
  return {
    storyLog: state.storyLog, storyCursors: mapCursorSources(storyCursors, withoutRuntimeLease), areaStoryDeliveries: state.areaStoryDeliveries,
    storyReadLogs: state.storyReadLogs, storyEntryReads: state.storyEntryReads, storyDirectoryPaths: state.storyDirectoryPaths,
    storyEffectStarts: state.storyEffectStarts,
  };
}

const record = (value: Json | undefined, path: string): JsonObject => isJsonObject(value)
  ? value : rejectInput('domain-shape', path, 'Expected a saved domain record.');
const list = (value: Json | undefined, path: string): readonly Json[] => Array.isArray(value)
  ? value : rejectInput('domain-shape', path, 'Expected a saved domain list.');
const nonempty = (value: Json | undefined, path: string): string => typeof value === 'string' && value.length > 0
  ? value : rejectInput('domain-id', path, 'Expected a stable id.');
const count = (value: Json | undefined, path: string, integer = true): number =>
  typeof value === 'number' && value >= 0 && (!integer || Number.isSafeInteger(value))
    ? value : rejectInput('domain-number', path, 'Expected a nonnegative count.');

function requireKeys(row: JsonObject, required: readonly string[], optional: readonly string[], path: string): void {
  for (const key of required) if (!(key in row)) rejectInput('domain-shape', at(path, key), 'Missing required domain fact.');
  for (const key of Object.keys(row)) if (!required.includes(key) && !optional.includes(key)) {
    rejectInput('domain-shape', at(path, key), 'Unexpected domain fact.');
  }
}

const counters = ['spotsUnlocked', 'spotsUpgraded', 'storiesCompleted', 'enhancementsUnlocked', 'initsUnlocked', 'framesActive'] as const;
const amounts = [...FLOW_COUNTERS, 'itemsCollected', 'itemsUsed'] as const;
const countRecord = (value: Json, path: string) => {
  for (const [key, amount] of Object.entries(record(value, path))) {
    if (!key) rejectInput('domain-id', path, 'A statistics key is missing.');
    count(amount, at(path, key), false);
  }
};
function validateCounters(value: Json, path: string, init = false): void {
  const row = record(value, path);
  const numberKeys = init ? [...counters, 'framesInInit'] : counters;
  requireKeys(row, [...numberKeys, ...amounts], [], path);
  for (const key of numberKeys) count(row[key], at(path, key));
  for (const key of amounts) countRecord(row[key], at(path, key));
}

export function readCheckpointStats(stats: JsonObject, worlds: readonly Pick<WorldCheckpoint, 'worldProgressId' | 'initId'>[]): PersistedStats {
  const path = '$.stats';
  requireKeys(stats, ['global', 'init', 'runs'], [], path);
  validateCounters(stats.global, '$.stats.global');
  for (const [key, detail] of Object.entries(record(stats.init, '$.stats.init'))) {
    if (!key) rejectInput('domain-id', '$.stats.init', 'A world statistics key is missing.');
    validateCounters(detail, at('$.stats.init', key), true);
  }
  const owners = new Map(worlds.map(world => [world.worldProgressId, world.initId]));
  for (const [id, value] of Object.entries(record(stats.runs, '$.stats.runs'))) {
    const p = at('$.stats.runs', id), run = record(value, p);
    requireKeys(run, ['initId', 'counters', 'completedStoryIdsThisRun'], [], p);
    if (!id || owners.get(id) !== nonempty(run.initId, at(p, 'initId'))) {
      rejectInput('stats-run-owner', p, 'No matching InitRun owns these statistics.');
    }
    owners.delete(id);
    validateCounters(run.counters, at(p, 'counters'));
    const completed = list(run.completedStoryIdsThisRun, at(p, 'completedStoryIdsThisRun'));
    const seen = new Set<string>();
    for (const value of completed) {
      const story = nonempty(value, p);
      if (seen.has(story)) rejectInput('stats-run-story', p, 'Duplicate completed story.');
      seen.add(story);
    }
  }
  if (owners.size) rejectInput('stats-run-owner', '$.stats.runs', 'One or more worlds have no owned statistics.');
  return stats as unknown as PersistedStats;
}

export function readCheckpointStory(world: WorldCheckpoint,
  validateCursor: (cursor: StoryCursorCollection, flags: Pick<SavedStoryFacts, 'storyLog'>) => void): SavedStoryFacts {
  const root = world.story;
  const path = '$.worlds.' + world.initId + '.story';
  requireKeys(root, ['storyCursors', 'storyLog', 'pressAlgorithm'], ['areaStoryDeliveries', 'storyReadLogs', 'storyEntryReads', 'storyDirectoryPaths', 'storyEffectStarts'], path);
  if (root.pressAlgorithm !== STORY_PRESS_RANDOM_ALGORITHM) rejectInput('story-press-algorithm', at(path, 'pressAlgorithm'),
    'The saved Story press workload belongs to a different algorithm.');
  const saved = record(root.storyCursors, at(path, 'storyCursors')) as unknown as StoryCursorCollection;
  const storyCursors = mapCursorSources(saved, withValidationLease);
  const histories = new Set<string>();
  const settled = new Set<string>();
  let previousFrame = 0;
  list(root.storyLog, at(path, 'storyLog')).forEach((entry, ordinal) => {
    const key = at(at(path, 'storyLog'), ordinal);
    const row = record(entry, key);
    requireKeys(row, ['type', 'entryId', 'rootStoryId', 'terminalStoryId', 'settlementStoryId', 'completionId',
      'operationId', 'wasFirst', 'committedAtFrame', 'ruleBinding', 'matchedConditions', 'awards', 'facts'], ['choiceIndex'], key);
    for (const name of ['entryId', 'rootStoryId', 'terminalStoryId', 'settlementStoryId', 'operationId', 'ruleBinding']) {
      nonempty(row[name], at(key, name));
    }
    const completionId = list(row.completionId, at(key, 'completionId'));
    const history = nonempty(completionId[1], at(key, 'completionId'));
    if (completionId.length !== 2 || completionId[0] !== world.worldProgressId || histories.has(history)) {
      rejectInput('story-history', key, 'The completion is duplicated or belongs to a different world progress.');
    }
    histories.add(history);
    const settlement = row.settlementStoryId as string;
    if (row.wasFirst !== !settled.has(settlement)) rejectInput('story-first', key, 'The completion disagrees with prior settlement history.');
    settled.add(settlement);
    const frame = count(row.committedAtFrame, at(key, 'committedAtFrame'));
    if (frame > world.totalFrames || frame < previousFrame) rejectInput('story-history-frame', key, 'The completion frame is not in this world history.');
    previousFrame = frame;
    if (row.type !== 'passive' && row.type !== 'active') rejectInput('story-history', key, 'Unknown story history category.');
    if (row.type === 'active' ? typeof row.choiceIndex !== 'number' || !Number.isSafeInteger(row.choiceIndex) || row.choiceIndex < -1
        : 'choiceIndex' in row) rejectInput('story-history', at(key, 'choiceIndex'), 'Invalid saved story choice.');
    let lastCondition = -1;
    for (const condition of list(row.matchedConditions, at(key, 'matchedConditions'))) {
      const index = count(condition, at(key, 'matchedConditions'));
      if (index <= lastCondition) rejectInput('story-award', key, 'Conditional reward order is not canonical.');
      lastCondition = index;
    }
    list(row.awards, at(key, 'awards')).forEach((award, ordinal) => {
      const a = at(at(key, 'awards'), ordinal);
      const item = record(award, a);
      requireKeys(item, ['ordinal', 'origin', 'op', 'target', 'result'], [], a);
      if (item.ordinal !== ordinal || typeof item.target !== 'string') rejectInput('story-award', a, 'Reward identity is not canonical.');
      nonempty(item.op, at(a, 'op'));
      const origin = record(item.origin, at(a, 'origin'));
      count(origin.index, at(a, 'index'));
      if (origin.kind === 'conditional') {
        requireKeys(origin, ['kind', 'groupIndex', 'index'], [], a);
        if (!list(row.matchedConditions, at(key, 'matchedConditions')).includes(origin.groupIndex)) {
          rejectInput('story-award', a, 'Reward names a condition that was not selected.');
        }
      } else {
        requireKeys(origin, ['kind', 'index'], [], a);
        if (origin.kind !== (row.wasFirst ? 'first' : 'repeat')) rejectInput('story-award', a, 'Reward disagrees with its completion tier.');
      }
      const result = record(item.result, at(a, 'result'));
      if (result.kind === 'presentation') {
        requireKeys(result, ['kind', 'displayId'], [], a);
        if (result.displayId !== history + ':reward:' + ordinal) rejectInput('story-award', a, 'Reward presentation is bound to another completion.');
      } else if (result.kind === 'requested') {
        requireKeys(result, ['kind', 'requestId'], [], a);
        nonempty(result.requestId, at(a, 'requestId'));
      } else if (result.kind === 'effect') {
        requireKeys(result, ['kind', 'receipt'], [], a);
        const receipt = record(result.receipt, at(a, 'receipt'));
        requireKeys(receipt, ['effectIndex', 'op', 'target', 'status'], ['before', 'after', 'delta', 'details'], a);
        if (receipt.effectIndex !== ordinal || receipt.op !== item.op || receipt.target !== item.target
            || receipt.status !== 'changed' && receipt.status !== 'noop') rejectInput('story-award', a, 'Effect receipt does not prove this reward.');
      } else rejectInput('story-award', a, 'Unknown reward result.');
    });
    let lastFact = -1;
    list(row.facts, at(key, 'facts')).forEach((fact, ordinal) => {
      const q = at(at(key, 'facts'), ordinal);
      const ref = record(fact, q);
      requireKeys(ref, ['operationId', 'sequence', 'cause', 'type'], [], q);
      const seq = count(ref.sequence, at(q, 'sequence'));
      if (ref.operationId !== row.operationId || seq <= lastFact
          || ref.cause !== null && (count(ref.cause, at(q, 'cause')) >= seq)) {
        rejectInput('story-fact', q, 'The committed fact is out of causal order or belongs to another command.');
      }
      lastFact = seq;
      nonempty(ref.type, at(q, 'type'));
    });
  });
  if ('storyEffectStarts' in root) {
    const ids = new Set<string>();
    const queue = list(root.storyEffectStarts, at(path, 'storyEffectStarts'));
    if (queue.length > STORY_START_QUEUE_LIMIT ||
        new TextEncoder().encode(JSON.stringify(queue)).byteLength > STORY_START_QUEUE_BYTES) {
      rejectInput('story-request-capacity', at(path, 'storyEffectStarts'), 'Queued Story requests exceed the world capacity.');
    }
    queue.forEach((request, ordinal) => {
      const q = at(at(path, 'storyEffectStarts'), ordinal);
      const row = record(request, q);
      requireKeys(row, ['requestId', 'entryId', 'owner', 'worldProgressId', 'causalChainId', 'handoffCount', 'binding'], ['retryPolicy'], q);
      if ('retryPolicy' in row && row.retryPolicy !== 'explicit-only') rejectInput(
        'story-request-retry-policy', at(q, 'retryPolicy'), 'Unknown Story start retry policy.');
      const proof = record(row.binding, at(q, 'binding'));
      requireKeys(proof, ['format', 'rootStoryId', 'source', 'definition'], [], at(q, 'binding'));
      if (proof.format !== 'story-start-binding-1') rejectInput('story-request-binding', at(q, 'binding'), 'Unknown Story start binding.');
      for (const key of ['rootStoryId', 'source', 'definition']) nonempty(proof[key], at(at(q, 'binding'), key));
      const identity = nonempty(row.requestId, at(q, 'requestId'));
      nonempty(row.entryId, at(q, 'entryId'));
      nonempty(row.causalChainId, at(q, 'causalChainId'));
      if (row.owner !== null) nonempty(row.owner, at(q, 'owner'));
      const depth = count(row.handoffCount, at(q, 'handoffCount'));
      if (row.worldProgressId !== world.worldProgressId || ids.has(identity) || depth < 1 || depth > STORY_START_CHAIN_LIMIT) {
        rejectInput('story-request', q, 'Queued Story request is repeated or outside this world progress.');
      }
      ids.add(identity);
    });
    if (!storyStartQueueFits(queue as unknown as StoryEffectStart[])) {
      rejectInput('story-request-capacity', at(path, 'storyEffectStarts'), 'Queued Story requests exceed the reserved retry capacity.');
    }
  }
  if ('areaStoryDeliveries' in root) {
    list(root.areaStoryDeliveries, at(path, 'areaStoryDeliveries')).forEach((entry, ordinal) => {
      const key = at(at(path, 'areaStoryDeliveries'), ordinal);
      const row = record(entry, key);
      for (const id of ['areaId', 'entryId', 'sourceId']) nonempty(row[id], at(key, id));
      if (row.status !== 'pending' && row.status !== 'completed') rejectInput('story-delivery', key, 'Unknown delivery status.');
    });
  }
  for (const field of ['storyReadLogs', 'storyEntryReads', 'storyDirectoryPaths']) {
    if (field in root) record(root[field], at(path, field));
  }
  for (const [key, value] of Object.entries(root.storyEntryReads ?? {})) {
    if (value !== 'read' && value !== 'completed') rejectInput('story-read', at(path, key), 'Unknown reading progress.');
  }
  const { pressAlgorithm: _inVersionedWireOnly, ...story } = root;
  const facts = { ...(story as unknown as SavedStoryFacts), storyCursors };
  try { validateCursor(storyCursors, facts); }
  catch (error) {
    if (error instanceof Error && error.message === 'StoryPressCountMismatch') {
      return rejectInput('story-press-total', at(path, 'storyCursors'), 'The saved count does not match its Story press occurrence.');
    }
    throw error;
  }
  return facts;
}

export function sealSession(
  domain: 'map', raw: MapCheckpoint | null, readBinding: SessionBindingLookup,
): SessionSlot;
export function sealSession(
  domain: 'operation', raw: OperationRunSaveSnapshot | null, readBinding: SessionBindingLookup,
): SessionSlot;
export function sealSession(
  domain: SessionDomain, raw: MapCheckpoint | OperationRunSaveSnapshot | null, readBinding: SessionBindingLookup,
): SessionSlot {
  if (raw === null) return EMPTY_SESSION;
  const key = 'mapId' in raw ? raw.mapId : raw.eventId;
  const binding = readBinding(domain, key);
  if (!binding || binding.declaredVersion !== raw.resumeVersion) {
    return rejectInput('session-source', '$.worlds.' + domain, 'No exact selected rule binding is available for ' + key);
  }
  // Public MapRun contains one explicitly non-enumerable derived getter; the
  // save owner projects its own enumerable, detached data without calling it.
  const run = domain === 'map' ? { ...raw.run } : raw.run;
  const saved = record(readCheckpointJson({ ...raw, run }, 'capture'), '$.worlds.' + domain);
  const status = 'status' in raw.run ? raw.run.status : null;
  const kind = status !== null && status !== 'inProgress' ? 'terminal' : 'active';
  return Object.freeze({ kind, binding, data: saved });
}

export function verifySessionEnvelope(domain: SessionDomain, material: Exclude<SessionSlot, { kind: 'empty' | 'held' }>): void {
  const key = domain === 'map' ? 'mapId' : 'eventId';
  const path = '$.worlds.' + domain;
  const run = record(material.data.run, at(path, 'run'));
  if (material.data[key] !== material.binding.key || run[key] !== material.binding.key
      || material.data.resumeVersion !== material.binding.declaredVersion) {
    rejectInput('session-binding', path, 'Saved session identity disagrees with its bound rule.');
  }
  nonempty(run.runId, at(path, 'runId'));
  const status = run.status;
  if (material.kind === 'active' ? status !== 'inProgress' :
      status !== 'success' && status !== 'failure' && (domain !== 'operation' || status !== 'partialSuccess')) {
    rejectInput('session-status', path, 'Saved slot status disagrees with its domain state.');
  }
  const expected = domain === 'map' ? 'map-run-v2' : 'operation-run-v2';
  if (material.data.format !== expected && !(domain==='map' && material.data.format==='map-run-v3')) rejectInput('session-format', path, 'Expected a current ' + domain + ' checkpoint.');
}

/**
 * Called only for a trusted committed capture (or a previously checked,
 * integrity-protected slot). Never park a terminal outcome that may still
 * owe a player-owned award; a hold cannot silently take away that authority.
 */
export function canIsolateSavedSession(domain: SessionDomain,
  material: Exclude<SessionSlot, { kind: 'empty' | 'held' }>): boolean {
  const verdict = domainCheck(() => {
    verifySessionEnvelope(domain, material);
    const row = record(material.data.run, '$.worlds.' + domain);
    if (material.kind === 'active') return domain !== 'operation' || row.rewardClaim === null;
    if(domain==='map'&&material.data.format==='map-run-v3') return true; // no account grants in this route
    const path = '$.worlds.' + domain + '.run';
    const accepted = record(row.lastAccepted, at(path, 'lastAccepted'));
    if (accepted.runId !== row.runId || typeof accepted.operationId !== 'string' || !accepted.operationId) return false;
    // Maps do not have an independently claimable reward in this runtime.
    if (domain === 'map') return accepted.afterStep === row.step;
    if (accepted.afterStep !== row.planVersion) return false;
    // An Operation can stay inert if it lost, or if its outcome and actual
    // player account grant were already committed. Never hide a pending award.
    if (row.status === 'failure') return row.rewardClaim === null;
    const claim = record(row.rewardClaim, at(path, 'rewardClaim'));
    const receipt = record(accepted.receipt, at(path, 'lastAccepted'));
    const input = list(accepted.input, at(path, 'lastAccepted'));
    if (receipt.kind !== 'claim' || input.length !== 1 || input[0] !== 'claim'
        || claim.runId !== row.runId || claim.eventId !== row.eventId || claim.terminalKind !== row.status
        || claim.basePlanVersion !== accepted.baseStep || claim.resultingPlanVersion !== accepted.afterStep
        || claim.operationId !== accepted.operationId) return false;
    const award = record(claim.award, at(path, 'rewardClaim'));
    const account = record(award.account, at(path, 'rewardClaim'));
    return account.kind === 'resource' && (account.scope === 'init' || account.scope === 'global')
      && typeof account.id === 'string' && account.id.length > 0 && typeof award.rawBefore === 'number'
      && typeof award.rawAfter === 'number' && award.capacityExceeded === false;
  });
  return verdict.status === 'prepared' && verdict.data;
}

export function readCurrentWorldTiming(state: Partial<Pick<PlayerState, 'passiveCooldowns' | 'studentBlocks'>>):
  Pick<WorldCheckpoint['facts'], 'passiveCooldowns' | 'studentBlocks'> {
  const entries: Record<string, number> = Object.create(null);
  const pools: Record<string, number> = Object.create(null);
  const edges: WorldCheckpoint['facts']['passiveCooldowns']['edges'][number][] = [];
  for (const [key, frame] of Object.entries(state.passiveCooldowns ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    const id: unknown = JSON.parse(key);
    if (Array.isArray(id) && typeof id[1] === 'string') {
      if (id[0] === 'entry' && key === entryCooldownKey(id[1])) { entries[id[1]] = frame; continue; }
      if (id[0] === 'pool' && key === poolCooldownKey(id[1])) { pools[id[1]] = frame; continue; }
      if (id[0] === 'edge' && (id[2] === 'entry' || id[2] === 'pool') && typeof id[3] === 'string'
          && key === edgeCooldownKey(id[1], id[2], id[3])) { edges.push({ poolId: id[1], childKind: id[2], childId: id[3], frame }); continue; }
    }
    rejectInput('cooldown-owner', '$.worlds.facts.passiveCooldowns', 'Unrecognized passive Story cooldown identity.');
  }
  return { passiveCooldowns: { entries, pools, edges }, studentBlocks: state.studentBlocks ?? {} };
}

export function restoreWorldTiming(facts: WorldCheckpoint['facts']): Pick<PlayerState, 'passiveCooldowns' | 'studentBlocks'> {
  const keys = [
    ...Object.entries(facts.passiveCooldowns.entries).map(([id, frame]) => [entryCooldownKey(id), frame]),
    ...Object.entries(facts.passiveCooldowns.pools).map(([id, frame]) => [poolCooldownKey(id), frame]),
    ...facts.passiveCooldowns.edges.map(edge => [edgeCooldownKey(edge.poolId, edge.childKind, edge.childId), edge.frame]),
  ];
  return { passiveCooldowns: Object.fromEntries(keys), studentBlocks: structuredClone(facts.studentBlocks) };
}

export function validateStoryWorld(collection: StoryCursorCollection, initId: string,
  registry: Pick<import('../../data-services/registry/registry').Registry, 'areas'>): void {
  for (const cursor of [collection.global, ...Object.values(collection.chats), ...(collection.child ? [collection.child] : [])]) {
    if (cursor.scene?.type === 'area' && registry.areas.get(cursor.scene.areaId)?.initId !== initId) {
      rejectInput('story-world', '$.worlds.story', 'Story scene belongs to a different world.');
    }
  }
}
