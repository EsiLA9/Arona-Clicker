import type {
  GameplayMapDef,
  GameplayMapNodeDef,
  GameplayMapActivityDef,
  GameplayEncounterDef,
  GameplayShopOfferDef,
} from '../../../data-services/contracts/gameplay-map';
import { resolveGameplayMapCandidateSources } from '../../../data-services/validation/gameplay-map-candidate-pools';
import {
  type MapRunCandidateSourceSnapshot,
  type MapRunActiveActivity,
  type MapRunHandRandomState,
  GAMEPLAY_B_HAND_RNG_ALGORITHM,
  type MapRunPartyMember,
  type MapRunActorResourceBalance,
  type MapRunTeamResourceBalance,
  type MapRunPartyHp,
  type MapRunEncounterSnapshot,
  type MapRunEnemyHp,
  type MapRunFactState,
} from '../../contracts/map/map-run';
import type { MapEffectRandomState, MapEffectLocalsState } from '../../contracts/map/map-effects';
import { createMapEffectRandomState, copyMapEffectRandomState } from './gameplay-b-effect-rng';
import { drawGameplayBHands } from './gameplay-b-hand-resolver';
import { initializeMapEncounterLocals, copyMapEncounterLocalsState } from './map-encounter-locals';
import { copyMapEncounterStatusInstances } from './map-encounter-statuses';
import { gameplayMapUsesShieldAdd } from '../../../data-services/validation/gameplay-map-effect-context';
import type { GameplayMapEffectConditionDef } from '../../../data-services/contracts/gameplay-map-effects';
import type {
  NormalizedGameplayMapEffectCondition,
  NormalizedGameplayMapEffectInstruction,
  NormalizedGameplayMapActionEffects,
} from '../../../data-services/normalization/gameplay-map-effect-program';
import { planMapEffectSource } from './map-effect-planner';
import {
  MapRunError,
  type ResolvedMap,
  type CreateEncounterSnapshotOptions,
  type EnteredNodeState,
  type MutableMapRun,
  type ActivityAdvanceResult,
  type MapRunSlot,
} from './map-run-model';
import {
  isRecord,
  isNonEmptyId,
  hasFactGatedCandidatePools,
  restoreCandidateSourceSnapshot,
  createCandidateSourceSnapshot,
} from './map-run-facts';
import { initialEnemyAgility, partyHealthForHandDraw } from './map-run-resources';
import { copyShieldLedger } from './map-run-snapshot';

/**
 * Returns a Map projection whose initial party values match one Node's stage.
 * Map-level values remain the fallback when the Node has no `partySetup`.
 */
export function getMapDefinitionAtNode<T extends GameplayMapDef>(definition: T, nodeId: string): T {
  const node = definition.nodes.find(candidate => candidate.id === nodeId);
  if (!node) throw new Error(`unknown target Node "${nodeId}"`);
  const setup = node.partySetup;
  if (!setup) return definition;
  return {
    ...definition,
    initialPartyHp: setup.initialPartyHp,
    partyAgility: setup.partyAgility,
    initialPlayerCost: setup.initialPlayerCost,
    initialActorResources: setup.initialActorResources ?? [],
    initialTeamResources: setup.initialTeamResources ?? [],
  } as T;
}

export function candidateActionIdsFor(
  map: Pick<ResolvedMap, 'actions' | 'candidatePools' | 'executionContractId' | 'mapRunFacts'>,
  directCandidates: Parameters<typeof resolveGameplayMapCandidateSources>[1],
  poolIds: Parameters<typeof resolveGameplayMapCandidateSources>[2],
  candidateSourceSnapshot?: MapRunCandidateSourceSnapshot,
): Set<string> {
  return new Set(resolveGameplayMapCandidateSources(map, directCandidates, poolIds, {
    mode: 'runtime',
    mapRunFacts: candidateSourceSnapshot?.mapRunFacts,
  }).map(candidate => candidate.actionId));
}

