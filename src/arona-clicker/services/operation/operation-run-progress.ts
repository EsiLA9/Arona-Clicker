import {
  getCurrentLocationDefinition,
  getOperationSceneDefinitions,
  evaluateOperationLocationOutcome,
  isOperationSceneSequenceComplete,
  evaluateOperationEventOutcome,
} from './operation-progress-evaluator';
import type { OperationEventDef, OperationResultKind, EventResult } from '../../contracts/operation/operation';
import { evaluateOperationRoutes } from './operation-route-evaluator';
import { frozenCopy, type MutableRun, type RunRules } from './operation-run-model';
import { currentSceneDefinition, sceneActionBatchesUsed } from './operation-run-scene';

export function hasLocationOutcomeRules(definition: NonNullable<ReturnType<typeof getCurrentLocationDefinition>> | undefined): boolean {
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

export function isCombatPartyDefeated(run: MutableRun, definition: OperationEventDef): boolean {
  if (getCurrentLocationDefinition(definition, run.currentLocationId)?.stage !== 'combat') return false;
  const students = run.actorStates.filter(actor => actor.participantKind === 'student');
  return students.length > 0 && students.every(actor => actor.hp <= 0);
}

export function evaluateLocationProgress(run: MutableRun, rules: RunRules): boolean {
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

export function freezeEventResult(run: MutableRun, kind: OperationResultKind): EventResult {
  return frozenCopy({ eventId: run.eventId, runId: run.runId, kind, finalRun: run }) as EventResult;
}

export function finalizeRunAtBoundary(run: MutableRun, rules: RunRules): EventResult | null {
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
