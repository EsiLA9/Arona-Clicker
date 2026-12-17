import type { AccountSettlement } from '../../contracts/economy/payment';
import type { PreparedOwnerWrite } from '../../contracts/runtime/command-outcome';
import { authorizePayment, paymentRow } from '../economy/payment-authorization';
import { decideStep, equalStepInput } from '../runtime/step-retry';
import type { StepDenial } from '../../contracts/runtime/step-retry';
import type {
  EventResult,
  EventRun,
  OperationCardZones,
  OperationActorDef,
  OperationActorInitialization,
  OperationBoundedValueDef,
  OperationEventDef,
  OperationPlayerSceneCardInstanceDef,
  OperationLocationEntryCostRecord,
  OperationLifecycleEvent,
  OperationMembershipChange,
  OperationInterventionCommand,
  OperationLocationResultKind,
  OperationSceneDef,
  OperationResultKind,
  OperationRunVersionCommand,
  OperationDraftCommand, OperationLastAccepted, OperationStepInput,
  OperationRouteCommand,
  OperationRunStartInput,
  OperationRunStatus,
  OperationActorState,
  OperationStateDelta,
  OperationRewardDef,
  OperationClaimReceipt,
  OperationStudentProfileSnapshot,
  OperationCharacterHandSnapshot,
  OperationTacticalRandomState,
  OperationTeamDef,
} from '../../contracts/operation/operation';
import { OPERATION_NO_ELIGIBLE_ACTION_REASON_ID, OPERATION_WAIT_ACTION_ID } from '../../contracts/operation/operation';
import type {
  OperationSceneActionBatchDraft,
  OperationSceneActionBatchCommand,
  OperationSceneActionBatchPreview,
  OperationScenePlan,
  OperationSceneCardSelection,
} from '../../contracts/operation/operation-scene-action';
import type { OperationRunSaveSnapshot } from '../../contracts/operation/operation-save';
import type {
  OperationInterventionPreview,
  OperationInterventionDraft,
  OperationPreparationContent,
  OperationPreparationSnapshot,
  OperationPreparedActorPlan,
  PreparedBeat,
} from '../../contracts/operation/operation-beat';
import type {
  OperationResolution,
  OperationResolutionBatch,
  OperationResolutionMembershipChange,
  OperationResolutionNumericChange,
  OperationResolutionPlannerSnapshot,
  OperationResolutionTrustedContent,
} from '../../contracts/operation/operation-resolution';
import type { OperationActionDef } from '../../contracts/operation/operation-action';
import type { OperationActionCandidateSnapshot } from '../../contracts/operation/operation';
import type { OperationStrategyProfileDef } from '../../../data-services/contracts/operation';
import type { OperationView } from '../../contracts/operation/operation-view';
import {
  isNonEmptyOperationId as nonEmptyId,
  isOperationRecord as isRecord,
  operationCardCounts as cardCounts,
  readOperationCardZones as readCardZones,
  sameOperationCardCounts as sameCounts,
  validateOperationActorInitializations,
  validateOperationEventDef,
} from './operation-definition-validation';
import { validateOperationActionActorReferences, validateOperationActionContent } from './operation-action-content-validation';
import { prepareOperationBeat } from './operation-plan-preparation';
import { resolveOperationCharacterHand } from './operation-card-candidate-resolver';
import { previewOperationIntervention, OperationInterventionPreviewError } from './operation-intervention-preview';
import { planOperationResolution, OperationResolutionPlannerError } from './operation-resolution-planner';
import { projectOperationView } from './operation-view-projector';
import {
  evaluateOperationEventOutcome,
  evaluateOperationLocationOutcome,
  getCurrentLocationDefinition,
  getNextOperationSceneId,
  getOperationSceneDefinitions,
  hasOperationHardFailure,
  isOperationPredicateSatisfied,
  isOperationSceneSequenceComplete,
} from './operation-progress-evaluator';
import { evaluateOperationRoutes } from './operation-route-evaluator';
import { OPERATION_TACTICAL_RNG_ALGORITHM } from '../../contracts/operation/operation';
import {
  createOperationPlayerSceneCardInstances,
  discardOperationPlayerSceneCards,
  drawOperationPlayerSceneCards,
  shuffleOperationPlayerSceneDeck,
} from './operation-player-scene-deck';

interface MutableActorState {
  id: string;
  type: string;
  displayName: string;
  avatarRef: string | null;
  hp: number;
  positionId?: string;
  maxHp: number;
  resources: Record<string, number>;
  participantKind?: OperationActorInitialization['participantKind'];
  characterId?: string;
  profile?: OperationStudentProfileSnapshot;
  factionId?: string;
  teamId?: string;
}

interface MutableLocationProgress {
  visitCount: number;
  completed: boolean;
  beatCount: number;
  sceneActionBatchesUsed?: number;
  completedSceneIds?: string[];
  sceneActionBatchesUsedByScene?: Record<string, number>;
  result: 'success' | 'partialSuccess' | 'failure' | null;
}

interface MutableRun {
  runId: string;
  eventId: string;
  status: OperationRunStatus;
  rewardClaim: OperationClaimReceipt | null;
  currentLocationId: string;
  eventState: {
    tracks: Record<string, number>;
    knownFactIds: string[];
    heldItemIds: string[];
  };
  actorStates: MutableActorState[];
  characterHands: Record<string, OperationCharacterHandSnapshot>;
  teamStates: { id: string; resources: Record<string, number> }[];
  playerRouteState: {
    playerCost: number;
    cards: { drawPile: string[]; hand: string[]; discard: string[] };
  };
  locationProgress: Record<string, MutableLocationProgress>;
  routeHistory: EventRun['routeHistory'][number][];
  locationEntryCostHistory?: OperationLocationEntryCostRecord[];
  pendingSceneActionBatch: OperationSceneActionBatchDraft | null;
  planVersion: number;
  lastAccepted: OperationLastAccepted | null;
  beatIndex: number;
  preparedBeat: PreparedBeat | null;
  interventionDraft: OperationInterventionDraft | null;
  resolutions: OperationResolution[];
  timelineSequence: number;
  resolutionSequence: number;
  random: OperationTacticalRandomState;
}

interface RunRules {
  readonly definition: OperationEventDef;
  readonly tracks: ReadonlyMap<string, OperationBoundedValueDef>;
  readonly facts: ReadonlySet<string>;
  readonly items: ReadonlySet<string>;
  readonly actors: ReadonlyMap<string, OperationActorDef>;
  readonly teams: ReadonlyMap<string, OperationTeamDef>;
  readonly deckCounts: ReadonlyMap<string, number>;
  readonly cardInstances: readonly OperationPlayerSceneCardInstanceDef[];
  readonly cardInstancesById: ReadonlyMap<string, OperationPlayerSceneCardInstanceDef>;
  readonly maxHandSize: number;
  readonly locationEntryDraw: number;
  readonly tacticalContent: OperationResolutionTrustedContent | null;
  readonly operationCardPools: OperationRunStartInput['operationCardPools'];
  readonly operationStrategyProfiles: OperationRunStartInput['operationStrategyProfiles'];
}

interface RunSlot {
  rules: RunRules;
  run: MutableRun;
  result: EventResult | null;
}

const preparedOperationRestore = Symbol('prepared Operation restore');
export type PreparedOperationRestore = Readonly<{
  runId: string;
  eventId: string;
  [preparedOperationRestore]: Readonly<{ recipient: object; slot: RunSlot }>;
}>;

function currentSceneDefinition(
  event: OperationEventDef,
  run: Pick<MutableRun, 'currentLocationId' | 'locationProgress'>,
): { readonly location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>; readonly scene: OperationSceneDef } | null {
  const location = getCurrentLocationDefinition(event, run.currentLocationId);
  const progress = run.locationProgress[run.currentLocationId];
  if (!location || !progress) return null;
  const sceneId = getNextOperationSceneId(location, progress);
  if (!sceneId) return null;
  const scene = getOperationSceneDefinitions(location).find(candidate => candidate.id === sceneId);
  return scene ? { location, scene } : null;
}

