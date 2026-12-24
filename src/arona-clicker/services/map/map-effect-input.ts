/** Verify and copy a single incoming effect snapshot before any instruction, preserving validation order. */
import { GAMEPLAY_MAP_EFFECT_LIMITS } from "../../../data-services/contracts/gameplay-map-effects";
import type { MapEffectActorIdentity, MapEffectHpState, MapEffectMapRunFactsInput, MapEffectPlannerOptions, MapEffectRandomState } from '../../contracts/map/map-effects';
import { parseTagRef } from '../../../engine/core/tag';
import { copyMapEffectRandomState } from './gameplay-b-effect-rng';
import { MapEffectPlanError, identityKey, validLocalId, validHp } from './map-effect-planner-shared';

type MutableMapRunFacts = {
  readonly counterOrder: readonly string[];
  readonly flagOrder: readonly string[];
  readonly counters: Map<string, { value: number; min: number; max: number }>;
  readonly flags: Map<string, boolean>;
};

export function isMapEffectRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && actual.every(key => keys.includes(key));
}

function cloneMapRunFacts(input: MapEffectMapRunFactsInput | undefined, actionId: string): MutableMapRunFacts | null {
  if (input === undefined) return null;
  if (!isMapEffectRecord(input) || !hasExactKeys(input, ['declarations', 'state'])
    || !isMapEffectRecord(input.declarations)
    || Object.keys(input.declarations).some(key => key !== 'counters' && key !== 'flags')) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid MapRun Facts snapshot`);
  }
  const declarations = input.declarations as Record<string, unknown>;
  const state: unknown = input.state;
  const declaredCounters: unknown = declarations.counters ?? [];
  const declaredFlags: unknown = declarations.flags ?? [];
  if (!Array.isArray(declaredCounters) || !Array.isArray(declaredFlags)
    || !isMapEffectRecord(state) || !hasExactKeys(state, ['counters', 'flags'])
    || !Array.isArray(state.counters) || !Array.isArray(state.flags)) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid MapRun Facts declaration or state`);
  }
  if (declaredCounters.length + declaredFlags.length > GAMEPLAY_MAP_EFFECT_LIMITS.locals) {
    throw new MapEffectPlanError(`Action "${actionId}" exceeds the MapRun Facts limit of ${GAMEPLAY_MAP_EFFECT_LIMITS.locals}`);
  }

  const counters = new Map<string, { value: number; min: number; max: number }>();
  const flags = new Map<string, boolean>();
  const ids = new Set<string>();
  for (const [index, raw] of declaredCounters.entries()) {
    if (!isMapEffectRecord(raw) || !hasExactKeys(raw, ['id', 'initial', 'min', 'max'])
      || !validLocalId(raw.id) || ids.has(raw.id)
      || !Number.isSafeInteger(raw.initial) || !Number.isSafeInteger(raw.min) || !Number.isSafeInteger(raw.max)
      || (raw.min as number) > (raw.max as number)
      || (raw.initial as number) < (raw.min as number) || (raw.initial as number) > (raw.max as number)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid or duplicate MapRun Fact Counter declaration at index ${index}`);
    }
    const value = state.counters[index];
    if (!isMapEffectRecord(value) || !hasExactKeys(value, ['id', 'value']) || value.id !== raw.id
      || !Number.isSafeInteger(value.value) || (value.value as number) < (raw.min as number)
      || (value.value as number) > (raw.max as number)) {
      throw new MapEffectPlanError(`Action "${actionId}" has a missing or invalid MapRun Counter "${raw.id}" state`);
    }
    ids.add(raw.id);
    counters.set(raw.id, { value: value.value as number, min: raw.min as number, max: raw.max as number });
  }
  if (state.counters.length !== declaredCounters.length) {
    throw new MapEffectPlanError(`Action "${actionId}" has an undeclared or duplicate MapRun Counter state`);
  }
  for (const [index, raw] of declaredFlags.entries()) {
    if (!isMapEffectRecord(raw) || !hasExactKeys(raw, ['id', 'initial'])
      || !validLocalId(raw.id) || ids.has(raw.id) || typeof raw.initial !== 'boolean') {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid or duplicate MapRun Fact Flag declaration at index ${index}`);
    }
    const value = state.flags[index];
    if (!isMapEffectRecord(value) || !hasExactKeys(value, ['id', 'value']) || value.id !== raw.id
      || typeof value.value !== 'boolean') {
      throw new MapEffectPlanError(`Action "${actionId}" has a missing or invalid MapRun Flag "${raw.id}" state`);
    }
    ids.add(raw.id);
    flags.set(raw.id, value.value);
  }
  if (state.flags.length !== declaredFlags.length) {
    throw new MapEffectPlanError(`Action "${actionId}" has an undeclared or duplicate MapRun Flag state`);
  }
  return {
    counterOrder: declaredCounters.map(value => (value as { id: string }).id),
    flagOrder: declaredFlags.map(value => (value as { id: string }).id),
    counters,
    flags,
  };
}

