import type { MapEffectActorIdentity, MapEffectDamageReductionTrace, MapEffectDamageProtectionTrace, MapEffectHpState, MapEffectPlannerOptions, MapEffectShieldTraceEntry, MapEffectTraceEntry, MapEncounterStatusInstance } from '../../contracts/map/map-effects';
import type { GameplayMapEffectTargetSetDef, GameplayMapEffectValueDef, GameplayMapEffectLoopValueDef } from '../../../data-services/contracts/gameplay-map-effects';

import { GAMEPLAY_MAP_EFFECT_LIMITS } from '../../../data-services/contracts/gameplay-map-effects';
import type { NormalizedGameplayMapEffectInstruction, NormalizedGameplayMapEffectLoopInstruction } from '../../../data-services/normalization/gameplay-map-effect-program';
import { compareMapEncounterStatusStableOrder, copyMapEncounterStatusInstances } from './map-encounter-statuses';

import type { MapEffectRandomTrace } from '../../contracts/map/map-effects';
import { MapEffectPlanError, identityKey, statusInstanceKey, validHp } from './map-effect-planner-shared';
import type { MapEffectTriggerEvent } from './map-effect-trigger-planning';

type Instruction = NormalizedGameplayMapEffectInstruction | NormalizedGameplayMapEffectLoopInstruction;
type DamageOrHeal = Extract<Instruction, {op: 'damage' | 'heal'}>;
interface HitReads {
  resolveSet(selector: GameplayMapEffectTargetSetDef, path: string): {
    readonly identities: readonly MapEffectActorIdentity[];
    readonly random?: MapEffectRandomTrace;
  };
  actorFor(unit: 'source' | 'primary' | 'loopTarget'): MapEffectActorIdentity;
  evaluateValue(value: GameplayMapEffectValueDef | GameplayMapEffectLoopValueDef, recipient: MapEffectActorIdentity | null, targetCount: number): number;
}
interface HitVitals {
  hp: Record<string, MapEffectHpState>;
  shields: Record<string, number> | undefined;
  plannedStatuses: MapEncounterStatusInstance[];
}
interface HitJournal {
  trace: MapEffectTraceEntry[];
  shieldTrace: MapEffectShieldTraceEntry[];
  triggerEvents: MapEffectTriggerEvent[];
}
interface HitProgress { expansionCount: number; nextTriggerHitGroup: number; }

