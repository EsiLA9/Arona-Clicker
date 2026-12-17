import { PASSIVE_POOL_RANDOM_ALGORITHM, passivePoolSeed } from '../../engine/core/seeded-random';
import type { Registry } from '../../data-services/registry/registry';
import type { StoryCursorCollection } from '../../engine/contracts/story-cursor';
import type { PersistedStats } from '../../engine/contracts/stats';
import type { SavedTimedAffectorEffects } from '../../engine/contracts/timed-affector';
import type {
  JsonObject, SaveBasis, SaveCheckpoint, SaveClock, SessionSlot, WorldCheckpoint,
} from '../contracts/runtime/save-checkpoint';
import { STORY_PRESS_RANDOM_ALGORITHM } from '../services/story/story-press-random';
import { gachaPoolSeed, isGachaPoolProgress } from '../services/economy/gacha-random';
import type { InitSnapshot, PlayerState } from '../types/state';
import { verifyCheckpointWallet, type CheckpointWalletDefinitions } from './checkpoint-resource-wallets';
import { at, isJsonObject, readCheckpointJson, rejectInput } from './checkpoint-json';
import { restoreWorldTiming } from './runtime-checkpoint-domains';
import { captureCheckpoint, type CaptureCheckpointResult } from './current-save-codec';
import {
  captureCurrentWorldFacts,
  captureGlobalFacts,
  captureParkedWorldFacts,
  globalPlayerFacts,
  worldPlayerFacts,
  type SavedWorldTiming,
} from './player-checkpoint-facts';

export type SavedStoryFacts = Pick<InitSnapshot, 'storyLog' | 'areaStoryDeliveries' | 'storyReadLogs'
  | 'storyEntryReads' | 'storyDirectoryPaths' | 'storyEffectStarts'> & { storyCursors: StoryCursorCollection };

export type CapturedWorldDomains = Readonly<{
  timing: SavedWorldTiming;
  story: SavedStoryFacts;
  map: SessionSlot;
  operation: SessionSlot;
  effects: SavedTimedAffectorEffects;
}>;

export interface RuntimeCheckpointReader {
  /** Read only runtime facts; the same composing GameInstance supplies every port. */
  readonly definitions: Pick<Registry, 'characterScopeOf' | 'spots' | 'enhancements'> & CheckpointWalletDefinitions;
  readRevision(): number | null | 'indeterminate';
  readState(): Readonly<PlayerState>;
  readStats(): PersistedStats;
  active(state: Readonly<PlayerState>): CapturedWorldDomains;
  openActiveOfflineWindow(state: Readonly<PlayerState>, basis: SaveBasis, progressRevision: number, sampledNow: number): WorldCheckpoint['offline'];
  parked(initId: string, snapshot: Readonly<InitSnapshot>): CapturedWorldDomains;
}

function projectedJson(value: unknown): JsonObject {
  const output = readCheckpointJson(value, 'capture');
  if (!isJsonObject(output)) return rejectInput('domain-facts', '$', 'An owner did not provide a JSON object.');
  return output;
}

function worldCheckpoint(
  initId: string, worldProgressId: string | undefined, totalFrames: number, facts: WorldCheckpoint['facts'],
  domain: CapturedWorldDomains, rootSeed: number, passiveDrawCursor: number | undefined, offline: WorldCheckpoint['offline'],
): WorldCheckpoint {
  if (!worldProgressId) return rejectInput('missing-world-progress', '$.selection', 'The world has no committed progress identity.');
  const effects = projectedJson(domain.effects) as unknown as WorldCheckpoint['effects'];
  return {
    initId, worldProgressId, totalFrames, offline, facts, story: projectedJson({ ...domain.story, pressAlgorithm: STORY_PRESS_RANDOM_ALGORITHM }),
    map: domain.map, operation: domain.operation, effects,
    random: { passivePool: { algorithm: PASSIVE_POOL_RANDOM_ALGORITHM, seed: passivePoolSeed(rootSeed, worldProgressId),
      cursor: passiveDrawCursor ?? 0 } },
  };
}

// Certification is deliberately process-local: only the producer that just
// read committed facts can vouch for a run across an in-memory adoption.
const capturedCurrent = new WeakSet<SaveCheckpoint>();
export function isLiveCheckpointCapture(value: unknown): value is SaveCheckpoint {
  return typeof value === 'object' && value !== null && capturedCurrent.has(value as SaveCheckpoint);
}