/** Ordered activities declared by a Node; an empty list means legacy single-Encounter content. */
export function nodeActivities(node: GameplayMapNodeDef): readonly GameplayMapActivityDef[] {
  return Array.isArray(node.activities) ? node.activities : [];
}

export function encounterRounds(encounter: GameplayEncounterDef): number | undefined {
  return Number.isSafeInteger(encounter.rounds) ? encounter.rounds as number : undefined;
}

export function activityKind(activity: GameplayMapActivityDef): MapRunActiveActivity['kind'] {
  if (activity.shop !== undefined) return 'shop';
  const encounter = activity.encounter;
  if (!encounter) return 'encounter';
  if ((encounter.enemies?.length ?? 0) > 0) return 'battle';
  return encounterRounds(encounter) === undefined ? 'encounter' : 'rest';
}

export function activityCompletedKey(nodeId: string, activityId: string): string {
  return `${nodeId}/${activityId}`;
}

/**
 * Resolves the Encounter definition for a Node or one of its activities.
 * `activityId` is undefined only for a legacy single-Encounter Node.
 */
export function resolveNodeEncounter(
  node: GameplayMapNodeDef | undefined,
  activityId?: string,
): GameplayEncounterDef | null {
  if (!node) return null;
  const activities = nodeActivities(node);
  if (activities.length === 0) {
    return activityId === undefined ? node.encounter ?? null : null;
  }
  if (activityId === undefined) return null;
  const activity = activities.find(candidate => candidate.id === activityId);
  return activity?.encounter ?? null;
}

/** Resolves the Shop definition for a Node activity, or null for a non-shop activity. */
export function resolveNodeShop(node: GameplayMapNodeDef | undefined, activityId?: string) {
  if (!node || activityId === undefined) return null;
  return nodeActivities(node).find(candidate => candidate.id === activityId)?.shop ?? null;
}

function nextUnfinishedActivityIndex(
  activities: readonly GameplayMapActivityDef[],
  completedActivityIds: readonly string[],
  nodeId: string,
  fromIndex: number,
): number {
  const completed = new Set(completedActivityIds);
  for (let index = fromIndex; index < activities.length; index += 1) {
    if (!completed.has(activityCompletedKey(nodeId, activities[index].id))) return index;
  }
  return -1;
}

export function freezeShopCosts(offer: GameplayShopOfferDef): readonly { readonly resourceId: string; readonly amount: number }[] {
  const rows: unknown = offer.costs ?? [];
  if (!Array.isArray(rows)) throw new MapRunError([`Shop offer "${offer.id}" costs must be an array`]);
  const seen = new Set<string>();
  const result: { resourceId: string; amount: number }[] = [];
  for (const row of rows) {
    if (!isRecord(row) || !isNonEmptyId(row.resourceId)
      || !Number.isSafeInteger(row.amount) || (row.amount as number) <= 0) {
      throw new MapRunError([`Shop offer "${offer.id}" has an invalid cost`]);
    }
    if (seen.has(row.resourceId)) throw new MapRunError([`Shop offer "${offer.id}" has a duplicate cost`]);
    seen.add(row.resourceId);
    result.push({ resourceId: row.resourceId, amount: row.amount as number });
  }
  return Object.freeze(result.map(row => Object.freeze({ ...row })));
}

export function freezeShopEffects(offer: GameplayShopOfferDef): readonly { readonly resourceId: string; readonly amount: number }[] {
  const rows: unknown = offer.effects ?? [];
  if (!Array.isArray(rows)) throw new MapRunError([`Shop offer "${offer.id}" effects must be an array`]);
  const seen = new Set<string>();
  const result: { resourceId: string; amount: number }[] = [];
  for (const row of rows) {
    if (!isRecord(row) || !isNonEmptyId(row.resourceId)
      || !Number.isSafeInteger(row.amount) || (row.amount as number) === 0) {
      throw new MapRunError([`Shop offer "${offer.id}" has an invalid effect`]);
    }
    if (seen.has(row.resourceId)) throw new MapRunError([`Shop offer "${offer.id}" has a duplicate effect`]);
    seen.add(row.resourceId);
    result.push({ resourceId: row.resourceId, amount: row.amount as number });
  }
  return Object.freeze(result.map(row => Object.freeze({ ...row })));
}