function sceneActionBatchesUsed(
  run: Pick<MutableRun, 'locationProgress'>,
  location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>,
  scene: OperationSceneDef,
): number {
  const progress = run.locationProgress[location.id];
  if (!progress) return 0;
  return location.scenes !== undefined
    ? progress.sceneActionBatchesUsedByScene?.[scene.id] ?? 0
    : progress.sceneActionBatchesUsed ?? 0;
}

function setSceneActionBatchesUsed(
  run: MutableRun,
  location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>,
  scene: OperationSceneDef,
  used: number,
): void {
  const progress = run.locationProgress[location.id];
  if (!progress) throw new OperationRuntimeError(['current Location progress is missing']);
  if (location.scenes !== undefined) {
    if (!progress.sceneActionBatchesUsedByScene) progress.sceneActionBatchesUsedByScene = {};
    progress.sceneActionBatchesUsedByScene[scene.id] = used;
  } else {
    progress.sceneActionBatchesUsed = used;
  }
}

function eventContentForCurrentScene(
  event: OperationEventDef,
  run: MutableRun,
): OperationEventDef | null {
  const resolved = currentSceneDefinition(event, run);
  if (!resolved) return null;
  if (resolved.location.scenes === undefined) return event;
  const scopedLocation = {
    ...resolved.location,
    enabledActionIds: resolved.scene.enabledActionIds ?? resolved.location.enabledActionIds,
    actionMode: resolved.scene.actionMode,
    sceneActions: resolved.scene.sceneActions,
    sceneActionBatches: resolved.scene.sceneActionBatches,
    sceneActionChoice: resolved.scene.sceneActionChoice,
    purchaseOffers: resolved.scene.purchaseOffers,
  };
  return {
    ...event,
    locations: event.locations.map(location => location.id === scopedLocation.id ? scopedLocation : location),
  };
}

function completeCurrentSceneAfterCommit(
  run: MutableRun,
  definition: OperationEventDef,
  sceneId: string,
): boolean {
  const location = getCurrentLocationDefinition(definition, run.currentLocationId);
  const progress = run.locationProgress[run.currentLocationId];
  const scene = location?.scenes?.find(candidate => candidate.id === sceneId);
  if (!location?.scenes || !progress || !scene?.completion) return false;
  if (!isOperationPredicateSatisfied(run.eventState, scene.completion)) return false;
  const completed = progress.completedSceneIds ?? (progress.completedSceneIds = []);
  if (completed.includes(scene.id)) return false;
  completed.push(scene.id);
  return true;
}

type OperationLifecycleListener = (event: OperationLifecycleEvent) => void;



function deepCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

function frozenCopy<T>(value: T): T {
  return deepFreeze(deepCopy(value));
}

function defineRules(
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

function hasLocationEntryCostRules(definition: OperationEventDef): boolean {
  return definition.locations.some(location => location.costGain !== undefined || location.maxCarryCost !== undefined);
}

function advanceTimelineSequence(run: MutableRun): number {
  if (!Number.isSafeInteger(run.timelineSequence) || run.timelineSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['timelineSequence cannot advance safely']);
  }
  run.timelineSequence += 1;
  return run.timelineSequence;
}

function applyLocationEntryCost(run: MutableRun, locationId: string, definition: OperationEventDef): void {
  const location = getCurrentLocationDefinition(definition, locationId);
  const gain = location?.costGain ?? 0;
  if (gain === 0 && !run.locationEntryCostHistory) return;
  const history = run.locationEntryCostHistory ?? (run.locationEntryCostHistory = []);
  const progress = run.locationProgress[locationId];
  if (!progress) throw new OperationRuntimeError(['Location progress is missing while applying entry Cost']);
  const before = run.playerRouteState.playerCost;
  const after = before + gain;
  if (!Number.isFinite(after) || after > Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['Location costGain exceeds the safe PlayerCost range']);
  }
  run.playerRouteState.playerCost = after;
  if (!Number.isSafeInteger(history.length + 1)) throw new OperationRuntimeError(['Location entry Cost history cannot advance safely']);
  history.push({
    timelineSequence: advanceTimelineSequence(run),
    visitSequence: history.length + 1,
    locationId,
    visitCount: progress.visitCount,
    costGain: gain,
    balanceBefore: before,
    balanceAfter: after,
  });
}

function createRun(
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

function advancePlanVersion(run: MutableRun): number {
  if (!Number.isSafeInteger(run.planVersion) || run.planVersion >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['planVersion cannot advance without overflowing a safe integer']);
  }
  return run.planVersion + 1;
}

