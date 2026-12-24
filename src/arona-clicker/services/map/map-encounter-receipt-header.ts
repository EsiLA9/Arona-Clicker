import { type MapRunPartyMember } from "../../contracts/map/map-run";
import { gameplayMapUsesShieldAdd, gameplayMapUsesDamageReduction, gameplayMapUsesDamageProtection, gameplayMapUsesStatusConsume, gameplayMapUsesStatusRemoveCategory } from "../../../data-services/validation/gameplay-map-effect-context";
import { type ResolvedMap } from "./map-run-model";
import { isRecord, isNonEmptyId, gameplayMapUsesMapRunStatus, gameplayMapUsesStatusDamageReward, gameplayMapUsesStatusRemove, gameplayMapStatusReceiptVersion, validChoiceKey } from "./map-run-facts";
import { resolveNodeEncounter } from "./map-run-node";


/** Strict receipt envelope including the historical status/scheduler versions.
 * Resolves exact Node/Activity but does not reconstruct a settlement or install a Run. */
export function readEncounterReceiptHeader(value:unknown,definition:ResolvedMap,expectedNodeId:string|null,
 party:readonly MapRunPartyMember[],encounterRound:number|null,commitVersion:number,activityId:string|undefined){
  if (!isRecord(value) || value.executionContractId !== definition.executionContractId) return null;
  const keys = Object.keys(value);
  const receiptNodeId = typeof value.nodeId === 'string' ? value.nodeId : null;
  const programReceiptFields = [
    'programReceiptVersion', 'effectScope', 'programVisitCount',
    'programVisits', 'plannedLocals', 'effectTrace',
  ] as const;
  const modifierReceiptFields = ['cardEffectModifierReceipts'] as const;
  const schedulerReceiptFields = [
    'schedulerFormatVersion', 'schedulerStartSnapshot', 'schedulerTerminal', 'executionSequence', 'plannedMapRunFacts',
    'plannedEffectRandomState', 'shieldReceiptVersion', 'shieldStart', 'plannedShields', 'shieldTrace',
    'triggerReceiptVersion', 'triggerTrace', 'statusExpiryTriggerTrace', 'statusDamageTriggerTrace',
  ] as const;
  const statusReceiptFields = ['statusReceiptVersion', 'plannedStatuses', 'statusTrace', 'statusRemoveTrace', 'statusConsumeTrace', 'statusCategoryRemoveTrace', 'plannedMapRunStatuses'] as const;
  const baseStatusReceiptFields = ['statusReceiptVersion', 'plannedStatuses', 'statusTrace'] as const;
  const hasStatusReceipt = statusReceiptFields.some(field => Object.prototype.hasOwnProperty.call(value, field));
  const ag1StatusReceipt = definition.executionContractId === 'AG-1';
  const hasEnemyActions = Object.prototype.hasOwnProperty.call(value, 'enemyActions');
  const hasAbility = Object.prototype.hasOwnProperty.call(value, 'ability');
  const hasItem = Object.prototype.hasOwnProperty.call(value, 'item');
  const hasActivityId = Object.prototype.hasOwnProperty.call(value, 'activityId');
  const hasTriggerVersion = Object.prototype.hasOwnProperty.call(value, 'triggerReceiptVersion');
  const hasActionTriggerTrace = Object.prototype.hasOwnProperty.call(value, 'triggerTrace');
  const hasStatusExpiryTriggerTrace = Object.prototype.hasOwnProperty.call(value, 'statusExpiryTriggerTrace');
  const hasStatusDamageTriggerTrace = Object.prototype.hasOwnProperty.call(value, 'statusDamageTriggerTrace');
  const shieldMap = gameplayMapUsesShieldAdd(definition);
  const damageReductionMap = gameplayMapUsesDamageReduction(definition);
  const damageProtectionMap = gameplayMapUsesDamageProtection(definition);
  if (keys.length < 10 || keys.length > (shieldMap ? 41 : 37) + (gameplayMapUsesMapRunStatus(definition) ? 1 : 0)
    + (gameplayMapUsesStatusDamageReward(definition) ? 1 : 0) || keys.some(key => ![
    'requestId', 'operationId', 'choiceKey', 'commandVersion', 'resultingCommitVersion', 'nodeId', 'activityId', 'round', 'draftVersion', 'settlements', 'enemyActions', 'ability', 'item',
    'executionContractId', ...programReceiptFields, ...modifierReceiptFields, ...statusReceiptFields, ...schedulerReceiptFields,
  ].includes(key))
    || (hasStatusReceipt && baseStatusReceiptFields.some(field => !Object.prototype.hasOwnProperty.call(value, field)))
    || (hasStatusReceipt && ![1, 2, 3, 4, 5, 6, 7].includes(value.statusReceiptVersion as number))
    || (hasStatusReceipt && value.statusReceiptVersion === 1
      && (Object.prototype.hasOwnProperty.call(value, 'statusRemoveTrace')
        || Object.prototype.hasOwnProperty.call(value, 'statusConsumeTrace')
        || Object.prototype.hasOwnProperty.call(value, 'statusCategoryRemoveTrace')))
    || (hasStatusReceipt && value.statusReceiptVersion === 2
      && (!Array.isArray(value.statusRemoveTrace) || Object.prototype.hasOwnProperty.call(value, 'statusConsumeTrace')
        || Object.prototype.hasOwnProperty.call(value, 'statusCategoryRemoveTrace')))
    || (hasStatusReceipt && value.statusReceiptVersion === 3
      && (!Array.isArray(value.statusRemoveTrace) || !Array.isArray(value.statusConsumeTrace)
        || Object.prototype.hasOwnProperty.call(value, 'statusCategoryRemoveTrace')))
    || (hasStatusReceipt && value.statusReceiptVersion === 4
      && (!Array.isArray(value.statusRemoveTrace) || !Array.isArray(value.statusConsumeTrace)
        || !Array.isArray(value.statusCategoryRemoveTrace)))
    || (hasStatusReceipt && value.statusReceiptVersion === 5
      && (!Array.isArray(value.statusRemoveTrace) || !Array.isArray(value.statusConsumeTrace)
        || !Array.isArray(value.statusCategoryRemoveTrace)))
    || (hasStatusReceipt && value.statusReceiptVersion === 6
      && (!Array.isArray(value.statusRemoveTrace) || !Array.isArray(value.statusConsumeTrace)
        || !Array.isArray(value.statusCategoryRemoveTrace) || !damageProtectionMap))
    || (hasStatusReceipt && value.statusReceiptVersion === 7
      && (!gameplayMapUsesMapRunStatus(definition) || !Array.isArray(value.plannedMapRunStatuses)
        || !Array.isArray(value.statusRemoveTrace) || !Array.isArray(value.statusConsumeTrace)
        || !Array.isArray(value.statusCategoryRemoveTrace)))
    || (hasStatusReceipt && value.statusReceiptVersion !== 7 && Object.prototype.hasOwnProperty.call(value, 'plannedMapRunStatuses'))
    || (hasStatusReceipt && gameplayMapUsesMapRunStatus(definition) && value.statusReceiptVersion !== 7)
    || (hasStatusReceipt && value.statusReceiptVersion === 7 && !gameplayMapUsesMapRunStatus(definition))
    || (hasStatusReceipt && !ag1StatusReceipt && value.statusReceiptVersion !== 1)
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 3
      && (!gameplayMapUsesStatusConsume(definition) || gameplayMapUsesStatusRemoveCategory(definition)))
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 4
      && !gameplayMapUsesStatusRemoveCategory(definition))
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 5 && !damageReductionMap)
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 5 && damageProtectionMap)
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 6 && !damageProtectionMap)
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 2
      && (!gameplayMapUsesStatusRemove(definition) || gameplayMapUsesStatusConsume(definition)))
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion === 1
      && (gameplayMapUsesStatusRemove(definition) || gameplayMapUsesStatusConsume(definition)
        || gameplayMapUsesStatusRemoveCategory(definition) || damageReductionMap || damageProtectionMap))
    || (hasStatusReceipt && ag1StatusReceipt && value.statusReceiptVersion !== gameplayMapStatusReceiptVersion(definition))
    || (hasStatusReceipt && (!Array.isArray(value.plannedStatuses) || !Array.isArray(value.statusTrace)))
    || ((definition.statuses?.length ?? 0) > 0 && !hasStatusReceipt)
    || (hasTriggerVersion !== hasActionTriggerTrace)
    || (hasTriggerVersion && value.triggerReceiptVersion !== 1 && value.triggerReceiptVersion !== 2 && value.triggerReceiptVersion !== 3 && value.triggerReceiptVersion !== 4)
    || (hasTriggerVersion && value.triggerReceiptVersion === 1
      && (!Array.isArray(value.triggerTrace) || value.triggerTrace.length === 0 || hasStatusExpiryTriggerTrace))
    || (hasTriggerVersion && value.triggerReceiptVersion === 2
      && (!Array.isArray(value.triggerTrace) || !Array.isArray(value.statusExpiryTriggerTrace)
        || value.statusExpiryTriggerTrace.length === 0
        || value.triggerTrace.some((entry: unknown) => isRecord(entry) && entry.event === 'enemyDefeated')))
    || (hasTriggerVersion && value.triggerReceiptVersion === 3
      && (!Array.isArray(value.triggerTrace) || !value.triggerTrace.some((entry: unknown) => isRecord(entry) && entry.event === 'enemyDefeated')
        || !Array.isArray(value.statusExpiryTriggerTrace)))
    || (hasTriggerVersion && value.triggerReceiptVersion === 4
      && (!gameplayMapUsesStatusDamageReward(definition) || !Array.isArray(value.triggerTrace)
        || !Array.isArray(value.statusExpiryTriggerTrace) || !Array.isArray(value.statusDamageTriggerTrace)))
    || (hasTriggerVersion && value.triggerReceiptVersion !== 4 && hasStatusDamageTriggerTrace)
    || (hasTriggerVersion && value.triggerReceiptVersion !== 4 && gameplayMapUsesStatusDamageReward(definition))
    || (!hasTriggerVersion && hasStatusExpiryTriggerTrace)
    || (!hasTriggerVersion && hasStatusDamageTriggerTrace)
    || !isNonEmptyId(value.requestId) || !isNonEmptyId(value.operationId) || !validChoiceKey(value.choiceKey)
    || !Number.isSafeInteger(value.commandVersion) || (value.commandVersion as number) < 0
    || !Number.isSafeInteger(value.resultingCommitVersion)
    || value.resultingCommitVersion !== (value.commandVersion as number) + 1
    || value.resultingCommitVersion !== commitVersion
    || !isNonEmptyId(receiptNodeId)
    || (expectedNodeId !== null && receiptNodeId !== expectedNodeId)
    || hasActivityId !== (activityId !== undefined)
    || (hasActivityId && value.activityId !== activityId)
    || !Number.isSafeInteger(value.round) || (value.round as number) < 1
    || (encounterRound !== null && value.round !== encounterRound - 1)
    || !Number.isSafeInteger(value.draftVersion) || (value.draftVersion as number) < 0
    || !Array.isArray(value.settlements) || value.settlements.length !== party.length
    || (hasEnemyActions && !Array.isArray(value.enemyActions))) return null;

  const node = definition.nodes.find(candidate => candidate.id === receiptNodeId);
  const encounterDef = resolveNodeEncounter(node, activityId);
  if (!node || !encounterDef) return null;
  const hasSchedulerReceipt = schedulerReceiptFields.some(field => Object.prototype.hasOwnProperty.call(value, field));
  return {value:value as Record<string,unknown>&{requestId:string;operationId:string;choiceKey:string;settlements:unknown[]},receiptNodeId:receiptNodeId!,encounterDef,hasSchedulerReceipt,hasEnemyActions,hasAbility,hasItem,hasStatusReceipt,programReceiptFields};
}
