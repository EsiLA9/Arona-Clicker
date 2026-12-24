import { RegistryError, assertOnlyRegistryFields as assertNoExtraFields } from './registry-error';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import { isRecord, isNonEmptyString } from './plain-record';

export function validateMapOpeningResources(
  map: GameplayMapDef, partyIds: ReadonlySet<string>, knownCharacterIds: ReadonlySet<string>, knownTeamResourceIds: Set<string>,
): void {
  const rawInitialActorResources: unknown = map.initialActorResources;
  if (rawInitialActorResources !== undefined && !Array.isArray(rawInitialActorResources)) {
    throw new RegistryError(`Map "${map.id}" initialActorResources 必须是数组`);
  }
  const initialActorResourceKeys = new Set<string>();
  for (const [resourceIndex, rawResource] of ((rawInitialActorResources ?? []) as unknown[]).entries()) {
    const resourcePath = `Map "${map.id}" initialActorResources[${resourceIndex}]`;
    if (!isRecord(rawResource)) throw new RegistryError(`${resourcePath} 必须是资源初值对象`);
    assertNoExtraFields(rawResource, ['characterId', 'resourceId', 'value'], resourcePath);
    if (!isNonEmptyString(rawResource.characterId)) throw new RegistryError(`${resourcePath}.characterId 必须是非空 Character ID`);
    if (!knownCharacterIds.has(rawResource.characterId)) {
      throw new RegistryError(`${resourcePath}.characterId references unknown Character "${rawResource.characterId}"`);
    }
    if (!partyIds.has(rawResource.characterId)) {
      throw new RegistryError(`${resourcePath}.characterId 必须属于 Map partyCharacterIds`);
    }
    if (!isNonEmptyString(rawResource.resourceId)) throw new RegistryError(`${resourcePath}.resourceId 必须是非空字符串`);
    if (!Number.isSafeInteger(rawResource.value) || (rawResource.value as number) < 0) {
      throw new RegistryError(`${resourcePath}.value 必须是非负安全整数`);
    }
    const key = JSON.stringify([rawResource.characterId, rawResource.resourceId]);
    if (initialActorResourceKeys.has(key)) {
      throw new RegistryError(`Map "${map.id}" initialActorResources 含重复 Character "${rawResource.characterId}" resourceId "${rawResource.resourceId}"`);
    }
    initialActorResourceKeys.add(key);
  }

  const rawInitialTeamResources: unknown = map.initialTeamResources;
  if (rawInitialTeamResources !== undefined && !Array.isArray(rawInitialTeamResources)) {
    throw new RegistryError(`Map "${map.id}" initialTeamResources 必须是数组`);
  }
  const initialTeamResourceIds = new Set<string>();
  for (const [resourceIndex, rawResource] of ((rawInitialTeamResources ?? []) as unknown[]).entries()) {
    const resourcePath = `Map "${map.id}" initialTeamResources[${resourceIndex}]`;
    if (!isRecord(rawResource)) throw new RegistryError(`${resourcePath} 必须是资源初值对象`);
    assertNoExtraFields(rawResource, ['resourceId', 'value'], resourcePath);
    if (!isNonEmptyString(rawResource.resourceId)) throw new RegistryError(`${resourcePath}.resourceId 必须是非空字符串`);
    if (!Number.isSafeInteger(rawResource.value) || (rawResource.value as number) < 0) {
      throw new RegistryError(`${resourcePath}.value 必须是非负安全整数`);
    }
    if (initialTeamResourceIds.has(rawResource.resourceId)) {
      throw new RegistryError(`Map "${map.id}" initialTeamResources 含重复 resourceId "${rawResource.resourceId}"`);
    }
    initialTeamResourceIds.add(rawResource.resourceId);
    knownTeamResourceIds.add(rawResource.resourceId);
  }

}