function initializeEncounterSeed(): number {
  return Math.floor(Math.random() * 0x1_0000_0000);
}

/** Derives the next activity's fresh Hand seed from detached, committed Encounter RNG state. */
export function nextActivityRandomState(current: MapRunHandRandomState): MapRunHandRandomState {
  const mask = (1n << 64n) - 1n;
  let word = BigInt.asUintN(64, BigInt(current.seed)) + 0x9E3779B97F4A7C15n * (BigInt(current.cursor) + 1n);
  word &= mask;
  word = ((word ^ (word >> 30n)) * 0xBF58476D1CE4E5B9n) & mask;
  word = ((word ^ (word >> 27n)) * 0x94D049BB133111EBn) & mask;
  word ^= word >> 31n;
  return {
    algorithm: GAMEPLAY_B_HAND_RNG_ALGORITHM,
    seed: Number(word & 0xFFFF_FFFFn),
    cursor: 0,
  };
}

export function createEncounterSnapshot(
  definition: ResolvedMap,
  nodeId: string,
  encounter: GameplayEncounterDef,
  party: readonly MapRunPartyMember[],
  actorResources: readonly MapRunActorResourceBalance[],
  teamResources: readonly MapRunTeamResourceBalance[],
  partyHp: readonly MapRunPartyHp[],
  options: CreateEncounterSnapshotOptions = {},
): MapRunEncounterSnapshot {
  const {
    round = 1, randomState, retainedEnemies, retainedEnemyActorResources, retainedEnemyTeamResources,
    activityId, retainedLocals, retainedStatuses, retainedEffectRandomState, retainedShields,
    retainedCandidateSourceSnapshot, candidateSourceFacts,
  } = options;
  const enemyDefinitions: unknown = encounter.enemies ?? [];
  if (!Array.isArray(enemyDefinitions)) throw new MapRunError([`Encounter "${nodeId}" has an invalid Enemy roster`]);
  const enemyIds = new Set<string>();
  for (const enemy of enemyDefinitions) {
    if (!isRecord(enemy) || !isNonEmptyId(enemy.id) || enemyIds.has(enemy.id)
      || !Number.isSafeInteger(enemy.maxHp) || (enemy.maxHp as number) < 1
      || !Number.isSafeInteger(enemy.initialHp) || (enemy.initialHp as number) < 1
      || (enemy.initialHp as number) > (enemy.maxHp as number)) {
      throw new MapRunError([`Encounter "${nodeId}" has an invalid Enemy definition`]);
    }
    enemyIds.add(enemy.id);
  }
  const startingState: MapRunHandRandomState = randomState ?? {
    algorithm: GAMEPLAY_B_HAND_RNG_ALGORITHM,
    seed: initializeEncounterSeed(),
    cursor: 0,
  };
  let effectRandomState: MapEffectRandomState | undefined;
  if (definition.executionContractId === 'AG-1') {
    try {
      const initialEffectState = createMapEffectRandomState(startingState.seed);
      effectRandomState = copyMapEffectRandomState(retainedEffectRandomState ?? initialEffectState);
      if (effectRandomState.seed !== initialEffectState.seed) {
        throw new Error('retained Effect Random seed does not match the Encounter Hand seed');
      }
    } catch (error) {
      throw new MapRunError([error instanceof Error ? error.message : String(error)]);
    }
  }
  let candidateSourceSnapshot: MapRunCandidateSourceSnapshot | undefined;
  if (hasFactGatedCandidatePools(definition)) {
    if (retainedCandidateSourceSnapshot !== undefined) {
      const restored = restoreCandidateSourceSnapshot(retainedCandidateSourceSnapshot,
        { candidateSourceSnapshot: retainedCandidateSourceSnapshot }, definition);
      if (!restored) throw new MapRunError([`Map "${definition.id}" has invalid retained candidate Fact input`]);
      candidateSourceSnapshot = restored;
    } else {
      candidateSourceSnapshot = createCandidateSourceSnapshot(definition, candidateSourceFacts);
    }
  } else if (retainedCandidateSourceSnapshot !== undefined) {
    throw new MapRunError([`Map "${definition.id}" cannot retain candidate Facts without a gated Pool`]);
  }
  const enemies: MapRunEnemyHp[] = retainedEnemies === undefined
    ? (encounter.enemies ?? []).map(enemy => ({ enemyId: enemy.id, currentHp: enemy.initialHp }))
    : retainedEnemies.map(enemy => ({ ...enemy }));
  const enemyActorResources = retainedEnemyActorResources === undefined
    ? (encounter.enemies ?? []).flatMap(enemy => (enemy.initialResources ?? []).map(resource => ({
      enemyId: enemy.id,
      resourceId: resource.resourceId,
      value: resource.value,
    })))
    : retainedEnemyActorResources.map(balance => ({ ...balance }));
  const enemyTeamResources = retainedEnemyTeamResources === undefined
    ? (encounter.initialEnemyTeamResources ?? []).map(resource => ({ ...resource }))
    : retainedEnemyTeamResources.map(balance => ({ ...balance }));
  const enemyAgility = initialEnemyAgility(definition, encounter);
  const enemyDefinitionById = new Map((encounter.enemies ?? []).map(enemy => [enemy.id, enemy]));
  try {
    const draw = drawGameplayBHands({
      partyCharacterIds: party.map(member => member.characterId),
      enemies: encounter.enemies,
      enemyHealth: enemies.map(enemy => ({
        enemyId: enemy.enemyId,
        currentHp: enemy.currentHp,
        maxHp: enemyDefinitionById.get(enemy.enemyId)!.maxHp,
      })),
      enemyActorResources,
      enemyTeamResources,
      participants: encounter.participants,
      actions: definition.actions,
      candidatePools: definition.candidatePools,
      executionContractId: definition.executionContractId,
      mapRunFacts: definition.mapRunFacts,
      candidateSourceSnapshot,
      actorResources,
      teamResources,
      partyHealth: partyHealthForHandDraw(definition, party, partyHp),
      livingPartyCharacterIds: partyHp.filter(row => row.currentHp > 0).map(row => row.characterId),
      livingEnemyIds: enemies.filter(enemy => enemy.currentHp > 0).map(enemy => enemy.enemyId),
      randomState: startingState,
    });
    return {
      nodeId,
      ...(encounter.locals === undefined && retainedLocals === undefined ? {} : {
        locals: retainedLocals === undefined
          ? initializeMapEncounterLocals(encounter.locals)
          : copyMapEncounterLocalsState(retainedLocals, encounter.locals),
      }),
      ...((definition.statuses?.length ?? 0) === 0 && (retainedStatuses?.length ?? 0) === 0 ? {} : {
        statuses: copyMapEncounterStatusInstances(retainedStatuses ?? []),
      }),
      ...(activityId === undefined ? {} : { activityId }),
      round,
      hands: draw.hands,
      enemyHands: draw.enemyHands,
      enemyActorResources,
      enemyTeamResources,
      overrides: [],
      targetSelections: [],
      enemies,
      ...(enemyAgility === undefined ? {} : { enemyAgility }),
      draftVersion: 0,
      drawCursorStart: startingState.cursor,
      randomState: draw.randomState,
      ...(effectRandomState === undefined ? {} : { effectRandomState }),
      ...(gameplayMapUsesShieldAdd(definition) ? { shields: copyShieldLedger(retainedShields ?? {}) } : {}),
      ...(candidateSourceSnapshot === undefined ? {} : { candidateSourceSnapshot }),
      lastCommit: null,
    };
  } catch (error) {
    throw new MapRunError([error instanceof Error ? error.message : String(error)]);
  }
}

