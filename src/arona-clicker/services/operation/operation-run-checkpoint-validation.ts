import {
  isNonEmptyOperationId as nonEmptyId,
  isOperationRecord as isRecord,
  readOperationCardZones as readCardZones,
  sameOperationCardCounts as sameCounts,
  operationCardCounts as cardCounts,
} from './operation-definition-validation';
import { OPERATION_TACTICAL_RNG_ALGORITHM, type OperationStepInput } from '../../contracts/operation/operation';
import { getOperationSceneDefinitions } from './operation-progress-evaluator';
import { prepareOperationBeat } from './operation-plan-preparation';
import { previewOperationIntervention } from './operation-intervention-preview';
import { equalStepInput } from '../runtime/step-retry';
import type { PreparedBeat } from '../../contracts/operation/operation-beat';
import { OperationRuntimeError, isInBounds, type MutableRun, type RunRules, type RunSlot } from './operation-run-model';
import { hasLocationEntryCostRules, currentSceneDefinition, eventContentForCurrentScene } from './operation-run-scene';
import { resolveCharacterHands, bindTacticalContentToCharacterHands, preparationSnapshot } from './operation-run-tactical';
import { parseSceneActionBatchCommand, denseList, sceneInput } from './operation-step-command';
import { sceneActionBatchPreview, planSceneActionBatchForSlot } from './operation-scene-planning';
import { matchesRewardAward } from './operation-reward-claim';

function sameKeys(value: Record<string, unknown>, expected: Iterable<string>): boolean {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return actual.length === wanted.length && actual.every((key, index) => key === wanted[index]);
}

function validIds(values: unknown, allowed: ReadonlySet<string>): values is string[] {
  return Array.isArray(values)
    && values.every(nonEmptyId)
    && new Set(values).size === values.length
    && values.every(id => allowed.has(id));
}

/** Every phase shares the same failure classification and executes in the original order. */
function fail(message: string): never { throw new OperationRuntimeError(['invalid Operation Run checkpoint: ' + message]); }

export function validateRestoredRun(run: MutableRun, rules: RunRules): void {
  validateRunHeader(run,rules);
  const totalLocationVisits = validateLocationProgress(run,rules);
  validateRunEntitiesAndDeck(run,rules);
  validateRunTimeline(run,rules,totalLocationVisits);
  validateRunPlans(run,rules);
}

function validateRunHeader(run: MutableRun, rules: RunRules): void {
  const definition = rules.definition;
  if (!nonEmptyId(run.runId) || !/^operation-run-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(run.runId)) fail('runId is malformed');
  if (run.eventId !== definition.id) fail('eventId does not match Event content');
  if (!['inProgress', 'success', 'partialSuccess', 'failure'].includes(run.status)) fail('status is invalid');
  if (run.rewardClaim === undefined || (run.rewardClaim !== null && !isRecord(run.rewardClaim))) fail('reward claim state is invalid');
  if (!Number.isSafeInteger(run.planVersion) || run.planVersion < 0) fail('planVersion is invalid');
  if (!Number.isSafeInteger(run.beatIndex) || run.beatIndex < 0) fail('beatIndex is invalid');
  if (!Number.isSafeInteger(run.resolutionSequence) || run.resolutionSequence < 0) fail('resolutionSequence is invalid');
  if (!Number.isSafeInteger(run.timelineSequence) || run.timelineSequence < 0) fail('timelineSequence is invalid');
  if (!isRecord(run.random) || run.random.algorithm !== OPERATION_TACTICAL_RNG_ALGORITHM
    || run.random.seed !== (definition.randomSeed ?? 0)
    || !Number.isSafeInteger(run.random.tacticalCursor) || run.random.tacticalCursor < 0) fail('tactical RNG state is invalid');
}

