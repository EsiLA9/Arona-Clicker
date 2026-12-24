import type {
  MapRunFactState,
  MapRun,
  MapRunPartyMember,
  MapRunCandidateSourceSnapshot,
  MapRunRestoreFailureReason,
  MapRunRestoreResult,
} from '../../contracts/map/map-run';
import type { MapEncounterStatusInstance } from '../../contracts/map/map-effects';
import {
  gameplayMapUsesDamageProtection,
  gameplayMapUsesDamageReduction,
  gameplayMapUsesStatusRemoveCategory,
  gameplayMapUsesStatusConsume,
} from '../../../data-services/validation/gameplay-map-effect-context';
import type { GameplayMapRunFactsDef } from '../../../data-services/contracts/gameplay-map';
import { validateMapRunStatusInstances } from './map-encounter-statuses';
import { MapRunError, type ResolvedMap, type ResolveCharacterIdForVariant } from './map-run-model';

export function copyMapRunFacts(facts: MapRunFactState): MapRunFactState {
  return Object.freeze({
    counters: Object.freeze(facts.counters.map(row => Object.freeze({ ...row }))),
    flags: Object.freeze(facts.flags.map(row => Object.freeze({ ...row }))),
  });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function gameplayMapUsesStatusRemove(value: unknown): boolean {
  const contains = (candidate: unknown): boolean => {
    if (Array.isArray(candidate)) return candidate.some(contains);
    if (!isRecord(candidate)) return false;
    return candidate.op === 'statusRemove' || Object.values(candidate).some(contains);
  };
  return isRecord(value) && Array.isArray(value.actions)
    && value.actions.some(action => isRecord(action) && contains(action.effectProgram));
}

export function gameplayMapUsesMapRunStatus(definition: ResolvedMap): boolean {
  return definition.statuses?.some(status => status.lifetime === 'mapRun') ?? false;
}

export function gameplayMapUsesStatusDamageReward(definition: ResolvedMap): boolean {
  return definition.executionContractId === 'AG-1'
    && (definition.statuses?.some(status => status.onDamageTaken !== undefined) ?? false);
}

export function mapRunStatusIdentityKey(status: MapEncounterStatusInstance): string {
  const source = status.source.kind === 'partyCharacter' || status.source.kind === 'enemy'
    ? [status.source.kind, status.source.id]
    : status.source.kind === 'ability' ? [status.source.kind, status.source.actionId]
      : [status.source.kind, status.source.actionId, status.source.itemId];
  return JSON.stringify([status.holder.kind, status.holder.id, status.statusId, source, status.actionId]);
}

export function gameplayMapStatusReceiptVersion(definition: ResolvedMap): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  return gameplayMapUsesMapRunStatus(definition) ? 7
    : gameplayMapUsesDamageProtection(definition) ? 6
    : gameplayMapUsesDamageReduction(definition) ? 5
      : gameplayMapUsesStatusRemoveCategory(definition) ? 4
        : gameplayMapUsesStatusConsume(definition) ? 3
          : gameplayMapUsesStatusRemove(definition) ? 2 : 1;
}

export function isNonEmptyId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const keys = Reflect.ownKeys(value);
  return keys.length === expected.length
    && keys.every(key => typeof key === 'string' && expected.includes(key)
      && Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(value, key), 'value'));
}

