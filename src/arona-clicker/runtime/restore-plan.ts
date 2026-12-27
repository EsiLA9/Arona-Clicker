import { checkedOfflineTime, closeOfflineWindow, planOfflineWindow, sameOfflineBasis, sameOfflineOwner, type OfflinePolicy, type OfflineWindowPlan } from '../services/world/offline-window';
import { PASSIVE_POOL_RANDOM_ALGORITHM, passivePoolSeed } from '../../engine/core/seeded-random';
import type { Registry } from '../../data-services/registry/registry';
import type {
  CharacterFacts,
  CharacterSaveScope,
  HoldingFacts,
  SaveBasis,
  SaveCheckpoint,
  SaveScope,
  SealedSession,
  SessionBinding,
  SessionDomain,
  SessionSlot,
  WorldCheckpoint,
} from '../contracts/runtime/save-checkpoint';
import { verifyCheckpointWallet, type CheckpointWalletDefinitions } from './checkpoint-resource-wallets';
import { at, rejectInput } from './checkpoint-json';
import { isRetiredBaseSpotHolding } from '../state/retired-spot-holdings';
import { checkpointIssue, decodeSaveCheckpoint, type CheckpointIssue } from './current-save-codec';

export type RestoreIntent =
  | Readonly<{ kind: 'startup'; sampledNow: number; policy?: OfflinePolicy }>
  | Readonly<{ kind: 'committed' }>
  | Readonly<{ kind: 'adopt-continue'; source: SaveBasis }>
  | Readonly<{ kind: 'manual-import' | 'temporary' }>;

export type RestoreDefinitions = Pick<Registry, 'inits' | 'areas' | 'spots' | 'enhancements' | 'items' | 'characterScopeOf'> & CheckpointWalletDefinitions;
type DomainDecision<P> =
  | Readonly<{ status: 'prepared'; data: P }>
  | Readonly<{ status: 'rejected'; issue: CheckpointIssue }>;

type SessionDecision<P> = DomainDecision<P> | Readonly<{ status: 'isolated' }>;
type ContentAvailability =
  | Readonly<{ kind: 'matching'; binding: SessionBinding }>
  | Readonly<{ kind: 'missing' | 'changed' }>;

export interface SessionRestoreOwner<P> {
  lookup(key: string, world: WorldCheckpoint): SessionBinding | null;
  /**
   * Validate structure, world/RNG, outcomes and cross-owner obligations before
   * returning a plan. Only a valid, completely isolated non-matching record
   * can return isolated. Do not allocate a slot or call a command.
   */
  prepare(material: SealedSession, world: WorldCheckpoint, availability: ContentAvailability): SessionDecision<P>;
}

export interface RestoreOwners<PStory, PMap, POperation, PEffects> {
  /** Check concrete facts not owned by the generic world/slot validator. */
  global(checkpoint: SaveCheckpoint): DomainDecision<null>;
  story(world: WorldCheckpoint): DomainDecision<PStory>;
  projectStory?(world: WorldCheckpoint, story: PStory): WorldCheckpoint['story'];
  map: SessionRestoreOwner<PMap>;
  operation: SessionRestoreOwner<POperation>;
  effects(world: WorldCheckpoint): DomainDecision<PEffects>;
}

export type RestoreHold = Readonly<{
  domain: SessionDomain; initId: string; worldProgressId: string; reason: 'missing-content' | 'changed-content'; key: string;
}>;
type SessionPlan<P> =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'prepared'; data: P }>
  | Readonly<{ kind: 'held' }>;

export type RestoreWorldPlan<PStory, PMap, POperation, PEffects> = Readonly<{
  worldProgressId: string;
  story: PStory;
  map: SessionPlan<PMap>;
  operation: SessionPlan<POperation>;
  effects: PEffects;
}>;
export type RestorePlan<PStory, PMap, POperation, PEffects> = Readonly<{
  /** Original checkpoint, suitable for fork/debug output but not the new adopted slot. */
  input: SaveCheckpoint;
  /** Complete projected checkpoint; held materials keep their original bindings. */
  checkpoint: SaveCheckpoint;
  worlds: readonly RestoreWorldPlan<PStory, PMap, POperation, PEffects>[];
  holds: readonly RestoreHold[];
  /** Presentation and settlement may inspect plans; restore itself never consumes any window. */
  offline: readonly OfflineWindowPlan[];
}>;
export type RestoreResult<PStory, PMap, POperation, PEffects> =
  | Readonly<{ status: 'ready'; plan: RestorePlan<PStory, PMap, POperation, PEffects> }>
  | Readonly<{ status: 'rejected'; issue: CheckpointIssue }>;

