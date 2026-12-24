import type {
  MapRunPartyMember,
  MapRunActorResourceBalance,
  MapRunTeamResourceBalance,
  MapRunPartyHp,
  MapRun,
  MapRunEncounterSnapshot,
} from '../../contracts/map/map-run';
import type { GameplayEncounterDef } from '../../../data-services/contracts/gameplay-map';
import { MapRunError, type ResolvedMap } from './map-run-model';
import { isRecord, isNonEmptyId, compareIds } from './map-run-facts';

export function actorResourceKey(characterId: string, resourceId: string): string {
  return JSON.stringify([characterId, resourceId]);
}

function invalidMapResourceDefinition(message: string): never {
  throw new MapRunError([message]);
}

export function initialResourceBalances(
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): { actorResources: MapRunActorResourceBalance[]; teamResources: MapRunTeamResourceBalance[] } {
  const actorResourceIds = new Set<string>();
  const teamResourceIds = new Set<string>();
  const initialActorValues = new Map<string, number>();
  const initialTeamValues = new Map<string, number>();
  const partyIds = new Set(party.map(member => member.characterId));

  if (definition.actions !== undefined && !Array.isArray(definition.actions)) {
    invalidMapResourceDefinition(`Map "${definition.id}" has invalid Action definitions`);
  }
  for (const action of definition.actions ?? []) {
    if (!isRecord(action)) invalidMapResourceDefinition(`Map "${definition.id}" has an invalid Action`);
    for (const field of ['costs', 'effects'] as const) {
      const rows: unknown = action[field];
      if (rows === undefined) continue;
      if (!Array.isArray(rows)) {
        invalidMapResourceDefinition(`Map Action "${action.id}" has invalid ${field}`);
      }
      for (const row of rows) {
        if (!isRecord(row) || (row.scope !== 'actor' && row.scope !== 'team') || !isNonEmptyId(row.resourceId)) {
          invalidMapResourceDefinition(`Map Action "${action.id}" has an invalid ${field} resource`);
        }
        (row.scope === 'actor' ? actorResourceIds : teamResourceIds).add(row.resourceId);
      }
    }
  }

  const actorInitials: unknown = definition.initialActorResources;
  if (actorInitials !== undefined && !Array.isArray(actorInitials)) {
    invalidMapResourceDefinition(`Map "${definition.id}" has invalid initial Actor resources`);
  }
  for (const row of (actorInitials ?? []) as unknown[]) {
    if (!isRecord(row) || !isNonEmptyId(row.characterId) || !partyIds.has(row.characterId)
      || !isNonEmptyId(row.resourceId) || !Number.isSafeInteger(row.value) || (row.value as number) < 0) {
      invalidMapResourceDefinition(`Map "${definition.id}" has an invalid initial Actor resource`);
    }
    const key = actorResourceKey(row.characterId, row.resourceId);
    if (initialActorValues.has(key)) {
      invalidMapResourceDefinition(`Map "${definition.id}" has a duplicate initial Actor resource`);
    }
    actorResourceIds.add(row.resourceId);
    initialActorValues.set(key, row.value as number);
  }

  const teamInitials: unknown = definition.initialTeamResources;
  if (teamInitials !== undefined && !Array.isArray(teamInitials)) {
    invalidMapResourceDefinition(`Map "${definition.id}" has invalid initial Team resources`);
  }
  for (const row of (teamInitials ?? []) as unknown[]) {
    if (!isRecord(row) || !isNonEmptyId(row.resourceId)
      || !Number.isSafeInteger(row.value) || (row.value as number) < 0) {
      invalidMapResourceDefinition(`Map "${definition.id}" has an invalid initial Team resource`);
    }
    if (initialTeamValues.has(row.resourceId)) {
      invalidMapResourceDefinition(`Map "${definition.id}" has a duplicate initial Team resource`);
    }
    teamResourceIds.add(row.resourceId);
    initialTeamValues.set(row.resourceId, row.value as number);
  }

  const orderedActorResourceIds = [...actorResourceIds].sort(compareIds);
  const orderedTeamResourceIds = [...teamResourceIds].sort(compareIds);
  return {
    actorResources: party.flatMap(member => orderedActorResourceIds.map(resourceId => ({
      characterId: member.characterId,
      resourceId,
      value: initialActorValues.get(actorResourceKey(member.characterId, resourceId)) ?? 0,
    }))),
    teamResources: orderedTeamResourceIds.map(resourceId => ({
      resourceId,
      value: initialTeamValues.get(resourceId) ?? 0,
    })),
  };
}

export function initialPartyHp(definition: ResolvedMap, party: readonly MapRunPartyMember[]): MapRunPartyHp[] {
  const rows: unknown = definition.initialPartyHp;
  if (!Array.isArray(rows) || rows.length !== party.length) {
    invalidMapResourceDefinition(`Map "${definition.id}" must declare starting HP for every fixed party member`);
  }
  return party.map((member, index) => {
    const row: unknown = rows[index];
    if (!isRecord(row) || row.characterId !== member.characterId
      || !Number.isSafeInteger(row.initialHp) || !Number.isSafeInteger(row.maxHp)
      || (row.maxHp as number) < 1 || (row.initialHp as number) < 1
      || (row.initialHp as number) > (row.maxHp as number)) {
      invalidMapResourceDefinition(`Map "${definition.id}" has invalid starting HP for "${member.characterId}"`);
    }
    return { characterId: member.characterId, currentHp: row.initialHp as number };
  });
}

