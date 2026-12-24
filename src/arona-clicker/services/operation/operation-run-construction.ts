import {
  type OperationEventDef,
  type OperationRunStartInput,
  type OperationActorInitialization,
  OPERATION_TACTICAL_RNG_ALGORITHM,
} from '../../contracts/operation/operation';
import type { OperationResolutionTrustedContent } from '../../contracts/operation/operation-resolution';
import {
  createOperationPlayerSceneCardInstances,
  drawOperationPlayerSceneCards,
  shuffleOperationPlayerSceneDeck,
} from './operation-player-scene-deck';
import { deepFreeze, deepCopy, type RunRules, type MutableRun, type MutableActorState } from './operation-run-model';
import { hasLocationEntryCostRules } from './operation-run-scene';

export function defineRules(
  definition: OperationEventDef,
  tacticalContent?: Omit<OperationResolutionTrustedContent, 'eventDefinition'>,
  operationCardPools: OperationRunStartInput['operationCardPools'] = [],
  operationStrategyProfiles: OperationRunStartInput['operationStrategyProfiles'] = [],
): RunRules {
  const cloned = deepFreeze(deepCopy(definition));
  const cardInstances = createOperationPlayerSceneCardInstances(cloned);
  const frozenTacticalContent = tacticalContent
    ? deepFreeze({ eventDefinition: cloned, ...deepCopy(tacticalContent), playerSceneCardInstances: cardInstances })
    : null;
  return {
    definition: cloned,
    tracks: new Map(cloned.tracks.map(track => [track.id, { initial: track.initial, min: track.min, max: track.max }])),
    facts: new Set(cloned.factIds),
    items: new Set(cloned.itemIds),
    actors: new Map(cloned.actors.map(actor => [actor.id, actor])),
    teams: new Map((cloned.teams ?? []).map(team => [team.id, team])),
    deckCounts: new Map(cardInstances.map(card => [card.cardInstanceId, 1])),
    cardInstances,
    cardInstancesById: new Map(cardInstances.map(card => [card.cardInstanceId, card])),
    maxHandSize: cloned.playerSceneDeck?.maxHandSize ?? 0,
    locationEntryDraw: cloned.playerSceneDeck?.locationEntryDraw ?? 0,
    tacticalContent: frozenTacticalContent,
    operationCardPools: deepFreeze(deepCopy(operationCardPools ?? [])),
    operationStrategyProfiles: deepFreeze(deepCopy(operationStrategyProfiles ?? [])),
  };
}

export function createRun(
  runId: string,
  rules: RunRules,
  actorInitializations?: ReadonlyMap<string, OperationActorInitialization>,
): MutableRun {
  const definition = rules.definition;
  const cards = drawOperationPlayerSceneCards({
    drawPile: shuffleOperationPlayerSceneDeck(definition),
    hand: [],
    discard: [],
  }, definition.playerSceneDeck?.initialDraw ?? 0, rules.maxHandSize);
  const locations = Object.fromEntries(definition.locations.map(location => [
    location.id,
    {
      visitCount: location.id === definition.initialLocationId ? 1 : 0,
      completed: false,
      beatCount: 0,
      ...(location.actionMode !== undefined ? { sceneActionBatchesUsed: 0 } : {}),
      ...(location.scenes !== undefined ? {
        completedSceneIds: [],
        ...(location.scenes.some(scene => scene.actionMode !== undefined) ? {
          sceneActionBatchesUsedByScene: Object.fromEntries(location.scenes
            .filter(scene => scene.actionMode !== undefined)
            .map(scene => [scene.id, 0])),
        } : {}),
      } : {}),
      result: null,
    },
  ]));
  return {
    runId,
    eventId: definition.id,
    status: 'inProgress',
    rewardClaim: null,
    currentLocationId: definition.initialLocationId,
    eventState: {
      tracks: Object.fromEntries(definition.tracks.map(track => [track.id, track.initial])),
      knownFactIds: [...definition.knownFactIds],
      heldItemIds: [...definition.heldItemIds],
    },
    teamStates: (definition.teams ?? []).map(team => ({
      id: team.id,
      resources: Object.fromEntries(Object.entries(team.resources ?? {}).map(([id, value]) => [id, value.initial])),
    })),
    actorStates: definition.actors.map(actor => {
      const identity = actorInitializations?.get(actor.id);
      const base: MutableActorState = {
        id: actor.id,
        type: actor.type,
        displayName: identity?.displayName ?? actor.displayName ?? actor.type,
        avatarRef: identity?.avatarRef ?? actor.avatarRef ?? null,
        hp: actor.hp.initial,
        maxHp: actor.hp.max,
        ...(actor.positionId ? { positionId: actor.positionId } : {}),
        resources: Object.fromEntries(Object.entries(actor.resources ?? {}).map(([id, value]) => [id, value.initial])),
        ...(actor.teamId ? { teamId: actor.teamId } : {}),
      };
      if (!identity) return base;
      if (identity.participantKind === 'student') {
        base.participantKind = 'student';
        base.characterId = identity.characterId;
        base.profile = identity.profile;
      } else {
        base.participantKind = identity.participantKind;
        if (identity.factionId) base.factionId = identity.factionId;
      }
      return base;
    }),
    characterHands: {},
    playerRouteState: {
      playerCost: definition.playerRouteState.playerCost,
      cards: { drawPile: [...cards.drawPile], hand: [...cards.hand], discard: [...cards.discard] },
    },
    locationProgress: locations,
    routeHistory: [],
    ...(hasLocationEntryCostRules(definition) ? { locationEntryCostHistory: [] } : {}),
    pendingSceneActionBatch: null,
    planVersion: 0,
    lastAccepted: null,
    beatIndex: 0,
    preparedBeat: null,
    interventionDraft: null,
    resolutions: [],
    timelineSequence: 0,
    resolutionSequence: 0,
    random: {
      algorithm: OPERATION_TACTICAL_RNG_ALGORITHM,
      seed: definition.randomSeed ?? 0,
      tacticalCursor: 0,
    },
  };
}