function validateLocationProgress(run: MutableRun, rules: RunRules): number {
  const definition = rules.definition;
  const locationIds = new Set(definition.locations.map(location => location.id));
  if (!locationIds.has(run.currentLocationId) || !isRecord(run.locationProgress)
    || !sameKeys(run.locationProgress, locationIds)) fail('Location progress does not match Event content');
  let totalLocationVisits = 0;
  for (const location of definition.locations) {
    const progress = run.locationProgress[location.id];
    if (!isRecord(progress) || !Number.isSafeInteger(progress.visitCount) || progress.visitCount < 0
      || progress.visitCount > definition.maxLocationVisits || typeof progress.completed !== 'boolean'
      || !Number.isSafeInteger(progress.beatCount) || progress.beatCount < 0
      || (progress.result !== null && !['success', 'partialSuccess', 'failure'].includes(progress.result))) {
      fail('Location progress is malformed for ' + location.id);
    }
    if (location.maxVisits !== undefined && progress.visitCount > location.maxVisits) {
      fail('Location progress exceeds the declared visit limit for ' + location.id);
    }
    if (progress.completed !== (progress.result !== null)) fail('Location completion/result disagree for ' + location.id);
    totalLocationVisits += progress.visitCount;
    if (!Number.isSafeInteger(totalLocationVisits)) fail('total Location visit count is invalid');
    if (location.scenes !== undefined) {
      const sceneIds = location.scenes.map(scene => scene.id);
      if (!validIds(progress.completedSceneIds, new Set(sceneIds))) fail('completed Scene IDs are malformed for ' + location.id);
      const completedPrefix = sceneIds.slice(0, progress.completedSceneIds!.length);
      if (!progress.completedSceneIds!.every((sceneId, index) => sceneId === completedPrefix[index])) {
        fail('completed Scene IDs are out of order for ' + location.id);
      }
      if (progress.sceneActionBatchesUsed !== undefined) fail('unexpected legacy SceneAction batch count for ' + location.id);
      const sceneBatchContracts = new Map(location.scenes
        .filter(scene => scene.actionMode !== undefined)
        .map(scene => [scene.id, scene.sceneActionBatches]));
      if (sceneBatchContracts.size === 0) {
        if (progress.sceneActionBatchesUsedByScene !== undefined) fail('unexpected per-Scene batch counts for ' + location.id);
      } else {
        if (!isRecord(progress.sceneActionBatchesUsedByScene)
          || !sameKeys(progress.sceneActionBatchesUsedByScene, sceneBatchContracts.keys())) {
          fail('per-Scene batch counts do not match content for ' + location.id);
        }
        for (const [sceneId, limit] of sceneBatchContracts) {
          const used = progress.sceneActionBatchesUsedByScene![sceneId];
          if (!Number.isSafeInteger(used) || used < 0 || (limit !== undefined && used > limit)) {
            fail('SceneAction batch count is invalid for ' + location.id + '/' + sceneId);
          }
        }
      }
    } else {
      if (progress.completedSceneIds !== undefined || progress.sceneActionBatchesUsedByScene !== undefined) {
        fail('unexpected explicit Scene progress for implicit Location ' + location.id);
      }
      if (location.actionMode === undefined) {
        if (progress.sceneActionBatchesUsed !== undefined) fail('unexpected SceneAction batch count for ' + location.id);
      } else if (!Number.isSafeInteger(progress.sceneActionBatchesUsed)
        || progress.sceneActionBatchesUsed! < 0
        || (location.sceneActionBatches !== undefined && progress.sceneActionBatchesUsed! > location.sceneActionBatches)) {
        fail('SceneAction batch count is invalid for ' + location.id);
      }
    }
  }
  if (totalLocationVisits < 1) fail('initial Location visit is missing');

  return totalLocationVisits;
}

