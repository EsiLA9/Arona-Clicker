import type {
  PreparedBeat,
  OperationPreparationSnapshot,
  OperationPreparationContent,
} from '../../contracts/operation/operation-beat';
import {
  type OperationStudentProfileSnapshot,
  type OperationEventDef,
  type OperationActionCandidateSnapshot,
  OPERATION_WAIT_ACTION_ID,
  OPERATION_NO_ELIGIBLE_ACTION_REASON_ID,
  type OperationCharacterHandSnapshot,
} from '../../contracts/operation/operation';
import type { OperationActionDef } from '../../contracts/operation/operation-action';
import { prepareOperationBeat } from './operation-plan-preparation';
import { resolveOperationCharacterHand } from './operation-card-candidate-resolver';
import type {
  OperationResolutionTrustedContent,
  OperationResolutionPlannerSnapshot,
} from '../../contracts/operation/operation-resolution';
import { OperationRuntimeError, type MutableRun, type RunRules } from './operation-run-model';
import { currentSceneDefinition, eventContentForCurrentScene, sceneActionBatchesUsed } from './operation-run-scene';

export function preparedBeatPlansMatch(left: PreparedBeat, right: PreparedBeat): boolean {
  return left.planVersion === right.planVersion
    && left.locationId === right.locationId
    && JSON.stringify(left.actorPlans) === JSON.stringify(right.actorPlans);
}

function profileOrderedCharacterHand(
  profile: OperationStudentProfileSnapshot,
  handActionIds: readonly string[],
): string[] {
  const hand = new Set(handActionIds);
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const actionId of [...profile.actionPriorityIds, ...profile.candidateActionIds, ...handActionIds]) {
    if (!hand.has(actionId) || seen.has(actionId)) continue;
    seen.add(actionId);
    ordered.push(actionId);
  }
  return ordered;
}

export function preparationSnapshot(run: MutableRun, definition?: OperationEventDef): OperationPreparationSnapshot {
  const activeScene = definition ? currentSceneDefinition(definition, run) : null;
  const autoActorIds = activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions === true
    ? run.actorStates.filter(actor => actor.participantKind === 'student' && actor.hp > 0).map(actor => actor.id)
    : undefined;
  return {
    eventId: run.eventId,
    planVersion: run.planVersion,
    currentLocationId: run.currentLocationId,
    actors: run.actorStates.map(actor => {
      if (!actor.participantKind) {
        throw new OperationRuntimeError(['tactical Run Actor lacks its admitted participant kind: ' + actor.id]);
      }
      return {
        actorId: actor.id,
        participantKind: actor.participantKind,
        hp: actor.hp,
        ...(actor.positionId !== undefined ? { positionId: actor.positionId } : {}),
        resources: actor.resources,
      };
    }),
    teams: run.teamStates.map(team => ({ id: team.id, resources: team.resources })),
    ...(autoActorIds ? { actorIds: autoActorIds } : {}),
    studentActionIdsByActorId: Object.fromEntries(run.actorStates
      .filter(actor => actor.participantKind === 'student')
      .map(actor => [actor.id, profileOrderedCharacterHand(actor.profile!, run.characterHands[actor.id]?.actionIds ?? [])])),
  };
}