/**
 * Opens the first unfinished activity of an ordered Node, or the legacy single
 * Encounter. Returns both active fields so callers never desynchronize them.
 */
export function openNodeContent(
  definition: ResolvedMap,
  node: GameplayMapNodeDef,
  party: readonly MapRunPartyMember[],
  actorResources: readonly MapRunActorResourceBalance[],
  teamResources: readonly MapRunTeamResourceBalance[],
  partyHp: readonly MapRunPartyHp[],
  completedActivityIds: readonly string[],
  fromIndex = 0,
  activityRandomState?: MapRunHandRandomState,
  candidateSourceFacts?: MapRunFactState,
): EnteredNodeState {
  const nodeDefinition = getMapDefinitionAtNode(definition, node.id);
  const activities = nodeActivities(node);
  if (activities.length === 0) {
    return {
      activeActivity: null,
      activeEncounter: node.encounter
        ? createEncounterSnapshot(nodeDefinition, node.id, node.encounter, party, actorResources, teamResources, partyHp,
          { candidateSourceFacts })
        : null,
    };
  }
  const index = nextUnfinishedActivityIndex(activities, completedActivityIds, node.id, fromIndex);
  if (index < 0) return { activeActivity: null, activeEncounter: null };
  const activity = activities[index];
  const kind = activityKind(activity);
  const activeActivity: MapRunActiveActivity = {
    nodeId: node.id,
    activityId: activity.id,
    index,
    kind,
    shopDraftVersion: 0,
    lastPurchase: null,
  };
  if (kind === 'shop') return { activeActivity, activeEncounter: null };
  if (!activity.encounter) throw new MapRunError([`Node "${node.id}" Activity "${activity.id}" declares no content`]);
  return {
    activeActivity,
    activeEncounter: createEncounterSnapshot(
      nodeDefinition,
      node.id,
      activity.encounter,
      party,
      actorResources,
      teamResources,
      partyHp,
      { round: 1, randomState: activityRandomState, activityId: activity.id, candidateSourceFacts },
    ),
  };
}