function validateRunEntitiesAndDeck(run: MutableRun, rules: RunRules): void {
  const definition = rules.definition;
  if (!isRecord(run.eventState) || !isRecord(run.eventState.tracks)
    || !sameKeys(run.eventState.tracks, rules.tracks.keys())) fail('Event tracks do not match Event content');
  for (const [id, bounds] of rules.tracks) if (!isInBounds(run.eventState.tracks[id], bounds)) fail('track value is invalid for ' + id);
  const facts = new Set(definition.factIds);
  const items = new Set(definition.itemIds);
  if (!validIds(run.eventState.knownFactIds, facts)) fail('known facts are malformed');
  if (!validIds(run.eventState.heldItemIds, items)) fail('held items are malformed');

  if (!Array.isArray(run.actorStates) || run.actorStates.length !== definition.actors.length) fail('Actor state count does not match Event content');
  const actorsById = new Map(run.actorStates.map(actor => [actor.id, actor]));
  if (actorsById.size !== run.actorStates.length) fail('Actor IDs are duplicated');
  for (const actorDef of definition.actors) {
    const actor = actorsById.get(actorDef.id);
    if (!actor) throw new OperationRuntimeError(['invalid Operation Run checkpoint: Actor state is missing for ' + actorDef.id]);
    if (actor.type !== actorDef.type || actor.teamId !== actorDef.teamId
      || actor.positionId !== undefined && !nonEmptyId(actor.positionId)
      || typeof actor.displayName !== 'string' || actor.displayName.trim() === ''
      || actor.avatarRef !== null && typeof actor.avatarRef !== 'string'
      || actor.maxHp !== actorDef.hp.max
      || !isInBounds(actor.hp, actorDef.hp) || !isRecord(actor.resources)
      || !sameKeys(actor.resources, Object.keys(actorDef.resources ?? {}))) fail('Actor state does not match Event content for ' + actorDef.id);
    for (const [resourceId, bounds] of Object.entries(actorDef.resources ?? {})) {
      if (!isInBounds(actor.resources[resourceId], bounds)) fail('Actor resource is invalid: ' + actorDef.id + '.' + resourceId);
    }
    const initialization = rules.tacticalContent?.actorInitializations.find(item => item.actorId === actorDef.id);
    if (initialization) {
      if (actor.participantKind !== initialization.participantKind) fail('Actor participant kind changed for ' + actorDef.id);
      if (initialization.participantKind === 'student'
        && (actor.characterId !== initialization.characterId || JSON.stringify(actor.profile) !== JSON.stringify(initialization.profile))) {
        fail('student Actor identity/Profile differs from its admission snapshot: ' + actorDef.id);
      }
      if (initialization.participantKind !== 'student'
        && (actor.factionId !== initialization.factionId || actor.characterId !== undefined || actor.profile !== undefined)) {
        fail('non-student Actor identity differs from its admission snapshot: ' + actorDef.id);
      }
    }
  }

  if (!Array.isArray(run.teamStates) || run.teamStates.length !== (definition.teams ?? []).length) fail('Team state count does not match Event content');
  const teamsById = new Map(run.teamStates.map(team => [team.id, team]));
  for (const teamDef of definition.teams ?? []) {
    const team = teamsById.get(teamDef.id);
    if (!team) throw new OperationRuntimeError(['invalid Operation Run checkpoint: Team state is missing for ' + teamDef.id]);
    if (!isRecord(team.resources) || !sameKeys(team.resources, Object.keys(teamDef.resources ?? {}))) fail('Team state does not match Event content for ' + teamDef.id);
    for (const [resourceId, bounds] of Object.entries(teamDef.resources ?? {})) {
      if (!isInBounds(team.resources[resourceId], bounds)) fail('Team resource is invalid: ' + teamDef.id + '.' + resourceId);
    }
  }

  if (!isRecord(run.playerRouteState) || !Number.isSafeInteger(run.playerRouteState.playerCost)
    || run.playerRouteState.playerCost < 0) fail('PlayerCost is invalid');
  const cardIssues: string[] = [];
  const cardZones = readCardZones(run.playerRouteState.cards, 'playerRouteState.cards', cardIssues);
  if (!cardZones || cardIssues.length > 0 || cardZones.hand.length > rules.maxHandSize
    || !sameCounts(rules.deckCounts, cardCounts(cardZones))) fail('card zones do not match the finite physical deck');
}