function actionBlockReasonsForCandidate(
  run: MutableRun,
  rules: RunRules,
  actorId: string,
  action: OperationActionDef,
  eventDefinition: OperationEventDef,
): readonly string[] {
  const content = rules.tacticalContent;
  const initialization = content?.actorInitializations.find(actor => actor.actorId === actorId);
  if (!content || !initialization || initialization.participantKind !== 'student') return ['operation:hand:missing-student-profile'];
  const profile = initialization.profile;
  const missingCapabilityIds = action.requiredCapabilityIds.filter(id => !profile.capabilityIds.includes(id));
  const candidate: OperationActionCandidateSnapshot = {
    actionId: action.id,
    eligible: missingCapabilityIds.length === 0,
    requiredCapabilityIds: [...action.requiredCapabilityIds],
    missingCapabilityIds,
    reasonIds: [...new Set([...profile.reasonIds, ...action.reasonIds])],
  };
  const oneActionProfile: OperationStudentProfileSnapshot = {
    ...profile,
    candidateActionIds: [action.id],
    actionPriorityIds: [action.id],
    actionCandidates: [candidate],
    eligibleActionIds: candidate.eligible ? [action.id] : [],
    ...(candidate.eligible ? { fallback: undefined } : {
      fallback: { actionId: OPERATION_WAIT_ACTION_ID, reasonIds: [OPERATION_NO_ELIGIBLE_ACTION_REASON_ID] },
    }),
  };
  const actors = content.actorInitializations.map(actor => actor.actorId === actorId
    ? { ...actor, profile: oneActionProfile }
    : actor);
  const currentSnapshot = preparationSnapshot(run, rules.definition);
  const snapshot: OperationPreparationSnapshot = {
    ...currentSnapshot,
    ...(currentSnapshot.actorIds !== undefined ? { actorIds: [actorId] } : {}),
    studentActionIdsByActorId: {
      ...currentSnapshot.studentActionIdsByActorId,
      [actorId]: [action.id],
    },
  };
  try {
    const beat = prepareOperationBeat(snapshot, {
      eventDefinition,
      actors,
      actionDefinitions: content.actionDefinitions,
    });
    const plan = beat.actorPlans.find(row => row.actorId === actorId);
    return plan?.kind === 'wait' ? plan.reasonIds : [];
  } catch (error) {
    return [error instanceof Error ? error.message : 'operation:hand:action-is-not-preparable'];
  }
}

export function resolveCharacterHands(run: MutableRun, rules: RunRules): Record<string, OperationCharacterHandSnapshot> {
  const content = rules.tacticalContent;
  if (!content) return {};
  const pools = rules.operationCardPools ?? [];
  const strategies = new Map((rules.operationStrategyProfiles ?? []).map(profile => [profile.id, profile]));
  const activeScene = currentSceneDefinition(rules.definition, run);
  const sceneAuto = activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions === true;
  const eventDefinition = sceneAuto
    ? eventContentForCurrentScene(content.eventDefinition, run) ?? content.eventDefinition
    : content.eventDefinition;
  const progress = activeScene ? run.locationProgress[activeScene.location.id] : undefined;
  const resolved: Record<string, OperationCharacterHandSnapshot> = {};
  for (const actor of run.actorStates) {
    if (actor.participantKind !== 'student') continue;
    const profile = actor.profile;
    if (!profile) throw new OperationRuntimeError(['student Actor has no Operation Profile: ' + actor.id]);
    const strategy = profile.strategyProfileId ? strategies.get(profile.strategyProfileId) : undefined;
    if (profile.strategyProfileId && !strategy) throw new OperationRuntimeError(['Student Profile references an unavailable StrategyProfile: ' + profile.strategyProfileId]);
    try {
      resolved[actor.id] = resolveOperationCharacterHand({
        eventDefinition,
        locationId: run.currentLocationId,
        actorId: actor.id,
        profile,
        positionId: actor.positionId,
        weaponId: rules.actors.get(actor.id)?.weaponId,
        knownFactIds: run.eventState.knownFactIds,
        actionDefinitions: content.actionDefinitions,
        cardPools: pools,
        strategyProfile: strategy,
        seed: run.random.seed,
        beatIndex: run.beatIndex,
        ...(sceneAuto && activeScene && progress ? { sceneHandContext: {
          locationId: activeScene.location.id,
          sceneId: activeScene.scene.id,
          visitCount: progress.visitCount,
          sceneBatchCount: sceneActionBatchesUsed(run, activeScene.location, activeScene.scene),
        } } : {}),
        getActionBlockReasons: action => actionBlockReasonsForCandidate(run, rules, actor.id, action, eventDefinition),
      });
    } catch (error) {
      throw new OperationRuntimeError([error instanceof Error ? error.message : 'Character Hand resolution failed']);
    }
  }
  return resolved;
}

