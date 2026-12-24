import { RegistryError, assertOnlyRegistryFields as assertNoExtraFields } from './registry-error';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import { isRecord, isNonEmptyString } from './plain-record';
import type { ItemDef } from '../contracts/item';
import { isTagRef } from '../../engine/core/tag';
import { validateGameplayMapEffectContext } from './gameplay-map-effect-context';
import { validateGameplayMapCandidatePools } from './gameplay-map-candidate-pools';
import { readMapActionCatalog } from './gameplay-map-action-catalog';
import { validateMapOpeningResources, validateMapNodeActivities, validateMapEdgeConditions } from './gameplay-map-node-validation';

const tendencyRoleTargetCompatible = (action: Record<string, unknown>, actorKind: 'Character' | 'Enemy'): boolean => {
  const role = action.tendencyRole;
  const targetKind = isRecord(action.target) ? action.target.kind : undefined;
  if (role === undefined || role === 'defense') return true;
  if (role === 'attack') return actorKind === 'Character' ? targetKind === 'enemy' : targetKind === 'partyCharacter';
  if (role === 'recovery') {
    return actorKind === 'Character'
      ? targetKind === 'self' || targetKind === 'partyCharacter'
      : targetKind === 'self' || targetKind === 'enemy';
  }
  return false;
};