function preparedBeatPlansMatch(left: PreparedBeat, right: PreparedBeat): boolean {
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

function preparationSnapshot(run: MutableRun, definition?: OperationEventDef): OperationPreparationSnapshot {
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

function resolveCharacterHands(run: MutableRun, rules: RunRules): Record<string, OperationCharacterHandSnapshot> {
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
function bindTacticalContentToCharacterHands(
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

function refreshPreparedBeat(run: MutableRun, rules: RunRules): void {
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

function hasLocationOutcomeRules(definition: NonNullable<ReturnType<typeof getCurrentLocationDefinition>> | undefined): boolean {
  return definition !== undefined && (
    (definition.objectives?.some(objective => objective.kind === 'primary') ?? false)
    || (definition.partialOutcomes?.length ?? 0) > 0
    || (definition.failureConditions?.length ?? 0) > 0
    || definition.maxBeats !== undefined
    || definition.actionMode !== undefined
    || (definition.scenes?.some(scene => scene.actionMode !== undefined || scene.autoCharacterActions === true) ?? false)
    || definition.sceneActionBatches !== undefined
  );
}

function hasLocationOutcomePredicates(definition: NonNullable<ReturnType<typeof getCurrentLocationDefinition>> | undefined): boolean {
  return definition !== undefined && (
    (definition.objectives?.some(objective => objective.kind === 'primary') ?? false)
    || (definition.partialOutcomes?.length ?? 0) > 0
    || (definition.failureConditions?.length ?? 0) > 0
  );
}

function isUnboundedCombatDefeatSatisfied(run: MutableRun, rules: RunRules): boolean {
  const location = getCurrentLocationDefinition(rules.definition, run.currentLocationId);
  if (location?.stage !== 'combat' || location.maxBeats !== undefined || hasLocationOutcomePredicates(location)) return false;

  const progress = run.locationProgress[location.id];
  const current = currentSceneDefinition(rules.definition, run);
  const completedSceneIds = progress?.completedSceneIds ?? [];
  const lastCompletedScene = [...getOperationSceneDefinitions(location)].reverse()
    .find(scene => completedSceneIds.includes(scene.id));
  const scene = current?.scene ?? lastCompletedScene;
  const enabledActionIds = new Set(scene?.enabledActionIds ?? location.enabledActionIds);
  const actorInitializations = rules.tacticalContent?.actorInitializations ?? [];
  const candidatesByOpponentId = new Map<string, readonly string[]>();
  for (const actor of actorInitializations) {
    if (actor.participantKind === 'opponent') candidatesByOpponentId.set(actor.actorId, actor.candidateActionIds);
  }
  const activeOpponents = run.actorStates.filter(actor => actor.participantKind === 'opponent'
    && (candidatesByOpponentId.get(actor.id) ?? []).some(actionId => enabledActionIds.has(actionId)));
  return activeOpponents.length > 0 && activeOpponents.every(actor => actor.hp <= 0);
}

function isCombatPartyDefeated(run: MutableRun, definition: OperationEventDef): boolean {
  if (getCurrentLocationDefinition(definition, run.currentLocationId)?.stage !== 'combat') return false;
  const students = run.actorStates.filter(actor => actor.participantKind === 'student');
  return students.length > 0 && students.every(actor => actor.hp <= 0);
}

function evaluateLocationProgress(run: MutableRun, rules: RunRules): boolean {
  const progress = run.locationProgress[run.currentLocationId];
  if (!progress || progress.completed) return false;
  let result = evaluateOperationLocationOutcome(
    getCurrentLocationDefinition(rules.definition, run.currentLocationId),
    run.eventState,
    progress.beatCount,
  );
  const location = getCurrentLocationDefinition(rules.definition, run.currentLocationId);
  if (location?.scenes !== undefined && result !== 'failure') {
    const activeScene = currentSceneDefinition(rules.definition, run)?.scene;
    if (activeScene?.actionMode !== undefined && activeScene.sceneActionBatches !== undefined
      && sceneActionBatchesUsed(run, location, activeScene) >= activeScene.sceneActionBatches) {
      // The Scene cannot accept another batch and did not complete, so fail this Location
      // before the ordered-Scene gate can leave the Run permanently in progress.
      result = 'failure';
    }
  }
  if (location && result !== 'failure' && !isOperationSceneSequenceComplete(location, progress)) return false;
  if (result === null && location?.sceneActionBatches !== undefined
    && (progress.sceneActionBatchesUsed ?? 0) >= location.sceneActionBatches) {
    const hasUnmetRequiredOutcome = (location.objectives ?? []).some(objective => objective.kind === 'primary')
      || (location.partialOutcomes?.length ?? 0) > 0;
    result = hasUnmetRequiredOutcome ? 'failure' : 'success';
  }
  if (result === null && isUnboundedCombatDefeatSatisfied(run, rules)) result = 'success';
  if (result === null) return false;
  progress.completed = true;
  progress.result = result;
  return true;
}

function freezeEventResult(run: MutableRun, kind: OperationResultKind): EventResult {
  return frozenCopy({ eventId: run.eventId, runId: run.runId, kind, finalRun: run }) as EventResult;
}

function finalizeRunAtBoundary(run: MutableRun, rules: RunRules): EventResult | null {
  if (run.status === 'inProgress') {
    if (!run.locationProgress[run.currentLocationId]?.completed
      || evaluateOperationRoutes(rules.definition,run).options.some(option=>option.available)) return null;
    run.status = evaluateOperationEventOutcome(rules.definition,run.eventState);
  }
  run.pendingSceneActionBatch = null;
  run.preparedBeat = null;
  run.interventionDraft = null;
  return freezeEventResult(run,run.status);
}

function inspectStep(run: MutableRun, command: OperationRunVersionCommand, input: OperationStepInput): OperationLastAccepted | undefined {
  const result = decideStep({runId:run.runId,currentStep:run.planVersion,open:run.status === 'inProgress',lastAccepted:run.lastAccepted},
    {runId:command.runId,baseStep:command.planVersion,input},equalStepInput);
  if (result.kind === 'deny') throw new OperationRuntimeError([result.reason + ': current PlanVersion ' + result.currentStep],result.reason);
  return result.kind === 'replay' ? result.accepted : undefined;
}

function replayResolution(run: MutableRun, accepted: OperationLastAccepted): OperationResolution {
  const receipt = accepted.receipt;
  const resolution = receipt.kind === 'resolution' ? run.resolutions.find(row=>row.resolutionSequence === receipt.sequence) : undefined;
  if (!resolution || resolution.operationId !== accepted.operationId) throw new OperationRuntimeError(['Committed step receipt is unavailable']);
  return frozenCopy({...resolution,replayed:true as const});
}

function sceneInput(command: OperationSceneActionBatchCommand, draftId:string|null = null): OperationStepInput {
  return ['scene',draftId,
    command.selections.map(row=>[row.sceneActionId,row.actorId ?? null,row.targetActorIds]),
    (command.cards ?? []).map(row=>[row.cardInstanceId,row.actorId ?? null,row.targetActorIds]),
    (command.purchases ?? []).map(row=>row.offerId), command.skip === true];
}

function resolutionPlannerSnapshot(run: MutableRun, definition: OperationEventDef): OperationResolutionPlannerSnapshot {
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

function parseVersionCommand(value: unknown): OperationRunVersionCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion')
    || !nonEmptyId(value.runId)
    || !Number.isSafeInteger(value.planVersion)
    || (value.planVersion as number) < 0) {
    throw new OperationRuntimeError(['command must contain only a valid runId and non-negative planVersion']);
  }
  return { runId: value.runId, planVersion: value.planVersion as number };
}

function assertCommandMatchesRun(command: OperationRunVersionCommand, run: MutableRun): void {
  if (command.runId !== run.runId || command.planVersion !== run.planVersion) {
    throw new OperationRuntimeError(['operation command is stale for this Run or planVersion']);
  }
}

function parseInterventionCommand(value: unknown): OperationInterventionCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion' && key !== 'draft')
    || !Object.prototype.hasOwnProperty.call(value, 'draft')) {
    throw new OperationRuntimeError(['intervention command must contain only runId, planVersion, and draft']);
  }
  const base = parseVersionCommand({ runId: value.runId, planVersion: value.planVersion });
  return { ...base, draft: value.draft as OperationInterventionCommand['draft'] };
}

function parseRouteCommand(value: unknown): OperationRouteCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion' && key !== 'routeId')
    || !nonEmptyId(value.routeId)) {
    throw new OperationRuntimeError(['route command must contain only runId, planVersion, and routeId']);
  }
  return { ...parseVersionCommand({ runId: value.runId, planVersion: value.planVersion }), routeId: value.routeId };
}

function denseList(value:unknown): value is unknown[] {
  if (!Array.isArray(value) || value.length > 128 || Object.keys(value).length !== value.length) return false;
  for (let i=0; i<value.length; i++) if (!Object.prototype.hasOwnProperty.call(value,i)) return false;
  return true;
}

function parseSceneActionBatchCommand(value: unknown): OperationSceneActionBatchCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion' && key !== 'selections' && key !== 'cards' && key !== 'purchases' && key !== 'skip')
    || !denseList(value.selections)
    || (value.cards !== undefined && !denseList(value.cards))
    || (value.purchases !== undefined && !denseList(value.purchases))
    || (value.skip !== undefined && value.skip !== true)) {
    throw new OperationRuntimeError(['SceneAction command must contain only runId, planVersion, selections, cards, purchases, and skip']);
  }
  const base = parseVersionCommand({ runId: value.runId, planVersion: value.planVersion });
  const selections = value.selections.map((row, index) => {
    if (!isRecord(row)
      || Object.keys(row).some(key => key !== 'sceneActionId' && key !== 'actorId' && key !== 'targetActorIds')
      || !nonEmptyId(row.sceneActionId) || (row.actorId !== undefined && !nonEmptyId(row.actorId))
      || !denseList(row.targetActorIds) || !row.targetActorIds.every(nonEmptyId) || new Set(row.targetActorIds).size !== row.targetActorIds.length
      || row.cardInstanceIds !== undefined) {
      throw new OperationRuntimeError(['SceneAction selection ' + index + ' is malformed']);
    }
    return {
      sceneActionId: row.sceneActionId,
      ...(row.actorId !== undefined ? { actorId: row.actorId } : {}),
      targetActorIds: [...row.targetActorIds] as string[],
    };
  });
  const cards = (value.cards as unknown[] | undefined)?.map((row, index) => {
    if (!isRecord(row)
      || Object.keys(row).some(key => key !== 'cardInstanceId' && key !== 'actorId' && key !== 'targetActorIds')
      || !nonEmptyId(row.cardInstanceId) || (row.actorId !== undefined && !nonEmptyId(row.actorId))
      || !denseList(row.targetActorIds) || !row.targetActorIds.every(nonEmptyId) || new Set(row.targetActorIds).size !== row.targetActorIds.length) {
      throw new OperationRuntimeError(['SceneCard selection ' + index + ' is malformed']);
    }
    return {
      cardInstanceId: row.cardInstanceId,
      ...(row.actorId !== undefined ? { actorId: row.actorId } : {}),
      targetActorIds: [...row.targetActorIds] as string[],
    } satisfies OperationSceneCardSelection;
  });
  const purchases = (value.purchases as unknown[] | undefined)?.map((row, index) => {
    if (!isRecord(row) || Object.keys(row).some(key => key !== 'offerId') || !nonEmptyId(row.offerId)) {
      throw new OperationRuntimeError(['Purchase selection ' + index + ' is malformed']);
    }
    return { offerId: row.offerId } satisfies NonNullable<OperationSceneActionBatchCommand['purchases']>[number];
  });
  if (value.skip === true && (selections.length > 0 || (cards?.length ?? 0) > 0 || (purchases?.length ?? 0) > 0)) {
    throw new OperationRuntimeError(['explicit SceneAction skip cannot include selectable offers']);
  }
  return {
    ...base,
    selections,
    ...(cards !== undefined ? { cards } : {}),
    ...(purchases !== undefined ? { purchases } : {}),
    ...(value.skip === true ? { skip: true as const } : {}),
  };
}