export function initializeMapRunFacts(definition: ResolvedMap): MapRun['mapRunFacts'] {
  const declared: GameplayMapRunFactsDef | undefined = definition.mapRunFacts;
  if (declared === undefined) return undefined;
  if (!isRecord(declared)
    || (declared.counters !== undefined && !Array.isArray(declared.counters))
    || (declared.flags !== undefined && !Array.isArray(declared.flags))) {
    throw new MapRunError([`Map "${definition.id}" has invalid MapRun Fact declarations`]);
  }
  const counters = declared.counters ?? [];
  const flags = declared.flags ?? [];
  const ids = new Set<string>();
  for (const counter of counters) {
    if (!isRecord(counter) || !isNonEmptyId(counter.id)
      || !Number.isSafeInteger(counter.initial) || !Number.isSafeInteger(counter.min) || !Number.isSafeInteger(counter.max)
      || (counter.min as number) > (counter.max as number)
      || (counter.initial as number) < (counter.min as number) || (counter.initial as number) > (counter.max as number)
      || ids.has(counter.id)) {
      throw new MapRunError([`Map "${definition.id}" has an invalid MapRun Fact Counter`]);
    }
    ids.add(counter.id);
  }
  for (const flag of flags) {
    if (!isRecord(flag) || !isNonEmptyId(flag.id) || typeof flag.initial !== 'boolean' || ids.has(flag.id)) {
      throw new MapRunError([`Map "${definition.id}" has an invalid MapRun Fact Flag`]);
    }
    ids.add(flag.id);
  }
  if (ids.size > 64) throw new MapRunError([`Map "${definition.id}" exceeds the MapRun Fact limit`]);
  return {
    counters: counters.map(({ id, initial }) => ({ id, value: initial })),
    flags: flags.map(({ id, initial }) => ({ id, value: initial })),
  };
}

export function restoreMapRunFacts(value: unknown, definition: ResolvedMap): MapRun['mapRunFacts'] | null {
  const declared = initializeMapRunFacts(definition);
  const owner = isRecord(value) ? value : null;
  const stateDescriptor = owner === null ? undefined : Object.getOwnPropertyDescriptor(owner, 'mapRunFacts');
  const hasState = stateDescriptor !== undefined;
  if (declared === undefined) return hasState ? null : undefined;
  if (!stateDescriptor || !Object.prototype.hasOwnProperty.call(stateDescriptor, 'value')
    || !isRecord(stateDescriptor.value) || !exactKeys(stateDescriptor.value, ['counters', 'flags'])) return null;
  const saved = stateDescriptor.value;
  if (!Array.isArray(saved.counters) || !Array.isArray(saved.flags)
    || saved.counters.length !== declared.counters.length || saved.flags.length !== declared.flags.length) return null;
  const counters: { id: string; value: number }[] = [];
  for (const [index, raw] of saved.counters.entries()) {
    const expected = declared.counters[index];
    if (!expected || !isRecord(raw) || !exactKeys(raw, ['id', 'value']) || raw.id !== expected.id
      || !Number.isSafeInteger(raw.value) || (raw.value as number) < definition.mapRunFacts!.counters![index]!.min
      || (raw.value as number) > definition.mapRunFacts!.counters![index]!.max) return null;
    counters.push({ id: expected.id, value: raw.value as number });
  }
  const flags: { id: string; value: boolean }[] = [];
  for (const [index, raw] of saved.flags.entries()) {
    const expected = declared.flags[index];
    if (!expected || !isRecord(raw) || !exactKeys(raw, ['id', 'value']) || raw.id !== expected.id
      || typeof raw.value !== 'boolean') return null;
    flags.push({ id: expected.id, value: raw.value });
  }
  return { counters, flags };
}

export function restoreMapRunStatuses(
  value: unknown,
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
  commitVersion: number,
): MapRun['mapRunStatuses'] | null {
  const owner = isRecord(value) ? value : null;
  const descriptor = owner === null ? undefined : Object.getOwnPropertyDescriptor(owner, 'mapRunStatuses');
  if (!gameplayMapUsesMapRunStatus(definition)) return descriptor === undefined ? undefined : null;
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
  return validateMapRunStatusInstances(descriptor.value, {
    map: definition,
    partyCharacterIds: party.map(member => member.characterId),
    currentCommitVersion: commitVersion,
  }) ?? null;
}

export function hasFactGatedCandidatePools(definition: ResolvedMap): boolean {
  return (definition.candidatePools ?? []).some(pool => pool.gate !== undefined);
}

