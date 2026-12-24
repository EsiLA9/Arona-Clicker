import type {
  OperationRunVersionCommand,
  OperationStepInput,
  OperationLastAccepted,
  OperationInterventionCommand,
  OperationRouteCommand,
} from '../../contracts/operation/operation';
import { decideStep, equalStepInput } from '../runtime/step-retry';
import type { OperationResolution } from '../../contracts/operation/operation-resolution';
import type {
  OperationSceneActionBatchCommand,
  OperationSceneCardSelection,
} from '../../contracts/operation/operation-scene-action';
import { isOperationRecord as isRecord, isNonEmptyOperationId as nonEmptyId } from './operation-definition-validation';
import { OperationRuntimeError, frozenCopy, type MutableRun } from './operation-run-model';

export function inspectStep(run: MutableRun, command: OperationRunVersionCommand, input: OperationStepInput): OperationLastAccepted | undefined {
  const result = decideStep({runId:run.runId,currentStep:run.planVersion,open:run.status === 'inProgress',lastAccepted:run.lastAccepted},
    {runId:command.runId,baseStep:command.planVersion,input},equalStepInput);
  if (result.kind === 'deny') throw new OperationRuntimeError([result.reason + ': current PlanVersion ' + result.currentStep],result.reason);
  return result.kind === 'replay' ? result.accepted : undefined;
}

export function replayResolution(run: MutableRun, accepted: OperationLastAccepted): OperationResolution {
  const receipt = accepted.receipt;
  const resolution = receipt.kind === 'resolution' ? run.resolutions.find(row=>row.resolutionSequence === receipt.sequence) : undefined;
  if (!resolution || resolution.operationId !== accepted.operationId) throw new OperationRuntimeError(['Committed step receipt is unavailable']);
  return frozenCopy({...resolution,replayed:true as const});
}

export function sceneInput(command: OperationSceneActionBatchCommand, draftId:string|null = null): OperationStepInput {
  return ['scene',draftId,
    command.selections.map(row=>[row.sceneActionId,row.actorId ?? null,row.targetActorIds]),
    (command.cards ?? []).map(row=>[row.cardInstanceId,row.actorId ?? null,row.targetActorIds]),
    (command.purchases ?? []).map(row=>row.offerId), command.skip === true];
}

export function parseVersionCommand(value: unknown): OperationRunVersionCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion')
    || !nonEmptyId(value.runId)
    || !Number.isSafeInteger(value.planVersion)
    || (value.planVersion as number) < 0) {
    throw new OperationRuntimeError(['command must contain only a valid runId and non-negative planVersion']);
  }
  return { runId: value.runId, planVersion: value.planVersion as number };
}

export function assertCommandMatchesRun(command: OperationRunVersionCommand, run: MutableRun): void {
  if (command.runId !== run.runId || command.planVersion !== run.planVersion) {
    throw new OperationRuntimeError(['operation command is stale for this Run or planVersion']);
  }
}

export function parseInterventionCommand(value: unknown): OperationInterventionCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion' && key !== 'draft')
    || !Object.prototype.hasOwnProperty.call(value, 'draft')) {
    throw new OperationRuntimeError(['intervention command must contain only runId, planVersion, and draft']);
  }
  const base = parseVersionCommand({ runId: value.runId, planVersion: value.planVersion });
  return { ...base, draft: value.draft as OperationInterventionCommand['draft'] };
}

export function parseRouteCommand(value: unknown): OperationRouteCommand {
  if (!isRecord(value)
    || Object.keys(value).some(key => key !== 'runId' && key !== 'planVersion' && key !== 'routeId')
    || !nonEmptyId(value.routeId)) {
    throw new OperationRuntimeError(['route command must contain only runId, planVersion, and routeId']);
  }
  return { ...parseVersionCommand({ runId: value.runId, planVersion: value.planVersion }), routeId: value.routeId };
}

export function denseList(value:unknown): value is unknown[] {
  if (!Array.isArray(value) || value.length > 128 || Object.keys(value).length !== value.length) return false;
  for (let i=0; i<value.length; i++) if (!Object.prototype.hasOwnProperty.call(value,i)) return false;
  return true;
}

export function parseSceneActionBatchCommand(value: unknown): OperationSceneActionBatchCommand {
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