function planSceneActionBatchForSlot(slot: RunSlot, command: OperationSceneActionBatchCommand): OperationResolutionBatch {
  if (slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
  assertCommandMatchesRun(command, slot.run);
  if (slot.run.locationProgress[slot.run.currentLocationId]?.completed) {
    throw new OperationRuntimeError(['current Location is already complete']);
  }
  const trustedContent = slot.rules.tacticalContent;
  if (!trustedContent) throw new OperationRuntimeError(['this EventRun has no admitted Action definitions']);
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if (!activeScene) throw new OperationRuntimeError(['current Location has no active Scene']);
  const eventDefinition = eventContentForCurrentScene(trustedContent.eventDefinition, slot.run);
  if (!eventDefinition) throw new OperationRuntimeError(['current Location has no active Scene']);
  try {
    const sceneAuto = activeScene.location.stage === 'scene' && activeScene.scene.autoCharacterActions === true;
    const boundContent = sceneAuto
      ? bindTacticalContentToCharacterHands(slot.run, { ...trustedContent, eventDefinition })
      : { ...trustedContent, eventDefinition };
    const planned = planOperationResolution({
      snapshot: resolutionPlannerSnapshot(slot.run, slot.rules.definition),
      trustedContent: boundContent,
      preparedBeat: slot.run.preparedBeat!,
      interventionDraft: slot.run.interventionDraft,
      sceneBatch: { selections: command.selections, cards: command.cards, purchases: command.purchases, skip: command.skip },
    });
    const batch: OperationResolutionBatch = { ...planned, sceneId: activeScene.scene.id };
    if (batch.runId !== slot.run.runId || batch.eventId !== slot.run.eventId
      || batch.basePlanVersion !== slot.run.planVersion || batch.locationId !== slot.run.currentLocationId
      || batch.randomCursorBefore !== slot.run.random.tacticalCursor
      || batch.randomCursorAfter !== batch.nextRandomState.tacticalCursor
      || batch.randomCursorAfter !== batch.randomCursorBefore
      || batch.nextRandomState.seed !== slot.run.random.seed
      || batch.nextRandomState.algorithm !== slot.run.random.algorithm) {
      throw new OperationRuntimeError(['SceneAction Resolution does not match its commit-start Run snapshot']);
    }
    return batch;
  } catch (error) {
    const diagnostics = error instanceof OperationResolutionPlannerError
      ? [error.message]
      : [error instanceof Error ? error.message : 'SceneAction planning failed'];
    throw new OperationRuntimeError(diagnostics);
  }
}

function sceneActionBatchPreview(slot: RunSlot, batch: OperationResolutionBatch): OperationSceneActionBatchPreview {
  const scene = batch.sceneBatch;
  if (!scene) throw new OperationRuntimeError(['SceneAction planner did not produce scene batch details']);
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if ((!activeScene?.scene.actionMode && activeScene?.scene.autoCharacterActions !== true)
    || batch.sceneId !== activeScene?.scene.id) {
    throw new OperationRuntimeError(['current Scene does not declare SceneAction batch controls']);
  }
  const plan: OperationScenePlan = {
    runId: batch.runId,
    eventId: batch.eventId,
    planVersion: batch.basePlanVersion,
    locationId: batch.locationId,
    sceneId: activeScene.scene.id,
    selections: scene.selections,
    cards: scene.cards.map(card => ({
      cardInstanceId: card.cardInstanceId,
      ...(card.actorId ? { actorId: card.actorId } : {}),
      targetActorIds: card.targetActorIds,
    })),
    ...(scene.purchases?.length ? { purchases: scene.purchases.map(purchase => ({ offerId: purchase.offerId })) } : {}),
    ...(scene.skip ? { skip: true } : {}),
  };
  return frozenCopy({
    runId: batch.runId,
    eventId: batch.eventId,
    basePlanVersion: batch.basePlanVersion,
    locationId: batch.locationId,
    sceneId: activeScene.scene.id,
    plan,
    ...(activeScene.scene.actionMode ? { actionMode: activeScene.scene.actionMode } : {}),
    selections: scene.selections,
    cards: scene.cards,
    ...(scene.purchases?.length ? { purchases: scene.purchases } : {}),
    ...(scene.skip ? { skip: true } : {}),
    actionCosts: scene.actionCosts.map(payment => ({
      actorId: payment.actorId,
      actionId: payment.actionId,
      scope: payment.cost.scope,
      scopeId: payment.scopeId,
      resourceId: payment.cost.resourceId,
      amount: payment.cost.amount,
    })),
    cost: {
      balanceBefore: scene.playerCostBefore,
      totalCost: scene.playerCostPaid,
      balanceAfter: scene.playerCostAfter,
    },
    sceneActionBatchesUsed: scene.sceneActionBatchesUsed,
    sceneActionBatchesLimit: activeScene.scene.sceneActionBatches ?? null,
    ...(scene.autoCharacterActions ? { actorPlans: batch.actorPlans, intervention: batch.intervention } : {}),
  });
}

function toResolution(batch: OperationResolutionBatch, sequence: number): Omit<OperationResolution, 'timelineSequence'|'operationId'> {
  const { nextRandomState: _nextRandomState, ...persisted } = batch;
  return frozenCopy({ ...persisted, resolutionSequence: sequence });
}

function resolutionTargetKey(change: OperationResolutionNumericChange): string {
  return JSON.stringify(change.target);
}

function applyResolutionChanges(
  run: MutableRun,
  changes: readonly OperationResolutionNumericChange[],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution numericChanges must be an array']);
  const seen = new Set<string>();
  for (const candidate of changes) {
    if (!isRecord(candidate) || !isRecord(candidate.target)
      || !Number.isFinite(candidate.before) || !Number.isFinite(candidate.after)
      || !Number.isFinite(candidate.delta) || !Number.isFinite(candidate.requestedDelta)) {
      throw new OperationRuntimeError(['Resolution contains a malformed numeric change']);
    }
    const change = candidate as unknown as OperationResolutionNumericChange;
    const target = change.target;
    const key = resolutionTargetKey(change);
    if (seen.has(key)) throw new OperationRuntimeError(['Resolution repeats a numeric target: ' + key]);
    seen.add(key);
    let current: number | undefined;
    let bounds: OperationBoundedValueDef | undefined;
    switch (target.kind) {
      case 'actorHp': {
        const actor = rules.actors.get(target.actorId);
        const state = run.actorStates.find(item => item.id === target.actorId);
        current = state?.hp;
        bounds = actor?.hp;
        if (!state || !actor) throw new OperationRuntimeError(['Resolution references an undeclared Actor: ' + target.actorId]);
        break;
      }
      case 'actorResource': {
        const actor = rules.actors.get(target.actorId);
        const state = run.actorStates.find(item => item.id === target.actorId);
        current = state?.resources[target.resourceId];
        bounds = actor?.resources?.[target.resourceId];
        if (!state || !actor || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Actor resource']);
        break;
      }
      case 'teamResource': {
        const team = rules.teams.get(target.teamId);
        const state = run.teamStates.find(item => item.id === target.teamId);
        current = state?.resources[target.resourceId];
        bounds = team?.resources?.[target.resourceId];
        if (!state || !team || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Team resource']);
        break;
      }
      case 'track': {
        current = run.eventState.tracks[target.trackId];
        bounds = rules.tracks.get(target.trackId);
        if (current === undefined || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Event Track']);
        break;
      }
      default:
        throw new OperationRuntimeError(['Resolution contains an unsupported numeric target']);
    }
    if (current === undefined || current !== change.before || !bounds || !isInBounds(change.after, bounds)) {
      throw new OperationRuntimeError(['Resolution numeric change no longer matches its commit-start value or bounds']);
    }
    switch (target.kind) {
      case 'actorHp':
        run.actorStates.find(item => item.id === target.actorId)!.hp = change.after;
        break;
      case 'actorResource':
        run.actorStates.find(item => item.id === target.actorId)!.resources[target.resourceId] = change.after;
        break;
      case 'teamResource':
        run.teamStates.find(item => item.id === target.teamId)!.resources[target.resourceId] = change.after;
        break;
      case 'track':
        run.eventState.tracks[target.trackId] = change.after;
        break;
    }
  }
}

function applyResolutionMembershipChanges(
  run: MutableRun,
  changes: readonly OperationResolutionMembershipChange[],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution membershipChanges must be an array']);
  const seen = new Set<string>();
  const facts = new Set(run.eventState.knownFactIds);
  const items = new Set(run.eventState.heldItemIds);
  for (const candidate of changes) {
    if (!isRecord(candidate) || !isRecord(candidate.target)
      || !nonEmptyId(candidate.target.id) || typeof candidate.before !== 'boolean' || typeof candidate.after !== 'boolean') {
      throw new OperationRuntimeError(['Resolution contains a malformed membership change']);
    }
    const change = candidate as unknown as OperationResolutionMembershipChange;
    const { kind, id } = change.target;
    const key = kind + ':' + id;
    if (seen.has(key)) throw new OperationRuntimeError(['Resolution repeats a membership target: ' + key]);
    seen.add(key);
    const collection = kind === 'knownFact' ? facts : kind === 'heldItem' ? items : null;
    const declarations = kind === 'knownFact' ? rules.facts : kind === 'heldItem' ? rules.items : null;
    if (!collection || !declarations?.has(id)) {
      throw new OperationRuntimeError(['Resolution references an undeclared membership target: ' + key]);
    }
    if (collection.has(id) !== change.before) {
      throw new OperationRuntimeError(['Resolution membership change no longer matches its commit-start value: ' + key]);
    }
    if (change.after) collection.add(id);
    else collection.delete(id);
  }
  run.eventState.knownFactIds = [...facts];
  run.eventState.heldItemIds = [...items];
}

function applyResolutionPositionChanges(
  run: MutableRun,
  changes: OperationResolutionBatch['positionChanges'],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution positionChanges must be an array']);
  const pending: { state: MutableActorState; after: string }[] = [];
  const seen = new Set<string>();
  for (const candidate of changes) {
    if (!isRecord(candidate) || !nonEmptyId(candidate.actorId) || !nonEmptyId(candidate.after)
      || (candidate.before !== null && !nonEmptyId(candidate.before))) {
      throw new OperationRuntimeError(['Resolution contains a malformed position change']);
    }
    if (seen.has(candidate.actorId)) throw new OperationRuntimeError(['Resolution repeats a position target: ' + candidate.actorId]);
    seen.add(candidate.actorId);
    const state = run.actorStates.find(actor => actor.id === candidate.actorId);
    if (!state || !rules.actors.has(candidate.actorId)) {
      throw new OperationRuntimeError(['Resolution position change references an undeclared Actor: ' + candidate.actorId]);
    }
    if ((state.positionId ?? null) !== candidate.before) {
      throw new OperationRuntimeError(['Resolution position change no longer matches its commit-start value']);
    }
    if (!Array.isArray(candidate.sources) || candidate.sources.length === 0) {
      throw new OperationRuntimeError(['Resolution position change has no authored source']);
    }
    pending.push({ state, after: candidate.after });
  }
  for (const change of pending) change.state.positionId = change.after;
}

function validateMembershipChanges(
  changes: unknown,
  declarations: ReadonlySet<string>,
  path: string,
  issues: string[],
): OperationMembershipChange[] {
  if (changes === undefined) return [];
  if (!Array.isArray(changes)) {
    issues.push(path + ' must be an array');
    return [];
  }
  const parsed: OperationMembershipChange[] = [];
  const seen = new Set<string>();
  changes.forEach((change, index) => {
    if (!isRecord(change) || !nonEmptyId(change.id)) {
      issues.push(path + '[' + index + '].id must be a non-empty ID');
      return;
    }
    if (seen.has(change.id)) issues.push(path + ' contains duplicate ID: ' + change.id);
    seen.add(change.id);
    if (!declarations.has(change.id)) issues.push(path + ' contains undeclared ID: ' + change.id);
    if (typeof change.present !== 'boolean') issues.push(path + '[' + index + '].present must be boolean');
    else parsed.push({ id: change.id, present: change.present });
  });
  return parsed;
}

function isInBounds(value: unknown, bounds: OperationBoundedValueDef): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= bounds.min && value <= bounds.max;
}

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

function validateRestoredRun(run: MutableRun, rules: RunRules): void {
  const definition = rules.definition;
  const fail = (message: string): never => { throw new OperationRuntimeError(['invalid Operation Run checkpoint: ' + message]); };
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

function validateAcceptedStep(run:MutableRun,rules:RunRules):void {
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

export class OperationRuntimeError extends Error {
  constructor(readonly diagnostics: readonly string[], readonly reason?: StepDenial|'DraftChanged') {
    super(diagnostics.join('; '));
    this.name = 'OperationRuntimeError';
  }
}

type OperationRewardPreparation =
  | Readonly<{kind:'denied'; reason:string; prior?:OperationClaimReceipt}>
  | Readonly<{kind:'replay'; receipt:OperationClaimReceipt}>
  | Readonly<{kind:'grant'; reward:OperationRewardDef; stage(award:AccountSettlement,operationId:string):
      {receipt:OperationClaimReceipt; write:PreparedOwnerWrite}}>;

function terminalReward(slot:RunSlot):OperationRewardDef|undefined {
  const kind = slot.result?.kind;
  return kind === 'success' || kind === 'partialSuccess' ? slot.rules.definition.rewards?.[kind] : undefined;
}

function sameAwardEvidence(expected:unknown,actual:unknown):boolean {
  if (Object.is(expected,actual)) return true;
  if (!isRecord(expected) || !isRecord(actual)) return false;
  const keys = Object.keys(expected);
  return Object.keys(actual).length === keys.length
    && keys.every(key=>Object.prototype.hasOwnProperty.call(actual,key) && sameAwardEvidence(expected[key],actual[key]));
}

function matchesRewardAward(reward:OperationRewardDef,value:AccountSettlement):boolean {
  try {
    // Historical reward evidence retains its original wallet. Live dispatch resolves the
    // effective account through the resource definition before creating this grant.
    if (value.account.kind !== 'resource' || value.account.id !== reward.resourceId) return false;
    const account = value.account;
    const row = paymentRow({lineId:'operation.reward',account,quantity:1,origin:'reward',flow:'grant'},reward.amount);
    const expected = authorizePayment([row],()=>({rawBefore:value.rawBefore}));
    return expected.payable && sameAwardEvidence(expected.accounts[0],value);
  } catch { return false; }
}

/** Owns one isolated EventRun and emits only local Run / Location lifecycle events. */
export class OperationRuntimeService {
  private slot: RunSlot | null = null;
  private disposed = false;
  private notifying = false;
  private restoreRecipient: object = {};
  private readonly listeners = new Set<OperationLifecycleListener>();

  constructor(private readonly onProgressWrite?:()=>void) {}

  subscribe(listener: OperationLifecycleListener): () => void {
    this.assertUsable();
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(input: OperationEventDef | OperationRunStartInput): EventRun {
    this.assertCanMutate();
    const hasActorInitializations = isRecord(input) && 'eventDefinition' in input;
    const runStartInput = hasActorInitializations ? input as unknown as OperationRunStartInput : undefined;
    const definition = runStartInput?.eventDefinition ?? input as OperationEventDef;
    const diagnostics = validateOperationEventDef(definition);
    if (diagnostics.length > 0) throw new OperationRuntimeError(diagnostics);
    const actorInitializations = runStartInput?.actors;
    let normalizedTacticalContent: Omit<OperationResolutionTrustedContent, 'eventDefinition'> | undefined;
    if (hasActorInitializations) {
      const actorIssues = validateOperationActorInitializations(
        definition,
        actorInitializations,
        runStartInput?.actionDefinitions,
        runStartInput?.studentSkillRules,
      );
      if (actorIssues.length > 0) throw new OperationRuntimeError(actorIssues);
      const profileReferences = actorInitializations!.flatMap(actor => actor.participantKind === 'student' ? [actor.profile] : []);
      const content = validateOperationActionContent(
        definition,
        runStartInput?.actionDefinitions,
        runStartInput?.studentSkillRules,
        profileReferences,
      );
      if (content.issues.length > 0) throw new OperationRuntimeError(content.issues);
      const referenceIssues = validateOperationActionActorReferences(
        definition,
        content.actionDefinitions,
        content.studentSkillRules,
        actorInitializations!,
      );
      if (referenceIssues.length > 0) throw new OperationRuntimeError(referenceIssues);
      normalizedTacticalContent = {
        actorInitializations: actorInitializations!,
        actionDefinitions: content.actionDefinitions,
        studentSkillRules: content.studentSkillRules,
      };
    }
    this.assertUsable();
    if (this.slot?.run.status === 'inProgress') {
      throw new OperationRuntimeError(['an EventRun is already in progress']);
    }
    if (this.slot?.result && terminalReward(this.slot) && !this.slot.run.rewardClaim) {
      throw new OperationRuntimeError(['the current Operation reward is still pending']);
    }

    let rules: RunRules;
    try {
      rules = defineRules(
        definition,
        normalizedTacticalContent,
        runStartInput?.operationCardPools,
        runStartInput?.operationStrategyProfiles,
      );
    } catch {
      throw new OperationRuntimeError(['event definition and trusted tactical rules must contain only cloneable data']);
    }
    this.restoreRecipient = {};
    const runId = 'operation-run-' + globalThis.crypto.randomUUID();
    const actorInitializationsById = rules.tacticalContent
      ? new Map(rules.tacticalContent.actorInitializations.map(actor => [actor.actorId, actor]))
      : undefined;
    const run = createRun(runId, rules, actorInitializationsById);
    applyLocationEntryCost(run, run.currentLocationId, rules.definition);
    if (rules.tacticalContent) run.characterHands = resolveCharacterHands(run, rules);
    const initialHardFailure = hasOperationHardFailure(rules.definition, run.eventState)
      || isCombatPartyDefeated(run, rules.definition);
    const initialLocationProgress = run.locationProgress[run.currentLocationId];
    let initialLocationCompleted = false;
    if (initialHardFailure) {
      initialLocationProgress.completed = true;
      initialLocationProgress.result = 'failure';
      run.status = 'failure';
    } else {
      initialLocationCompleted = evaluateLocationProgress(run, rules);
    }
    if (rules.tacticalContent) refreshPreparedBeat(run, rules);
    const result = finalizeRunAtBoundary(run,rules);
    this.slot = { rules, run, result };
    this.onProgressWrite?.();
    this.publish({ type: 'runStarted', runId, eventId: run.eventId });
    this.publish({ type: 'locationEntered', runId, eventId: run.eventId, locationId: run.currentLocationId });
    if (initialLocationCompleted || initialHardFailure) {
      this.publish({ type: 'locationCompleted', runId, eventId: run.eventId, locationId: run.currentLocationId });
    }
    if (result) this.publish({ type: 'runFinished', runId, eventId: run.eventId, kind: result.kind });
    return this.getSnapshot()!;
  }

  getSnapshot(): EventRun | null {
    return this.slot ? frozenCopy(this.slot.run) : null;
  }

  prepareOutcomeReward(input: OperationRunVersionCommand): OperationRewardPreparation {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    const slot = this.slot;
    if (!slot || slot.run.runId !== command.runId) return {kind:'denied',reason:'WrongRun'};
    if (!slot.result || slot.run.status === 'inProgress') return {kind:'denied',reason:'NotTerminal'};
    const run = slot.run;
    const decision = decideStep({runId:run.runId,currentStep:run.planVersion,lastAccepted:run.lastAccepted,open:true},
      {runId:command.runId,baseStep:command.planVersion,input:['claim'] as OperationStepInput},equalStepInput);
    if (decision.kind === 'deny') return {kind:'denied',reason:decision.reason};
    if (decision.kind === 'replay' && run.rewardClaim) return {kind:'replay',receipt:run.rewardClaim};
    if (run.rewardClaim) return {kind:'denied',reason:'AlreadyClaimed',prior:run.rewardClaim};
    const reward = terminalReward(slot);
    const terminalKind = slot.result.kind;
    if (!reward || terminalKind === 'failure') return {kind:'denied',reason:'NoReward'};
    return {kind:'grant',reward,stage:(award,operationId)=>{
      if (!matchesRewardAward(reward,award)) throw new OperationRuntimeError(['Operation award differs from accepted resource grant']);
      const next = deepCopy(run);
      next.planVersion = advancePlanVersion(run);
      const receipt:OperationClaimReceipt = frozenCopy({
        runId:run.runId,eventId:run.eventId,terminalKind,basePlanVersion:run.planVersion,resultingPlanVersion:next.planVersion,operationId,award,
      });
      next.rewardClaim = receipt;
      next.lastAccepted = {
        runId:run.runId,baseStep:run.planVersion,afterStep:next.planVersion,input:['claim'],operationId,receipt:{kind:'claim'},
      };
      const replacement = {rules:slot.rules,run:next,result:freezeEventResult(next,terminalKind)};
      return {receipt,write:{
        preflight:()=>this.slot === slot && slot.run === run && !this.notifying && !this.disposed,
        install:()=>{this.slot = replacement;},
      }};
    }};
  }

  getView(expectedRunId?: string): OperationView | null {
    this.assertUsable();
    const slot = this.slot;
    if (!slot || (expectedRunId !== undefined && expectedRunId !== slot.run.runId) || !slot.rules.tacticalContent) return null;
    // Project against the same per-Run Character Hands used to build the saved PreparedBeat.
    return projectOperationView(slot.run, {
      eventDefinition: slot.rules.tacticalContent.eventDefinition,
      actors: bindTacticalContentToCharacterHands(slot.run, slot.rules.tacticalContent).actorInitializations,
      actionDefinitions: slot.rules.tacticalContent.actionDefinitions,
      playerSceneCardInstances: slot.rules.cardInstances,
    });
  }

  getResult(): EventResult | null {
    return this.slot?.result ?? null;
  }

  createSaveSnapshot(): OperationRunSaveSnapshot | null {
    const slot = this.slot;
    const resumeVersion = slot?.rules.definition.resumeVersion;
    if (!slot?.rules.tacticalContent || !Number.isSafeInteger(resumeVersion) || resumeVersion! < 1) return null;
    return frozenCopy({
      format:'operation-run-v2' as const,
      eventId: slot.run.eventId,
      resumeVersion: resumeVersion!,
      run: slot.run,
    });
  }

  /** Validates on detached content and state; no slot or runtime sequence changes. */
  prepareRestoreSnapshot(snapshot: unknown, input: OperationRunStartInput): PreparedOperationRestore {
    this.assertUsable();
    if (!isRecord(snapshot) || snapshot.format !== 'operation-run-v2' || !nonEmptyId(snapshot.eventId)
      || Object.keys(snapshot).some(key => !['format','eventId','resumeVersion','run'].includes(key))
      || !Number.isSafeInteger(snapshot.resumeVersion) || (snapshot.resumeVersion as number) < 1
      || !isRecord(snapshot.run) || snapshot.run.eventId !== snapshot.eventId
      || snapshot.run.runId === undefined) {
      throw new OperationRuntimeError(['Operation Run checkpoint header is malformed']);
    }
    const diagnostics = validateOperationEventDef(input.eventDefinition);
    if (diagnostics.length > 0) throw new OperationRuntimeError(diagnostics);
    if (snapshot.eventId !== input.eventDefinition.id) {
      throw new OperationRuntimeError(['Operation Run checkpoint eventId does not match resolved Event content']);
    }
    if (snapshot.resumeVersion !== input.eventDefinition.resumeVersion) {
      throw new OperationRuntimeError(['Operation Event resumeVersion mismatch: saved '
        + String(snapshot.resumeVersion) + ', current ' + String(input.eventDefinition.resumeVersion)]);
    }
    if (!Array.isArray(input.actors) || !Array.isArray(input.actionDefinitions) || !Array.isArray(input.studentSkillRules)) {
      throw new OperationRuntimeError(['resolved Operation restore content is malformed']);
    }
    const actorIssues = validateOperationActorInitializations(
      input.eventDefinition,
      input.actors,
      input.actionDefinitions,
      input.studentSkillRules,
    );
    if (actorIssues.length > 0) throw new OperationRuntimeError(actorIssues);
    const profileReferences = input.actors.flatMap(actor => actor.participantKind === 'student' ? [actor.profile] : []);
    const content = validateOperationActionContent(
      input.eventDefinition,
      input.actionDefinitions,
      input.studentSkillRules,
      profileReferences,
      input.actors
        .filter((actor): actor is Extract<OperationActorInitialization, { participantKind: 'opponent' | 'environment' }> => actor.participantKind !== 'student')
        .map(actor => ({ actorId: actor.actorId, participantKind: actor.participantKind, candidateActionIds: actor.candidateActionIds })),
    );
    if (content.issues.length > 0) throw new OperationRuntimeError(content.issues);
    const referenceIssues = validateOperationActionActorReferences(
      input.eventDefinition,
      content.actionDefinitions,
      content.studentSkillRules,
      input.actors,
    );
    if (referenceIssues.length > 0) throw new OperationRuntimeError(referenceIssues);

    let rules: RunRules;
    try {
      rules = defineRules(input.eventDefinition, {
        actorInitializations: input.actors,
        actionDefinitions: content.actionDefinitions,
        studentSkillRules: content.studentSkillRules,
      }, input.operationCardPools, input.operationStrategyProfiles);
    } catch {
      throw new OperationRuntimeError(['resolved Operation restore content must contain only cloneable data']);
    }

    const run = deepCopy(snapshot.run) as unknown as MutableRun;
    validateRestoredRun(run, rules);
    validateAcceptedStep(run,rules);
    const result = run.status === 'inProgress' ? null : freezeEventResult(run, run.status);

    return Object.freeze({
      runId: run.runId, eventId: run.eventId,
      [preparedOperationRestore]: Object.freeze({ recipient: this.restoreRecipient, slot: { rules, run, result } }),
    });
  }

  installPreparedRestore(plan: PreparedOperationRestore): EventRun {
    this.assertCanMutate();
    const prepared = plan?.[preparedOperationRestore];
    if (this.slot || prepared?.recipient !== this.restoreRecipient) {
      throw new OperationRuntimeError(['Operation restore plan no longer belongs to the empty owner']);
    }
    this.restoreRecipient = {};
    this.slot = prepared.slot;

    return this.getSnapshot()!;
  }

  /** Existing callers use exactly the same split validation and installation. */
  restoreSaveSnapshot(snapshot: unknown, input: OperationRunStartInput): EventRun {
    this.assertCanMutate();
    if (this.slot) throw new OperationRuntimeError(['clear the current Operation Run before restoring a checkpoint']);
    return this.installPreparedRestore(this.prepareRestoreSnapshot(snapshot, input));
  }

  previewIntervention(input: OperationInterventionCommand): OperationInterventionPreview {
    this.assertUsable();
    const command = parseInterventionCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    if (slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
    assertCommandMatchesRun(command, slot.run);
    if (!slot.rules.tacticalContent || !slot.run.preparedBeat) {
      throw new OperationRuntimeError(['this EventRun has no admitted tactical content']);
    }
    const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
    if (activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions !== true) {
      throw new OperationRuntimeError(['Scene Intervention requires autoCharacterActions on the active Scene']);
    }
    const eventDefinition = eventContentForCurrentScene(slot.rules.tacticalContent.eventDefinition, slot.run);
    if (!eventDefinition) throw new OperationRuntimeError(['this EventRun has no active Scene']);
    const trustedContent = bindTacticalContentToCharacterHands(slot.run, {
      ...slot.rules.tacticalContent,
      eventDefinition,
    });
    const preparationContent = {
      eventDefinition,
      actors: trustedContent.actorInitializations,
      actionDefinitions: trustedContent.actionDefinitions,
    };
    const candidateDraft = isRecord(command.draft) ? { ...command.draft } : command.draft;
    try {
      return previewOperationIntervention({
        snapshot: preparationSnapshot(slot.run, slot.rules.definition),
        trustedContent: preparationContent,
        preparedBeat: slot.run.preparedBeat,
        currentDraft: slot.run.interventionDraft,
        draft: candidateDraft as OperationInterventionCommand['draft'],
      });
    } catch (error) {
      const details = error instanceof OperationInterventionPreviewError
        ? [error.message]
        : [error instanceof Error ? error.message : 'intervention preview failed'];
      throw new OperationRuntimeError(details);
    }
  }

  reviseIntervention(input: OperationInterventionCommand): EventRun {
    this.assertCanMutate();
    const command = parseInterventionCommand(input);
    const preview = this.previewIntervention(command);
    const slot = this.requireActiveRun();
    const basePreparedBeat = slot.run.preparedBeat;
    if (basePreparedBeat && preparedBeatPlansMatch(preview.preparedBeat, basePreparedBeat)) {
      if (slot.run.interventionDraft === null) return this.getSnapshot()!;
      const reset = deepCopy(slot.run);
      reset.pendingSceneActionBatch = null;
      reset.planVersion = advancePlanVersion(slot.run);
      reset.lastAccepted = null;
      reset.interventionDraft = null;
      refreshPreparedBeat(reset, slot.rules);
      slot.run = reset;
      this.onProgressWrite?.();
      return this.getSnapshot()!;
    }
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    next.planVersion = advancePlanVersion(slot.run);
    next.lastAccepted = null;
    next.interventionDraft = deepCopy(preview.draft);
    refreshPreparedBeat(next, slot.rules);
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  clearIntervention(input: OperationRunVersionCommand): EventRun {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    const slot = this.requireActiveRun();
    assertCommandMatchesRun(command, slot.run);
    if (slot.run.interventionDraft === null) return this.getSnapshot()!;
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    next.planVersion = advancePlanVersion(slot.run);
    next.lastAccepted = null;
    next.interventionDraft = null;
    refreshPreparedBeat(next, slot.rules);
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  commitBeat(input: OperationRunVersionCommand): OperationResolution {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const run = slot.run;
    const decision = ['beat'] as const;
    const replay = inspectStep(run, command, decision);
    if (replay) return replayResolution(run,replay);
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

    slot.run = next;
    if (eventResult) slot.result = eventResult;
    this.onProgressWrite?.();
    this.publish({
      type: 'beatResolved',
      runId: run.runId,
      eventId: run.eventId,
      locationId: run.currentLocationId,
      basePlanVersion: run.planVersion,
      resolutionSequence: resolution.resolutionSequence,
    });
    if (locationCompleted || hardFailure) {
      this.publish({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
    }
    if (eventResult) {
      this.publish({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
    }
    return resolution;
  }

  previewSceneActionBatch(input: OperationSceneActionBatchCommand): OperationSceneActionBatchPreview {
    this.assertUsable();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    return sceneActionBatchPreview(slot, planSceneActionBatchForSlot(slot, command));
  }

  stageSceneActionBatch(input: OperationSceneActionBatchCommand): EventRun {
    this.assertCanMutate();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const preview = sceneActionBatchPreview(slot, planSceneActionBatchForSlot(slot, command));
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = { draftId:globalThis.crypto.randomUUID(), command, preview };
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  clearSceneActionBatchDraft(input: OperationDraftCommand): EventRun {
    this.assertCanMutate();
    const {draftId,...request} = input;
    const command = parseVersionCommand(request);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    assertCommandMatchesRun(command, slot.run);
    if (!nonEmptyId(draftId) || slot.run.pendingSceneActionBatch?.draftId !== draftId) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  commitStagedSceneActionBatch(input: OperationDraftCommand): OperationResolution {
    this.assertCanMutate();
    if (!isRecord(input) || Object.keys(input).some(key => !['runId','planVersion','draftId'].includes(key)) || !nonEmptyId(input.draftId)) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    const { draftId, ...base } = input;
    const command = parseVersionCommand(base);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const draft = slot.run.pendingSceneActionBatch;
    const previous = slot.run.lastAccepted?.input;
    if (previous?.[0] === 'scene' && previous[1] === draftId && slot.run.lastAccepted?.baseStep === command.planVersion) {
      const replay = inspectStep(slot.run,command,previous);
      if (replay) return replayResolution(slot.run,replay);
    }
    if (command.runId !== slot.run.runId || command.planVersion !== slot.run.planVersion) {
      inspectStep(slot.run,command,['scene',draftId,[],[],[],false]);
    }
    if (!draft || draft.draftId !== draftId) throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    const stagedCommand = parseSceneActionBatchCommand(draft.command);
    if (stagedCommand.runId !== command.runId || stagedCommand.planVersion !== command.planVersion) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    return this.commitPreparedScene(slot,stagedCommand,sceneInput(stagedCommand,draftId));
  }

  commitSceneActionBatch(input: OperationSceneActionBatchCommand): OperationResolution {
    this.assertCanMutate();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const decision = sceneInput(command);
    const replay = inspectStep(slot.run,command,decision);
    if (replay) return replayResolution(slot.run,replay);
    return this.commitPreparedScene(slot, command, decision);
  }

  private commitPreparedScene(slot:RunSlot, command:OperationSceneActionBatchCommand, decision:OperationStepInput): OperationResolution {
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
    slot.run = next;
    if (eventResult) slot.result = eventResult;
    this.onProgressWrite?.();
    this.publish({
      type: 'sceneActionBatchResolved',
      runId: next.runId,
      eventId: next.eventId,
      locationId: next.currentLocationId,
      basePlanVersion: command.planVersion,
      resolutionSequence: resolution.resolutionSequence,
    });
    if (locationCompleted || hardFailure) {
      this.publish({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
    }
    if (eventResult) this.publish({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
    return resolution;
  }



  /** Atomically applies checked local state changes; it emits no per-field events. */
  applyStateDelta(delta: OperationStateDelta): EventRun {
    const slot = this.requireActiveRun();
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

    this.applyActorChanges(next, delta.actors, slot.rules.actors, issues);
    this.applyRouteChange(next, delta.playerRouteState, slot.rules.deckCounts, issues);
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
    slot.run = next;
    if (eventResult) slot.result = eventResult;
    this.onProgressWrite?.();
    if (locationCompleted || hardFailure) {
      this.publish({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
    }
    if (eventResult) {
      this.publish({ type: 'runFinished', runId: eventResult.runId, eventId: eventResult.eventId, kind: eventResult.kind });
    }
    return this.getSnapshot()!;
  }

  /** The sole Location transition write path; callers supply an explicit route choice. */
  transitionRoute(input: OperationRouteCommand): EventRun {
    this.assertCanMutate();
    const command = parseRouteCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    if (!inspectStep(slot.run,command,['route',command.routeId])) this.commitRouteTransition(command);
    return this.getSnapshot()!;
  }

  completeCurrentLocation(): EventRun {
    this.assertCanMutate();
    const slot = this.requireActiveRun();
    const locationId = slot.run.currentLocationId;
    if (slot.run.locationProgress[locationId].completed) return this.getSnapshot()!;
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
    slot.run = next;
    if (terminal) slot.result = terminal;
    this.onProgressWrite?.();
    this.publish({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId });
    if (terminal) this.publish({ type:'runFinished',runId:next.runId,eventId:next.eventId,kind:terminal.kind });
    return this.getSnapshot()!;
  }

  finish(): EventResult {
    this.assertCanMutate();
    const slot = this.slot;
    if (slot?.result) return slot.result;
    const active = this.requireActiveRun();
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
    active.run = next;
    active.result = result;
    this.onProgressWrite?.();
    this.publish({ type: 'runFinished', runId: result.runId, eventId: result.eventId, kind });
    return result;
  }

  /** Drops the current volatile Run while keeping this service usable after Runtime reset/load. */
  reset(): void {
    this.assertCanMutate();
    this.restoreRecipient = {};
    this.slot = null;
  }

  /** Releases all Run data and local subscribers. */
  dispose(): void {
    if (this.disposed) return;
    this.assertCanMutate();
    this.slot = null;
    this.listeners.clear();
    this.disposed = true;
  }

  private commitRouteTransition(command: OperationRouteCommand): void {
    const slot = this.requireActiveRun();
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
    slot.run = next;
    const eventResult = finalizeRunAtBoundary(next, slot.rules);
    if (eventResult) slot.result = eventResult;
    this.onProgressWrite?.();
    this.publish({ type: 'locationEntered', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
    if (locationCompleted || combatPartyDefeated) {
      this.publish({ type: 'locationCompleted', runId: next.runId, eventId: next.eventId, locationId: next.currentLocationId });
    }
    if (eventResult) this.publish({ type: 'runFinished', runId: next.runId, eventId: next.eventId, kind:eventResult.kind });
  }

  private applyActorChanges(
    next: MutableRun,
    changes: unknown,
    declarations: ReadonlyMap<string, OperationActorDef>,
    issues: string[],
  ): void {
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

  private applyRouteChange(
    next: MutableRun,
    change: unknown,
    deckCounts: ReadonlyMap<string, number>,
    issues: string[],
  ): void {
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

  private requireActiveRun(): RunSlot {
    this.assertCanMutate();
    if (!this.slot) throw new OperationRuntimeError(['there is no EventRun']);
    if (this.slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
    return this.slot;
  }

  private assertUsable(): void {
    if (this.disposed) throw new OperationRuntimeError(['OperationRuntimeService has been disposed']);
  }

  private publish(event: OperationLifecycleEvent): void {
    const immutable = frozenCopy(event);
    this.notifying = true;
    try {
      for (const listener of [...this.listeners]) {
        try {
          listener(immutable);
        } catch {
          // Observers cannot roll back or interrupt a committed runtime transition.
        }
      }
    } finally {
      this.notifying = false;
    }
  }

  private assertCanMutate(): void {
    this.assertUsable();
    if (this.notifying) {
      throw new OperationRuntimeError(['runtime mutations are not allowed during lifecycle notification']);
    }
  }
}