export function validateMapNodeActivities(
  map: GameplayMapDef, partyIds: ReadonlySet<string>, knownTeamResourceIds: ReadonlySet<string>,
  validateEncounter: (encounter: unknown, path: string) => void,
): void {
  for (const node of map.nodes) {
    const nodePath = `Map "${map.id}" Node "${node.id}"`;
    if (node.encounter !== undefined) validateEncounter(node.encounter, `${nodePath} encounter`);
    const rawActivities: unknown = node.activities;
    if (rawActivities === undefined) continue;
    if (node.encounter !== undefined) {
      throw new RegistryError(`${nodePath} 不能同时声明 encounter 与 activities`);
    }
    if (!Array.isArray(rawActivities) || rawActivities.length === 0) {
      throw new RegistryError(`${nodePath} activities 必须是非空活动数组；无活动 Node 应省略该字段`);
    }
    const activityIds = new Set<string>();
    for (const [activityIndex, rawActivity] of rawActivities.entries()) {
      const activityPath = `${nodePath} activities[${activityIndex}]`;
      if (!isRecord(rawActivity)) throw new RegistryError(`${activityPath} 必须是活动对象`);
      assertNoExtraFields(rawActivity, ['id', 'title', 'encounter', 'shop'], activityPath);
      if (!isNonEmptyString(rawActivity.id)) {
        throw new RegistryError(`${activityPath}.id 必须是非空 Node-local Activity ID`);
      }
      if (activityIds.has(rawActivity.id)) {
        throw new RegistryError(`${nodePath} activities 含重复 Activity id "${rawActivity.id}"`);
      }
      activityIds.add(rawActivity.id);
      if (rawActivity.title !== undefined && typeof rawActivity.title !== 'string') {
        throw new RegistryError(`${activityPath}.title 必须是字符串`);
      }
      if ((rawActivity.encounter === undefined) === (rawActivity.shop === undefined)) {
        throw new RegistryError(`${activityPath} 必须且只能声明 encounter 或 shop`);
      }
      if (rawActivity.encounter !== undefined) {
        validateEncounter(rawActivity.encounter, `${activityPath}.encounter`);
        const rawRoundEncounter = rawActivity.encounter as Record<string, unknown>;
        if (rawRoundEncounter.rounds !== undefined) {
          if (!Number.isSafeInteger(rawRoundEncounter.rounds) || (rawRoundEncounter.rounds as number) < 1) {
            throw new RegistryError(`${activityPath}.encounter.rounds 必须是正安全整数`);
          }
          if (rawRoundEncounter.enemies !== undefined) {
            throw new RegistryError(`${activityPath}.encounter.rounds 只允许用于没有 Enemy roster 的 Rest`);
          }
          if (rawRoundEncounter.completion !== undefined) {
            throw new RegistryError(`${activityPath}.encounter.rounds 与手动 completion 互斥`);
          }
        }
        continue;
      }
      const rawShop: unknown = rawActivity.shop;
      if (!isRecord(rawShop)) throw new RegistryError(`${activityPath}.shop 必须是对象`);
      assertNoExtraFields(rawShop, ['title', 'description', 'offers'], `${activityPath}.shop`);
      if (rawShop.title !== undefined && typeof rawShop.title !== 'string') {
        throw new RegistryError(`${activityPath}.shop.title 必须是字符串`);
      }
      if (rawShop.description !== undefined && typeof rawShop.description !== 'string') {
        throw new RegistryError(`${activityPath}.shop.description 必须是字符串`);
      }
      const rawOffers: unknown = rawShop.offers;
      if (!Array.isArray(rawOffers) || rawOffers.length === 0) {
        throw new RegistryError(`${activityPath}.shop.offers 必须是非空数组`);
      }
      const offerIds = new Set<string>();
      for (const [offerIndex, rawOffer] of rawOffers.entries()) {
        const offerPath = `${activityPath}.shop.offers[${offerIndex}]`;
        if (!isRecord(rawOffer)) throw new RegistryError(`${offerPath} 必须是商店报价对象`);
        assertNoExtraFields(rawOffer, ['id', 'name', 'description', 'costs', 'effects', 'heal'], offerPath);
        if (!isNonEmptyString(rawOffer.id)) throw new RegistryError(`${offerPath}.id 必须是非空 Shop-local Offer ID`);
        if (offerIds.has(rawOffer.id)) throw new RegistryError(`${activityPath}.shop.offers 含重复 Offer id "${rawOffer.id}"`);
        offerIds.add(rawOffer.id);
        if (!isNonEmptyString(rawOffer.name)) throw new RegistryError(`${offerPath}.name 必须是非空展示名称`);
        if (rawOffer.description !== undefined && typeof rawOffer.description !== 'string') {
          throw new RegistryError(`${offerPath}.description 必须是字符串`);
        }
        const rawCosts: unknown = rawOffer.costs;
        if (rawCosts !== undefined && !Array.isArray(rawCosts)) throw new RegistryError(`${offerPath}.costs 必须是数组`);
        const seenCostResourceIds = new Set<string>();
        for (const [costIndex, rawCost] of ((rawCosts ?? []) as unknown[]).entries()) {
          const costPath = `${offerPath}.costs[${costIndex}]`;
          if (!isRecord(rawCost)) throw new RegistryError(`${costPath} 必须是资源费用对象`);
          assertNoExtraFields(rawCost, ['resourceId', 'amount'], costPath);
          if (!isNonEmptyString(rawCost.resourceId)) throw new RegistryError(`${costPath}.resourceId 必须是非空字符串`);
          if (!Number.isSafeInteger(rawCost.amount) || (rawCost.amount as number) <= 0) {
            throw new RegistryError(`${costPath}.amount 必须是正安全整数`);
          }
          if (seenCostResourceIds.has(rawCost.resourceId)) {
            throw new RegistryError(`${offerPath}.costs 含重复 resourceId "${rawCost.resourceId}"`);
          }
          seenCostResourceIds.add(rawCost.resourceId);
          if (!knownTeamResourceIds.has(rawCost.resourceId)) {
            throw new RegistryError(`${costPath}.resourceId "${rawCost.resourceId}" 没有对应的 MapRun Team 资源余额`);
          }
        }
        const rawEffects: unknown = rawOffer.effects;
        if (rawEffects !== undefined && !Array.isArray(rawEffects)) throw new RegistryError(`${offerPath}.effects 必须是数组`);
        const seenEffectResourceIds = new Set<string>();
        for (const [effectIndex, rawEffect] of ((rawEffects ?? []) as unknown[]).entries()) {
          const effectPath = `${offerPath}.effects[${effectIndex}]`;
          if (!isRecord(rawEffect)) throw new RegistryError(`${effectPath} 必须是资源效果对象`);
          assertNoExtraFields(rawEffect, ['resourceId', 'amount'], effectPath);
          if (!isNonEmptyString(rawEffect.resourceId)) throw new RegistryError(`${effectPath}.resourceId 必须是非空字符串`);
          if (!Number.isSafeInteger(rawEffect.amount) || (rawEffect.amount as number) === 0) {
            throw new RegistryError(`${effectPath}.amount 必须是非零安全整数`);
          }
          if (seenEffectResourceIds.has(rawEffect.resourceId)) {
            throw new RegistryError(`${offerPath}.effects 含重复 resourceId "${rawEffect.resourceId}"`);
          }
          seenEffectResourceIds.add(rawEffect.resourceId);
          if (!knownTeamResourceIds.has(rawEffect.resourceId)) {
            throw new RegistryError(`${effectPath}.resourceId "${rawEffect.resourceId}" 没有对应的 MapRun Team 资源余额`);
          }
        }
        const rawHeal: unknown = rawOffer.heal;
        if (rawHeal !== undefined) {
          if (!isRecord(rawHeal)) throw new RegistryError(`${offerPath}.heal 必须是对象`);
          assertNoExtraFields(rawHeal, ['characterId', 'amount'], `${offerPath}.heal`);
          if (!isNonEmptyString(rawHeal.characterId)) throw new RegistryError(`${offerPath}.heal.characterId 必须是非空 Character ID`);
          if (!partyIds.has(rawHeal.characterId)) {
            throw new RegistryError(`${offerPath}.heal.characterId 必须属于 Map partyCharacterIds`);
          }
          if (!Number.isSafeInteger(rawHeal.amount) || (rawHeal.amount as number) <= 0) {
            throw new RegistryError(`${offerPath}.heal.amount 必须是正安全整数`);
          }
        }
      }
    }
  }
}