/**
 * Marks the current activity complete and opens the next fixed activity, or
 * completes the Node when nothing remains. Never re-applies the prior effect.
 */
export function advanceCompletedActivity(
  definition: ResolvedMap,
  run: MutableMapRun,
  encounterNodeId: string,
  encounterActivityId: string | undefined,
  nextActivityRandomState?: MapRunHandRandomState,
): ActivityAdvanceResult {
  const node = definition.nodes.find(candidate => candidate.id === encounterNodeId);
  const activities = node ? nodeActivities(node) : [];
  if (!node || activities.length === 0 || encounterActivityId === undefined) {
    const completedEncounterNodeIds = run.completedEncounterNodeIds.includes(encounterNodeId)
      ? [...run.completedEncounterNodeIds]
      : [...run.completedEncounterNodeIds, encounterNodeId];
    return {
      run: { ...run, completedEncounterNodeIds, activeActivity: null, activeEncounter: null },
      success: definition.exitNodeIds.includes(encounterNodeId),
      nodeCompleted: true,
    };
  }

  const completedActivityIds = run.completedActivityIds.includes(activityCompletedKey(encounterNodeId, encounterActivityId))
    ? [...run.completedActivityIds]
    : [...run.completedActivityIds, activityCompletedKey(encounterNodeId, encounterActivityId)];
  const currentIndex = activities.findIndex(activity => activity.id === encounterActivityId);
  const next = openNodeContent(
    definition,
    node,
    run.party,
    run.actorResources,
    run.teamResources,
    run.partyHp,
    completedActivityIds,
    currentIndex + 1,
    nextActivityRandomState,
    run.mapRunFacts,
  );
  if (next.activeActivity !== null) {
    return {
      run: { ...run, completedActivityIds, activeActivity: next.activeActivity, activeEncounter: next.activeEncounter },
      success: false,
      nodeCompleted: false,
    };
  }
  const completedEncounterNodeIds = run.completedEncounterNodeIds.includes(encounterNodeId)
    ? [...run.completedEncounterNodeIds]
    : [...run.completedEncounterNodeIds, encounterNodeId];
  return {
    run: { ...run, completedActivityIds, completedEncounterNodeIds, activeActivity: null, activeEncounter: null },
    success: definition.exitNodeIds.includes(encounterNodeId),
    nodeCompleted: true,
  };
}

