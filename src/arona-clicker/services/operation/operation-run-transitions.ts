import {
  type MutableRun,
  type RunSlot,
  OperationRuntimeError,
  deepCopy,
  frozenCopy,
  advanceTimelineSequence,
  advancePlanVersion,
  isInBounds,
} from './operation-run-model';
import type {
  EventResult,
  OperationLifecycleEvent,
  OperationRunVersionCommand,
  OperationStepInput,
  OperationStateDelta,
  OperationRouteCommand,
  OperationActorDef,
  OperationRunStatus,
} from '../../contracts/operation/operation';
import type { OperationResolution, OperationResolutionBatch } from '../../contracts/operation/operation-resolution';
import {
  currentSceneDefinition,
  eventContentForCurrentScene,
  completeCurrentSceneAfterCommit,
  setSceneActionBatchesUsed,
  applyLocationEntryCost,
} from './operation-run-scene';
import { planOperationResolution, OperationResolutionPlannerError } from './operation-resolution-planner';
import {
  resolutionPlannerSnapshot,
  bindTacticalContentToCharacterHands,
  resolveCharacterHands,
  refreshPreparedBeat,
} from './operation-run-tactical';
import {
  applyResolutionChanges,
  applyResolutionMembershipChanges,
  applyResolutionPositionChanges,
  toResolution,
  validateMembershipChanges,
} from './operation-resolution-write';
import { hasOperationHardFailure, getCurrentLocationDefinition, evaluateOperationLocationOutcome, isOperationSceneSequenceComplete, evaluateOperationEventOutcome } from './operation-progress-evaluator';
import { isCombatPartyDefeated, evaluateLocationProgress, finalizeRunAtBoundary, hasLocationOutcomeRules, freezeEventResult } from './operation-run-progress';
import type { OperationSceneActionBatchCommand } from '../../contracts/operation/operation-scene-action';
import { planSceneActionBatchForSlot } from './operation-scene-planning';
import { discardOperationPlayerSceneCards, drawOperationPlayerSceneCards } from './operation-player-scene-deck';
import {
  isOperationRecord as isRecord,
  isNonEmptyOperationId as nonEmptyId,
  readOperationCardZones as readCardZones,
  sameOperationCardCounts as sameCounts,
  operationCardCounts as cardCounts,
} from './operation-definition-validation';
import { assertCommandMatchesRun } from './operation-step-command';
import { evaluateOperationRoutes } from './operation-route-evaluator';

export interface PreparedRunTransition {
  next: MutableRun;
  result: EventResult | null;
  events: readonly OperationLifecycleEvent[];
}

interface PreparedResolutionTransition extends PreparedRunTransition { resolution: OperationResolution }