const sameEffective = (left: SaveBasis, right: SaveBasis) =>
  left.ruleVersion === right.ruleVersion && left.effectiveDigest === right.effectiveDigest
  && left.assetDigest === right.assetDigest;
const sameBasis = (left: SaveBasis, right: SaveBasis) =>
  sameEffective(left, right) && left.materialDigest === right.materialDigest;

const characterLanes = {
  roster: 'roster', fragments: 'roster', gachaState: 'gacha', chatRead: 'chatRead', equipmentsOwned: 'equips',
} as const satisfies Record<keyof CharacterFacts, CharacterSaveScope>;

function ownsDefinitions(
  holdings: HoldingFacts, definitions: RestoreDefinitions, world: WorldCheckpoint | null, path: string,
): void {
  const scope: SaveScope = world === null ? 'global' : 'init';
  verifyCheckpointWallet(holdings.resources, world === null ? 'Global' : 'InitRun', definitions, at(path, 'resources'));
  for (const spotId of Object.keys(holdings.spotLevels)) {
    const spot = definitions.spots.get(spotId);
    // A known retired, world-owned historical holding retains its identity
    // but does not restore a definition, functionality, or arbitrary unknown IDs.
    if (!spot && isRetiredBaseSpotHolding(spotId, world?.initId, holdings.spotLevels[spotId])) continue;
    const area = spot ? definitions.areas.get(spot.areaId) : undefined;
    if (!spot || Boolean(spot.global) !== (scope === 'global') || world !== null && area?.initId !== world.initId) {
      rejectInput('spot-scope', at(path, spotId), 'The saved facility does not belong to this account/world.');
    }
  }
  for (const enhId of holdings.unlockedEnhancements) {
    const enhancement = definitions.enhancements.get(enhId);
    const attachment = enhancement?.attachment;
    const belongs = attachment?.kind === 'area' ? definitions.areas.get(attachment.areaId)?.initId
      : attachment?.kind === 'spot' ? definitions.areas.get(definitions.spots.get(attachment.spotId)?.areaId ?? '')?.initId : undefined;
    if (!enhancement || !attachment || (attachment?.kind === 'global') !== (scope === 'global')
        || attachment.kind !== 'global' && belongs !== world?.initId) {
      rejectInput('enhancement-scope', at(path, 'unlockedEnhancements'), 'The saved enhancement no longer belongs to this account/world.');
    }
  }
  for (const field of Object.keys(characterLanes) as (keyof CharacterFacts)[]) {
    const value = holdings.characters[field];
    if (value === undefined || Object.keys(value).length === 0) continue;
    if (definitions.characterScopeOf(characterLanes[field]) !== scope) {
      rejectInput('character-scope', at(at(path, 'characters'), field), 'The character facts belong to a different account/world.');
    }
  }
}