export function validateMapEdgeConditions(map: GameplayMapDef, knownTeamResourceIds: ReadonlySet<string>): void {
  const mapRunCounterIds = new Set((map.mapRunFacts?.counters ?? []).map(counter => counter.id));
  const mapRunFlagIds = new Set((map.mapRunFacts?.flags ?? []).map(flag => flag.id));
  const counterComparisons = new Set(['eq', 'lt', 'lte', 'gt', 'gte']);
  for (const edge of map.edges) {
    const condition = edge.condition;
    if (condition === undefined) continue;
    const edgePath = `Map "${map.id}" Edge "${edge.fromNodeId}" → "${edge.toNodeId}"`;
    if (!isRecord(condition)) throw new RegistryError(`${edgePath}.condition 必须是对象`);
    if (condition.kind === 'teamResourceAtLeast') {
      assertNoExtraFields(condition, ['kind', 'resourceId', 'amount'], `${edgePath}.condition`);
      if (!isNonEmptyString(condition.resourceId)) throw new RegistryError(`${edgePath}.condition.resourceId 必须是非空字符串`);
      if (!Number.isSafeInteger(condition.amount) || (condition.amount as number) <= 0) {
        throw new RegistryError(`${edgePath}.condition.amount 必须是正安全整数`);
      }
      if (!knownTeamResourceIds.has(condition.resourceId)) {
        throw new RegistryError(`${edgePath}.condition.resourceId "${condition.resourceId}" 没有对应的 MapRun Team 资源余额`);
      }
    } else if (condition.kind === 'counter') {
      assertNoExtraFields(condition, ['kind', 'counterId', 'comparison', 'value'], `${edgePath}.condition`);
      if (map.executionContractId !== 'AG-1') {
        throw new RegistryError(`${edgePath}.condition MapRun Fact gate 需要 executionContractId AG-1`);
      }
      if (!isNonEmptyString(condition.counterId)) throw new RegistryError(`${edgePath}.condition.counterId 必须是非空字符串`);
      if (!counterComparisons.has(String(condition.comparison))) {
        throw new RegistryError(`${edgePath}.condition.comparison 必须是 eq、lt、lte、gt 或 gte`);
      }
      if (!Number.isSafeInteger(condition.value)) throw new RegistryError(`${edgePath}.condition.value 必须是安全整数`);
      if (!mapRunCounterIds.has(condition.counterId)) {
        throw new RegistryError(`${edgePath}.condition.counterId "${condition.counterId}" 未声明为 MapRun Counter`);
      }
    } else if (condition.kind === 'flag') {
      assertNoExtraFields(condition, ['kind', 'flagId', 'value'], `${edgePath}.condition`);
      if (map.executionContractId !== 'AG-1') {
        throw new RegistryError(`${edgePath}.condition MapRun Fact gate 需要 executionContractId AG-1`);
      }
      if (!isNonEmptyString(condition.flagId)) throw new RegistryError(`${edgePath}.condition.flagId 必须是非空字符串`);
      if (typeof condition.value !== 'boolean') throw new RegistryError(`${edgePath}.condition.value 必须是 boolean`);
      if (!mapRunFlagIds.has(condition.flagId)) {
        throw new RegistryError(`${edgePath}.condition.flagId "${condition.flagId}" 未声明为 MapRun Flag`);
      }
    } else {
      throw new RegistryError(`${edgePath}.condition.kind 只支持 teamResourceAtLeast、counter 或 flag`);
    }
  }
}
