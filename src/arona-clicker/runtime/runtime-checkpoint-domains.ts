
import type { StoryCursorCollection, StoryCursorSnapshot } from '../../engine/contracts/story-cursor';
import type { PersistedStats } from '../../engine/contracts/stats';
import type { Json, JsonObject, SessionBinding, SessionDomain, SessionSlot, WorldCheckpoint } from '../contracts/runtime/save-checkpoint';
import type { MapRunSaveSnapshot } from '../contracts/map/map-run';
import type { OperationRunSaveSnapshot } from '../contracts/operation/operation-save';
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
  state: Pick<PlayerState, 'storyLog' | 'areaStoryDeliveries' | 'storyReadLogs' | 'storyEntryReads' | 'storyDirectoryPaths'>,
  storyCursors: StoryCursorCollection,
): SavedStoryFacts {
  return {
    storyLog: state.storyLog, storyCursors: mapCursorSources(storyCursors, withoutRuntimeLease), areaStoryDeliveries: state.areaStoryDeliveries,
    storyReadLogs: state.storyReadLogs, storyEntryReads: state.storyEntryReads, storyDirectoryPaths: state.storyDirectoryPaths,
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
const amounts = ['produced', 'consumed', 'itemsCollected', 'itemsUsed'] as const;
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

export function readCheckpointStats(stats: JsonObject): PersistedStats {
  const path = '$.stats';
  requireKeys(stats, ['global', 'init', 'session'], [], path);
  validateCounters(stats.global, '$.stats.global');
  for (const [key, detail] of Object.entries(record(stats.init, '$.stats.init'))) {
    if (!key) rejectInput('domain-id', '$.stats.init', 'A world statistics key is missing.');
    validateCounters(detail, at('$.stats.init', key), true);
  }
  const session = record(stats.session, '$.stats.session');
  requireKeys(session, ['startFrame', 'counters', 'completedStoryIdsThisRun'], [], '$.stats.session');
  count(session.startFrame, '$.stats.session.startFrame');
  validateCounters(session.counters, '$.stats.session.counters');
  for (const story of list(session.completedStoryIdsThisRun, '$.stats.session.completedStoryIdsThisRun')) {
    nonempty(story, '$.stats.session.completedStoryIdsThisRun');
  }
  return stats as unknown as PersistedStats;
}

export function readCheckpointStory(world: WorldCheckpoint,
  validateCursor: (cursor: StoryCursorCollection, initId: string) => void): SavedStoryFacts {
  const root = world.story;
  const path = '$.worlds.' + world.initId + '.story';
  requireKeys(root, ['storyCursors', 'storyLog'], ['areaStoryDeliveries', 'storyReadLogs', 'storyEntryReads', 'storyDirectoryPaths'], path);
  const saved = record(root.storyCursors, at(path, 'storyCursors')) as unknown as StoryCursorCollection;
  const storyCursors = mapCursorSources(saved, withValidationLease);
  validateCursor(storyCursors, world.initId);
  list(root.storyLog, at(path, 'storyLog')).forEach((entry, ordinal) => {
    const key = at(at(path, 'storyLog'), ordinal);
    const row = record(entry, key);
    nonempty(row.storyId, at(key, 'storyId'));
    if (row.type !== 'passive' && row.type !== 'active') rejectInput('story-history', key, 'Unknown story history category.');
    if (row.type === 'active' && (typeof row.choiceIndex !== 'number' || !Number.isSafeInteger(row.choiceIndex) || row.choiceIndex < -1)) {
      rejectInput('story-history', at(key, 'choiceIndex'), 'Invalid saved story choice.');
    }
  });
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
  return { ...(root as unknown as SavedStoryFacts), storyCursors };
}

export function sealSession(
  domain: 'map', raw: MapRunSaveSnapshot | null, readBinding: SessionBindingLookup,
): SessionSlot;
export function sealSession(
  domain: 'operation', raw: OperationRunSaveSnapshot | null, readBinding: SessionBindingLookup,
): SessionSlot;
export function sealSession(
  domain: SessionDomain, raw: MapRunSaveSnapshot | OperationRunSaveSnapshot | null, readBinding: SessionBindingLookup,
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
}

/**
 * A held run is data only. Until bounded terminal receipt proof is supplied
 * by its actual owner, a not-yet-claimed/potentially external outcome cannot
 * be parked as a session with silently reduced authority.
 */
export function canIsolateSavedSession(domain: SessionDomain,
  material: Exclude<SessionSlot, { kind: 'empty' | 'held' }>): boolean {
  if (material.kind !== 'active') return false;
  if (domain === 'operation' && material.data.result !== null) return false;
  const verdict = domainCheck(() => {
    verifySessionEnvelope(domain, material);
    const row = record(material.data.run, '$.worlds.' + domain);
    return row.status === 'inProgress';
  });
  return verdict.status === 'prepared' && verdict.data;
}

export function readCurrentWorldTiming(state: Partial<Pick<PlayerState, 'passiveCooldowns' | 'studentBlocks'>>):
  Pick<WorldCheckpoint['facts'], 'passiveCooldowns' | 'studentBlocks'> {
  if (Object.keys(state.passiveCooldowns ?? {}).length > 0) {
    return rejectInput('cooldown-owner', '$.worlds.facts.passiveCooldowns', 'The Story owner has not partitioned these cooldown facts.');
  }
  return { passiveCooldowns: { entries: {}, pools: {} }, studentBlocks: state.studentBlocks ?? {} };
}

export function validateStoryWorld(collection: StoryCursorCollection, initId: string,
  registry: Pick<import('../../data-services/registry/registry').Registry, 'areas'>): void {
  for (const cursor of [collection.global, ...Object.values(collection.chats), ...(collection.child ? [collection.child] : [])]) {
    if (cursor.scene?.type === 'area' && registry.areas.get(cursor.scene.areaId)?.initId !== initId) {
      rejectInput('story-world', '$.worlds.story', 'Story scene belongs to a different world.');
    }
  }
}