export function partyHpCaps(definition: ResolvedMap, party: readonly MapRunPartyMember[]): ReadonlyMap<string, number> {
  const rows: unknown = definition.initialPartyHp;
  if (!Array.isArray(rows) || rows.length !== party.length) return new Map();
  const caps = new Map<string, number>();
  for (const [index, member] of party.entries()) {
    const row = rows[index];
    if (!isRecord(row) || row.characterId !== member.characterId
      || !Number.isSafeInteger(row.maxHp) || (row.maxHp as number) < 1) return new Map();
    caps.set(member.characterId, row.maxHp as number);
  }
  return caps;
}

export function initialPartyAgility(
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): MapRun['partyAgility'] {
  if (definition.executionContractId !== 'AG-1') return undefined;
  const authored = new Map((definition.partyAgility ?? []).map(row => [row.characterId, row.agility]));
  return party.map(member => ({ characterId: member.characterId, agility: authored.get(member.characterId) ?? 0 }));
}

export function initialEnemyAgility(
  definition: ResolvedMap,
  encounter: GameplayEncounterDef,
): MapRunEncounterSnapshot['enemyAgility'] {
  if (definition.executionContractId !== 'AG-1') return undefined;
  return (encounter.enemies ?? []).map(enemy => ({ enemyId: enemy.id, agility: enemy.agility ?? 0 }));
}

export function restoreAgilitySnapshot<T extends { readonly agility: number }>(
  value: unknown,
  expected: readonly T[] | undefined,
  identityKey: 'characterId' | 'enemyId',
): readonly T[] | null | undefined {
  if (expected === undefined) return value === undefined ? undefined : null;
  if (!Array.isArray(value) || value.length !== expected.length) return null;
  const restored: T[] = [];
  for (const [index, raw] of value.entries()) {
    const expectedRow = expected[index] as (T & Record<typeof identityKey, string>) | undefined;
    if (!expectedRow || !isRecord(raw)) return null;
    const keys = Reflect.ownKeys(raw);
    if (keys.length !== 2 || keys.some(key => key !== identityKey && key !== 'agility')) return null;
    const descriptors = Object.getOwnPropertyDescriptors(raw);
    const identity = descriptors[identityKey];
    const agility = descriptors.agility;
    if (!identity || !('value' in identity) || identity.get || identity.set
      || !agility || !('value' in agility) || agility.get || agility.set
      || identity.value !== expectedRow[identityKey]
      || !Number.isSafeInteger(agility.value) || agility.value < 0
      || agility.value !== expectedRow.agility) return null;
    restored.push({ ...expectedRow });
  }
  return restored;
}

export function partyHealthForHandDraw(
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
  partyHp: readonly MapRunPartyHp[],
): { readonly characterId: string; readonly currentHp: number; readonly maxHp: number }[] {
  const caps = partyHpCaps(definition, party);
  const currentHp = new Map(partyHp.map(row => [row.characterId, row.currentHp]));
  if (caps.size !== party.length || currentHp.size !== party.length) {
    throw new MapRunError(['Hand draw requires current party HP and Map HP caps']);
  }
  return party.map(member => {
    const maxHp = caps.get(member.characterId);
    const hp = currentHp.get(member.characterId);
    if (maxHp === undefined || hp === undefined) {
      throw new MapRunError(['Hand draw is missing HP for Character "' + member.characterId + '"']);
    }
    return { characterId: member.characterId, currentHp: hp, maxHp };
  });
}

export function restoreActorResourceBalances(
  value: unknown,
  expected: readonly MapRunActorResourceBalance[],
): MapRunActorResourceBalance[] | null {
  if (!Array.isArray(value) || value.length !== expected.length) return null;
  const result: MapRunActorResourceBalance[] = [];
  for (const [index, row] of value.entries()) {
    const identity = expected[index];
    if (!identity || !isRecord(row)
      || row.characterId !== identity.characterId
      || row.resourceId !== identity.resourceId
      || !Number.isSafeInteger(row.value)
      || (row.value as number) < 0) return null;
    result.push({ characterId: identity.characterId, resourceId: identity.resourceId, value: row.value as number });
  }
  return result;
}

export function restoreTeamResourceBalances(
  value: unknown,
  expected: readonly MapRunTeamResourceBalance[],
): MapRunTeamResourceBalance[] | null {
  if (!Array.isArray(value) || value.length !== expected.length) return null;
  const result: MapRunTeamResourceBalance[] = [];
  for (const [index, row] of value.entries()) {
    const identity = expected[index];
    if (!identity || !isRecord(row)
      || row.resourceId !== identity.resourceId
      || !Number.isSafeInteger(row.value)
      || (row.value as number) < 0) return null;
    result.push({ resourceId: identity.resourceId, value: row.value as number });
  }
  return result;
}

export function restorePartyHp(
  value: unknown,
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): MapRunPartyHp[] | null {
  const caps = partyHpCaps(definition, party);
  if (caps.size !== party.length || !Array.isArray(value) || value.length !== party.length) return null;
  const result: MapRunPartyHp[] = [];
  for (const [index, rawRow] of value.entries()) {
    const member = party[index];
    if (!member || !isRecord(rawRow) || Object.keys(rawRow).length !== 2
      || Object.keys(rawRow).some(key => !['characterId', 'currentHp'].includes(key))
      || rawRow.characterId !== member.characterId
      || !Number.isSafeInteger(rawRow.currentHp) || (rawRow.currentHp as number) < 0
      || (rawRow.currentHp as number) > (caps.get(member.characterId) ?? -1)) return null;
    result.push({ characterId: member.characterId, currentHp: rawRow.currentHp as number });
  }
  return result;
}
