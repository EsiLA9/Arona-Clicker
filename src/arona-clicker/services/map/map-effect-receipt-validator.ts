import { type MapEffectReceiptContext, type MapEffectReceiptValidation, record, knownFields, id, safeInt, encounterMatchesScope, exact, validIdentity, type Row, rulesFor, settlementRows, settlementSource, sourceKeyFor, same, e2InstructionRefs } from "./map-effect-receipt-common";
import { validateSettlementShapes, sourceInfos, expectedSourceIdentity } from "./map-effect-receipt-sources";
import { validateStatusApplyEvidence, validateE2BatchStructures, validateE2PlanReplay } from "./map-effect-receipt-e2";
import { canonicalVisits, validateStateTrace, validatePlannedLocals } from "./map-effect-receipt-state";
import { validateResourceProjection, validatePrepareCostProjection } from "./map-effect-receipt-resource";
import { validateHpProjection, validateCurrentSnapshot } from "./map-effect-receipt-hp";
export type { MapEffectReceiptBalances, MapEffectReceiptContext, MapEffectReceiptValidation } from './map-effect-receipt-common';

/** Validate one opaque E1 receipt against the current Map/Encounter declarations. */
export function validateMapEffectCommitReceipt(value: unknown, context: MapEffectReceiptContext): MapEffectReceiptValidation {
  const errors: string[] = [];
  if (!record(value)) return { ok: false, errors: ['receipt must be an object'] };
  const receipt = value;
  const headerFields = ['programReceiptVersion', 'executionContractId', 'effectScope', 'programVisitCount', 'programVisits', 'plannedLocals', 'effectTrace'];
  if (headerFields.every(field => !Object.prototype.hasOwnProperty.call(receipt, field))) {
    return { ok: false, errors: ['receipt has no program header'] };
  }
  const rootRequired = ['requestId', 'operationId','choiceKey','commandVersion', 'resultingCommitVersion', 'nodeId', 'round', 'draftVersion', 'settlements'];
  const statusReceiptFields = ['statusReceiptVersion', 'plannedStatuses', 'statusTrace'];
  const rootOptional = ['activityId', 'enemyActions', 'ability', 'item', ...headerFields, ...statusReceiptFields];
  if (!knownFields(receipt, rootRequired, rootOptional)) errors.push('receipt has unknown or missing root fields');
  const hasStatusReceipt = statusReceiptFields.some(field => Object.prototype.hasOwnProperty.call(receipt, field));
  if (hasStatusReceipt && (!statusReceiptFields.every(field => Object.prototype.hasOwnProperty.call(receipt, field))
    || receipt.statusReceiptVersion !== 1 || !Array.isArray(receipt.plannedStatuses) || !Array.isArray(receipt.statusTrace))) {
    errors.push('Status receipt fields must be present together with version 1 and arrays');
  }
  if (!id(receipt.requestId) || !id(receipt.operationId) || typeof receipt.choiceKey !== 'string' || !receipt.choiceKey
    || !safeInt(receipt.commandVersion) || receipt.commandVersion < 0
    || !safeInt(receipt.resultingCommitVersion) || receipt.resultingCommitVersion !== receipt.commandVersion + 1
    || !id(receipt.nodeId) || !safeInt(receipt.round) || receipt.round < 1
    || !safeInt(receipt.draftVersion) || receipt.draftVersion < 0
    || (Object.prototype.hasOwnProperty.call(receipt, 'activityId') && !id(receipt.activityId))) {
    errors.push('receipt has invalid Owner version or scope fields');
  }
  if (!Array.isArray(receipt.settlements)) errors.push('receipt settlements must be an array');
  if (Object.prototype.hasOwnProperty.call(receipt, 'enemyActions') && !Array.isArray(receipt.enemyActions)) {
    errors.push('receipt enemyActions must be an array');
  }
  validateSettlementShapes(receipt, errors);
  if (receipt.programReceiptVersion !== 1 || receipt.executionContractId !== 'E1-GROUPED-1') errors.push('unsupported program receipt version or execution contract');
  if (!record(receipt.effectScope)) errors.push('effectScope must be an object');
  const scope = record(receipt.effectScope) ? receipt.effectScope : {};
  if (!id(context.runId) || scope.runId !== context.runId || scope.mapId !== context.map.id || scope.nodeId !== receipt.nodeId || scope.activityId !== (receipt.activityId ?? null)
    || scope.round !== receipt.round || !safeInt(scope.round) || scope.round < 1) errors.push('effectScope does not match the receipt scope');
  if (!encounterMatchesScope(context.map, receipt.nodeId, receipt.activityId ?? null, context.encounter)) errors.push('receipt Node/Activity does not resolve to the supplied Encounter');
  if (!Array.isArray(receipt.programVisits) || !Array.isArray(receipt.effectTrace)) return { ok: false, errors: [...errors, 'programVisits and effectTrace must be arrays'] };
  const visits = receipt.programVisits.filter(record);
  const trace = receipt.effectTrace.filter(record);
  if (visits.length !== receipt.programVisits.length || trace.length !== receipt.effectTrace.length) errors.push('programVisits/effectTrace contain malformed entries');
  if (visits.length > 4096 || receipt.programVisitCount !== visits.length) errors.push('programVisitCount is not the bounded derived visit count');
  if (!exact(scope, ['runId', 'mapId', 'nodeId', 'activityId', 'round'])) errors.push('effectScope has unknown or missing fields');
  for (const entry of trace) {
    const fields: Record<string, readonly string[]> = {
      damage: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'before', 'after', 'amount', 'delta'],
      heal: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'before', 'after', 'amount', 'delta'],
      targetSet: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'selection', 'selector', 'identities', 'repeatCount'],
      hpChange: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'before', 'after', 'delta'],
      counterAdd: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'counterId', 'before', 'after', 'delta'],
      flagSet: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'flagId', 'before', 'after'],
      resourceSettlement: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'account', 'resourceId', 'intentDelta', 'before', 'after', 'delta'],
      discountSCost: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'targetCard', 'receiver', 'amount'],
      when: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'result', 'reads'],
      statusApply: ['sourceKey', 'source', 'actionId', 'path', 'op', 'mode', 'identity', 'statusId', 'requestedStacks', 'beforeStacks', 'afterStacks', 'beforeRemainingRounds', 'afterRemainingRounds', 'beforeAppliedRound', 'beforeLastTriggeredRound', 'appliedRound', 'lastTriggeredRound'],
    };
    const allowed = fields[String(entry.op)];
    const optional = entry.op === 'damage' || entry.op === 'heal' ? ['batch'] : [];
    if (!allowed || !knownFields(entry, allowed, optional) || entry.mode !== 'program' || !id(entry.sourceKey) || !id(entry.actionId) || !id(entry.path)) errors.push('effectTrace contains an unknown shape');
    if ((entry.op === 'damage' || entry.op === 'heal') && Object.prototype.hasOwnProperty.call(entry, 'batch')) {
      if (!record(entry.batch) || !exact(entry.batch, ['targetIndex', 'hitIndex', 'targetCount', 'repeatCount'])
        || ![entry.batch.targetIndex, entry.batch.hitIndex, entry.batch.targetCount, entry.batch.repeatCount].every(safeInt)
        || entry.batch.targetIndex < 0 || entry.batch.hitIndex < 0 || entry.batch.targetCount < 0 || entry.batch.targetCount > 32
        || entry.batch.repeatCount < 0 || entry.batch.repeatCount > 8) errors.push('effectTrace contains an invalid E2 damage batch');
    }
    if (entry.op === 'targetSet' && (!['primary', 'set'].includes(String(entry.selection))
      || (entry.selector !== null && !record(entry.selector)) || !Array.isArray(entry.identities)
      || !entry.identities.every((identity: unknown) => validIdentity(identity) && ['partyCharacter', 'enemy'].includes(String((identity as Row).kind)))
      || !safeInt(entry.repeatCount) || entry.repeatCount < 0 || entry.repeatCount > 8)) errors.push('effectTrace contains an invalid TargetSet expansion');
    if (['hpChange', 'damage', 'heal', 'counterAdd', 'flagSet', 'resourceSettlement'].includes(String(entry.op)) && !validIdentity(entry.identity)) {
      errors.push('effectTrace contains an invalid identity');
    }
    if (entry.op === 'statusApply' && (!validIdentity(entry.identity) || !['partyCharacter', 'enemy'].includes(String(entry.identity.kind))
      || !record(entry.source) || !id(entry.statusId) || !safeInt(entry.requestedStacks) || entry.requestedStacks < 1
      || !safeInt(entry.beforeStacks) || entry.beforeStacks < 0 || !safeInt(entry.afterStacks) || entry.afterStacks < 1
      || !(entry.beforeRemainingRounds === null || (safeInt(entry.beforeRemainingRounds) && entry.beforeRemainingRounds > 0))
      || !safeInt(entry.afterRemainingRounds) || entry.afterRemainingRounds < 1
      || !(entry.beforeAppliedRound === null || safeInt(entry.beforeAppliedRound))
      || !(entry.beforeLastTriggeredRound === null || safeInt(entry.beforeLastTriggeredRound))
      || !safeInt(entry.appliedRound) || !(entry.lastTriggeredRound === null || safeInt(entry.lastTriggeredRound)))) {
      errors.push('effectTrace contains an invalid Status apply record');
    }
    if (entry.op === 'when' && Array.isArray(entry.reads)) for (const raw of entry.reads) {
      if (!record(raw)) { errors.push('guard contains an unknown shape'); continue; }
      const readFields: Record<string, readonly string[]> = {
        hpAtLeast: ['path', 'op', 'identity', 'current', 'value', 'result'], hpAtMost: ['path', 'op', 'identity', 'current', 'value', 'result'],
        hpRatioAtLeast: ['path', 'op', 'identity', 'current', 'cap', 'numerator', 'denominator', 'result'], hpRatioAtMost: ['path', 'op', 'identity', 'current', 'cap', 'numerator', 'denominator', 'result'],
        counter: ['path', 'op', 'identity', 'counterId', 'current', 'comparison', 'value', 'result'], flag: ['path', 'op', 'identity', 'flagId', 'current', 'value', 'result'],
        preparedTagCount: ['path', 'op', 'side', 'tag', 'count', 'comparison', 'value', 'result'],
        all: ['path', 'op', 'result'], any: ['path', 'op', 'result'], not: ['path', 'op', 'result'],
      };
      if (!readFields[String(raw.op)] || !exact(raw, readFields[String(raw.op)])) errors.push('guard contains unknown or missing fields');
    }
  }
  const infos = sourceInfos(receipt, context, errors);
  const visitRefs = new Set<string>();
  for (const visit of visits) {
    if (!id(visit.sourceKey) || !id(visit.actionId) || !id(visit.path) || visit.mode !== 'program'
      || !['prepare', 'statement', 'condition'].includes(String(visit.kind))) { errors.push('program visit has an unknown shape'); continue; }
    const info = infos.get(visit.sourceKey);
    if (!info || info.action.id !== visit.actionId || !expectedSourceIdentity(visit.source, info)) { errors.push(`program visit ${visit.path} has an invalid source/action`); continue; }
    const rule = rulesFor(info.action).get(visit.path);
    if (!rule || (visit.kind === 'prepare' && rule.op !== 'discountSCost')
      || (visit.kind === 'condition' && !rule.condition) || (visit.kind === 'statement' && !rule.instruction)) errors.push(`program visit ${visit.path} is not a declared operation`);
    const ref = `${visit.sourceKey}|${visit.actionId}|${visit.path}`;
    if (visitRefs.has(ref)) errors.push(`duplicate visit ${ref}`);
    visitRefs.add(ref);
  }
  if (hasStatusReceipt) validateStatusApplyEvidence(receipt, trace, visits, infos, context, errors);
  const sourceOrder = settlementRows(receipt).flatMap(row => {
    const source = settlementSource(row);
    return source ? [sourceKeyFor(source)] : [];
  });
  const partyIds = Array.isArray(receipt.settlements) ? receipt.settlements.filter(record).map(row => row.characterId) : [];
  if (!Array.isArray(receipt.settlements) || receipt.settlements.length !== context.map.partyCharacterIds.length
    || !same(partyIds, context.map.partyCharacterIds)) errors.push('Party settlement order does not match the fixed Map roster');
  const enemyIds = Array.isArray(receipt.enemyActions) ? receipt.enemyActions.filter(record).map(row => row.enemyId) : [];
  const declaredEnemyIds = (context.encounter.enemies ?? []).map(enemy => enemy.id);
  if ((declaredEnemyIds.length > 0 && !Array.isArray(receipt.enemyActions))
    || (Array.isArray(receipt.enemyActions) && receipt.enemyActions.length !== declaredEnemyIds.length)
    || !same(enemyIds, declaredEnemyIds)) errors.push('Enemy action order does not match the Encounter declaration');
  const expectedVisits = canonicalVisits(infos, sourceOrder, trace, receipt, context, errors);
  const visitSignature = (rows: Row[]) => rows.map(row => [row.sourceKey, row.source, row.actionId, row.path, row.kind, row.mode]);
  if (!same(visitSignature(visits), visitSignature(expectedVisits))) errors.push('programVisits do not match the complete declaration walk and E1 source order');
  const e2Refs = e2InstructionRefs(infos);
  validateE2BatchStructures(trace, infos, errors);
  validateE2PlanReplay(receipt, trace, infos, context, errors);
  const state = validateStateTrace(trace, visits, infos, receipt, context, e2Refs, errors);
  validateResourceProjection(receipt, trace, infos, context, errors);
  validatePrepareCostProjection(receipt, trace, context, errors);
  const hpRanges = validateHpProjection(receipt, trace, infos, context, errors);
  if (!record(receipt.plannedLocals) || !exact(receipt.plannedLocals, ['counters', 'flags'])
    || !record(receipt.plannedLocals.counters) || !record(receipt.plannedLocals.flags)) {
    errors.push('plannedLocals must contain only Counter and Flag records');
  } else {
    validatePlannedLocals(receipt.plannedLocals, context.encounter, errors);
    const counters = record(receipt.plannedLocals.counters) ? receipt.plannedLocals.counters : {};
    const flags = record(receipt.plannedLocals.flags) ? receipt.plannedLocals.flags : {};
    for (const [key, value] of state.known) {
      const [kind, localId] = key.split(':');
      if (kind !== 'counter' && kind !== 'flag') continue;
      const finalValue = kind === 'counter' ? record(counters[localId!]) ? counters[localId!]!.value : undefined : flags[localId!];
      if (finalValue !== value) errors.push(`plannedLocals ${key} disagrees with the last program write`);
    }
  }
  validateCurrentSnapshot(receipt, context, hpRanges, errors);
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}