function validateRunTimeline(run: MutableRun, rules: RunRules, totalLocationVisits: number): void {
  const definition = rules.definition;
  if (!Array.isArray(run.routeHistory) || run.routeHistory.length > definition.maxLocationVisits * definition.locations.length) fail('route history exceeds the Location visit bound');
  if (run.routeHistory.length !== totalLocationVisits - 1) fail('route history does not match total Location visits');
  const timelineSequences = new Set<number>();
  const includeTimelineSequence = (sequence: number): void => {
    if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > run.timelineSequence || timelineSequences.has(sequence)) {
      fail('timeline record sequence is invalid');
    }
    timelineSequences.add(sequence);
  };
  let priorRouteTimelineSequence = 0;
  for (const route of run.routeHistory) {
    includeTimelineSequence(route.timelineSequence);
    if (route.timelineSequence <= priorRouteTimelineSequence) fail('route timeline order is invalid');
    priorRouteTimelineSequence = route.timelineSequence;
    const source = definition.locations.find(location => location.id === route.fromLocationId);
    const edge = source?.routeEdges.find(candidate => candidate.id === route.routeId);
    if (!edge || edge.targetLocationId !== route.toLocationId
      || !['success', 'partialSuccess', 'failure'].includes(route.fromLocationResult)) fail('route history contains an unknown transition');
  }
  const maxLocationEntries = definition.maxLocationVisits * definition.locations.length;
  const hasEntryCostRules = hasLocationEntryCostRules(definition);
  if (hasEntryCostRules && !Array.isArray(run.locationEntryCostHistory)) fail('Location entry Cost history is missing');
  if (hasEntryCostRules && run.locationEntryCostHistory!.length !== totalLocationVisits) {
    fail('Location entry Cost history does not match total Location visits');
  }
  if (!hasEntryCostRules && run.locationEntryCostHistory !== undefined) fail('unexpected Location entry Cost history');
  if (run.locationEntryCostHistory !== undefined) {
    if (!Array.isArray(run.locationEntryCostHistory) || run.locationEntryCostHistory.length > maxLocationEntries) fail('Location entry Cost history exceeds its bound');
    let priorEntryTimelineSequence = 0;
    run.locationEntryCostHistory.forEach((entry, index) => {
      includeTimelineSequence(entry.timelineSequence);
      if (entry.timelineSequence <= priorEntryTimelineSequence) fail('Location entry timeline order is invalid');
      priorEntryTimelineSequence = entry.timelineSequence;
      const location = definition.locations.find(candidate => candidate.id === entry.locationId);
      if (!location || entry.visitSequence !== index + 1 || !Number.isSafeInteger(entry.visitCount)
        || entry.visitCount < 1 || entry.visitCount > definition.maxLocationVisits
        || entry.costGain !== (location.costGain ?? 0)
        || !Number.isSafeInteger(entry.balanceBefore) || entry.balanceBefore < 0
        || !Number.isSafeInteger(entry.balanceAfter) || entry.balanceAfter !== entry.balanceBefore + entry.costGain) {
        fail('Location entry Cost history is malformed');
      }
    });
  }
  if (!Array.isArray(run.resolutions) || run.resolutions.length > 32) fail('Resolution history exceeds its bound');
  const expectedResolutionCount = Math.min(run.resolutionSequence, 32);
  if (run.resolutions.length !== expectedResolutionCount) fail('Resolution history is incomplete');
  const firstRetainedResolutionSequence = Math.max(1, run.resolutionSequence - 31);
  let priorSequence = firstRetainedResolutionSequence - 1;
  let priorResolutionTimelineSequence = 0;
  for (const [index, resolution] of run.resolutions.entries()) {
    includeTimelineSequence(resolution.timelineSequence);
    if (resolution.timelineSequence <= priorResolutionTimelineSequence) fail('Resolution timeline order is invalid');
    priorResolutionTimelineSequence = resolution.timelineSequence;
    if (!Number.isSafeInteger(resolution.resolutionSequence) || resolution.resolutionSequence !== firstRetainedResolutionSequence + index
      || resolution.resolutionSequence <= priorSequence
      || resolution.resolutionSequence > run.resolutionSequence || resolution.eventId !== run.eventId || resolution.runId !== run.runId) {
      fail('Resolution history sequence is invalid');
    }
    const resolutionLocation = definition.locations.find(location => location.id === resolution.locationId);
    if (!resolutionLocation || !nonEmptyId(resolution.sceneId)
      || !getOperationSceneDefinitions(resolutionLocation).some(scene => scene.id === resolution.sceneId)) {
      fail('Resolution Scene identity is invalid');
    }
    priorSequence = resolution.resolutionSequence;
  }
  if (run.resolutions.length > 0 && priorSequence !== run.resolutionSequence) fail('latest Resolution does not match resolutionSequence');
  const expectedTimelineSequence = run.resolutionSequence + run.routeHistory.length + (run.locationEntryCostHistory?.length ?? 0);
  if (!Number.isSafeInteger(expectedTimelineSequence) || run.timelineSequence !== expectedTimelineSequence) {
    fail('timelineSequence does not match complete timeline history counts');
  }
  const latestTimelineSequence = Math.max(0, ...timelineSequences);
  if (latestTimelineSequence !== run.timelineSequence) fail('latest timeline record does not match timelineSequence');
}