function validateWorlds(snapshot: SaveCheckpoint, definitions: RestoreDefinitions): void {
  const inits = new Set<string>();
  const progress = new Set<string>();
  const selected = snapshot.selection;
  if ((selected.kind === 'lobby') !== (snapshot.clock.mode === 'lobby')) {
    rejectInput('clock-selection', '$.clock', 'Clock mode and selected world disagree.');
  }
  ownsDefinitions(snapshot.global, definitions, null, '$.global');
  for (const initId of snapshot.global.unlockedInits) {
    if (!definitions.inits.has(initId)) rejectInput('missing-unlocked-init', '$.global.unlockedInits', 'An unlocked world no longer exists: ' + initId);
  }
  snapshot.worlds.forEach((world, index) => {
    const path = at('$.worlds', index);
    if (inits.has(world.initId)) rejectInput('duplicate-init', at(path, 'initId'), 'Duplicate saved world.');
    if (progress.has(world.worldProgressId)) rejectInput('duplicate-world-progress', at(path, 'worldProgressId'), 'Duplicate saved world progress.');
    inits.add(world.initId);
    progress.add(world.worldProgressId);
    if (world.offline && !sameOfflineOwner(world.offline.owner, { scope: 'InitRun', progressId: snapshot.progressId,
      initId: world.initId, worldProgressId: world.worldProgressId })) {
      rejectInput('offline-owner', at(path, 'offline'), 'The offline time window belongs to a different run.');
    }
    if (world.offline && (world.offline.progressRevision > snapshot.progressRevision
      || (world.offline.lastReceipt?.sourceRevision ?? 0) > snapshot.progressRevision)) {
      rejectInput('offline-future-revision', at(path, 'offline'), 'The offline sample claims an uncommitted revision.');
    }
    if (world.offline?.open && selected.kind === 'world' && selected.worldProgressId === world.worldProgressId
        && (snapshot.clock.mode !== 'running' || !snapshot.clock.offlineEligible)) {
      rejectInput('offline-clock-mode', at(path, 'offline'), 'Paused worlds cannot have an open time window.');
    }
    const root = definitions.inits.get(world.initId);
    if (!root) return rejectInput('missing-init', at(path, 'initId'), 'Saved world is not available: ' + world.initId);
    const stream = world.random.passivePool;
    if (stream.algorithm !== PASSIVE_POOL_RANDOM_ALGORITHM
        || stream.seed !== passivePoolSeed(snapshot.global.gachaSeed, world.worldProgressId)) {
      rejectInput('passive-random-binding', at(path, 'random'), 'Passive random state belongs to a different progress or algorithm.');
    }
    const fields = at(path, 'facts');
    const areaId = world.facts.currentAreaId;
    if (areaId === null ? root.defaultAreas.length !== 0 : definitions.areas.get(areaId)?.initId !== world.initId) {
      rejectInput('area-scope', at(fields, 'currentAreaId'), 'Saved current area does not belong to this world.');
    }
    for (const visited of world.facts.visitedAreas) {
      const area = definitions.areas.get(visited);
      if (area && area.initId !== world.initId) {
        rejectInput('area-scope', at(fields, 'visitedAreas'), 'A visited area now belongs to a different world.');
      }
    }
    for (const item of Object.keys(world.facts.inventory)) {
      if (world.facts.inventory[item] > 0 && !definitions.items.has(item)) {
        rejectInput('missing-held-item', at(at(fields, 'inventory'), item), 'The saved inventory contains an unavailable item.');
      }
    }
    ownsDefinitions(world.facts, definitions, world, fields);
    const cooldowns = world.facts.passiveCooldowns;
    if ([...Object.values(cooldowns.entries), ...Object.values(cooldowns.pools), ...cooldowns.edges.map(v => v.frame), ...Object.values(world.facts.studentBlocks).map(v => v.setAtFrame)]
      .some(frame => frame > world.totalFrames)) {
      rejectInput('future-frame', fields, 'Cooldown or student block was recorded after the current completed frame.');
    }
    const seen = new Set<number>();
    for (const row of [...world.effects.rows, ...world.effects.pending]) {
      const serial = row.serial as number;
      if (serial >= world.effects.nextSerial || seen.has(serial)) {
        rejectInput('effect-serial', at(path, 'effects'), 'Effect rows and pending effects must have distinct serials below nextSerial.');
      }
      seen.add(serial);
    }
  });
  if (selected.kind === 'world') {
    const current = snapshot.worlds.find(world => world.initId === selected.initId);
    if (current?.worldProgressId !== selected.worldProgressId || !snapshot.global.unlockedInits.includes(selected.initId)) {
      rejectInput('world-selection', '$.selection', 'Selected world is not the saved, unlocked world progress.');
    }
  }
}

export function equalSessionBinding(a: SessionBinding, b: SessionBinding): boolean {
  return a.key === b.key && a.logicalOrigin === b.logicalOrigin && a.declaredVersion === b.declaredVersion
    && a.rulesDigest === b.rulesDigest && Object.keys(a.dependencies).length === Object.keys(b.dependencies).length
    && Object.entries(a.dependencies).every(([key, digest]) => b.dependencies[key] === digest);
}

class DomainReject {
  constructor(readonly issue: CheckpointIssue) {}
}
function checked<P>(result: DomainDecision<P>): P {
  if (result.status === 'rejected') throw new DomainReject(result.issue);
  return result.data;
}

