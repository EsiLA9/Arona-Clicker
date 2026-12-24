import { RegistryError } from './registry-error';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import { isRecord } from './plain-record';
import type { ItemDef } from '../contracts/item';
import { isTagRef } from '../../engine/core/tag';
import { validateGameplayMapEffectContext } from './gameplay-map-effect-context';
import { validateGameplayMapCandidatePools } from './gameplay-map-candidate-pools';

/** Validate Map-local actions, encounter candidates, and explicit MapRun resources. */
export function validateMapActionContent(
  maps: readonly GameplayMapDef[] | undefined,
  knownCharacterIds: ReadonlySet<string>,
  knownItemTypes: ReadonlyMap<string, ItemDef['type']>,
): void {
  const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;
  const containsOp = (value: unknown, op: string): boolean => {
    if (Array.isArray(value)) return value.some(child => containsOp(child, op));
    if (!isRecord(value)) return false;
    return value.op === op || Object.values(value).some(child => containsOp(child, op));
  };
  const isResourceScope = (value: unknown): value is 'actor' | 'team' =>
    value === 'actor' || value === 'team';
  const targetKinds = new Set(['none', 'self', 'partyCharacter', 'enemy', 'card']);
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
  const assertNoExtraFields = (
    value: Record<string, unknown>,
    allowedFields: readonly string[],
    path: string,
  ): void => {
    const allowed = new Set(allowedFields);
    const extraField = Object.keys(value).find(field => !allowed.has(field));
    if (extraField !== undefined) {
      throw new RegistryError(`${path} 含合同外字段 "${extraField}"`);
    }
  };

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
    const rawActions: unknown = map.actions;
    if (rawActions !== undefined && !Array.isArray(rawActions)) {
      throw new RegistryError(`Map "${map.id}" actions 必须是数组`);
    }

    const actionIds = new Set<string>();
    const actionEligibility = new Map<string, Set<string>>();
    const actionDefinitions = new Map<string, Record<string, unknown>>();
    /** Team resource IDs that receive a MapRun balance from Actions or initial values. */
    const knownTeamResourceIds = new Set<string>();
    for (const [actionIndex, rawAction] of ((rawActions ?? []) as unknown[]).entries()) {
      const actionPath = `Map "${map.id}" actions[${actionIndex}]`;
      if (!isRecord(rawAction)) throw new RegistryError(`${actionPath} 必须是 Action 对象`);
      assertNoExtraFields(rawAction, [
        'id', 'name', 'description', 'agility', 'tags', 'eligibleCharacterIds', 'target', 'tendencyRole',
          'costs', 'effectProgram', 'additionalTarget',
      ], actionPath);

        const rawAdditionalTarget: unknown = rawAction.additionalTarget;
        if (rawAdditionalTarget !== undefined) {
          if (!isAg1) throw new RegistryError(`${actionPath}.additionalTarget 只允许用于 AG-1 Map`);
          if (rawAdditionalTarget !== 'partyCharacter' && rawAdditionalTarget !== 'enemy') {
            throw new RegistryError(`${actionPath}.additionalTarget 必须是 partyCharacter 或 enemy`);
          }
          const primaryTarget = isRecord(rawAction.target) ? rawAction.target.kind : undefined;
          if (primaryTarget !== 'partyCharacter' && primaryTarget !== 'enemy') {
            throw new RegistryError(`${actionPath}.additionalTarget requires a partyCharacter or enemy unit target`);
          }
        }

      const rawActionAgility: unknown = rawAction.agility;
      if (rawActionAgility !== undefined) {
        if (!isAg1) throw new RegistryError(`${actionPath}.agility 只允许用于 AG-1 Map`);
        if (!isRecord(rawActionAgility)) throw new RegistryError(`${actionPath}.agility 必须是 base / max 对象`);
        assertNoExtraFields(rawActionAgility, ['base', 'max'], `${actionPath}.agility`);
        if (!Number.isSafeInteger(rawActionAgility.base) || (rawActionAgility.base as number) < 0) {
          throw new RegistryError(`${actionPath}.agility.base 必须是非负安全整数`);
        }
        if (!Number.isSafeInteger(rawActionAgility.max) || (rawActionAgility.max as number) < 0) {
          throw new RegistryError(`${actionPath}.agility.max 必须是非负安全整数`);
        }
        if ((rawActionAgility.base as number) > (rawActionAgility.max as number)) {
          throw new RegistryError(`${actionPath}.agility.base 不能大于 max`);
        }
      }

      const actionId = rawAction.id;
      if (!isNonEmptyString(actionId)) throw new RegistryError(`${actionPath}.id 必须是非空 Map-local Action ID`);
      if (actionIds.has(actionId)) throw new RegistryError(`Map "${map.id}" 含重复 Action id "${actionId}"`);
      actionIds.add(actionId);
      actionDefinitions.set(actionId, rawAction);

      if (!isNonEmptyString(rawAction.name)) throw new RegistryError(`${actionPath}.name 必须是非空展示名称`);
      if (rawAction.description !== undefined && typeof rawAction.description !== 'string') {
        throw new RegistryError(`${actionPath}.description 必须是字符串`);
      }
      const rawTags: unknown = rawAction.tags;
      if (rawTags !== undefined && !Array.isArray(rawTags)) {
        throw new RegistryError(`${actionPath}.tags 必须是完整 TagRef 数组`);
      }
      const seenActionTags = new Set<string>();
      for (const [tagIndex, rawTag] of ((rawTags ?? []) as unknown[]).entries()) {
        if (typeof rawTag !== 'string' || !isTagRef(rawTag)) {
          throw new RegistryError(`${actionPath}.tags[${tagIndex}] 必须是完整 TagRef`);
        }
        if (seenActionTags.has(rawTag)) {
          throw new RegistryError(`${actionPath}.tags 含重复 TagRef "${rawTag}"`);
        }
        seenActionTags.add(rawTag);
      }

      const rawEligibleCharacterIds = rawAction.eligibleCharacterIds;
      if (!Array.isArray(rawEligibleCharacterIds)) {
        throw new RegistryError(`${actionPath}.eligibleCharacterIds 必须是 Character ID 数组；actorless Action 使用空数组`);
      }
      const eligibleCharacterIds = new Set<string>();
      for (const [eligibleIndex, characterId] of rawEligibleCharacterIds.entries()) {
        const eligiblePath = `${actionPath}.eligibleCharacterIds[${eligibleIndex}]`;
        if (!isNonEmptyString(characterId)) throw new RegistryError(`${eligiblePath} 必须是非空 Character ID`);
        if (eligibleCharacterIds.has(characterId)) throw new RegistryError(`${actionPath}.eligibleCharacterIds 含重复 Character "${characterId}"`);
        if (!knownCharacterIds.has(characterId)) throw new RegistryError(`${eligiblePath} references unknown Character "${characterId}"`);
        if (!partyIds.has(characterId)) throw new RegistryError(`${eligiblePath} 必须属于 Map partyCharacterIds`);
        eligibleCharacterIds.add(characterId);
      }
      actionEligibility.set(actionId, eligibleCharacterIds);

      const rawProgram: unknown = rawAction.effectProgram;
      const prepareLeaves = isRecord(rawProgram) && Array.isArray(rawProgram.prepare) ? rawProgram.prepare : [];
      const hasPrepare = prepareLeaves.length > 0;
      const resolveRows = isRecord(rawProgram) && Array.isArray(rawProgram.resolve) ? rawProgram.resolve : [];
      const hasRevive = containsOp(resolveRows, 'revive');
      const target = rawAction.target;
      if (!isRecord(target)) {
        throw new RegistryError(`${actionPath}.target 必须是目标规则对象`);
      }
      assertNoExtraFields(target, target.kind === 'card'
        ? ['kind', 'side', 'preference']
        : target.kind === 'partyCharacter' ? ['kind', 'preference', 'includeDefeated'] : ['kind', 'preference'], `${actionPath}.target`);
      if (typeof target.kind !== 'string' || !targetKinds.has(target.kind)) {
        throw new RegistryError(`${actionPath}.target.kind 必须是 none、self、partyCharacter、enemy 或 card`);
      }
      if (target.preference !== undefined) {
        const allowedPreferences = target.kind === 'enemy' || target.kind === 'partyCharacter'
          ? ['stableOrder', 'lowestHpRatio', 'highestMissingHpRatio']
            : target.kind === 'card'
              ? ['stableOrder']
              : [];
        if (typeof target.preference !== 'string' || !allowedPreferences.includes(target.preference)) {
          throw new RegistryError(`${actionPath}.target.preference 与 target.kind 不兼容`);
        }
      }
      if (target.kind === 'partyCharacter' && target.includeDefeated !== undefined
        && typeof target.includeDefeated !== 'boolean') {
        throw new RegistryError(`${actionPath}.target.includeDefeated 必须是 boolean`);
      }
      if (target.kind === 'partyCharacter' && target.includeDefeated !== undefined && !isAg1) {
        throw new RegistryError(`${actionPath}.target.includeDefeated 只允许用于 AG-1 Map`);
      }
      if (target.kind !== 'partyCharacter' && target.includeDefeated !== undefined) {
        throw new RegistryError(`${actionPath}.target.includeDefeated 只允许用于 partyCharacter`);
      }
      if (target.kind === 'partyCharacter' && target.includeDefeated === true) {
        if (!isAg1) throw new RegistryError(`${actionPath}.target.includeDefeated 只允许用于 AG-1 Map`);
        if (!hasRevive) throw new RegistryError(`${actionPath}.target.includeDefeated requires a revive statement`);
      }
      if (hasRevive && (target.kind !== 'partyCharacter' || target.includeDefeated !== true)) {
        throw new RegistryError(`${actionPath}.effectProgram revive requires target.kind partyCharacter and includeDefeated true`);
      }
      const tendencyRole = rawAction.tendencyRole;
      if (tendencyRole !== undefined
        && (typeof tendencyRole !== 'string' || !['recovery', 'defense', 'attack'].includes(tendencyRole))) {
        throw new RegistryError(`${actionPath}.tendencyRole 必须是 recovery、defense 或 attack`);
      }
      if (target.kind === 'card' && (typeof target.side !== 'string' || !['self', 'ally', 'opponent', 'any'].includes(target.side))) {
        throw new RegistryError(`${actionPath}.target.side 必须是 self、ally、opponent 或 any`);
      }
      const isCardModifierSource = containsOp(resolveRows, 'cardEffectModifier');
      if (containsOp(resolveRows, 'shieldAdd') && !isAg1) {
        throw new RegistryError(`${actionPath}.effectProgram shieldAdd 只允许用于 AG-1 Map`);
      }
        if (containsOp(resolveRows, 'statusConsume') && !isAg1) {
          throw new RegistryError(`${actionPath}.effectProgram statusConsume 只允许用于 AG-1 Map`);
        }
      if (containsOp(resolveRows, 'statusRemoveCategory') && !isAg1) {
        throw new RegistryError(`${actionPath}.effectProgram statusRemoveCategory 只允许用于 AG-1 Map`);
      }
      if (hasRevive && !isAg1) {
        throw new RegistryError(`${actionPath}.effectProgram revive 只允许用于 AG-1 Map`);
      }
      if (target.kind === 'card' && !hasPrepare && !isCardModifierSource) {
        throw new RegistryError(`${actionPath} card target 必须声明 effectProgram.prepare`);
      }

      const rawCosts: unknown = rawAction.costs;
      if (rawCosts !== undefined && !Array.isArray(rawCosts)) {
        throw new RegistryError(`${actionPath}.costs 必须是数组`);
      }
      const costKeys = new Set<string>();
      for (const [costIndex, rawCost] of ((rawCosts ?? []) as unknown[]).entries()) {
        const costPath = `${actionPath}.costs[${costIndex}]`;
        if (!isRecord(rawCost)) throw new RegistryError(`${costPath} 必须是资源费用对象`);
        assertNoExtraFields(rawCost, ['scope', 'resourceId', 'amount'], costPath);
        if (!isResourceScope(rawCost.scope)) throw new RegistryError(`${costPath}.scope 必须是 actor 或 team`);
        if (!isNonEmptyString(rawCost.resourceId)) throw new RegistryError(`${costPath}.resourceId 必须是非空字符串`);
        if (!Number.isSafeInteger(rawCost.amount) || (rawCost.amount as number) <= 0) {
          throw new RegistryError(`${costPath}.amount 必须是正安全整数`);
        }
        const key = JSON.stringify([rawCost.scope, rawCost.resourceId]);
        if (costKeys.has(key)) throw new RegistryError(`${actionPath}.costs 含重复 ${rawCost.scope} resourceId "${rawCost.resourceId}"`);
        costKeys.add(key);
        if (rawCost.scope === 'team') knownTeamResourceIds.add(rawCost.resourceId);
      }


    }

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