/** Validate Map-local actions, encounter candidates, and explicit MapRun resources. */
export function validateMapActionContent(
  maps: readonly GameplayMapDef[] | undefined,
  knownCharacterIds: ReadonlySet<string>,
  knownItemTypes: ReadonlyMap<string, ItemDef['type']>,
): void {
  for (const map of maps ?? []) {
    const partyIds = new Set(map.partyCharacterIds);
    const executionContractId: unknown = map.executionContractId;
    if (executionContractId !== 'E1-GROUPED-1' && executionContractId !== 'AG-1') {
      throw new RegistryError(`Map "${map.id}" executionContractId 必须是 E1-GROUPED-1 或 AG-1`);
    }
    const isAg1 = executionContractId === 'AG-1';
    const rawPartyAgility: unknown = map.partyAgility;
    if (rawPartyAgility !== undefined) {
      if (!isAg1) throw new RegistryError(`Map "${map.id}" partyAgility 只允许用于 AG-1`);
      if (!Array.isArray(rawPartyAgility)) throw new RegistryError(`Map "${map.id}" partyAgility 必须是数组`);
      const seenPartyAgility = new Set<string>();
      for (const [agilityIndex, rawAgility] of rawPartyAgility.entries()) {
        const agilityPath = `Map "${map.id}" partyAgility[${agilityIndex}]`;
        if (!isRecord(rawAgility)) throw new RegistryError(`${agilityPath} 必须是角色敏捷对象`);
        assertNoExtraFields(rawAgility, ['characterId', 'agility'], agilityPath);
        if (!isNonEmptyString(rawAgility.characterId)) throw new RegistryError(`${agilityPath}.characterId 必须是非空 Character ID`);
        if (!knownCharacterIds.has(rawAgility.characterId)) {
          throw new RegistryError(`${agilityPath}.characterId references unknown Character "${rawAgility.characterId}"`);
        }
        if (!partyIds.has(rawAgility.characterId)) {
          throw new RegistryError(`${agilityPath}.characterId 必须属于 Map partyCharacterIds`);
        }
        if (seenPartyAgility.has(rawAgility.characterId)) {
          throw new RegistryError(`Map "${map.id}" partyAgility 含重复 Character "${rawAgility.characterId}"`);
        }
        if (!Number.isSafeInteger(rawAgility.agility) || (rawAgility.agility as number) < 0) {
          throw new RegistryError(`${agilityPath}.agility 必须是非负安全整数`);
        }
        seenPartyAgility.add(rawAgility.characterId);
      }
    }
    const { actionIds, actionEligibility, actionDefinitions, knownTeamResourceIds } =
      readMapActionCatalog(map, partyIds, knownCharacterIds, isAg1);
    const rawCandidatePools: unknown = map.candidatePools;
    if (rawCandidatePools !== undefined && !Array.isArray(rawCandidatePools)) {
      throw new RegistryError(`Map "${map.id}" candidatePools 必须是数组`);
    }
    const candidatePoolIds = new Set<string>();
    const candidatePools: Array<{ id: string; entries: unknown[] }> = [];
    for (const [poolIndex, rawPool] of ((rawCandidatePools ?? []) as unknown[]).entries()) {
      const poolPath = `Map "${map.id}" candidatePools[${poolIndex}]`;
      if (!isRecord(rawPool)) throw new RegistryError(`${poolPath} 必须是候选池对象`);
      assertNoExtraFields(rawPool, ['id', 'entries', 'gate'], poolPath);
      if (!isNonEmptyString(rawPool.id)) throw new RegistryError(`${poolPath}.id 必须是非空 Map-local Pool ID`);
      if (candidatePoolIds.has(rawPool.id)) {
        throw new RegistryError(`Map "${map.id}" 含重复 candidate Pool id "${rawPool.id}"`);
      }
      candidatePoolIds.add(rawPool.id);
      if (!Array.isArray(rawPool.entries)) throw new RegistryError(`${poolPath}.entries 必须是数组`);
      candidatePools.push({ id: rawPool.id, entries: rawPool.entries });
    }
    for (const [poolIndex, pool] of candidatePools.entries()) {
      const poolPath = `Map "${map.id}" candidatePools[${poolIndex}]`;
      for (const [entryIndex, rawEntry] of pool.entries.entries()) {
        const entryPath = `${poolPath}.entries[${entryIndex}]`;
        if (!isRecord(rawEntry)) throw new RegistryError(`${entryPath} 必须是候选来源对象`);
        if (rawEntry.kind === 'action') {
          assertNoExtraFields(rawEntry, ['kind', 'actionId', 'weight'], entryPath);
          if (!isNonEmptyString(rawEntry.actionId)) throw new RegistryError(`${entryPath}.actionId 必须是非空 Map-local Action ID`);
          if (!actionIds.has(rawEntry.actionId)) {
            throw new RegistryError(`${entryPath}.actionId 引用了 Map "${map.id}" 未定义的 Action "${rawEntry.actionId}"`);
          }
        } else if (rawEntry.kind === 'tag') {
          assertNoExtraFields(rawEntry, ['kind', 'tag', 'weight'], entryPath);
          if (typeof rawEntry.tag !== 'string' || !isTagRef(rawEntry.tag)) {
            throw new RegistryError(`${entryPath}.tag 必须是完整 TagRef`);
          }
        } else if (rawEntry.kind === 'pool') {
          assertNoExtraFields(rawEntry, ['kind', 'poolId', 'weight'], entryPath);
          if (!isNonEmptyString(rawEntry.poolId)) throw new RegistryError(`${entryPath}.poolId 必须是非空 Map-local Pool ID`);
          if (!candidatePoolIds.has(rawEntry.poolId)) {
            throw new RegistryError(`${entryPath}.poolId 引用了 Map "${map.id}" 未定义的 candidate Pool "${rawEntry.poolId}"`);
          }
        } else {
          throw new RegistryError(`${entryPath}.kind 必须是 action、tag 或 pool`);
        }
        if (!Number.isSafeInteger(rawEntry.weight) || (rawEntry.weight as number) <= 0) {
          throw new RegistryError(`${entryPath}.weight 必须是正安全整数`);
        }
      }
    }
    const validateCandidatePoolIds = (rawPoolIds: unknown, ownerPath: string): void => {
      if (rawPoolIds === undefined) return;
      if (!Array.isArray(rawPoolIds)) {
        throw new RegistryError(`${ownerPath}.candidatePoolIds 必须是 Pool ID 数组`);
      }
      const seenPoolIds = new Set<string>();
      for (const [poolIndex, rawPoolId] of rawPoolIds.entries()) {
        const poolPath = `${ownerPath}.candidatePoolIds[${poolIndex}]`;
        if (!isNonEmptyString(rawPoolId)) throw new RegistryError(`${poolPath} 必须是非空 Map-local Pool ID`);
        if (seenPoolIds.has(rawPoolId)) {
          throw new RegistryError(`${ownerPath}.candidatePoolIds 含重复 Pool ID "${rawPoolId}"`);
        }
        if (!candidatePoolIds.has(rawPoolId)) {
          throw new RegistryError(`${poolPath} 引用了 Map "${map.id}" 未定义的 candidate Pool "${rawPoolId}"`);
        }
        seenPoolIds.add(rawPoolId);
      }
    };

    validateMapOpeningResources(map, partyIds, knownCharacterIds, knownTeamResourceIds);
    const validateEncounter = (rawEncounter: unknown, encounterPath: string): void => {
      if (!isRecord(rawEncounter)) throw new RegistryError(`${encounterPath} 必须是对象`);
      assertNoExtraFields(rawEncounter,
        ['title', 'description', 'completion', 'locals', 'rounds', 'enemies', 'initialEnemyTeamResources', 'abilityActionIds', 'itemActions', 'participants'],
        encounterPath);

      const rawEnemies: unknown = rawEncounter.enemies;
      const enemyCandidateActionIds = new Set<string>();
      let isBattle = false;
      if (rawEnemies !== undefined) {
        if (!Array.isArray(rawEnemies) || rawEnemies.length === 0) {
          throw new RegistryError(`${encounterPath}.enemies 必须是非空 Enemy roster；非战斗 Encounter 应省略此字段`);
        }
        isBattle = true;
        if (rawEncounter.completion !== undefined) {
          throw new RegistryError(`${encounterPath} Battle 不允许声明手动 completion`);
        }
        const enemyIds = new Set<string>();
        for (const [enemyIndex, rawEnemy] of rawEnemies.entries()) {
          const enemyPath = `${encounterPath}.enemies[${enemyIndex}]`;
          if (!isRecord(rawEnemy)) throw new RegistryError(`${enemyPath} 必须是 Enemy 对象`);
          assertNoExtraFields(rawEnemy, ['id', 'initialHp', 'maxHp', 'agility', 'actions', 'candidatePoolIds', 'initialResources'], enemyPath);
          validateCandidatePoolIds(rawEnemy.candidatePoolIds, enemyPath);
          const rawEnemyAgility: unknown = rawEnemy.agility;
          if (rawEnemyAgility !== undefined) {
            if (!isAg1) throw new RegistryError(`${enemyPath}.agility 只允许用于 AG-1 Map`);
            if (!Number.isSafeInteger(rawEnemyAgility) || (rawEnemyAgility as number) < 0) {
              throw new RegistryError(`${enemyPath}.agility 必须是非负安全整数`);
            }
          }
          const enemyId = rawEnemy.id;
          if (!isNonEmptyString(enemyId)) {
            throw new RegistryError(`${enemyPath}.id 必须是非空 Encounter-local Enemy ID`);
          }
          if (enemyIds.has(enemyId)) throw new RegistryError(`${encounterPath}.enemies 含重复 Enemy ID "${enemyId}"`);
          enemyIds.add(enemyId);
          if (!Number.isSafeInteger(rawEnemy.maxHp) || (rawEnemy.maxHp as number) <= 0) {
            throw new RegistryError(`${enemyPath}.maxHp 必须是正安全整数`);
          }
          if (!Number.isSafeInteger(rawEnemy.initialHp)
            || (rawEnemy.initialHp as number) < 1
            || (rawEnemy.initialHp as number) > (rawEnemy.maxHp as number)) {
            throw new RegistryError(`${enemyPath}.initialHp 必须在 1..maxHp 范围内`);
          }
          const rawInitialResources: unknown = rawEnemy.initialResources;
          if (rawInitialResources !== undefined && !Array.isArray(rawInitialResources)) {
            throw new RegistryError(`${enemyPath}.initialResources 必须是资源初值数组`);
          }
          const initialResourceIds = new Set<string>();
          for (const [resourceIndex, rawResource] of ((rawInitialResources ?? []) as unknown[]).entries()) {
            const resourcePath = `${enemyPath}.initialResources[${resourceIndex}]`;
            if (!isRecord(rawResource)) throw new RegistryError(`${resourcePath} 必须是资源初值对象`);
            assertNoExtraFields(rawResource, ['resourceId', 'value'], resourcePath);
            if (!isNonEmptyString(rawResource.resourceId)) throw new RegistryError(`${resourcePath}.resourceId 必须是非空字符串`);
            if (!Number.isSafeInteger(rawResource.value) || (rawResource.value as number) < 0) {
              throw new RegistryError(`${resourcePath}.value 必须是非负安全整数`);
            }
            if (initialResourceIds.has(rawResource.resourceId)) {
              throw new RegistryError(`${enemyPath}.initialResources 含重复 resourceId "${rawResource.resourceId}"`);
            }
            initialResourceIds.add(rawResource.resourceId);
          }

          const rawCandidates: unknown = rawEnemy.actions;
          if (rawCandidates !== undefined && !Array.isArray(rawCandidates)) {
            throw new RegistryError(`${enemyPath}.actions 必须是候选 Action 数组`);
          }
          const candidateActionIds = new Set<string>();
          for (const [candidateIndex, rawCandidate] of ((rawCandidates ?? []) as unknown[]).entries()) {
            const candidatePath = `${enemyPath}.actions[${candidateIndex}]`;
            if (!isRecord(rawCandidate)) throw new RegistryError(`${candidatePath} 必须是候选 Action 对象`);
            assertNoExtraFields(rawCandidate, ['actionId', 'tendencyWeight'], candidatePath);
            const actionId = rawCandidate.actionId;
            if (!isNonEmptyString(actionId)) throw new RegistryError(`${candidatePath}.actionId 必须是非空 Map-local Action ID`);
            if (!actionIds.has(actionId)) {
              throw new RegistryError(`${candidatePath}.actionId 引用了 Map "${map.id}" 未定义的 Action "${actionId}"`);
            }
            if (candidateActionIds.has(actionId)) {
              throw new RegistryError(`${enemyPath}.actions 含重复 Action id "${actionId}"`);
            }
            candidateActionIds.add(actionId);
            enemyCandidateActionIds.add(actionId);
            if (!Number.isSafeInteger(rawCandidate.tendencyWeight) || (rawCandidate.tendencyWeight as number) <= 0) {
              throw new RegistryError(`${candidatePath}.tendencyWeight 必须是正安全整数`);
            }
            const action = actionDefinitions.get(actionId);
            if (action && !tendencyRoleTargetCompatible(action, 'Enemy')) {
              throw new RegistryError(`${candidatePath}.actionId "${actionId}" tendencyRole 与 Enemy target 不兼容`);
            }
          }
        }
      }

      const rawEnemyTeamResources: unknown = rawEncounter.initialEnemyTeamResources;
      if (rawEnemyTeamResources !== undefined) {
        if (!isBattle) throw new RegistryError(`${encounterPath}.initialEnemyTeamResources 只允许用于 Battle Encounter`);
        if (!Array.isArray(rawEnemyTeamResources)) {
          throw new RegistryError(`${encounterPath}.initialEnemyTeamResources 必须是资源初值数组`);
        }
      }
      const enemyTeamResourceIds = new Set<string>();
      for (const [resourceIndex, rawResource] of ((rawEnemyTeamResources ?? []) as unknown[]).entries()) {
        const resourcePath = `${encounterPath}.initialEnemyTeamResources[${resourceIndex}]`;
        if (!isRecord(rawResource)) throw new RegistryError(`${resourcePath} 必须是资源初值对象`);
        assertNoExtraFields(rawResource, ['resourceId', 'value'], resourcePath);
        if (!isNonEmptyString(rawResource.resourceId)) throw new RegistryError(`${resourcePath}.resourceId 必须是非空字符串`);
        if (!Number.isSafeInteger(rawResource.value) || (rawResource.value as number) < 0) {
          throw new RegistryError(`${resourcePath}.value 必须是非负安全整数`);
        }
        if (enemyTeamResourceIds.has(rawResource.resourceId)) {
          throw new RegistryError(`${encounterPath}.initialEnemyTeamResources 含重复 resourceId "${rawResource.resourceId}"`);
        }
        enemyTeamResourceIds.add(rawResource.resourceId);
        knownTeamResourceIds.add(rawResource.resourceId);
      }

      const assertActorlessSourceAction = (actionId: string, actionPath: string): void => {
        const action = actionDefinitions.get(actionId);
        if (!action) throw new RegistryError(`${actionPath} 引用了 Map "${map.id}" 未定义的 Action "${actionId}"`);
        if (enemyCandidateActionIds.has(actionId)) {
          throw new RegistryError(`${actionPath} 的 Action "${actionId}" 已属于 Enemy 行动池，不能作为 Ability / Item 来源`);
        }
        if (!Array.isArray(action.eligibleCharacterIds) || action.eligibleCharacterIds.length > 0) {
          throw new RegistryError(`${actionPath} 的 Action "${actionId}" 是 Character Action，不能作为 Ability / Item 来源`);
        }
        const target = action.target;
        if (!isRecord(target) || (target.kind !== 'enemy' && target.kind !== 'partyCharacter')) {
          throw new RegistryError(`${actionPath} 的 Action "${actionId}" 必须明确选择 enemy 或 partyCharacter target，不能使用 none / self`);
        }
        const costs: unknown = action.costs;
        if (Array.isArray(costs) && costs.length > 0) {
          throw new RegistryError(`${actionPath} 的 Action "${actionId}" 不允许额外 Action cost`);
        }
      };

      const rawAbilityActionIds: unknown = rawEncounter.abilityActionIds;
      if (rawAbilityActionIds !== undefined) {
        if (!isBattle) throw new RegistryError(`${encounterPath}.abilityActionIds 只允许用于 Battle Encounter`);
        if (!Array.isArray(rawAbilityActionIds)) throw new RegistryError(`${encounterPath}.abilityActionIds 必须是 Action ID 数组`);
        const seenAbilityIds = new Set<string>();
        for (const [abilityIndex, rawActionId] of rawAbilityActionIds.entries()) {
          const abilityPath = `${encounterPath}.abilityActionIds[${abilityIndex}]`;
          if (!isNonEmptyString(rawActionId)) throw new RegistryError(`${abilityPath} 必须是非空 Map-local Action ID`);
          if (seenAbilityIds.has(rawActionId)) throw new RegistryError(`${encounterPath}.abilityActionIds 含重复 Action ID "${rawActionId}"`);
          seenAbilityIds.add(rawActionId);
          if (!actionIds.has(rawActionId)) {
            throw new RegistryError(`${abilityPath} 引用了 Map "${map.id}" 未定义的 Action "${rawActionId}"`);
          }
          assertActorlessSourceAction(rawActionId, abilityPath);
        }
      }

      const rawItemActions: unknown = rawEncounter.itemActions;
      if (rawItemActions !== undefined) {
        if (!isBattle) throw new RegistryError(`${encounterPath}.itemActions 只允许用于 Battle Encounter`);
        if (!Array.isArray(rawItemActions)) throw new RegistryError(`${encounterPath}.itemActions 必须是 Item / Action 映射数组`);
        const mappedItemIds = new Set<string>();
        for (const [itemActionIndex, rawItemAction] of rawItemActions.entries()) {
          const itemActionPath = `${encounterPath}.itemActions[${itemActionIndex}]`;
          if (!isRecord(rawItemAction)) throw new RegistryError(`${itemActionPath} 必须是 Item / Action 映射对象`);
          assertNoExtraFields(rawItemAction, ['itemId', 'actionId'], itemActionPath);
          if (!isNonEmptyString(rawItemAction.itemId)) throw new RegistryError(`${itemActionPath}.itemId 必须是非空 Item ID`);
          if (!isNonEmptyString(rawItemAction.actionId)) throw new RegistryError(`${itemActionPath}.actionId 必须是非空 Map-local Action ID`);
          const itemType = knownItemTypes.get(rawItemAction.itemId);
          if (itemType === undefined) {
            throw new RegistryError(`${itemActionPath}.itemId 引用了未定义的 Item "${rawItemAction.itemId}"`);
          }
          if (itemType !== 'consumable') {
            throw new RegistryError(`${itemActionPath}.itemId "${rawItemAction.itemId}" 必须引用 Consumable Item`);
          }
          if (mappedItemIds.has(rawItemAction.itemId)) {
            throw new RegistryError(`${encounterPath}.itemActions 含重复 Item ID "${rawItemAction.itemId}"`);
          }
          mappedItemIds.add(rawItemAction.itemId);
          if (!actionIds.has(rawItemAction.actionId)) {
            throw new RegistryError(`${itemActionPath}.actionId 引用了 Map "${map.id}" 未定义的 Action "${rawItemAction.actionId}"`);
          }
          assertActorlessSourceAction(rawItemAction.actionId, itemActionPath);
        }
      }

      const rawParticipants: unknown = rawEncounter.participants;
      if (rawParticipants === undefined) return;
      if (!Array.isArray(rawParticipants)) throw new RegistryError(`${encounterPath}.participants 必须是数组`);

      const participantIds = new Set<string>();
      for (const [participantIndex, rawParticipant] of rawParticipants.entries()) {
        const participantPath = `${encounterPath}.participants[${participantIndex}]`;
        if (!isRecord(rawParticipant)) throw new RegistryError(`${participantPath} 必须是参与者对象`);
        assertNoExtraFields(rawParticipant, ['characterId', 'actions', 'candidatePoolIds'], participantPath);
        validateCandidatePoolIds(rawParticipant.candidatePoolIds, participantPath);
        const characterId = rawParticipant.characterId;
        if (!isNonEmptyString(characterId)) throw new RegistryError(`${participantPath}.characterId 必须是非空 Character ID`);
        if (!knownCharacterIds.has(characterId)) {
          throw new RegistryError(`${participantPath}.characterId references unknown Character "${characterId}"`);
        }
        if (!partyIds.has(characterId)) {
          throw new RegistryError(`${participantPath}.characterId 必须属于 Map partyCharacterIds`);
        }
        if (participantIds.has(characterId)) {
          throw new RegistryError(`${encounterPath}.participants 含重复 Character "${characterId}"`);
        }
        participantIds.add(characterId);

        const rawCandidates: unknown = rawParticipant.actions;
        if (!Array.isArray(rawCandidates)) throw new RegistryError(`${participantPath}.actions 必须是数组`);
        const candidateActionIds = new Set<string>();
        for (const [candidateIndex, rawCandidate] of rawCandidates.entries()) {
          const candidatePath = `${participantPath}.actions[${candidateIndex}]`;
          if (!isRecord(rawCandidate)) throw new RegistryError(`${candidatePath} 必须是候选 Action 对象`);
          assertNoExtraFields(rawCandidate, ['actionId', 'tendencyWeight'], candidatePath);
          const actionId = rawCandidate.actionId;
          if (!isNonEmptyString(actionId)) throw new RegistryError(`${candidatePath}.actionId 必须是非空 Map-local Action ID`);
          if (!actionIds.has(actionId)) {
            throw new RegistryError(`${candidatePath}.actionId 引用了 Map "${map.id}" 未定义的 Action "${actionId}"`);
          }
          if (candidateActionIds.has(actionId)) {
            throw new RegistryError(`${participantPath}.actions 含重复 Action id "${actionId}"`);
          }
          candidateActionIds.add(actionId);
          if (!Number.isSafeInteger(rawCandidate.tendencyWeight) || (rawCandidate.tendencyWeight as number) <= 0) {
            throw new RegistryError(`${candidatePath}.tendencyWeight 必须是正安全整数`);
          }
          if (!actionEligibility.get(actionId)?.has(characterId)) {
            throw new RegistryError(`${candidatePath}.actionId "${actionId}" 不允许 Character "${characterId}" 执行`);
          }
          const action = actionDefinitions.get(actionId);
          if (action && !tendencyRoleTargetCompatible(action, 'Character')) {
            throw new RegistryError(`${candidatePath}.actionId "${actionId}" tendencyRole 与 Character target 不兼容`);
          }
          if (isRecord(action?.target) && action.target.kind === 'enemy' && !isBattle) {
            throw new RegistryError(`${candidatePath}.actionId "${actionId}" 选择 Enemy target 但 Encounter 没有 Battle roster`);
          }
        }
      }
    };

    validateMapNodeActivities(map, partyIds, knownTeamResourceIds, validateEncounter);
    validateMapEdgeConditions(map, knownTeamResourceIds);
    try {
      validateGameplayMapCandidatePools(map);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new RegistryError(`Map "${map.id}" ${detail}`);
    }
    const effectContextIssues = validateGameplayMapEffectContext(map);
    if (effectContextIssues.length > 0) {
      const issue = effectContextIssues[0];
      throw new RegistryError(`${issue.path}: ${issue.message}`);
    }
  }
}
