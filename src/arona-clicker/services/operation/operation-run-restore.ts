import type { OperationRunStartInput } from '../../contracts/operation/operation';
import { type RunSlot, OperationRuntimeError, type RunRules, deepCopy, type MutableRun } from './operation-run-model';
import {
  isOperationRecord as isRecord,
  isNonEmptyOperationId as nonEmptyId,
  validateOperationEventDef,
} from './operation-definition-validation';
import { validateTacticalRunContent } from './operation-run-admission';
import { defineRules } from './operation-run-construction';
import { validateRestoredRun, validateAcceptedStep } from './operation-run-checkpoint-validation';
import { freezeEventResult } from './operation-run-progress';

export function prepareRestoreCandidate(snapshot: unknown, input: OperationRunStartInput): RunSlot {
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
  const tacticalContent = validateTacticalRunContent(input.eventDefinition,input,'restore');

  let rules: RunRules;
  try {
    rules = defineRules(input.eventDefinition, tacticalContent, input.operationCardPools, input.operationStrategyProfiles);
  } catch {
    throw new OperationRuntimeError(['resolved Operation restore content must contain only cloneable data']);
  }

  const run = deepCopy(snapshot.run) as unknown as MutableRun;
  validateRestoredRun(run, rules);
  validateAcceptedStep(run,rules);
  const result = run.status === 'inProgress' ? null : freezeEventResult(run, run.status);


  return {rules, run, result};
}