function validateRunPlans(run: MutableRun, rules: RunRules): void {
  const definition = rules.definition;
  if (run.status === 'inProgress') {
    if (rules.tacticalContent) {
      if (!isRecord(run.characterHands)) fail('Character Hands are missing from the saved Run');
      for (const actor of run.actorStates) {
        if (actor.participantKind !== 'student') continue;
        const hand = run.characterHands[actor.id];
        if (!isRecord(hand) || !Array.isArray(hand.actionIds) || !Array.isArray(hand.matchedPoolIds)
          || !Array.isArray(hand.candidates)) fail('Character Hand is malformed for ' + actor.id);
      }
      const expectedHands = resolveCharacterHands(run, rules);
      if (JSON.stringify(run.characterHands) !== JSON.stringify(expectedHands)) {
        fail('Character Hands do not match the saved Run context and active Scene batch');
      }
    }
    const progress = run.locationProgress[run.currentLocationId];
    const expected = progress.completed ? null : restoredPreparedBeat(run, rules);
    if (JSON.stringify(run.preparedBeat) !== JSON.stringify(expected)) fail('PreparedBeat does not match the saved Run state');
    if (run.interventionDraft !== null) {
      if (!run.preparedBeat) fail('InterventionDraft has no PreparedBeat');
      const activeScene = currentSceneDefinition(rules.definition, run);
      if (activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions !== true) {
        fail('Scene Intervention is saved without autoCharacterActions on the active Scene');
      }
      try {
        const eventDefinition = eventContentForCurrentScene(rules.definition, run);
        if (!eventDefinition) throw new OperationRuntimeError(['invalid Operation Run checkpoint: InterventionDraft has no active Scene']);
        const trustedContent = bindTacticalContentToCharacterHands(run, {
          ...rules.tacticalContent!,
          eventDefinition,
        });
        const preparationContent = {
          eventDefinition,
          actors: trustedContent.actorInitializations,
          actionDefinitions: trustedContent.actionDefinitions,
        };
        const base = prepareOperationBeat(preparationSnapshot(run, rules.definition), {
          ...preparationContent,
        });
        previewOperationIntervention({
          snapshot: preparationSnapshot(run, rules.definition),
          trustedContent: preparationContent,
          preparedBeat: base,
          currentDraft: null,
          draft: run.interventionDraft,
        });
      } catch (error) {
        if (error instanceof OperationRuntimeError) throw error;
        fail(error instanceof Error ? error.message : 'InterventionDraft is invalid');
      }
    }
    if (run.pendingSceneActionBatch !== null && run.pendingSceneActionBatch !== undefined) {
      try {
        const draft = run.pendingSceneActionBatch;
        if (!isRecord(draft) || !nonEmptyId(draft.draftId)) fail('staged SceneAction/Card draft identity is missing');
        const command = parseSceneActionBatchCommand(draft.command);
        const slot: RunSlot = { rules, run, result: null };
        const preview = sceneActionBatchPreview(slot, planSceneActionBatchForSlot(slot, command));
        if (JSON.stringify(preview) !== JSON.stringify(draft.preview)) fail('staged SceneAction/Card preview does not match the saved Run state');
      } catch (error) {
        if (error instanceof OperationRuntimeError) throw error;
        fail(error instanceof Error ? error.message : 'staged SceneAction/Card batch is invalid');
      }
    }
  } else if (run.preparedBeat !== null || run.interventionDraft !== null) {
    fail('terminal Run still contains an actionable plan');
  } else if (run.pendingSceneActionBatch) {
    fail('terminal Run still contains a staged SceneAction/Card batch');
  }
}