function validateResourceBalanceSnapshot(snapshot: unknown, actionId: string): void {
  if (!isMapEffectRecord(snapshot) || !hasExactKeys(snapshot, ['actors', 'teams'])
    || !isMapEffectRecord(snapshot.actors) || !isMapEffectRecord(snapshot.teams)) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid resource balance snapshot`);
  }
  for (const [actorKey, rawBalances] of Object.entries(snapshot.actors)) {
    const separator = actorKey.indexOf(':');
    const kind = actorKey.slice(0, separator);
    const id = actorKey.slice(separator + 1);
    if (separator <= 0 || !id || (kind !== 'partyCharacter' && kind !== 'enemy') || !isMapEffectRecord(rawBalances)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid Actor resource account "${actorKey}"`);
    }
    for (const [resourceId, value] of Object.entries(rawBalances)) {
      if (!validLocalId(resourceId) || !Number.isSafeInteger(value) || (value as number) < 0) {
        throw new MapEffectPlanError(`Action "${actionId}" has an invalid Actor resource balance for "${actorKey}"`);
      }
    }
  }
  for (const [side, rawBalances] of Object.entries(snapshot.teams)) {
    if ((side !== 'party' && side !== 'enemy') || !isMapEffectRecord(rawBalances)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid Team resource account "${side}"`);
    }
    for (const [resourceId, value] of Object.entries(rawBalances)) {
      if (!validLocalId(resourceId) || !Number.isSafeInteger(value) || (value as number) < 0) {
        throw new MapEffectPlanError(`Action "${actionId}" has an invalid Team resource balance for "${side}"`);
      }
    }
  }
}

export function prepareEffectInput(input: MapEffectPlannerOptions['input']) {
  let effectRandomState: MapEffectRandomState | undefined;
  if (input.effectRandomState !== undefined) {
    try {
      effectRandomState = copyMapEffectRandomState(input.effectRandomState);
    } catch (error) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has invalid Effect Random state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const mapRunFacts = cloneMapRunFacts(input.mapRunFacts, input.actionId);
  if (input.resourceBalances !== undefined) validateResourceBalanceSnapshot(input.resourceBalances, input.actionId);
  const preparedCharacters = new Set<string>();
  for (const prepared of input.preparedPartyTagSources) {
    if (!prepared.characterId || !prepared.actionId || !['hand', 'playerCommand'].includes(prepared.origin)
      || preparedCharacters.has(prepared.characterId)
      || (input.targetOrder !== undefined && !input.targetOrder.party.includes(prepared.characterId))) {
      throw new MapEffectPlanError('Prepared Party Tag snapshot contains an invalid or duplicate source');
    }
    preparedCharacters.add(prepared.characterId);
    if (prepared.tags.some(tag => !parseTagRef(tag))) {
      throw new MapEffectPlanError(`Prepared Party Tag snapshot contains an invalid TagRef for Action "${prepared.actionId}"`);
    }
  }
  if ((input.statuses?.length ?? 0) > 256) {
    throw new MapEffectPlanError('Encounter Status instance limit of 256 exceeded');
  }
  const hp = Object.fromEntries(Object.entries(input.hp).map(([key, value]) => [key, { ...value }])) as Record<string, MapEffectHpState>;
  let shields: Record<string, number> | undefined;
  if (input.shields !== undefined) {
    if (!isMapEffectRecord(input.shields)) throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Shield ledger`);
    shields = {};
    for (const [key, value] of Object.entries(input.shields)) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator);
      const id = key.slice(separator + 1);
      if (separator <= 0 || (kind !== 'partyCharacter' && kind !== 'enemy') || !validLocalId(id)
        || key !== `${kind}:${id}` || !Number.isSafeInteger(value) || (value as number) <= 0) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Shield pool for "${key}"`);
      }
      const identity: MapEffectActorIdentity = { kind, id };
      if (!Object.prototype.hasOwnProperty.call(hp, key)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" Shield pool "${key}" does not resolve to an Actor`);
      }
      validHp(hp[key], identity, input.actionId);
      shields[key] = value as number;
    }
  }
  if (input.additionalTarget !== undefined && input.additionalTarget !== null) {
    const identity = input.additionalTarget;
    if (!isMapEffectRecord(identity) || !hasExactKeys(identity, ['kind', 'id'])
      || (identity.kind !== 'partyCharacter' && identity.kind !== 'enemy') || !validLocalId(identity.id)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid additional target identity`);
    }
    validHp(hp[identityKey(identity as MapEffectActorIdentity)], identity as MapEffectActorIdentity, input.actionId);
    if ((input.primary?.kind === identity.kind && input.primary.id === identity.id)
      || (input.source?.kind === 'partyCharacter' && identity.kind === 'partyCharacter' && input.source.id === identity.id)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" additional target must differ from its source and primary`);
    }
  }
  return {effectRandomState, mapRunFacts, hp, shields};
}
