import { RegistryError, assertOnlyRegistryFields as assertNoExtraFields } from './registry-error';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import { isRecord, isNonEmptyString } from './plain-record';
import { isTagRef } from '../../engine/core/tag';

const containsOp = (value: unknown, op: string): boolean => {
  if (Array.isArray(value)) return value.some(child => containsOp(child, op));
  if (!isRecord(value)) return false;
  return value.op === op || Object.values(value).some(child => containsOp(child, op));
};
const isResourceScope = (value: unknown): value is 'actor' | 'team' =>
  value === 'actor' || value === 'team';
const targetKinds = new Set(['none', 'self', 'partyCharacter', 'enemy', 'card']);

/** Validate author declarations in order, while building facts used by encounters and shops. */
export function readMapActionCatalog(
  map: GameplayMapDef, partyIds: ReadonlySet<string>, knownCharacterIds: ReadonlySet<string>, isAg1: boolean,
) {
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
  return { actionIds, actionEligibility, actionDefinitions, knownTeamResourceIds };
}
