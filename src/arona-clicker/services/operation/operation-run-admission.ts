import type {
  OperationEventDef,
  OperationRunStartInput,
  OperationLifecycleEvent,
  OperationActorInitialization,
} from '../../contracts/operation/operation';
import {
  isOperationRecord as isRecord,
  validateOperationEventDef,
  validateOperationActorInitializations,
} from './operation-definition-validation';
import { OperationRuntimeError, type RunRules, type RunSlot } from './operation-run-model';
import type { OperationResolutionTrustedContent } from '../../contracts/operation/operation-resolution';
import {
  validateOperationActionContent,
  validateOperationActionActorReferences,
} from './operation-action-content-validation';
import { defineRules, createRun } from './operation-run-construction';
import { applyLocationEntryCost } from './operation-run-scene';
import { resolveCharacterHands, refreshPreparedBeat } from './operation-run-tactical';
import { hasOperationHardFailure } from './operation-progress-evaluator';
import { isCombatPartyDefeated, evaluateLocationProgress, finalizeRunAtBoundary } from './operation-run-progress';

export function validateRunStart(input: OperationEventDef | OperationRunStartInput) {
  const hasActorInitializations = isRecord(input) && 'eventDefinition' in input;
  const runStartInput = hasActorInitializations ? input as unknown as OperationRunStartInput : undefined;
  const definition = runStartInput?.eventDefinition ?? input as OperationEventDef;
  const diagnostics = validateOperationEventDef(definition);
  if (diagnostics.length > 0) throw new OperationRuntimeError(diagnostics);
  const normalizedTacticalContent = hasActorInitializations ? validateTacticalRunContent(definition,runStartInput,'start') : undefined;

  return {definition, normalizedTacticalContent, runStartInput};
}

/** Static action/actor references are checked identically on both paths; a resume also rechecks saved nonstudent candidates. */
export function validateTacticalRunContent(definition: OperationEventDef, source: OperationRunStartInput | undefined, mode:'start'|'restore'):
  Omit<OperationResolutionTrustedContent, 'eventDefinition'> {
  const actors = source?.actors;
  const actorIssues = validateOperationActorInitializations(definition,actors,source?.actionDefinitions,source?.studentSkillRules);
  if (actorIssues.length > 0) throw new OperationRuntimeError(actorIssues);
  const profileReferences = actors!.flatMap(actor => actor.participantKind === 'student' ? [actor.profile] : []);
  const content = mode === 'restore'
    ? validateOperationActionContent(definition,source?.actionDefinitions,source?.studentSkillRules,profileReferences,
      actors!.filter((actor): actor is Extract<OperationActorInitialization,{participantKind:'opponent'|'environment'}> => actor.participantKind !== 'student')
        .map(actor => ({actorId:actor.actorId,participantKind:actor.participantKind,candidateActionIds:actor.candidateActionIds})))
    : validateOperationActionContent(definition,source?.actionDefinitions,source?.studentSkillRules,profileReferences);
  if (content.issues.length > 0) throw new OperationRuntimeError(content.issues);
  const referenceIssues = validateOperationActionActorReferences(definition,content.actionDefinitions,content.studentSkillRules,actors!);
  if (referenceIssues.length > 0) throw new OperationRuntimeError(referenceIssues);
  return {actorInitializations:actors!,actionDefinitions:content.actionDefinitions,studentSkillRules:content.studentSkillRules};
}

export function freezeRunStartContent(prepared: ReturnType<typeof validateRunStart>): RunRules {
  const { definition, normalizedTacticalContent, runStartInput } = prepared;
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

  return rules;
}

export function initializeRun(runId: string, rules: RunRules): { slot:RunSlot; events:OperationLifecycleEvent[] } {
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

  const events: OperationLifecycleEvent[] = [];
  events.push({ type: 'runStarted', runId, eventId: run.eventId });
  events.push({ type: 'locationEntered', runId, eventId: run.eventId, locationId: run.currentLocationId });
  if (initialLocationCompleted || initialHardFailure) {
    events.push({ type: 'locationCompleted', runId, eventId: run.eventId, locationId: run.currentLocationId });
  }
  if (result) events.push({ type: 'runFinished', runId, eventId: run.eventId, kind: result.kind });

  return { slot:{ rules, run, result }, events };
}
