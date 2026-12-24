import type { GameplayEncounterActionCandidateDef, GameplayEncounterEnemyDef, GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import type { MapRunActionOverride, MapRunEncounterSnapshot } from '../../contracts/map/map-run';
import { parseMapRunCardRef } from './map-card-catalog';
import { resolveGameplayMapCandidateSources } from '../../../data-services/validation/gameplay-map-candidate-pools';
import { fail, type GameplayBActionPreviewInput, type TargetSelectionRef } from './gameplay-b-action-preview-contract';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function resourceKey(characterId: string, resourceId: string): string {
  return JSON.stringify([characterId, resourceId]);
}

function indexResources(input: GameplayBActionPreviewInput): {
  readonly actor: ReadonlyMap<string, number>;
  readonly team: ReadonlyMap<string, number>;
} {
  const partyIds = new Set(input.party.map(member => member.characterId));
  const actor = new Map<string, number>();
  for (const row of input.actorResources) {
    if (!isNonEmptyId(row.characterId) || !partyIds.has(row.characterId)
      || !isNonEmptyId(row.resourceId) || !Number.isSafeInteger(row.value) || row.value < 0) {
      fail('MapRun contains an invalid Actor resource balance');
    }
    const key = resourceKey(row.characterId, row.resourceId);
    if (actor.has(key)) fail('MapRun contains a duplicate Actor resource balance');
    actor.set(key, row.value as number);
  }

  const team = new Map<string, number>();
  for (const row of input.teamResources) {
    if (!isNonEmptyId(row.resourceId) || !Number.isSafeInteger(row.value) || row.value < 0) {
      fail('MapRun contains an invalid Team resource balance');
    }
    if (team.has(row.resourceId)) fail('MapRun contains a duplicate Team resource balance');
    team.set(row.resourceId, row.value as number);
  }
  return { actor, team };
}

function indexEnemyResources(encounter: MapRunEncounterSnapshot, enemyIds: ReadonlySet<string>): {
  readonly actor: ReadonlyMap<string, number>;
  readonly team: ReadonlyMap<string, number>;
} {
  if (!Array.isArray(encounter.enemyActorResources) || !Array.isArray(encounter.enemyTeamResources)) {
    fail('Action preview requires Enemy Actor and Team resource snapshots');
  }
  const actor = new Map<string, number>();
  for (const row of encounter.enemyActorResources as readonly unknown[]) {
    if (!isRecord(row) || !isNonEmptyId(row.enemyId) || !enemyIds.has(row.enemyId)
      || !isNonEmptyId(row.resourceId) || typeof row.value !== 'number'
      || !Number.isSafeInteger(row.value) || row.value < 0) {
      fail('Encounter contains an invalid Enemy Actor resource balance');
    }
    const key = resourceKey(row.enemyId, row.resourceId);
    if (actor.has(key)) fail('Encounter contains a duplicate Enemy Actor resource balance');
    actor.set(key, row.value);
  }

  const team = new Map<string, number>();
  for (const row of encounter.enemyTeamResources as readonly unknown[]) {
    if (!isRecord(row) || !isNonEmptyId(row.resourceId) || typeof row.value !== 'number'
      || !Number.isSafeInteger(row.value) || row.value < 0) {
      fail('Encounter contains an invalid Enemy Team resource balance');
    }
    if (team.has(row.resourceId)) fail('Encounter contains a duplicate Enemy Team resource balance');
    team.set(row.resourceId, row.value);
  }
  return { actor, team };
}

export function actionCostsArePayable(
  action: GameplayMapActionDef,
  characterId: string,
  actorResources: ReadonlyMap<string, number>,
  teamResources: ReadonlyMap<string, number>,
): boolean {
  const rawCosts: unknown = action.costs;
  if (rawCosts === undefined) return true;
  if (!Array.isArray(rawCosts)) fail(`Map Action "${action.id}" costs must be an array`);

  const required = new Map<string, { balance: number; amount: bigint }>();
  for (const rawCost of rawCosts) {
    if (!isRecord(rawCost)
      || (rawCost.scope !== 'actor' && rawCost.scope !== 'team')
      || !isNonEmptyId(rawCost.resourceId)
      || !Number.isSafeInteger(rawCost.amount)
      || (rawCost.amount as number) <= 0) {
      fail(`Map Action "${action.id}" has an invalid resource cost`);
    }
    const key = JSON.stringify([rawCost.scope, rawCost.resourceId]);
    const balance = rawCost.scope === 'actor'
      ? actorResources.get(resourceKey(characterId, rawCost.resourceId)) ?? 0
      : teamResources.get(rawCost.resourceId) ?? 0;
    const previous = required.get(key);
    required.set(key, {
      balance,
      amount: (previous?.amount ?? 0n) + BigInt(rawCost.amount as number),
    });
  }
  return [...required.values()].every(row => row.amount <= BigInt(row.balance));
}


function actionRoleMatchesActor(action: GameplayMapActionDef, actorKind: 'Character' | 'Enemy'): boolean {
  const role = action.tendencyRole;
  if (role === undefined || role === 'defense') return true;
  if (role === 'recovery') {
    return actorKind === 'Character'
      ? action.target.kind === 'self' || action.target.kind === 'partyCharacter'
      : action.target.kind === 'self' || action.target.kind === 'enemy';
  }
  if (role === 'attack') {
    return actorKind === 'Character' ? action.target.kind === 'enemy' : action.target.kind === 'partyCharacter';
  }
  return false;
}

interface UnitPreviewFacts {
  readonly actionsById: ReadonlyMap<string, GameplayMapActionDef>;
  readonly livingPartyIds: ReadonlySet<string>;
  readonly partyHp: ReadonlyMap<string, number>;
  readonly partyHpCaps: ReadonlyMap<string, number>;
  readonly livingEnemyIds: readonly string[];
  readonly enemyHpById: ReadonlyMap<string, number>;
  readonly enemyMaxHpById: ReadonlyMap<string, number>;
}
export interface PartyActionPreviewFacts extends UnitPreviewFacts {
  readonly handsByCharacter: ReadonlyMap<string, readonly string[]>;
  readonly overrideByCharacter: ReadonlyMap<string, MapRunActionOverride>;
  readonly targetSelections: ReadonlyMap<string, TargetSelectionRef>;
  readonly enemyIds: ReadonlySet<string>;
  readonly participantActions: ReadonlyMap<string, ReadonlySet<string>>;
  readonly balances: { readonly actor: ReadonlyMap<string, number>; readonly team: ReadonlyMap<string, number> };
  readonly commandOverrideCount: number;
  readonly abilityPlayerCost: number;
}
export interface EnemyActionPreviewFacts extends UnitPreviewFacts {
  readonly enemyDefinitions: readonly GameplayEncounterEnemyDef[];
  readonly enemyHandsById: ReadonlyMap<string, readonly string[]>;
}
export interface CardActionPreviewFacts {
  readonly actionsById: ReadonlyMap<string, GameplayMapActionDef>;
  readonly targetSelections: ReadonlyMap<string, TargetSelectionRef>;
}

interface ActionPreviewFacts {
  readonly overrides: readonly MapRunActionOverride[];
  readonly party: PartyActionPreviewFacts;
  readonly enemies: EnemyActionPreviewFacts;
  readonly cards: CardActionPreviewFacts;
}

/** Validate original snapshot/declaration rules in their existing order before any projection. */
export function indexGameplayBActionPreview(input: GameplayBActionPreviewInput): ActionPreviewFacts {
  const { definition, encounter, party } = input;
  if (!Array.isArray(party) || party.length === 0
    || party.some(member => !isRecord(member) || !isNonEmptyId(member.characterId))
    || new Set(party.map(member => member.characterId)).size !== party.length) {
    fail('Action preview requires a non-empty unique MapRun party');
  }
  if (!Number.isSafeInteger(input.playerCost) || input.playerCost < 0) {
    fail('Action preview requires a non-negative PlayerCost balance');
  }
  if (!isRecord(encounter)
    || !isNonEmptyId(encounter.nodeId)
    || !Number.isSafeInteger(encounter.round) || encounter.round < 1
    || !Number.isSafeInteger(encounter.draftVersion) || encounter.draftVersion < 0
    || !Array.isArray(encounter.hands) || encounter.hands.length !== party.length
    || !Array.isArray(encounter.enemyHands)
    || !Array.isArray(encounter.targetSelections)) {
    fail('Action preview requires a valid active Encounter snapshot');
  }

  const node = definition.nodes.find(candidate => candidate.id === encounter.nodeId);
  const nodeActivities = node?.activities ?? [];
  const encounterDef = nodeActivities.length > 0
    ? (encounter.activityId === undefined
      ? undefined
      : nodeActivities.find(activity => activity.id === encounter.activityId)?.encounter)
    : (encounter.activityId === undefined ? node?.encounter : undefined);
  if (!node || !encounterDef) fail(`Map Node "${encounter.nodeId}" has no active Encounter`);

  const partyIds = new Set(party.map(member => member.characterId));
  const partyHpDefinitions: unknown = definition.initialPartyHp;
  if (!Array.isArray(partyHpDefinitions) || partyHpDefinitions.length !== party.length) {
    fail('Action preview requires fixed-party HP caps from the Map definition');
  }
  const partyHpCaps = new Map<string, number>();
  for (const [index, member] of party.entries()) {
    const hpDefinition = partyHpDefinitions[index];
    if (!isRecord(hpDefinition) || hpDefinition.characterId !== member.characterId
      || !Number.isSafeInteger(hpDefinition.initialHp) || !Number.isSafeInteger(hpDefinition.maxHp)
      || (hpDefinition.initialHp as number) < 1 || (hpDefinition.maxHp as number) < (hpDefinition.initialHp as number)) {
      fail(`Map definition has invalid HP bounds for "${member.characterId}"`);
    }
    partyHpCaps.set(member.characterId, hpDefinition.maxHp as number);
  }
  const hpRows = input.partyHp ?? party.map(member => ({ characterId: member.characterId, currentHp: 1 }));
  if (!Array.isArray(hpRows) || hpRows.length !== party.length
    || hpRows.some((row, index) => !isRecord(row) || row.characterId !== party[index]?.characterId
      || !Number.isSafeInteger(row.currentHp) || (row.currentHp as number) < 0
      || (row.currentHp as number) > (partyHpCaps.get(party[index]?.characterId ?? '') ?? -1))) {
    fail('Action preview requires MapRun HP for the fixed party');
  }
  const partyHp = new Map(hpRows.map(row => [row.characterId, row.currentHp]));
  const livingPartyIds = new Set(party.filter(member => (partyHp.get(member.characterId) ?? 0) > 0)
    .map(member => member.characterId));
  const rawEnemies: unknown = encounter.enemies ?? [];
  if (!Array.isArray(rawEnemies)) fail('Action preview requires an Encounter Enemy roster');
  const enemyDefinitions: unknown = encounterDef.enemies ?? [];
  if (!Array.isArray(enemyDefinitions) || rawEnemies.length !== enemyDefinitions.length) {
    fail('Action preview received an Enemy roster that does not match the Map content');
  }
  const enemyIds = new Set<string>();
  const livingEnemyIds: string[] = [];
  const enemyHpById = new Map<string, number>();
  const enemyMaxHpById = new Map<string, number>();
  for (const [index, rawEnemy] of rawEnemies.entries()) {
    const expectedEnemy = enemyDefinitions[index];
    if (!isRecord(rawEnemy) || !isNonEmptyId(rawEnemy.enemyId)
      || !Number.isSafeInteger(rawEnemy.currentHp) || (rawEnemy.currentHp as number) < 0
      || !isRecord(expectedEnemy) || rawEnemy.enemyId !== expectedEnemy.id
      || !Number.isSafeInteger(expectedEnemy.maxHp) || (expectedEnemy.maxHp as number) < 1
      || (rawEnemy.currentHp as number) > (expectedEnemy.maxHp as number)
      || enemyIds.has(rawEnemy.enemyId)) fail('Action preview received an invalid Enemy HP snapshot');
    enemyIds.add(rawEnemy.enemyId);
    enemyHpById.set(rawEnemy.enemyId, rawEnemy.currentHp as number);
    enemyMaxHpById.set(rawEnemy.enemyId, expectedEnemy.maxHp as number);
    if ((rawEnemy.currentHp as number) > 0) livingEnemyIds.push(rawEnemy.enemyId);
  }
  const actionRows: unknown = definition.actions ?? [];
  if (!Array.isArray(actionRows)) fail(`Map "${definition.id}" actions must be an array`);
  const actionsById = new Map<string, GameplayMapActionDef>();
  for (const rawAction of actionRows) {
    if (!isRecord(rawAction) || !isNonEmptyId(rawAction.id)) {
      fail(`Map "${definition.id}" contains an Action with an invalid ID`);
    }
    if (actionsById.has(rawAction.id)) fail(`Map "${definition.id}" contains duplicate Action "${rawAction.id}"`);
    if (!Array.isArray(rawAction.eligibleCharacterIds)
      || !rawAction.eligibleCharacterIds.every(isNonEmptyId)
      || !isNonEmptyId(rawAction.name)
      || (rawAction.description !== undefined && typeof rawAction.description !== 'string')
      || typeof rawAction.target !== 'object' || rawAction.target === null
      || !isRecord(rawAction.target)
      || !['none', 'self', 'partyCharacter', 'enemy', 'card'].includes(String(rawAction.target.kind))) {
      fail(`Map Action "${rawAction.id}" has invalid eligibility or target rules`);
    }
    actionsById.set(rawAction.id, rawAction as unknown as GameplayMapActionDef);
  }

  const participants: unknown = encounterDef.participants ?? [];
  if (!Array.isArray(participants)) fail(`Map Node "${node.id}" participants must be an array`);
  const participantActions = new Map<string, Set<string>>();
  for (const rawParticipant of participants) {
    if (!isRecord(rawParticipant) || !isNonEmptyId(rawParticipant.characterId)
      || !partyIds.has(rawParticipant.characterId) || !Array.isArray(rawParticipant.actions)) {
      fail(`Map Node "${node.id}" has an invalid Encounter participant`);
    }
    if (participantActions.has(rawParticipant.characterId)) {
      fail(`Map Node "${node.id}" has a duplicate Encounter participant`);
    }
    const candidateIds = new Set<string>();
    const directActionIds = new Set<string>();
    for (const rawCandidate of rawParticipant.actions) {
      if (!isRecord(rawCandidate) || !isNonEmptyId(rawCandidate.actionId)
        || !Number.isSafeInteger(rawCandidate.tendencyWeight) || (rawCandidate.tendencyWeight as number) <= 0) {
        fail(`Map Node "${node.id}" has an invalid Encounter Action candidate`);
      }
      const action = actionsById.get(rawCandidate.actionId);
      if (!action || !action.eligibleCharacterIds.includes(rawParticipant.characterId)) {
        fail(`Map Node "${node.id}" references an unavailable Action "${rawCandidate.actionId}"`);
      }
      if (candidateIds.has(rawCandidate.actionId)) fail(`Map Node "${node.id}" has a duplicate Action candidate`);
      candidateIds.add(rawCandidate.actionId);
      directActionIds.add(rawCandidate.actionId);
    }
    if (rawParticipant.candidatePoolIds !== undefined && !Array.isArray(rawParticipant.candidatePoolIds)) {
      fail(`Map Node "${node.id}" participant candidatePoolIds must be an array`);
    }
    const assembled = resolveGameplayMapCandidateSources(
      definition,
      rawParticipant.actions as GameplayEncounterActionCandidateDef[],
      rawParticipant.candidatePoolIds as string[] | undefined,
      { mode: 'runtime', mapRunFacts: encounter.candidateSourceSnapshot?.mapRunFacts },
    );
    const usableCandidateIds = new Set<string>();
    for (const candidate of assembled) {
      const action = actionsById.get(candidate.actionId);
      if (!action) fail(`Map Node "${node.id}" references an unavailable Action "${candidate.actionId}"`);
      const role = action.tendencyRole;
      if (role !== undefined && !['recovery', 'defense', 'attack'].includes(role)) {
        fail(`Map Action "${action.id}" has an invalid tendencyRole`);
      }
      const eligible = action.eligibleCharacterIds.includes(rawParticipant.characterId);
      const roleMatches = actionRoleMatchesActor(action, 'Character');
      if (!eligible || !roleMatches) {
        if (directActionIds.has(candidate.actionId)) {
          fail(eligible
            ? `Map Action tendencyRole does not match its Character target: ${candidate.actionId}`
            : `Map Node "${node.id}" references an unavailable Action "${candidate.actionId}"`);
        }
        continue;
      }
      usableCandidateIds.add(candidate.actionId);
    }
    participantActions.set(rawParticipant.characterId, usableCandidateIds);
  }

  const enemyDefinitionsById = new Map<string, GameplayEncounterEnemyDef>();
  const enemyCandidatesById = new Map<string, Set<string>>();
  for (const rawEnemy of enemyDefinitions as unknown[]) {
    if (!isRecord(rawEnemy) || !isNonEmptyId(rawEnemy.id) || enemyDefinitionsById.has(rawEnemy.id)
      || (rawEnemy.actions !== undefined && !Array.isArray(rawEnemy.actions))) {
      fail('Map Encounter has an invalid Enemy action pool');
    }
    const candidateIds = new Set<string>();
    const directActionIds = new Set<string>();
    for (const rawCandidate of (rawEnemy.actions ?? []) as unknown[]) {
      if (!isRecord(rawCandidate) || !isNonEmptyId(rawCandidate.actionId)
        || !Number.isSafeInteger(rawCandidate.tendencyWeight) || (rawCandidate.tendencyWeight as number) <= 0) {
        fail(`Enemy "${rawEnemy.id}" has an invalid Action candidate`);
      }
      if (!actionsById.has(rawCandidate.actionId) || candidateIds.has(rawCandidate.actionId)) {
        fail(`Enemy "${rawEnemy.id}" references an unavailable or duplicate Action`);
      }
      candidateIds.add(rawCandidate.actionId);
      directActionIds.add(rawCandidate.actionId);
    }
    if (rawEnemy.candidatePoolIds !== undefined && !Array.isArray(rawEnemy.candidatePoolIds)) {
      fail(`Enemy "${rawEnemy.id}" candidatePoolIds must be an array`);
    }
    const assembled = resolveGameplayMapCandidateSources(
      definition,
      (rawEnemy.actions ?? []) as GameplayEncounterActionCandidateDef[],
      rawEnemy.candidatePoolIds as string[] | undefined,
      { mode: 'runtime', mapRunFacts: encounter.candidateSourceSnapshot?.mapRunFacts },
    );
    const usableCandidateIds = new Set<string>();
    for (const candidate of assembled) {
      const action = actionsById.get(candidate.actionId);
      if (!action) fail(`Enemy "${rawEnemy.id}" references an unavailable Action`);
      const role = action.tendencyRole;
      if (role !== undefined && !['recovery', 'defense', 'attack'].includes(role)) {
        fail(`Map Action "${action.id}" has an invalid tendencyRole`);
      }
      if (!actionRoleMatchesActor(action, 'Enemy')) {
        if (directActionIds.has(candidate.actionId)) {
          fail(`Map Action tendencyRole does not match its Enemy target: ${candidate.actionId}`);
        }
        continue;
      }
      usableCandidateIds.add(candidate.actionId);
    }
    enemyDefinitionsById.set(rawEnemy.id, rawEnemy as unknown as GameplayEncounterEnemyDef);
    enemyCandidatesById.set(rawEnemy.id, usableCandidateIds);
  }

  if (encounter.enemyHands.length !== enemyDefinitionsById.size) {
    fail('Action preview received an Enemy Hand roster that does not match Map content');
  }
  const enemyHandsById = new Map<string, readonly string[]>();
  for (const [index, rawHand] of encounter.enemyHands.entries()) {
    const expectedEnemy = (enemyDefinitions as readonly GameplayEncounterEnemyDef[])[index];
    if (!expectedEnemy || !isRecord(rawHand) || rawHand.enemyId !== expectedEnemy.id
      || !Array.isArray(rawHand.actionIds) || rawHand.actionIds.length > 3
      || !rawHand.actionIds.every(isNonEmptyId) || new Set(rawHand.actionIds).size !== rawHand.actionIds.length) {
      fail('Action preview received a malformed Enemy Hand snapshot');
    }
    const currentHp = enemyHpById.get(expectedEnemy.id) ?? 0;
    const candidates = enemyCandidatesById.get(expectedEnemy.id) ?? new Set<string>();
    if (currentHp <= 0 && rawHand.actionIds.length > 0) {
      fail(`Defeated Enemy "${expectedEnemy.id}" has a non-empty Hand`);
    }
    for (const actionId of rawHand.actionIds) {
      const action = actionsById.get(actionId);
      if (!action || !candidates.has(actionId)) {
        fail(`Action preview found an invalid Hand Action "${actionId}" for Enemy "${expectedEnemy.id}"`);
      }
    }
    enemyHandsById.set(expectedEnemy.id, rawHand.actionIds as string[]);
  }

  const balances = indexResources(input);
  const enemyBalances = indexEnemyResources(encounter, enemyIds);
  for (const enemy of enemyDefinitionsById.values()) {
    for (const resource of enemy.initialResources ?? []) {
      if (!enemyBalances.actor.has(resourceKey(enemy.id, resource.resourceId))) {
        fail(`Encounter is missing Enemy Actor resource "${resource.resourceId}" for "${enemy.id}"`);
      }
    }
  }
  for (const resource of encounterDef.initialEnemyTeamResources ?? []) {
    if (!enemyBalances.team.has(resource.resourceId)) {
      fail(`Encounter is missing initial Enemy Team resource "${resource.resourceId}"`);
    }
  }
  for (const [enemyId, actionIds] of enemyHandsById) {
    for (const actionId of actionIds) {
      const action = actionsById.get(actionId)!;
      if (!actionCostsArePayable(action, enemyId, enemyBalances.actor, enemyBalances.team)) {
        fail(`Action preview found an unaffordable Enemy Hand Action "${actionId}" for "${enemyId}"`);
      }
    }
  }
  const handsByCharacter = new Map<string, readonly string[]>();
  for (const [index, rawHand] of encounter.hands.entries()) {
    const member = party[index];
    if (!member || !isRecord(rawHand) || rawHand.characterId !== member.characterId
      || !Array.isArray(rawHand.actionIds) || rawHand.actionIds.length > 3
      || !rawHand.actionIds.every(isNonEmptyId)
      || new Set(rawHand.actionIds).size !== rawHand.actionIds.length) {
      fail('Action preview received a malformed Hand snapshot');
    }
    const candidates = participantActions.get(member.characterId) ?? new Set<string>();
    for (const actionId of rawHand.actionIds) {
      const action = actionsById.get(actionId);
      if (!action || !candidates.has(actionId) || !action.eligibleCharacterIds.includes(member.characterId)
        || !actionCostsArePayable(action, member.characterId, balances.actor, balances.team)) {
        fail(`Action preview found an invalid Hand Action "${actionId}" for "${member.characterId}"`);
      }
    }
    handsByCharacter.set(member.characterId, rawHand.actionIds as string[]);
  }

  const rawTargetSelections: readonly unknown[] = encounter.targetSelections;
  const targetSelections = new Map<string, TargetSelectionRef>();
  for (const rawSelection of rawTargetSelections) {
    if (!isRecord(rawSelection)) fail('Action preview received an invalid target selection');
    const keys = Object.keys(rawSelection);
    const partyTarget = keys.length >= 2 && keys.length <= 4
      && keys.every(key => ['characterId', 'targetCharacterId', 'additionalTargetCharacterId', 'additionalTargetEnemyId'].includes(key))
      && isNonEmptyId(rawSelection.targetCharacterId);
    const enemyTarget = keys.length >= 2 && keys.length <= 4
      && keys.every(key => ['characterId', 'targetEnemyId', 'additionalTargetCharacterId', 'additionalTargetEnemyId'].includes(key))
      && isNonEmptyId(rawSelection.targetEnemyId);
    const hasAdditionalCharacter = rawSelection.additionalTargetCharacterId !== undefined;
    const hasAdditionalEnemy = rawSelection.additionalTargetEnemyId !== undefined;
    const hasPartyPrimary = rawSelection.targetCharacterId !== undefined;
    const hasEnemyPrimary = rawSelection.targetEnemyId !== undefined;
    const card = keys.length === 2 && keys.every(key => ['characterId', 'targetCard'].includes(key))
      ? parseMapRunCardRef(rawSelection.targetCard) : null;
    if (!isNonEmptyId(rawSelection.characterId) || !partyIds.has(rawSelection.characterId)
      || (!card && hasPartyPrimary === hasEnemyPrimary) || (partyTarget && enemyTarget) || (!partyTarget && !enemyTarget && !card)) {
      fail('Action preview received an invalid target selection');
    }
    if (targetSelections.has(rawSelection.characterId)) fail('Action preview received duplicate target selections');
    if ((hasAdditionalCharacter && !isNonEmptyId(rawSelection.additionalTargetCharacterId))
      || (hasAdditionalEnemy && !isNonEmptyId(rawSelection.additionalTargetEnemyId))
      || (hasAdditionalCharacter && hasAdditionalEnemy)) fail('Action preview received an invalid additional target');
    targetSelections.set(rawSelection.characterId, card ? { kind: 'card', ref: card } : isNonEmptyId(rawSelection.targetCharacterId)
      ? { kind: 'partyCharacter', id: rawSelection.targetCharacterId,
        ...(hasAdditionalCharacter ? { additional: { kind: 'partyCharacter' as const, characterId: rawSelection.additionalTargetCharacterId as string } }
          : hasAdditionalEnemy ? { additional: { kind: 'enemy' as const, enemyId: rawSelection.additionalTargetEnemyId as string } } : {}) }
      : { kind: 'enemy', id: rawSelection.targetEnemyId as string,
        ...(hasAdditionalCharacter ? { additional: { kind: 'partyCharacter' as const, characterId: rawSelection.additionalTargetCharacterId as string } }
          : hasAdditionalEnemy ? { additional: { kind: 'enemy' as const, enemyId: rawSelection.additionalTargetEnemyId as string } } : {}) });
  }

  const rawOverrides: unknown = encounter.overrides ?? [];
  if (!Array.isArray(rawOverrides) || rawOverrides.length > party.length) {
    fail('Action preview received an invalid Encounter override list');
  }
  const overrides: MapRunActionOverride[] = [];
  const overrideByCharacter = new Map<string, MapRunActionOverride>();
  let previousOverridePartyIndex = -1;
  for (const rawOverride of rawOverrides) {
    if (!isRecord(rawOverride)) fail('Action preview received an invalid Encounter override');
    const keys = Object.keys(rawOverride);
    if (keys.length !== 3 || keys.some(key => !['kind', 'characterId', 'actionId'].includes(key))
      || (rawOverride.kind !== 'swap' && rawOverride.kind !== 'playerCommand')
      || !isNonEmptyId(rawOverride.characterId) || !partyIds.has(rawOverride.characterId)
      || !livingPartyIds.has(rawOverride.characterId)
      || !isNonEmptyId(rawOverride.actionId)) {
      fail('Action preview received an invalid Encounter override');
    }
    const actorId = rawOverride.characterId;
    const partyIndex = party.findIndex(member => member.characterId === actorId);
    if (partyIndex <= previousOverridePartyIndex || overrideByCharacter.has(actorId)) {
      fail('Action preview requires unique, party-ordered Encounter overrides');
    }
    previousOverridePartyIndex = partyIndex;
    const hand = handsByCharacter.get(actorId) ?? [];
    const candidates = participantActions.get(actorId) ?? new Set<string>();
    const action = actionsById.get(rawOverride.actionId);
    if (!action || !candidates.has(rawOverride.actionId)
      || !action.eligibleCharacterIds.includes(actorId)) {
      fail(`Action preview override references an unavailable Action "${rawOverride.actionId}"`);
    }
    if (rawOverride.kind === 'swap') {
      if (!hand.includes(rawOverride.actionId) || rawOverride.actionId === hand[0]) {
        fail('Swap override must select another Action in the same Character Hand');
      }
    } else if (hand.includes(rawOverride.actionId)) {
      fail('PlayerCommand override must select an Action outside the current Hand');
    } else if (input.playerCost < 1) {
      fail('PlayerCommand requires 1 PlayerCost');
    } else if (!actionCostsArePayable(action, actorId, balances.actor, balances.team)) {
      fail('PlayerCommand Action costs are not payable');
    }
    const override: MapRunActionOverride = {
      kind: rawOverride.kind,
      characterId: actorId,
      actionId: rawOverride.actionId,
    };
    overrides.push(override);
    overrideByCharacter.set(actorId, override);
  }
  const commandOverrideCount = overrides.filter(override => override.kind === 'playerCommand').length;
  const abilityPlayerCost = encounter.abilityDraft ? 1 : 0;
  const unitFacts = { actionsById, livingPartyIds, partyHp, partyHpCaps, livingEnemyIds, enemyHpById, enemyMaxHpById };
  return { overrides,
    party: { ...unitFacts, handsByCharacter, overrideByCharacter, targetSelections, enemyIds, participantActions, balances,
      commandOverrideCount, abilityPlayerCost },
    enemies: { ...unitFacts, enemyDefinitions: enemyDefinitions as readonly GameplayEncounterEnemyDef[], enemyHandsById },
    cards: { actionsById, targetSelections },
  };
}
