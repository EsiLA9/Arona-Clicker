import type { MapEffectActorIdentity, MapEffectPlannerOptions, MapEffectResourceLedgerEntry, MapEffectStatusDamageTriggerTraceEntry, MapEffectTriggerTraceEntry, MapEncounterStatusInstance } from '../../contracts/map/map-effects';

import { compareMapEncounterStatusStableOrder } from './map-encounter-statuses';

import { MapEffectPlanError, validLocalId } from './map-effect-planner-shared';
export type MapEffectTriggerEvent = | { readonly event: 'healApplied'; readonly hitGroup: number; readonly path: string; readonly target: MapEffectActorIdentity; readonly requestedAmount: number; readonly actualAppliedAmount: number }
    | { readonly event: 'damageApplied'; readonly hitGroup: number; readonly statusDamageEligible: boolean; readonly path: string; readonly target: MapEffectActorIdentity; readonly requestedAmount: number; readonly actualAppliedAmount: number; readonly hitStatuses: readonly MapEncounterStatusInstance[] }
    | { readonly event: 'enemyDefeated'; readonly hitGroup: number; readonly path: string; readonly target: { readonly kind: 'enemy'; readonly id: string }; readonly rewardRecipient: { readonly kind: 'partyCharacter'; readonly id: string }; readonly requestedAmount: number; readonly actualAppliedAmount: number };