/** Reads once at the confirmed revision and creates one authoritative row per world. */
export function captureRuntimeCheckpoint(
  source: RuntimeCheckpointReader, content: SaveBasis, clock: SaveClock,
): CaptureCheckpointResult {
  const result = captureCheckpoint({
    readRevision: () => source.readRevision(),
    readFacts: progressRevision => {
      const state = source.readState();
      const selected = state.activeInit;
      verifyCheckpointWallet(state.globalResources ?? {}, 'Global', source.definitions, '$.global.resources');
      const local = Object.keys(state.resources);
      if (!selected && local.length) {
        return rejectInput('unowned-resource', '$.selection', 'A lobby cannot own a local wallet.');
      }
      if (selected && Object.prototype.hasOwnProperty.call(state.initSnapshots ?? {}, selected)) {
        return rejectInput('duplicate-run-owner', '$.worlds', 'The selected InitRun also has a parked writable image.');
      }
      const worlds = Object.entries(state.initSnapshots ?? {}).map(([id, snapshot]) => {
        verifyCheckpointWallet(snapshot.resources, 'InitRun', source.definitions, at(at('$.worlds', id), 'resources'));
        const domain = source.parked(id, snapshot);
        return worldCheckpoint(id, snapshot.worldProgressId, snapshot.totalFrames,
          captureParkedWorldFacts(snapshot, source.definitions, domain.timing), domain, state.gachaSeed, snapshot.passiveDrawCursor, snapshot.offline ?? null);
      });
      if (selected) {
        verifyCheckpointWallet(state.resources, 'InitRun', source.definitions, '$.selection.resources');
        const domain = source.active(state);
        const offline = clock.mode === 'running' && clock.offlineEligible
          ? source.openActiveOfflineWindow(state, content, progressRevision, clock.savedAt)
          : state.offline ?? null;
        worlds.push(worldCheckpoint(selected, state.worldProgressId, state.totalFrames,
          captureCurrentWorldFacts(state, source.definitions, domain.timing), domain, state.gachaSeed, state.passiveDrawCursor, offline));
      }
      return {
        progressId: state.progressId,
        selection: selected ? { kind: 'world', initId: selected, worldProgressId: state.worldProgressId! } : { kind: 'lobby' },
        global: captureGlobalFacts(state, source.definitions, state.gachaSeed),
        worlds: worlds.sort((left, right) => left.initId < right.initId ? -1 : left.initId === right.initId ? 0 : 1),
        stats: projectedJson(source.readStats()),
      };
    },
  }, content, clock);
  if (result.status === 'captured') capturedCurrent.add(result.checkpoint);
  return result;
}

/** Source ID and deterministic pool start must match the authenticated account bucket. */
export function validateSavedDraws(snapshot: SaveCheckpoint): void {
  for (const [scope, owner, facts] of [
    ['global', snapshot.progressId, snapshot.global.characters],
    ...snapshot.worlds.map(world => ['init', world.worldProgressId, world.facts.characters] as const),
  ] as const) {
    for (const [pool, row] of Object.entries(facts.gachaState ?? {})) {
      if (!isGachaPoolProgress(row) || row.random.seed !== gachaPoolSeed(snapshot.global.gachaSeed, scope, owner, pool)
          || row.random.cursor < row.pulls) {
        rejectInput('gacha-progress', '$.worlds', 'Gacha pool history does not match the owning progress: ' + pool);
      }
    }
  }
}

export interface RestoredRuntimeProgress {
  readonly state: PlayerState;
  readonly selectedWorld: WorldCheckpoint | null;
  readonly savedStory: SavedStoryFacts | null;
}

/** Purely builds one PlayerState from checked owner facts. Does not mint identities or consume RNG. */
export function materializeRuntimeProgress(
  checkpoint: SaveCheckpoint, storyOf: (world: WorldCheckpoint) => SavedStoryFacts,
): RestoredRuntimeProgress {
  const global = globalPlayerFacts(checkpoint.global);
  const selection = checkpoint.selection;
  const selectedWorld = selection.kind === 'world'
    ? checkpoint.worlds.find(world => world.worldProgressId === selection.worldProgressId) : null;
  if (selectedWorld === undefined) return rejectInput('world-progress', '$.selection', 'Selected progress is missing.');
  const initSnapshots: NonNullable<PlayerState['initSnapshots']> = Object.create(null);
  for (const world of checkpoint.worlds) {
    if (world === selectedWorld) continue;
    initSnapshots[world.initId] = {
      ...worldPlayerFacts(world.facts), ...restoreWorldTiming(world.facts), totalFrames: world.totalFrames, worldProgressId: world.worldProgressId,
      passiveDrawCursor: world.random.passivePool.cursor, offline: world.offline,
      ...structuredClone(storyOf(world)), timedEffects: structuredClone(world.effects) as unknown as SavedTimedAffectorEffects,
    };
  }
  const current = selectedWorld && worldPlayerFacts(selectedWorld.facts);
  const story = selectedWorld && structuredClone(storyOf(selectedWorld));
  const {
    extras: initExtras, storyCursors: _notAPlayerField, spotLevels, spotManagers, unlockedEnhancements,
    ...local
  } = { ...current, ...story };
  const state: PlayerState = {
    resources: {}, visitedAreas: [], inventory: {}, flags: {}, storyLog: [],
    ...global, ...local, ...(selectedWorld && restoreWorldTiming(selectedWorld.facts)), initExtras,
    spotLevels: { ...global.spotLevels, ...spotLevels },
    spotManagers: { ...global.spotManagers, ...spotManagers },
    unlockedEnhancements: [...global.unlockedEnhancements, ...(unlockedEnhancements ?? [])],
    activeInit: selectedWorld?.initId ?? '', totalFrames: selectedWorld?.totalFrames ?? 0,
    progressId: checkpoint.progressId, worldProgressId: selectedWorld?.worldProgressId,
    passiveDrawCursor: selectedWorld?.random.passivePool.cursor, offline: selectedWorld?.offline ?? null,
    tagEffects: {}, entityEffects: {}, initSnapshots,
  };
  return { state, selectedWorld, savedStory: story };
}