export function validateAcceptedStep(run:MutableRun,rules:RunRules):void {
  const fail = () => {throw new OperationRuntimeError(['invalid Operation Run checkpoint: accepted-step evidence']);};
  const last = run.lastAccepted;
  if (last === null) {
    if (run.rewardClaim !== null) return fail();
    return;
  }
  if (!isRecord(last) || Object.keys(last).length !== 6 || !isRecord(last.receipt)
    || last.runId !== run.runId || !nonEmptyId(last.operationId)
    || !Number.isSafeInteger(last.baseStep) || last.baseStep < 0 || last.afterStep !== last.baseStep + 1
    || last.afterStep !== run.planVersion || !denseList(last.input)) return fail();
  const input = last.input as OperationStepInput;
  if (input[0] === 'claim') {
    const claim = run.rewardClaim;
    if (!claim || input.length !== 1 || last.receipt.kind !== 'claim' || Object.keys(claim).length !== 7
      || claim.runId !== run.runId || claim.eventId !== run.eventId || claim.terminalKind !== run.status
      || claim.operationId !== last.operationId || claim.basePlanVersion !== last.baseStep || claim.resultingPlanVersion !== run.planVersion
      || (run.status !== 'success' && run.status !== 'partialSuccess')) return fail();
    const reward = rules.definition.rewards?.[run.status];
    if (!reward || !matchesRewardAward(reward,claim.award)) return fail();
    return;
  }
  if (run.rewardClaim !== null) return fail();
  if (input[0] === 'route') {
    const latest = run.routeHistory.at(-1);
    if (input.length !== 2 || !latest || !nonEmptyId(input[1]) || latest.routeId !== input[1]
      || last.receipt.kind !== 'route' || last.receipt.sequence !== latest.timelineSequence) return fail();
    return;
  }
  if (input[0] !== 'beat' && input[0] !== 'scene') return fail();
  const resolution = run.resolutions.at(-1);
  if (!resolution || resolution.operationId !== last.operationId || resolution.basePlanVersion !== last.baseStep
    || last.receipt.kind !== 'resolution' || last.receipt.sequence !== resolution.resolutionSequence
    || (input[0] === 'scene') !== (resolution.sceneBatch !== undefined)) return fail();
  if (input[0] === 'beat') {
    if (input.length !== 1) return fail();
    return;
  }
  if (input.length !== 6 || (input[1] !== null && !nonEmptyId(input[1]))
    || !denseList(input[2]) || !denseList(input[3]) || !denseList(input[4]) || typeof input[5] !== 'boolean') return fail();
  const choices = (list: readonly unknown[], key:string) => list.map(raw => {
    if (!denseList(raw) || raw.length !== 3 || !nonEmptyId(raw[0]) || (raw[1] !== null && !nonEmptyId(raw[1]))) return fail();
    return {[key]:raw[0],...(raw[1] === null ? {} : {actorId:raw[1]}),targetActorIds:raw[2]};
  });
  const command = parseSceneActionBatchCommand({
    runId:last.runId,planVersion:last.baseStep,selections:choices(input[2],'sceneActionId'),
    cards:choices(input[3],'cardInstanceId'),purchases:input[4].map(offerId=>({offerId})),...(input[5] ? {skip:true} : {}),
  });
  if (!equalStepInput(sceneInput(command,input[1]),input)) return fail();
  const scene = resolution.sceneBatch!;
  if (scene.selections.length !== input[2].length || scene.cards.length !== input[3].length
    || (scene.purchases ?? []).length !== input[4].length
    || input[2].some(([id],i)=>scene.selections[i]?.sceneActionId !== id)
    || input[3].some(([id],i)=>scene.cards[i]?.cardInstanceId !== id)) return fail();
}

function restoredPreparedBeat(run: MutableRun, rules: RunRules): PreparedBeat | null {
  if (!rules.tacticalContent) return null;
  const eventDefinition = eventContentForCurrentScene(rules.definition, run);
  if (!eventDefinition) return null;
  try {
    return prepareOperationBeat(preparationSnapshot(run, rules.definition), {
      eventDefinition,
      actors: bindTacticalContentToCharacterHands(run, rules.tacticalContent).actorInitializations,
      actionDefinitions: rules.tacticalContent.actionDefinitions,
    });
  } catch (error) {
    throw new OperationRuntimeError(['could not rebuild the saved PreparedBeat: '
      + (error instanceof Error ? error.message : 'unknown preparation error')]);
  }
}