/** Admit and queue triggers only after all authored instructions are resolved. */
export function planEffectTriggerReceipts(options: MapEffectPlannerOptions, triggerEvents: readonly MapEffectTriggerEvent[], resourceLedger: MapEffectResourceLedgerEntry[]) {
  const {input, effects} = options;
  const triggerTrace: MapEffectTriggerTraceEntry[] = [];
  const statusDamageTriggerTrace: MapEffectStatusDamageTriggerTraceEntry[] = [];
  const triggers = effects.triggers ?? [];
  if (triggers.length > 0 || triggerEvents.some(event => event.event === 'damageApplied'
    && event.hitStatuses.some(status => input.statusDefinitions?.find(definition => definition.id === status.statusId)?.onDamageTaken))) {
    const parentExecutionIndex = options.parentExecutionIndex ?? 0;
    const queueStart = options.triggerQueueStart ?? 1;
    const activationBudget = options.triggerActivationBudget ?? 32;
    if (!Number.isSafeInteger(parentExecutionIndex) || parentExecutionIndex < 0
      || !Number.isSafeInteger(queueStart) || queueStart <= 0
      || !Number.isSafeInteger(activationBudget) || activationBudget < 0 || activationBudget > 32) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Trigger queue position or budget`);
    }
    const actionActivationCount = triggerEvents.reduce((sum, event) => sum + triggers.filter(trigger =>
      trigger.event === event.event
      && (trigger.minimumActualAmount === undefined || event.actualAppliedAmount >= trigger.minimumActualAmount)).length, 0);
    const statusActivationCount = triggerEvents.reduce((sum, event) => sum + (event.event === 'damageApplied' && event.statusDamageEligible
      ? event.hitStatuses.filter(status => input.statusDefinitions?.find(definition => definition.id === status.statusId)?.onDamageTaken).length : 0), 0);
    const activationCount = actionActivationCount + statusActivationCount;
    if (!Number.isSafeInteger(activationCount) || activationCount > activationBudget) {
      throw new MapEffectPlanError(`Action "${input.actionId}" exceeds the remaining Commit Trigger activation budget of ${activationBudget}`);
    }
    if (!input.primary) throw new MapEffectPlanError(`Action "${input.actionId}" has no primary Actor for its Trigger`);
    let queueIndex = queueStart;
    for (const [eventIndex, event] of triggerEvents.entries()) {
      if (event.target.kind !== input.primary.kind || event.target.id !== input.primary.id
        || (event.event === 'enemyDefeated'
          && (event.target.kind !== 'enemy' || input.source?.kind !== 'partyCharacter'
            || event.rewardRecipient.kind !== 'partyCharacter' || event.rewardRecipient.id !== input.source.id))) {
        throw new MapEffectPlanError(`Action "${input.actionId}" ${event.event} Trigger target or reward recipient is not bound to this source`);
      }
      for (const trigger of triggers) {
        const expectedAccount = event.event === 'enemyDefeated' ? 'sourceActor' : 'primaryActor';
        if (!trigger.id || (trigger.event !== 'healApplied' && trigger.event !== 'damageApplied' && trigger.event !== 'enemyDefeated') || trigger.effect.op !== 'resourceChange'
          || trigger.effect.account !== (trigger.event === 'enemyDefeated' ? 'sourceActor' : 'primaryActor')
          || !validLocalId(trigger.effect.resourceId)
          || !Number.isSafeInteger(trigger.effect.delta) || trigger.effect.delta <= 0
          || (trigger.minimumActualAmount !== undefined
            && (trigger.event === 'enemyDefeated' || !Number.isSafeInteger(trigger.minimumActualAmount) || trigger.minimumActualAmount <= 0))) {
          throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid ${event.event} Trigger`);
        }
        if (trigger.event !== event.event
          || (trigger.minimumActualAmount !== undefined && event.actualAppliedAmount < trigger.minimumActualAmount)) continue;
        const rewardRecipient = event.event === 'enemyDefeated' ? event.rewardRecipient : event.target;
        if (event.event === 'enemyDefeated' && expectedAccount !== 'sourceActor') {
          throw new MapEffectPlanError(`Action "${input.actionId}" enemyDefeated Trigger requires a Party source Actor`);
        }
        const traceBase = {
          queueIndex, triggerId: trigger.id, sourceKey: input.sourceKey, actionId: input.actionId,
          path: trigger.effect.originPath, parentExecutionIndex, eventPath: event.path,
          requestedAmount: event.requestedAmount, actualAppliedAmount: event.actualAppliedAmount,
          resourceId: trigger.effect.resourceId, delta: trigger.effect.delta,
        };
        if (event.event === 'enemyDefeated') {
          triggerTrace.push({ ...traceBase, event: 'enemyDefeated',
            target: { kind: 'enemy', id: event.target.id },
            rewardRecipient: { kind: 'partyCharacter', id: rewardRecipient.id } });
        } else {
          triggerTrace.push({ ...traceBase, event: event.event, target: { ...event.target } });
        }
        resourceLedger.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: trigger.effect.originPath,
          account: trigger.effect.account, identity: { ...rewardRecipient }, resourceId: trigger.effect.resourceId,
          delta: trigger.effect.delta, intentDelta: trigger.effect.delta });
        queueIndex += 1;
      }
      const hasLaterEventInHit = triggerEvents.slice(eventIndex + 1).some(candidate => candidate.hitGroup === event.hitGroup);
      if (!hasLaterEventInHit) {
        const hit = triggerEvents.find(candidate => candidate.hitGroup === event.hitGroup && candidate.event === 'damageApplied');
        if (!hit || hit.event !== 'damageApplied') continue;
        if (!hit.statusDamageEligible) continue;
        const matched = hit.hitStatuses.filter(status => input.statusDefinitions?.find(definition =>
          definition.id === status.statusId)?.onDamageTaken).sort(compareMapEncounterStatusStableOrder);
        for (const status of matched) {
          const reward = input.statusDefinitions?.find(definition => definition.id === status.statusId)?.onDamageTaken;
          if (!reward || !validLocalId(reward.resourceId) || !Number.isSafeInteger(reward.delta) || reward.delta <= 0) {
            throw new MapEffectPlanError(`Status "${status.statusId}" has an invalid onDamageTaken resource effect`);
          }
          statusDamageTriggerTrace.push({ queueIndex, event: 'statusDamageTaken', sourceKey: input.sourceKey,
            actionId: input.actionId, path: `status:${status.statusId}.onDamageTaken`, parentExecutionIndex,
            hitPath: hit.path, requestedAmount: hit.requestedAmount, actualAppliedAmount: hit.actualAppliedAmount,
            status, holder: { ...hit.target }, resourceId: reward.resourceId, delta: reward.delta,
            balanceBefore: 0, balanceAfter: 0 });
          resourceLedger.push({ sourceKey: input.sourceKey, actionId: input.actionId,
            path: `status:${status.statusId}.onDamageTaken`, account: 'primaryActor', identity: { ...hit.target },
            resourceId: reward.resourceId, delta: reward.delta, intentDelta: reward.delta });
          queueIndex += 1;
        }
      }
    }
  }
  return {triggerTrace, statusDamageTriggerTrace};
}
