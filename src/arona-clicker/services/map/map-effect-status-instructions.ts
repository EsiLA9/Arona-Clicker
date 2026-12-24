import type { MapEffectActorIdentity, MapEffectPlannerOptions, MapEffectStatusApplyTraceEntry, MapEffectStatusConsumeTraceEntry, MapEffectStatusCategoryRemoveTraceEntry, MapEffectStatusRemoveTraceEntry, MapEffectTraceEntry, MapEncounterStatusInstance } from '../../contracts/map/map-effects';

import type { NormalizedGameplayMapEffectInstruction, NormalizedGameplayMapEffectLoopInstruction } from '../../../data-services/normalization/gameplay-map-effect-program';
import { compareMapEncounterStatusStableOrder } from './map-encounter-statuses';

import { MapEffectPlanError, statusInstanceKey } from './map-effect-planner-shared';
type Instruction = NormalizedGameplayMapEffectInstruction | NormalizedGameplayMapEffectLoopInstruction;
type StatusInstruction = Extract<Instruction, {op: 'statusApply' | 'statusRemove' | 'statusRemoveCategory' | 'statusConsume'}>;
interface StatusTraceJournal {
  statusApplyTrace: MapEffectStatusApplyTraceEntry[];
  statusRemoveTrace: MapEffectStatusRemoveTraceEntry[];
  statusCategoryRemoveTrace: MapEffectStatusCategoryRemoveTraceEntry[];
  statusConsumeTrace: MapEffectStatusConsumeTraceEntry[];
  trace: MapEffectTraceEntry[];
}
/** Mutates only this detached status ledger; trace insertion shares the caller's exact instruction order. */
export function applyStatusInstruction(
  instruction: StatusInstruction,
  input: Pick<MapEffectPlannerOptions['input'], 'sourceIdentity' | 'round' | 'statusDefinitions' | 'actionId' | 'sourceKey'>,
  plannedStatuses: MapEncounterStatusInstance[], actorFor: (target: 'source' | 'primary' | 'loopTarget') => MapEffectActorIdentity,
  journal: StatusTraceJournal,
): void {
  const {statusApplyTrace, statusRemoveTrace, statusCategoryRemoveTrace, statusConsumeTrace, trace} = journal;
  if (instruction.op === 'statusApply') {
    const sourceIdentity = input.sourceIdentity;
    if (!sourceIdentity) throw new MapEffectPlanError(`Action "${input.actionId}" statusApply requires a concrete source identity`);
    const currentRound = input.round;
    if (typeof currentRound !== 'number' || !Number.isSafeInteger(currentRound) || currentRound < 1) {
      throw new MapEffectPlanError(`Action "${input.actionId}" statusApply requires a positive Encounter round`);
    }
    const definition = input.statusDefinitions?.find(status => status.id === instruction.statusId);
    if (!definition) throw new MapEffectPlanError(`Action "${input.actionId}" references missing Status "${instruction.statusId}"`);
    const validStatusEffect = definition.kind === 'damageReduction'
      ? definition.category === 'beneficial'
        && Number.isSafeInteger(definition.damageReductionPerStack) && definition.damageReductionPerStack > 0
      : definition.kind === 'damageProtection'
        ? definition.category === 'beneficial'
      : (definition.kind === 'burn' || definition.kind === 'regen')
        && Number.isSafeInteger(definition.hpPerStack) && definition.hpPerStack > 0;
    if (!validStatusEffect
      || !Number.isSafeInteger(definition.maxStacks) || definition.maxStacks < 1 || definition.maxStacks > 99) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Status definition "${definition.id}"`);
    }
    if (!Number.isSafeInteger(instruction.stacks) || instruction.stacks <= 0 || instruction.stacks > definition.maxStacks) {
      throw new MapEffectPlanError(`Action "${input.actionId}" statusApply stacks must be in 1..${definition.maxStacks}`);
    }
    if (!Number.isSafeInteger(instruction.durationRounds) || instruction.durationRounds < 1 || instruction.durationRounds > 99) {
      throw new MapEffectPlanError(`Action "${input.actionId}" statusApply durationRounds must be between 1 and 99`);
    }
    const identity = actorFor(instruction.target);
    const key = statusInstanceKey({
      holder: identity,
      statusId: instruction.statusId,
      source: sourceIdentity,
      actionId: input.actionId,
      appliedRound: currentRound,
      lastTriggeredRound: null,
      stacks: instruction.stacks,
      remainingRounds: instruction.durationRounds,
    });
    const existingIndex = plannedStatuses.findIndex(status => statusInstanceKey(status) === key);
    const existing = existingIndex < 0 ? undefined : plannedStatuses[existingIndex];
    if (!existing && plannedStatuses.length >= 256) {
      throw new MapEffectPlanError('Encounter Status instance limit of 256 exceeded');
    }
    const mathematicalStacks = BigInt(existing?.stacks ?? 0) + BigInt(instruction.stacks);
    if (mathematicalStacks > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" Status "${instruction.statusId}" stack addition exceeds safe integer range`);
    }
    const afterStacks = Number(mathematicalStacks > BigInt(definition.maxStacks)
      ? BigInt(definition.maxStacks) : mathematicalStacks);
    const instance: MapEncounterStatusInstance = {
      holder: { ...identity },
      statusId: instruction.statusId,
      source: { ...sourceIdentity },
      actionId: input.actionId,
      appliedRound: existing?.appliedRound ?? currentRound,
      lastTriggeredRound: existing?.lastTriggeredRound ?? null,
      stacks: afterStacks,
      remainingRounds: instruction.durationRounds,
    };
    if (existingIndex < 0) plannedStatuses.push(instance);
    else plannedStatuses[existingIndex] = instance;
    const statusTrace: MapEffectStatusApplyTraceEntry = {
      sourceKey: input.sourceKey,
      actionId: input.actionId,
      path: instruction.originPath,
      op: 'statusApply',
      source: { ...sourceIdentity },
      identity: { ...identity },
      statusId: instruction.statusId,
      requestedStacks: instruction.stacks,
      beforeStacks: existing?.stacks ?? 0,
      afterStacks,
      beforeRemainingRounds: existing?.remainingRounds ?? null,
      afterRemainingRounds: instruction.durationRounds,
      beforeAppliedRound: existing?.appliedRound ?? null,
      beforeLastTriggeredRound: existing?.lastTriggeredRound ?? null,
      appliedRound: instance.appliedRound,
      lastTriggeredRound: instance.lastTriggeredRound,
    };
    statusApplyTrace.push(statusTrace);
    trace.push(statusTrace);
  } else if (instruction.op === 'statusRemove') {
    if (!input.statusDefinitions?.some(status => status.id === instruction.statusId)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" references missing Status "${instruction.statusId}"`);
    }
    const identity = actorFor(instruction.target);
    const matching = plannedStatuses.flatMap((status, statusIndexBefore) =>
      status.holder.kind === identity.kind && status.holder.id === identity.id && status.statusId === instruction.statusId
        ? [{ status, statusIndexBefore }]
        : []);
    matching.sort((left, right) => compareMapEncounterStatusStableOrder(left.status, right.status)
      || left.statusIndexBefore - right.statusIndexBefore);
    const removed: MapEffectStatusRemoveTraceEntry['removed'][number][] = matching.map(({ status, statusIndexBefore }) => ({
      statusIndexBefore,
      status: {
        ...status,
        holder: { ...status.holder },
        source: { ...status.source },
      },
    }));
    const removedIndexes = new Set(matching.map(row => row.statusIndexBefore));
    for (let index = plannedStatuses.length - 1; index >= 0; index -= 1) {
      if (removedIndexes.has(index)) plannedStatuses.splice(index, 1);
    }
    const statusTrace: MapEffectStatusRemoveTraceEntry = {
      sourceKey: input.sourceKey,
      actionId: input.actionId,
      path: instruction.originPath,
      op: 'statusRemove',
      identity: { ...identity },
      statusId: instruction.statusId,
      removed,
    };
    statusRemoveTrace.push(statusTrace);
    trace.push(statusTrace);
  } else if (instruction.op === 'statusRemoveCategory') {
    const identity = actorFor(instruction.target);
    const definitions = input.statusDefinitions ?? [];
    const matching = plannedStatuses.flatMap((status, statusIndexBefore) => {
      if (status.holder.kind !== identity.kind || status.holder.id !== identity.id) return [];
      const definition = definitions.find(candidate => candidate.id === status.statusId);
      return definition?.category === instruction.category ? [{ status, statusIndexBefore }] : [];
    });
    matching.sort((left, right) => compareMapEncounterStatusStableOrder(left.status, right.status)
      || left.statusIndexBefore - right.statusIndexBefore);
    const removed: MapEffectStatusCategoryRemoveTraceEntry['removed'][number][] = matching.map(({ status, statusIndexBefore }) => ({
      statusIndexBefore,
      status: { ...status, holder: { ...status.holder }, source: { ...status.source } },
    }));
    const removedIndexes = new Set(matching.map(row => row.statusIndexBefore));
    for (let index = plannedStatuses.length - 1; index >= 0; index -= 1) {
      if (removedIndexes.has(index)) plannedStatuses.splice(index, 1);
    }
    const statusTrace: MapEffectStatusCategoryRemoveTraceEntry = {
      sourceKey: input.sourceKey,
      actionId: input.actionId,
      path: instruction.originPath,
      op: 'statusRemoveCategory',
      identity: { ...identity },
      category: instruction.category,
      removed,
    };
    statusCategoryRemoveTrace.push(statusTrace);
    trace.push(statusTrace);
  } else if (instruction.op === 'statusConsume') {
    if (!Number.isSafeInteger(instruction.stacks) || instruction.stacks < 1 || instruction.stacks > 99) {
      throw new MapEffectPlanError(`Action "${input.actionId}" statusConsume stacks must be in 1..99`);
    }
    if (!input.statusDefinitions?.some(status => status.id === instruction.statusId)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" references missing Status "${instruction.statusId}"`);
    }
    const identity = actorFor(instruction.target);
    const matching = plannedStatuses.flatMap((status, statusIndexBefore) =>
      status.holder.kind === identity.kind && status.holder.id === identity.id && status.statusId === instruction.statusId
        ? [{ status, statusIndexBefore }]
        : []);
    matching.sort((left, right) => left.status.remainingRounds - right.status.remainingRounds
      || compareMapEncounterStatusStableOrder(left.status, right.status)
      || left.statusIndexBefore - right.statusIndexBefore);
    let remainingStacks = instruction.stacks;
    let consumedStacks = 0;
    const changes: MapEffectStatusConsumeTraceEntry['changes'][number][] = [];
    const removedIndexes: number[] = [];
    for (const { status, statusIndexBefore } of matching) {
      if (remainingStacks === 0) break;
      const consumed = Math.min(status.stacks, remainingStacks);
      if (consumed <= 0) continue;
      const statusBefore: MapEncounterStatusInstance = {
        ...status,
        holder: { ...status.holder },
        source: { ...status.source },
      };
      const stacksAfter = status.stacks - consumed;
      const statusAfter: MapEncounterStatusInstance | null = stacksAfter === 0 ? null : {
        ...statusBefore,
        stacks: stacksAfter,
      };
      changes.push({ statusIndexBefore, statusBefore, consumedStacks: consumed, statusAfter });
      if (statusAfter === null) removedIndexes.push(statusIndexBefore);
      else plannedStatuses[statusIndexBefore] = statusAfter;
      remainingStacks -= consumed;
      consumedStacks += consumed;
    }
    for (const index of removedIndexes.sort((left, right) => right - left)) plannedStatuses.splice(index, 1);
    const statusTrace: MapEffectStatusConsumeTraceEntry = {
      sourceKey: input.sourceKey,
      actionId: input.actionId,
      path: instruction.originPath,
      op: 'statusConsume',
      identity: { ...identity },
      statusId: instruction.statusId,
      requestedStacks: instruction.stacks,
      consumedStacks,
      unmetStacks: instruction.stacks - consumedStacks,
      changes,
    };
    statusConsumeTrace.push(statusTrace);
    trace.push(statusTrace);
  }
}