export function prepareBeatTransition(slot:RunSlot, command:OperationRunVersionCommand, decision:OperationStepInput): PreparedResolutionTransition {
  const run = slot.run;
  const currentLocation = slot.rules.definition.locations.find(location => location.id === run.currentLocationId);
  if (currentLocation?.stage !== 'combat') {
    throw new OperationRuntimeError(['a tactical Beat can only be committed in a combat Location']);
  }
  const tacticalContent = slot.rules.tacticalContent;
  if (!tacticalContent || !run.preparedBeat) {
    throw new OperationRuntimeError(['this EventRun has no admitted tactical content']);
  }
  const activeScene = currentSceneDefinition(slot.rules.definition, run);
  const eventDefinition = eventContentForCurrentScene(tacticalContent.eventDefinition, run);
  if (!activeScene || !eventDefinition) throw new OperationRuntimeError(['current Location has no active Scene']);

  const next = deepCopy(run);
  let batch: OperationResolutionBatch;
  try {
    const planned = planOperationResolution({
      snapshot: resolutionPlannerSnapshot(run, slot.rules.definition),
      trustedContent: bindTacticalContentToCharacterHands(run, { ...tacticalContent, eventDefinition }),
      preparedBeat: run.preparedBeat,
      interventionDraft: run.interventionDraft,
    });
    batch = { ...planned, sceneId: activeScene.scene.id };
  } catch (error) {
    const diagnostics = error instanceof OperationResolutionPlannerError
      ? [error.message]
      : [error instanceof Error ? error.message : 'tactical Beat planning failed'];
    throw new OperationRuntimeError(diagnostics);
  }
  if (batch.runId !== run.runId || batch.eventId !== run.eventId
    || batch.basePlanVersion !== run.planVersion || batch.locationId !== run.currentLocationId
    || batch.randomCursorBefore !== run.random.tacticalCursor
    || batch.randomCursorAfter !== batch.nextRandomState.tacticalCursor
    || batch.randomCursorAfter < batch.randomCursorBefore
    || batch.nextRandomState.seed !== run.random.seed
    || batch.nextRandomState.algorithm !== run.random.algorithm) {
    throw new OperationRuntimeError(['Resolution batch does not match its commit-start Run snapshot']);
  }

  applyResolutionChanges(next, batch.numericChanges, slot.rules);
  applyResolutionMembershipChanges(next, batch.membershipChanges, slot.rules);
  applyResolutionPositionChanges(next, batch.positionChanges, slot.rules);
  next.random = deepCopy(batch.nextRandomState);
  next.beatIndex += 1;
  const nextLocationProgress = next.locationProgress[next.currentLocationId];
  if (!nextLocationProgress) throw new OperationRuntimeError(['current Location progress is missing']);
  nextLocationProgress.beatCount += 1;
  if (!Number.isSafeInteger(nextLocationProgress.beatCount)) {
    throw new OperationRuntimeError(['Location beatCount cannot advance safely']);
  }
  if (!Number.isSafeInteger(next.beatIndex)) throw new OperationRuntimeError(['beatIndex cannot advance safely']);
  if (next.resolutionSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['resolutionSequence cannot advance safely']);
  }
  next.resolutionSequence += 1;
  const operationId = globalThis.crypto.randomUUID();
  const resolution = frozenCopy({ ...toResolution(batch, next.resolutionSequence), timelineSequence: advanceTimelineSequence(next), operationId });
  next.resolutions = [...next.resolutions, resolution].slice(-32);
  next.pendingSceneActionBatch = null;
  next.planVersion = advancePlanVersion(run);
  next.interventionDraft = null;
  next.lastAccepted = {
    runId:next.runId, baseStep:command.planVersion, afterStep:next.planVersion, input:decision, operationId,
    receipt:{kind:'resolution',sequence:resolution.resolutionSequence},
  };
  const hardFailure = hasOperationHardFailure(slot.rules.definition, next.eventState)
    || isCombatPartyDefeated(next, slot.rules.definition);
  let locationCompleted = false;
  if (hardFailure) {
    nextLocationProgress.completed = true;
    nextLocationProgress.result = 'failure';
    next.status = 'failure';
    next.preparedBeat = null;
  } else {
    completeCurrentSceneAfterCommit(next, slot.rules.definition, activeScene.scene.id);
    locationCompleted = evaluateLocationProgress(next, slot.rules);
    next.characterHands = resolveCharacterHands(next, slot.rules);
    refreshPreparedBeat(next, slot.rules);
  }
  const eventResult = finalizeRunAtBoundary(next,slot.rules);

  const events: OperationLifecycleEvent[] = [];
  events.push({
    type: 'beatResolved',
    runId: run.runId,
    eventId: run.eventId,
    locationId: run.currentLocationId,
    basePlanVersion: run.planVersion,
    resolutionSequence: resolution.resolutionSequence,
  });
  if (locationCompleted || hardFailure) {
    events.push({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
  }
  if (eventResult) {
    events.push({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
  }
  return {next, result:eventResult, resolution, events};
}

export function prepareSceneTransition(slot:RunSlot, command:OperationSceneActionBatchCommand, decision:OperationStepInput): PreparedResolutionTransition {
  const batch = planSceneActionBatchForSlot(slot,command);
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if (!activeScene || activeScene.scene.id !== batch.sceneId) {
    throw new OperationRuntimeError(['SceneAction Resolution does not match the active Scene']);
  }
  const scene = batch.sceneBatch!;
  const next = deepCopy(slot.run);
  applyResolutionChanges(next, batch.numericChanges, slot.rules);
  applyResolutionMembershipChanges(next, batch.membershipChanges, slot.rules);
  applyResolutionPositionChanges(next, batch.positionChanges, slot.rules);
  const progress = next.locationProgress[next.currentLocationId];
  if (!progress) throw new OperationRuntimeError(['current Location Scene progress is missing']);
  next.playerRouteState.playerCost = scene.playerCostAfter;
  const playedCardIds = scene.cards.map(card => card.cardInstanceId);
  if (playedCardIds.length > 0) {
    const cards = discardOperationPlayerSceneCards(next.playerRouteState.cards, playedCardIds);
    next.playerRouteState.cards = { drawPile: [...cards.drawPile], hand: [...cards.hand], discard: [...cards.discard] };
  }
  setSceneActionBatchesUsed(next, activeScene.location, activeScene.scene, scene.sceneActionBatchesUsed);
  next.pendingSceneActionBatch = null;
  if (next.resolutionSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['resolutionSequence cannot advance safely']);
  }
  next.resolutionSequence += 1;
  const operationId = globalThis.crypto.randomUUID();
  const resolution = frozenCopy({ ...toResolution(batch, next.resolutionSequence), timelineSequence: advanceTimelineSequence(next), operationId });
  next.resolutions = [...next.resolutions, resolution].slice(-32);
  next.planVersion = advancePlanVersion(slot.run);
  next.interventionDraft = null;
  next.lastAccepted = {
    runId:next.runId, baseStep:command.planVersion, afterStep:next.planVersion, input:decision, operationId,
    receipt:{kind:'resolution',sequence:resolution.resolutionSequence},
  };
  const hardFailure = hasOperationHardFailure(slot.rules.definition, next.eventState);
  let locationCompleted = false;
  if (hardFailure) {
    progress.completed = true;
    progress.result = 'failure';
    next.status = 'failure';
    next.preparedBeat = null;
  } else {
    if (scene.selections.length > 0 || scene.cards.length > 0 || (scene.purchases?.length ?? 0) > 0
      || batch.actorPlans.some(plan => plan.participantKind === 'student' && plan.kind === 'studentAction')) {
      completeCurrentSceneAfterCommit(next, slot.rules.definition, activeScene.scene.id);
    }
    locationCompleted = evaluateLocationProgress(next, slot.rules);
    next.characterHands = resolveCharacterHands(next, slot.rules);
    refreshPreparedBeat(next, slot.rules);
  }
  const eventResult = finalizeRunAtBoundary(next,slot.rules);
  const events: OperationLifecycleEvent[] = [];
  events.push({
    type: 'sceneActionBatchResolved',
    runId: next.runId,
    eventId: next.eventId,
    locationId: next.currentLocationId,
    basePlanVersion: command.planVersion,
    resolutionSequence: resolution.resolutionSequence,
  });
  if (locationCompleted || hardFailure) {
    events.push({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
  }
  if (eventResult) events.push({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
  return {next, result:eventResult, resolution, events};
}

export function prepareDeltaTransition(slot:RunSlot, delta:OperationStateDelta): PreparedRunTransition {
  if (!isRecord(delta)) throw new OperationRuntimeError(['state delta must be an object']);
  const next = deepCopy(slot.run);
  const issues: string[] = [];

  if (delta.tracks !== undefined) {
    if (!isRecord(delta.tracks)) {
      issues.push('tracks delta must be a record');
    } else {
      for (const [id, value] of Object.entries(delta.tracks)) {
        const bounds = slot.rules.tracks.get(id);
        if (!bounds) issues.push('tracks delta contains undeclared key: ' + id);
        else if (!isInBounds(value, bounds)) issues.push('tracks.' + id + ' is outside its bounds');
        else next.eventState.tracks[id] = value;
      }
    }
  }

  const knownFacts = validateMembershipChanges(delta.knownFacts, slot.rules.facts, 'knownFacts', issues);
  const heldItems = validateMembershipChanges(delta.heldItems, slot.rules.items, 'heldItems', issues);
  if (delta.knownFacts !== undefined) {
    const values = new Set(next.eventState.knownFactIds);
    for (const change of knownFacts) {
      if (change.present) values.add(change.id);
      else values.delete(change.id);
    }
    next.eventState.knownFactIds = [...values];
  }
  if (delta.heldItems !== undefined) {
    const values = new Set(next.eventState.heldItemIds);
    for (const change of heldItems) {
      if (change.present) values.add(change.id);
      else values.delete(change.id);
    }
    next.eventState.heldItemIds = [...values];
  }

  applyActorChanges(next, delta.actors, slot.rules.actors, issues);
  applyRouteChange(next, delta.playerRouteState, slot.rules.deckCounts, issues);
  if (issues.length > 0) throw new OperationRuntimeError(issues);
  next.pendingSceneActionBatch = null;
  next.planVersion = advancePlanVersion(slot.run);
  next.lastAccepted = null;
  next.interventionDraft = null;
  const hardFailure = hasOperationHardFailure(slot.rules.definition, next.eventState);
  let locationCompleted = false;
  if (hardFailure) {
    const progress = next.locationProgress[next.currentLocationId];
    progress.completed = true;
    progress.result = 'failure';
    next.status = 'failure';
    next.preparedBeat = null;
  } else {
    locationCompleted = evaluateLocationProgress(next, slot.rules);
    refreshPreparedBeat(next, slot.rules);
  }
  const eventResult = finalizeRunAtBoundary(next,slot.rules);
  const events: OperationLifecycleEvent[] = [];
  if (locationCompleted || hardFailure) {
    events.push({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
  }
  if (eventResult) {
    events.push({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
  }
  return {next, result:eventResult, events};
}

export function prepareRouteTransition(slot:RunSlot, command:OperationRouteCommand): PreparedRunTransition {
  assertCommandMatchesRun(command, slot.run);
  const availability = evaluateOperationRoutes(slot.rules.definition, slot.run);
  const selected = availability.options.find(option => option.route.id === command.routeId);
  if (!selected) throw new OperationRuntimeError(['routeId is not an exit from the current Location: ' + command.routeId]);
  if (!selected.available) {
    throw new OperationRuntimeError(['selected Route is unavailable: ' + selected.lockedReason]);
  }

  const route = selected.route;
  const targetProgress = slot.run.locationProgress[route.targetLocationId];
  const targetDefinition = slot.rules.definition.locations.find(location => location.id === route.targetLocationId);
  const sourceProgress = slot.run.locationProgress[slot.run.currentLocationId];
  if (!targetProgress) throw new OperationRuntimeError(['Route target Location progress is missing']);
  if (!sourceProgress?.completed || !sourceProgress.result) {
    throw new OperationRuntimeError(['completed source Location must have a result before transition']);
  }
  if (targetProgress.visitCount >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['Location visitCount cannot advance safely']);
  }
  if (targetDefinition?.maxVisits !== undefined && targetProgress.visitCount >= targetDefinition.maxVisits) {
    throw new OperationRuntimeError(['selected Route target Location reached its visit limit']);
  }

  // Build and validate the entire destination Run before publishing the sole owner write.
  const next = deepCopy(slot.run);
  const fromLocationId = next.currentLocationId;
  const sourceLocation = getCurrentLocationDefinition(slot.rules.definition, fromLocationId);
  const playerCostBeforeExit = next.playerRouteState.playerCost;
  const playerCostAfterCarryLimit = sourceLocation?.maxCarryCost === undefined
    ? playerCostBeforeExit
    : Math.min(playerCostBeforeExit, sourceLocation.maxCarryCost);
  next.playerRouteState.playerCost = playerCostAfterCarryLimit;
  let consumedHeldItemId: string | undefined;
  if (route.consumeRequiredHeldItem && route.requiredHeldItemId) {
    const itemIndex = next.eventState.heldItemIds.indexOf(route.requiredHeldItemId);
    if (itemIndex < 0) throw new OperationRuntimeError(['required held item disappeared during route planning']);
    next.eventState.heldItemIds.splice(itemIndex, 1);
    consumedHeldItemId = route.requiredHeldItemId;
  }
  next.routeHistory.push({
    timelineSequence: advanceTimelineSequence(next),
    fromLocationId,
    fromLocationResult: sourceProgress.result,
    routeId: route.id,
    toLocationId: route.targetLocationId,
    ...(consumedHeldItemId ? { consumedHeldItemId } : {}),
    ...(sourceLocation?.maxCarryCost !== undefined || sourceLocation?.costGain !== undefined
      ? { playerCostBeforeExit, playerCostAfterCarryLimit }
      : {}),
  });
  next.currentLocationId = route.targetLocationId;
  const nextProgress = next.locationProgress[route.targetLocationId];
  nextProgress.visitCount += 1;
  nextProgress.beatCount = 0;
  const targetLocationDefinition = getCurrentLocationDefinition(slot.rules.definition, route.targetLocationId);
  if (nextProgress.sceneActionBatchesUsed !== undefined) nextProgress.sceneActionBatchesUsed = 0;
  else if (targetLocationDefinition?.scenes === undefined
    && (targetLocationDefinition?.actionMode !== undefined || targetLocationDefinition?.sceneActionBatches !== undefined)) {
    nextProgress.sceneActionBatchesUsed = 0;
  }
  if (targetLocationDefinition?.scenes !== undefined && nextProgress.sceneActionBatchesUsedByScene) {
    for (const sceneId of Object.keys(nextProgress.sceneActionBatchesUsedByScene)) {
      nextProgress.sceneActionBatchesUsedByScene[sceneId] = 0;
    }
  }
  nextProgress.completed = false;
  nextProgress.result = null;
  applyLocationEntryCost(next, route.targetLocationId, slot.rules.definition);
  next.characterHands = resolveCharacterHands(next, slot.rules);
  const enteredCards = drawOperationPlayerSceneCards(
    next.playerRouteState.cards,
    slot.rules.locationEntryDraw,
    slot.rules.maxHandSize,
  );
  next.playerRouteState.cards = {
    drawPile: [...enteredCards.drawPile],
    hand: [...enteredCards.hand],
    discard: [...enteredCards.discard],
  };
  next.pendingSceneActionBatch = null;
  next.planVersion = advancePlanVersion(slot.run);
  next.interventionDraft = null;

  next.lastAccepted = {
    runId:next.runId, baseStep:command.planVersion, afterStep:next.planVersion, input:['route',command.routeId], operationId:globalThis.crypto.randomUUID(),
    receipt:{kind:'route',sequence:next.routeHistory.at(-1)!.timelineSequence},
  };

  const locationCompleted = evaluateLocationProgress(next, slot.rules);
  const combatPartyDefeated = isCombatPartyDefeated(next, slot.rules.definition);
  if (combatPartyDefeated) {
    const progress = next.locationProgress[next.currentLocationId];
    progress.completed = true;
    progress.result = 'failure';
    next.status = 'failure';
    next.preparedBeat = null;
  }
  refreshPreparedBeat(next, slot.rules);
  const eventResult = finalizeRunAtBoundary(next, slot.rules);
  const events: OperationLifecycleEvent[] = [];
  events.push({ type: 'locationEntered', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
  if (locationCompleted || combatPartyDefeated) {
    events.push({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
  }
  if (eventResult) events.push({ type: 'runFinished', runId: next.runId, eventId: next.eventId, kind:eventResult.kind });
  return {next, result:eventResult, events};
}

function applyActorChanges(next:MutableRun, changes:unknown, declarations:ReadonlyMap<string,OperationActorDef>, issues:string[]):void {
  if (changes === undefined) return;
  if (!Array.isArray(changes)) {
    issues.push('actors delta must be an array');
    return;
  }
  const seen = new Set<string>();
  for (const change of changes) {
    if (!isRecord(change) || !nonEmptyId(change.actorId)) {
      issues.push('actors delta contains an invalid actorId');
      continue;
    }
    if (seen.has(change.actorId)) issues.push('actors delta contains duplicate actorId: ' + change.actorId);
    seen.add(change.actorId);
    const definition = declarations.get(change.actorId);
    const state = next.actorStates.find(actor => actor.id === change.actorId);
    if (!definition || !state) {
      issues.push('actors delta contains undeclared actor: ' + change.actorId);
      continue;
    }
    if (change.hp !== undefined) {
      if (!isInBounds(change.hp, definition.hp)) issues.push('actors.' + change.actorId + '.hp is outside its bounds');
      else state.hp = change.hp;
    }
    if (change.resources !== undefined) {
      if (!isRecord(change.resources)) {
        issues.push('actors.' + change.actorId + '.resources must be a record');
      } else {
        for (const [id, value] of Object.entries(change.resources)) {
          const bounds = definition.resources?.[id];
          if (!bounds) issues.push('actors.' + change.actorId + ' has undeclared resource: ' + id);
          else if (!isInBounds(value, bounds)) issues.push('actors.' + change.actorId + '.resources.' + id + ' is outside its bounds');
          else state.resources[id] = value;
        }
      }
    }
  }
}

function applyRouteChange(next:MutableRun, change:unknown, deckCounts:ReadonlyMap<string,number>, issues:string[]):void {
  if (change === undefined) return;
  if (!isRecord(change)) {
    issues.push('playerRouteState delta must be an object');
    return;
  }
  if (change.playerCost !== undefined) {
    if (typeof change.playerCost !== 'number' || !Number.isFinite(change.playerCost)
      || change.playerCost < 0 || change.playerCost > Number.MAX_SAFE_INTEGER) {
      issues.push('playerRouteState.playerCost is outside the safe numeric range');
    } else {
      next.playerRouteState.playerCost = change.playerCost;
    }
  }
  if (change.cards !== undefined) {
    const cardIssues: string[] = [];
    const zones = readCardZones(change.cards, 'playerRouteState.cards', cardIssues);
    issues.push(...cardIssues);
    if (zones && cardIssues.length === 0) {
      if (!sameCounts(deckCounts, cardCounts(zones))) {
        issues.push('playerRouteState.cards must preserve the starting deck');
      } else {
        next.playerRouteState.cards = deepCopy(zones) as MutableRun['playerRouteState']['cards'];
      }
    }
  }
}

/** Resolve a manually completed Location only when its ordered Scene and objective gates allow it. */
export function prepareLocationCompletion(slot:RunSlot,locationId:string): PreparedRunTransition {
  const next = deepCopy(slot.run);
  const progress = next.locationProgress[locationId];
  const locationDefinition = getCurrentLocationDefinition(slot.rules.definition, locationId);
  const result = evaluateOperationLocationOutcome(locationDefinition, next.eventState, progress.beatCount);
  if (locationDefinition && result !== 'failure' && !isOperationSceneSequenceComplete(locationDefinition, progress)) {
    throw new OperationRuntimeError(['all ordered Scenes must be complete before the Location can complete']);
  }
  if (result === null && hasLocationOutcomeRules(locationDefinition)) {
    throw new OperationRuntimeError(['current Location objectives are not complete']);
  }
  progress.completed = true;
  progress.result = result ?? 'success';
  next.pendingSceneActionBatch = null;
  next.planVersion = advancePlanVersion(slot.run);
  next.lastAccepted = null;
  next.interventionDraft = null;
  refreshPreparedBeat(next, slot.rules);
  const terminal = finalizeRunAtBoundary(next,slot.rules);
  const events:OperationLifecycleEvent[] = [{type:'locationCompleted',runId:next.runId,eventId:next.eventId,locationId}];
  if (terminal) events.push({type:'runFinished',runId:next.runId,eventId:next.eventId,kind:terminal.kind});
  return {next,result:terminal,events};
}

export function prepareRunFinish(active:RunSlot): PreparedRunTransition & {result:EventResult} {
  if (!active.run.locationProgress[active.run.currentLocationId].completed) {
    throw new OperationRuntimeError(['Event outcome can only be evaluated after the current Location is complete']);
  }
  if (evaluateOperationRoutes(active.rules.definition, active.run).options.some(option => option.available)) {
    throw new OperationRuntimeError(['a Route must be selected before the Event outcome can be evaluated']);
  }
  const next = deepCopy(active.run);
  next.pendingSceneActionBatch = null;
  const kind = evaluateOperationEventOutcome(active.rules.definition, next.eventState);
  next.status = kind as OperationRunStatus;
  next.planVersion = advancePlanVersion(active.run);
  next.lastAccepted = null;
  next.preparedBeat = null;
  next.interventionDraft = null;
  const result = freezeEventResult(next, kind);
  return {next,result,events:[{type:'runFinished',runId:result.runId,eventId:result.eventId,kind}]};
}