/** Exactly one authored damage/heal instruction; resolves targets once and applies hits in original order. */
export function applyHitInstruction(instruction: DamageOrHeal,
  input: Pick<MapEffectPlannerOptions['input'], 'actionId' | 'sourceKey' | 'statusDefinitions' | 'source' | 'primary'>,
  reads: HitReads, vitals: HitVitals, journal: HitJournal, progress: HitProgress,
  pendingModifier: MapEffectPlannerOptions['pendingCardEffectModifier'], loopTarget: MapEffectActorIdentity | null,
): HitProgress {
  const {resolveSet, actorFor, evaluateValue} = reads;
  const {hp, shields, plannedStatuses} = vitals;
  const {trace, shieldTrace, triggerEvents} = journal;
  let {expansionCount, nextTriggerHitGroup} = progress;
  const isSet = typeof instruction.target === 'object';
  const selector = isSet ? instruction.target.set : null;
  const resolvedSet = selector ? resolveSet(selector, instruction.originPath) : null;
  const targets = resolvedSet ? resolvedSet.identities : [actorFor('primary')];
  const repeatValue = instruction.repeat ?? 1;
  const repeatCount = typeof repeatValue === 'number' ? repeatValue : evaluateValue(repeatValue, null, targets.length);
  if (!Number.isSafeInteger(repeatCount) || repeatCount < 0 || repeatCount > GAMEPLAY_MAP_EFFECT_LIMITS.effectRepeat) {
    throw new MapEffectPlanError(`Action "${input.actionId}" ${instruction.op} repeat must be between zero and ${GAMEPLAY_MAP_EFFECT_LIMITS.effectRepeat}`);
  }
  const isE2 = isSet || typeof instruction.amount !== 'number' || instruction.repeat !== undefined;
  if (isE2) trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
    op: 'targetSet', selection: selector ? 'set' : 'primary', selector: selector ? { ...selector } : null,
    identities: targets.map(identity => ({ ...identity })), repeatCount,
    ...(resolvedSet?.random ? { random: { ...resolvedSet.random } } : {}) });
  const hits = targets.length * repeatCount;
  if (!Number.isSafeInteger(hits) || expansionCount + hits > GAMEPLAY_MAP_EFFECT_LIMITS.sourceExpansion) {
    throw new MapEffectPlanError(`Action "${input.actionId}" source expansion exceeds ${GAMEPLAY_MAP_EFFECT_LIMITS.sourceExpansion}`);
  }
  expansionCount += hits;
  for (let targetIndex = 0; targetIndex < targets.length; targetIndex += 1) {
    const identity = targets[targetIndex]!;
    for (let hitIndex = 0; hitIndex < repeatCount; hitIndex += 1) {
      const state = validHp(hp[identityKey(identity)], identity, input.actionId);
      const rawAmount = typeof instruction.amount === 'number'
        ? instruction.amount : evaluateValue(instruction.amount, identity, targets.length);
      if (!Number.isSafeInteger(rawAmount) || rawAmount < 0 || (!isE2 && pendingModifier === undefined && rawAmount === 0)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" ${instruction.op} amount must be a non-negative safe integer`);
      }
      let effectiveAmount = rawAmount;
      if (pendingModifier !== undefined) {
        const sum = BigInt(rawAmount) + BigInt(pendingModifier.delta);
        if (sum > BigInt(Number.MAX_SAFE_INTEGER)) {
          throw new MapEffectPlanError(`Action "${input.actionId}" modified ${instruction.op} amount exceeds safe integer range`);
        }
        effectiveAmount = Number(sum < 0n ? 0n : sum);
      }
      const modifierAdjustedAmount = effectiveAmount;
      let damageProtection: MapEffectDamageProtectionTrace | undefined;
      if (instruction.op === 'damage' && state.current > 0 && effectiveAmount > 0) {
        const protections = plannedStatuses.flatMap((status, originalIndex) => {
          if (status.holder.kind !== identity.kind || status.holder.id !== identity.id) return [];
          const definition = input.statusDefinitions?.find(candidate => candidate.id === status.statusId);
          return definition?.kind === 'damageProtection' ? [{ status, definition, originalIndex }] : [];
        }).sort((left, right) => left.status.remainingRounds - right.status.remainingRounds
          || compareMapEncounterStatusStableOrder(left.status, right.status)
          || left.originalIndex - right.originalIndex);
        const protectedStatus = protections[0];
        if (protectedStatus) {
          if (!Number.isSafeInteger(protectedStatus.status.stacks) || protectedStatus.status.stacks < 1
            || !Number.isSafeInteger(protectedStatus.status.remainingRounds) || protectedStatus.status.remainingRounds < 1
            || protectedStatus.definition.category !== 'beneficial') {
            throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid active damageProtection Status "${protectedStatus.status.statusId}"`);
          }
          const statusIndexBefore = plannedStatuses.findIndex(candidate => statusInstanceKey(candidate) === statusInstanceKey(protectedStatus.status));
          if (statusIndexBefore < 0) throw new MapEffectPlanError(`Action "${input.actionId}" cannot locate damageProtection Status "${protectedStatus.status.statusId}"`);
          const statusBefore: MapEncounterStatusInstance = {
            ...protectedStatus.status,
            holder: { ...protectedStatus.status.holder },
            source: { ...protectedStatus.status.source },
          };
          const stacksAfter = statusBefore.stacks - 1;
          const statusAfter: MapEncounterStatusInstance | null = stacksAfter === 0 ? null : {
            ...statusBefore,
            stacks: stacksAfter,
          };
          if (statusAfter === null) plannedStatuses.splice(statusIndexBefore, 1);
          else plannedStatuses[statusIndexBefore] = statusAfter;
          damageProtection = {
            statusIndexBefore,
            requestedAmount: effectiveAmount,
            blockedAmount: effectiveAmount,
            statusBefore,
            statusAfter,
          };
          effectiveAmount = 0;
        }
      }
      let damageReduction: MapEffectDamageReductionTrace | undefined;
      if (instruction.op === 'damage' && state.current > 0 && effectiveAmount > 0) {
        const contributions: MapEffectDamageReductionTrace['sources'][number][] = [];
        let reductionRemaining = effectiveAmount;
        const activeReductions = plannedStatuses.flatMap(status => {
          if (status.holder.kind !== identity.kind || status.holder.id !== identity.id) return [];
          const definition = input.statusDefinitions?.find(candidate => candidate.id === status.statusId);
          return definition?.kind === 'damageReduction' ? [{ status, definition }] : [];
        });
        for (const { status, definition } of activeReductions) {
          if (!Number.isSafeInteger(definition.damageReductionPerStack) || definition.damageReductionPerStack <= 0
            || !Number.isSafeInteger(status.stacks) || status.stacks <= 0) {
            throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid active damageReduction Status "${status.statusId}"`);
          }
          const requestedReduction = BigInt(status.stacks) * BigInt(definition.damageReductionPerStack);
          const actualReduction = Number(requestedReduction < BigInt(reductionRemaining)
            ? requestedReduction : BigInt(reductionRemaining));
          if (actualReduction > 0) {
            contributions.push({ statusId: status.statusId, source: { ...status.source }, actionId: status.actionId,
              stacks: status.stacks, damageReductionPerStack: definition.damageReductionPerStack,
              reducedAmount: actualReduction });
            reductionRemaining -= actualReduction;
          }
          if (reductionRemaining === 0) break;
        }
        if (contributions.length > 0) {
          damageReduction = { total: effectiveAmount - reductionRemaining, sources: contributions };
          effectiveAmount = reductionRemaining;
        }
      }
      const before = state.current;
      let after = 0;
      let shieldBefore = 0;
      let absorbed = 0;
      let remainingDamage = effectiveAmount;
      if (instruction.op === 'damage' && shields !== undefined && damageProtection === undefined) {
        shieldBefore = shields[identityKey(identity)] ?? 0;
      }
      if (before > 0) {
        const amount = BigInt(effectiveAmount);
        const current = BigInt(before);
        const cap = BigInt(state.cap);
        if (instruction.op === 'damage') {
          if (shields !== undefined && damageProtection === undefined) {
            const absorbedBig = amount < BigInt(shieldBefore) ? amount : BigInt(shieldBefore);
            absorbed = Number(absorbedBig);
            const shieldAfter = BigInt(shieldBefore) - absorbedBig;
            remainingDamage = Number(amount - absorbedBig);
            if (shieldAfter === 0n) delete shields[identityKey(identity)];
            else shields[identityKey(identity)] = Number(shieldAfter);
          }
          const proposed = current - BigInt(remainingDamage);
          after = Number(proposed <= 0n ? 0n : proposed);
        } else {
          const proposed = current + amount;
          after = Number(proposed >= cap ? cap : proposed);
        }
      }
      hp[identityKey(identity)] = { ...state, current: after };
      if (instruction.op === 'damage' && shields !== undefined && damageProtection === undefined) {
        const shieldAfter = shields[identityKey(identity)] ?? 0;
        shieldTrace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'damage', identity: { ...identity }, requestedAmount: effectiveAmount,
          shieldBefore, absorbed, shieldAfter, remainingDamage, hpBefore: before, hpAfter: after });
      }
      trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
        op: instruction.op, identity: { ...identity }, before, after, amount: effectiveAmount, delta: after - before,
        ...(pendingModifier === undefined ? {} : { requestedAmount: rawAmount, modifierDelta: pendingModifier.delta,
          modifiedRequestedAmount: modifierAdjustedAmount, modifierSourceKey: pendingModifier.sourceKey,
          modifierActionId: pendingModifier.actionId }),
        ...(damageReduction === undefined ? {} : { damageReduction }),
        ...(damageProtection === undefined ? {} : { damageProtection }),
        ...(isE2 ? { batch: { targetIndex, hitIndex, targetCount: targets.length, repeatCount } } : {}) });
      let eventHitGroup: number | null = null;
      if (!isSet && instruction.op === 'heal' && after > before) {
        eventHitGroup = nextTriggerHitGroup++;
        triggerEvents.push({ event: 'healApplied', hitGroup: eventHitGroup, path: instruction.originPath, target: { ...identity },
          requestedAmount: effectiveAmount, actualAppliedAmount: after - before });
      } else if (!isSet && instruction.op === 'damage' && after < before) {
        eventHitGroup = nextTriggerHitGroup++;
        const statusDamageEligible = loopTarget === null && input.primary?.kind === identity.kind
          && input.primary.id === identity.id;
        triggerEvents.push({ event: 'damageApplied', hitGroup: eventHitGroup, statusDamageEligible,
          path: instruction.originPath, target: { ...identity },
          requestedAmount: modifierAdjustedAmount, actualAppliedAmount: before - after,
          hitStatuses: statusDamageEligible ? copyMapEncounterStatusInstances(plannedStatuses.filter(status =>
            status.holder.kind === identity.kind && status.holder.id === identity.id)) : [] });
      }
      if (!isSet && loopTarget === null && instruction.op === 'damage'
        && identity.kind === 'enemy' && before > 0 && after === 0
        && input.source?.kind === 'partyCharacter' && input.primary?.kind === 'enemy') {
        triggerEvents.push({ event: 'enemyDefeated', hitGroup: eventHitGroup ?? nextTriggerHitGroup++, path: instruction.originPath,
          target: { kind: 'enemy', id: identity.id }, rewardRecipient: { kind: 'partyCharacter', id: input.source.id },
          requestedAmount: modifierAdjustedAmount, actualAppliedAmount: before - after });
      }
    }
  }
  return {expansionCount, nextTriggerHitGroup};
}