/** Evaluates the restricted completion predicate through U06's normalized condition kernel. */
export function encounterCompletionSatisfied(
  condition: GameplayMapEffectConditionDef,
  locals: MapEffectLocalsState,
): boolean {
  const annotateCondition = (value: GameplayMapEffectConditionDef, path: string): NormalizedGameplayMapEffectCondition => {
    const origin = { originPath: path, mode: 'program' as const };
    if (value.kind === 'not') return { ...value, ...origin, condition: annotateCondition(value.condition, `${path}.condition`) };
    if (value.kind === 'all' || value.kind === 'any') {
      return { ...value, ...origin, conditions: value.conditions.map((child, index) =>
        annotateCondition(child, `${path}.conditions[${index}]`)) };
    }
    return { ...value, ...origin } as NormalizedGameplayMapEffectCondition;
  };
  const instruction: NormalizedGameplayMapEffectInstruction = {
    op: 'when',
    condition: annotateCondition(condition, 'Encounter.completion.condition'),
    then: [],
    originPath: 'Encounter.completion',
    mode: 'program',
  };
  const effects: NormalizedGameplayMapActionEffects = {
    budget: 'program-4096',
    prepare: [],
    resolve: [instruction],
  };
  try {
    const evaluated = planMapEffectSource({
      input: {
        sourceKey: 'completion-condition',
        actionId: 'Encounter.completion',
        source: null,
        primary: null,
        sourceTeam: { kind: 'team', side: 'party' },
        preparedPartyTagSources: [],
        hp: {},
        locals,
      },
      effects,
      // The completion predicate is an Encounter terminal check, outside Action visits/trace.
      visit: () => undefined,
    });
    const trace = [...evaluated.trace].reverse().find(row => row.op === 'when');
    if (!trace || trace.op !== 'when') throw new MapRunError(['Encounter completion condition produced no result']);
    return trace.result;
  } catch (error) {
    if (error instanceof MapRunError) throw error;
    throw new MapRunError([error instanceof Error ? error.message : String(error)]);
  }
}

/** Purely validates and stages one full Encounter round from its starting balances. */
export function encounterHasProgramActions(slot: MapRunSlot): boolean {
  const encounter = slot.run.activeEncounter;
  if (!encounter) return false;
  const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
  const encounterDef = resolveNodeEncounter(node, encounter.activityId);
  if (!encounterDef) return false;
  const referencedActionIds = new Set<string>();
  const candidateMap = slot.definition;
  for (const participant of encounterDef.participants ?? []) {
    for (const actionId of candidateActionIdsFor(candidateMap, participant.actions, participant.candidatePoolIds,
      encounter.candidateSourceSnapshot)) {
      referencedActionIds.add(actionId);
    }
  }
  for (const enemy of encounterDef.enemies ?? []) {
    for (const actionId of candidateActionIdsFor(candidateMap, enemy.actions, enemy.candidatePoolIds,
      encounter.candidateSourceSnapshot)) {
      referencedActionIds.add(actionId);
    }
  }
  for (const actionId of encounterDef.abilityActionIds ?? []) referencedActionIds.add(actionId);
  for (const mapping of encounterDef.itemActions ?? []) referencedActionIds.add(mapping.actionId);
  return [...referencedActionIds].some(actionId =>
    slot.definition.actions?.find(candidate => candidate.id === actionId)?.effectProgram !== undefined);
}