export function copyCandidateSourceSnapshot(
  snapshot: MapRunCandidateSourceSnapshot,
): MapRunCandidateSourceSnapshot {
  return Object.freeze({
    formatVersion: 1,
    mapRunFacts: copyMapRunFacts(snapshot.mapRunFacts),
  });
}

export function createCandidateSourceSnapshot(
  definition: ResolvedMap,
  facts: MapRunFactState | undefined,
): MapRunCandidateSourceSnapshot | undefined {
  if (!hasFactGatedCandidatePools(definition)) return undefined;
  if (facts === undefined) throw new MapRunError([`Map "${definition.id}" requires MapRun Facts for gated candidate Pools`]);
  const restored = restoreMapRunFacts({ mapRunFacts: facts }, definition);
  if (restored === null || restored === undefined) throw new MapRunError([`Map "${definition.id}" has invalid candidate Fact input`]);
  return copyCandidateSourceSnapshot({ formatVersion: 1, mapRunFacts: restored });
}

export function restoreCandidateSourceSnapshot(
  value: unknown,
  owner: Record<string, unknown>,
  definition: ResolvedMap,
): MapRunCandidateSourceSnapshot | undefined | null {
  const descriptor = Object.getOwnPropertyDescriptor(owner, 'candidateSourceSnapshot');
  const gated = hasFactGatedCandidatePools(definition);
  if (!gated) return descriptor === undefined ? undefined : null;
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value') || !isRecord(value)
    || !exactKeys(value, ['formatVersion', 'mapRunFacts']) || value.formatVersion !== 1) return null;
  const mapRunFacts = restoreMapRunFacts({ mapRunFacts: value.mapRunFacts }, definition);
  if (!mapRunFacts) return null;
  return copyCandidateSourceSnapshot({ formatVersion: 1, mapRunFacts });
}

export function isUniqueIdArray(value: unknown): value is string[] {
  return Array.isArray(value)
    && value.every(isNonEmptyId)
    && new Set(value).size === value.length;
}

export function isPartySnapshot(
  value: unknown,
  expectedCharacterIds: readonly string[],
  resolveCharacterIdForVariant?: ResolveCharacterIdForVariant,
): value is MapRunPartyMember[] {
  if (!Array.isArray(value)
    || expectedCharacterIds.length === 0
    || value.length !== expectedCharacterIds.length
    || expectedCharacterIds.some(characterId => !isNonEmptyId(characterId))
    || new Set(expectedCharacterIds).size !== expectedCharacterIds.length) return false;

  const seenVariantIds = new Set<string>();
  for (const [index, member] of value.entries()) {
    if (!isRecord(member)
      || !isNonEmptyId(member.characterId)
      || member.characterId !== expectedCharacterIds[index]
      || !isNonEmptyId(member.variantId)
      || seenVariantIds.has(member.variantId)) return false;
    if (resolveCharacterIdForVariant) {
      let resolvedCharacterId: string | null | undefined;
      try {
        resolvedCharacterId = resolveCharacterIdForVariant(member.variantId);
      } catch {
        return false;
      }
      if (resolvedCharacterId !== member.characterId) return false;
    }
    seenVariantIds.add(member.variantId);
  }
  return true;
}

export function projectPartySnapshot(party: readonly MapRunPartyMember[]): MapRunPartyMember[] {
  return party.map(({ characterId, variantId }) => ({ characterId, variantId }));
}

export function rejectRestore(
  mapId: string | null,
  reason: MapRunRestoreFailureReason,
  diagnostic: string,
): Extract<MapRunRestoreResult, { status: 'rejected' }> {
  return { status: 'rejected', mapId, reason, diagnostics: Object.freeze([diagnostic]) };
}

export function compareIds(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function validChoiceKey(value:unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 65_536) return false;
  try { const decoded:unknown = JSON.parse(value); return Array.isArray(decoded) && decoded.length === 4
    && Array.isArray(decoded[0]) && Array.isArray(decoded[1]); } catch { return false; }
}