function prepareSession<P>(
  domain: SessionDomain, slot: SessionSlot, world: WorldCheckpoint, owner: SessionRestoreOwner<P>,
  holds: RestoreHold[],
): { slot: SessionSlot; plan: SessionPlan<P> } {
  if (slot.kind === 'empty') return { slot, plan: Object.freeze({ kind: 'none' }) };
  const material = slot.kind === 'held' ? slot.material : slot;
  const resolved = owner.lookup(material.binding.key, world);
  const availability: ContentAvailability = resolved === null ? { kind: 'missing' }
    : equalSessionBinding(material.binding, resolved) ? { kind: 'matching', binding: resolved } : { kind: 'changed' };
  const verdict = owner.prepare(material, world, availability);
  if (verdict.status === 'rejected') throw new DomainReject(verdict.issue);
  if (availability.kind === 'matching' && verdict.status === 'prepared') {
    return { slot: material, plan: Object.freeze({ kind: 'prepared', data: verdict.data }) };
  }
  if (verdict.status === 'isolated' && (availability.kind !== 'matching'||material.data.format==='map-run-v2')) {
    const reason = availability.kind === 'missing' ? 'missing-content' : 'changed-content';
    holds.push(Object.freeze({ domain, initId: world.initId, worldProgressId: world.worldProgressId, key: material.binding.key, reason }));
    return { slot: Object.freeze({ kind: 'held', reason, material }), plan: Object.freeze({ kind: 'held' }) };
  }
  return rejectInput('owner-verdict', '$.worlds', 'A session verdict contradicts the content binding.');
}

/**
 * A validated plan describes candidates, not the result of a write. Its owners
 * are chosen by the current domain composition, never supplied by the saved input.
 */
export function planRestore<PStory, PMap, POperation, PEffects>(
  input: unknown,
  candidate: Readonly<{ basis: SaveBasis; definitions: RestoreDefinitions }>,
  intent: RestoreIntent,
  owners: RestoreOwners<PStory, PMap, POperation, PEffects>,
): RestoreResult<PStory, PMap, POperation, PEffects> {
  const decoded = decodeSaveCheckpoint(input);
  if (decoded.status === 'rejected') return decoded;
  const source = decoded.checkpoint;
  try {
    const certified = intent.kind === 'startup' || intent.kind === 'committed' ? sameBasis(source.basis, candidate.basis)
      : intent.kind === 'adopt-continue' ? sameBasis(source.basis, intent.source)
        : sameEffective(source.basis, candidate.basis);
    if (!certified) return rejectInput('save-basis', '$.basis', 'The saved content identity does not match the requested restore.');
    if (intent.kind === 'startup') {
      try { checkedOfflineTime(intent.sampledNow); }
      catch { rejectInput('invalid-now', '$.clock.savedAt', 'The current time could not be verified.'); }
    }
    validateWorlds(source, candidate.definitions);
    checked(owners.global(source));
    const holds: RestoreHold[] = [];
    const planned: RestoreWorldPlan<PStory, PMap, POperation, PEffects>[] = [];
    const offline: OfflineWindowPlan[] = [];
    const worlds = source.worlds.map(world => {
      if (intent.kind === 'startup') offline.push(planOfflineWindow(
        { scope: 'InitRun', progressId: source.progressId, initId: world.initId, worldProgressId: world.worldProgressId },
        world.offline, intent.sampledNow, intent.policy,
      ));
      const story = checked(owners.story(world));
      const map = prepareSession('map', world.map, world, owners.map, holds);
      const operation = prepareSession('operation', world.operation, world, owners.operation, holds);
      const effects = checked(owners.effects(world));
      planned.push(Object.freeze({ worldProgressId: world.worldProgressId, story, map: map.plan, operation: operation.plan, effects }));
      // The selected world becomes live. Preserve all proven elapsed time as pending;
      // do not count the gap while a live driver is active. Other worlds remain untouched.
      const selected = source.selection.kind === 'world' && source.selection.worldProgressId === world.worldProgressId;
      const replacedBasis = intent.kind === 'adopt-continue' && world.offline
        && !sameOfflineBasis(world.offline.basis, candidate.basis);
      const window = selected || replacedBasis
        ? closeOfflineWindow(world.offline, intent.kind === 'startup' ? intent.sampledNow : source.clock.savedAt)
        : world.offline;
      return Object.freeze({ ...world, story: owners.projectStory?.(world,story) ?? world.story,
        offline: window, map: map.slot, operation: operation.slot });
    });
    const plan = Object.freeze({
      input: source,
      checkpoint: Object.freeze({ ...source, basis: Object.freeze({ ...candidate.basis }), worlds: Object.freeze(worlds) }),
      worlds: Object.freeze(planned), holds: Object.freeze(holds), offline: Object.freeze(offline),
    });
    return Object.freeze({ status: 'ready', plan });
  } catch (error) {
    return Object.freeze({ status: 'rejected', issue: error instanceof DomainReject ? error.issue : checkpointIssue(error) });
  }
}