/** Gives the pure tactical planner a detached actor view whose candidates are exactly the committed Hands. */
export function bindTacticalContentToCharacterHands(
  run: MutableRun,
  content: OperationResolutionTrustedContent,
): OperationResolutionTrustedContent {
  const actionsById = new Map(content.actionDefinitions.map(action => [action.id, action]));
  const actorInitializations = content.actorInitializations.map(initialization => {
    if (initialization.participantKind !== 'student') return initialization;
    const hand = run.characterHands[initialization.actorId];
    if (!hand) throw new OperationRuntimeError(['Character Hand is missing for student Actor ' + initialization.actorId]);
    const handActionIds = profileOrderedCharacterHand(initialization.profile, hand.actionIds);
    const handActionSet = new Set(handActionIds);
    const actionCandidates = handActionIds.map(actionId => {
      const action = actionsById.get(actionId);
      if (!action) throw new OperationRuntimeError(['Character Hand references a missing Action: ' + actionId]);
      const missingCapabilityIds = action.requiredCapabilityIds.filter(id => !initialization.profile.capabilityIds.includes(id));
      return {
        actionId,
        eligible: missingCapabilityIds.length === 0,
        requiredCapabilityIds: [...action.requiredCapabilityIds],
        missingCapabilityIds,
        reasonIds: [...new Set([...initialization.profile.reasonIds, ...action.reasonIds])],
      };
    });
    const eligibleActionIds = actionCandidates.filter(candidate => candidate.eligible).map(candidate => candidate.actionId);
    const profile: OperationStudentProfileSnapshot = {
      ...initialization.profile,
      candidateActionIds: handActionIds,
      actionPriorityIds: initialization.profile.actionPriorityIds.filter(actionId => handActionSet.has(actionId)),
      actionCandidates,
      eligibleActionIds,
      ...(eligibleActionIds.length === 0 ? {
        fallback: { actionId: OPERATION_WAIT_ACTION_ID, reasonIds: [OPERATION_NO_ELIGIBLE_ACTION_REASON_ID] },
      } : { fallback: undefined }),
    };
    return { ...initialization, profile };
  });
  return { ...content, actorInitializations };
}

export function refreshPreparedBeat(run: MutableRun, rules: RunRules): void {
  if (run.status !== 'inProgress' || run.locationProgress[run.currentLocationId]?.completed) {
    run.preparedBeat = null;
    return;
  }
  const content = rules.tacticalContent;
  if (!content) {
    run.preparedBeat = null;
    return;
  }
  const eventDefinition = eventContentForCurrentScene(content.eventDefinition, run);
  if (!eventDefinition) {
    run.preparedBeat = null;
    return;
  }
  const preparationContent: OperationPreparationContent = {
    eventDefinition,
    actors: bindTacticalContentToCharacterHands(run, content).actorInitializations,
    actionDefinitions: content.actionDefinitions,
  };
  try {
    run.preparedBeat = prepareOperationBeat(preparationSnapshot(run, rules.definition), preparationContent);
  } catch (error) {
    throw new OperationRuntimeError([error instanceof Error ? error.message : 'could not prepare the current Beat']);
  }
}

export function resolutionPlannerSnapshot(run: MutableRun, definition: OperationEventDef): OperationResolutionPlannerSnapshot {
  const locationProgress = run.locationProgress[run.currentLocationId];
  const activeScene = currentSceneDefinition(definition, run);
  return {
    runId: run.runId,
    eventId: run.eventId,
    planVersion: run.planVersion,
    currentLocationId: run.currentLocationId,
    ...(activeScene ? { currentSceneId: activeScene.scene.id } : {}),
    ...(activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions === true
      ? { autoCharacterActions: true } : {}),
    actors: run.actorStates.map(actor => {
      if (!actor.participantKind) {
        throw new OperationRuntimeError(['tactical Run Actor lacks its admitted participant kind: ' + actor.id]);
      }
      return {
        actorId: actor.id,
        participantKind: actor.participantKind,
        hp: actor.hp,
        resources: actor.resources,
        ...(actor.positionId !== undefined ? { positionId: actor.positionId } : {}),
      };
    }),
    teams: run.teamStates.map(team => ({ id: team.id, resources: team.resources })),
    tracks: run.eventState.tracks,
    knownFactIds: run.eventState.knownFactIds,
    heldItemIds: run.eventState.heldItemIds,
    randomState: run.random,
    playerCost: run.playerRouteState.playerCost,
    sceneActionBatchesUsed: activeScene
      ? sceneActionBatchesUsed(run, activeScene.location, activeScene.scene)
      : locationProgress?.sceneActionBatchesUsed ?? 0,
    playerCardZones: {
      drawPile: [...run.playerRouteState.cards.drawPile],
      hand: [...run.playerRouteState.cards.hand],
      discard: [...run.playerRouteState.cards.discard],
    },
  };
}
