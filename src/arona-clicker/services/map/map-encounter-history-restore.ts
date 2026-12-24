import { type MapRunPartyMember, type MapRunEncounterCommitReceipt, type MapRunPartyHp, type MapRunActorResourceBalance, type MapRunTeamResourceBalance, type MapRunFactState, type MapRunEncounterSnapshot } from "../../contracts/map/map-run";
import { type GameplayEncounterDef } from "../../../data-services/contracts/gameplay-map";
import { type MapEffectReceiptContext, type MapEffectReceiptBalances } from "./map-effect-receipt-validator";
import { gameplayMapUsesShieldAdd } from "../../../data-services/validation/gameplay-map-effect-context";
import { mapEncounterChoiceKey } from "./map-encounter-confirmation";
import { copyMapRunStatusInstances } from "./map-encounter-statuses";
import { copyMapEffectRandomState } from "./gameplay-b-effect-rng";
import { type ResolvedMap, type MutableMapRun, type MapRunEncounterCommitPlan } from "./map-run-model";
import { isRecord, restoreMapRunFacts, gameplayMapUsesMapRunStatus, restoreMapRunStatuses, copyMapRunFacts } from "./map-run-facts";
import { initialResourceBalances, restorePartyHp, restoreActorResourceBalances, restoreTeamResourceBalances, restoreAgilitySnapshot, initialPartyAgility, actorResourceKey } from "./map-run-resources";
import { restoreShieldLedger, copyShieldLedger, freezeShieldTraceEntry, freezeTriggerTraceEntry, freezeStatusExpiryTriggerTraceEntry, freezeDamageRewardStatus } from "./map-run-snapshot";
import { resolveAg1EncounterCommitPlan } from "./map-ag1-encounter-plan";

import { sameReceiptValue } from './map-restore-equality';
type DecodeHistoricalEncounter=(value:unknown,definition:ResolvedMap,expectedNodeId:string,
 party:readonly MapRunPartyMember[],partyHp:readonly MapRunPartyHp[],actorResources:readonly MapRunActorResourceBalance[],
 teamResources:readonly MapRunTeamResourceBalance[],playerCost:number,commitVersion:number,runId:string,
 activityId?:string,rootMapRunFacts?:MapRunFactState)=>MapRunEncounterSnapshot|null;

/** Rebuild the frozen AG-1 starting owner and replay the existing historical scheduler proof.
 * This is not the E1 independent validator and never publishes a MapRun. */
export function restoreAg1EncounterCommitReceipt(
  decodeHistoricalEncounter:DecodeHistoricalEncounter,
  value: Record<string, unknown>,
  definition: ResolvedMap,
  encounterDef: GameplayEncounterDef,
  nodeId: string,
  party: readonly MapRunPartyMember[],
  commitVersion: number,
  runId: string,
  activityId: string | undefined,
  currentEncounter: MapEffectReceiptContext['currentEncounter'] | undefined,
  currentBalances: MapEffectReceiptBalances | undefined,
  currentShields?: unknown,
): MapRunEncounterCommitReceipt | null {
  const start = value.schedulerStartSnapshot;
  const shieldMap = gameplayMapUsesShieldAdd(definition);
  const schedulerKeys = ['schedulerFormatVersion', 'schedulerStartSnapshot', 'schedulerTerminal', 'executionSequence',
    'plannedEffectRandomState', ...(shieldMap ? ['shieldReceiptVersion', 'shieldStart', 'plannedShields', 'shieldTrace'] : [])];
  const startFactState = restoreMapRunFacts(start, definition);
  const startRootKeys = ['runId', 'mapId', 'party', 'partyAgility', 'partyHp', 'playerCost', 'actorResources', 'teamResources', 'encounter',
    ...(definition.mapRunFacts === undefined ? [] : ['mapRunFacts']),
    ...(gameplayMapUsesMapRunStatus(definition) ? ['mapRunStatuses'] : [])];
  const receiptKeys = [
    'requestId', 'operationId', 'choiceKey', 'commandVersion', 'resultingCommitVersion', 'nodeId', 'activityId', 'round', 'draftVersion',
    'settlements', 'enemyActions', 'ability', 'item', 'executionContractId', ...schedulerKeys,
    'plannedMapRunFacts', 'plannedEffectRandomState', 'programReceiptVersion', 'effectScope', 'programVisitCount', 'programVisits', 'plannedLocals', 'effectTrace',
    'cardEffectModifierReceipts', 'statusReceiptVersion', 'plannedStatuses', 'statusTrace', 'statusRemoveTrace', 'statusConsumeTrace', 'statusCategoryRemoveTrace',
    ...(gameplayMapUsesMapRunStatus(definition) ? ['plannedMapRunStatuses'] : []),
    'triggerReceiptVersion', 'triggerTrace', 'statusExpiryTriggerTrace', 'statusDamageTriggerTrace',
  ];
  const expectedSchedulerVersion = gameplayMapUsesMapRunStatus(definition) ? 7 : shieldMap ? 6 : 5;
  if (value.executionContractId !== 'AG-1' || value.schedulerFormatVersion !== expectedSchedulerVersion
    || !Array.isArray(value.executionSequence) || !isRecord(start)
    || startFactState === null
    || Object.keys(start).length !== startRootKeys.length
    || Object.keys(start).some(key => !startRootKeys.includes(key))
    || value.schedulerTerminal === undefined
    || !Number.isSafeInteger(value.commandVersion) || value.commandVersion !== commitVersion - 1
    || value.resultingCommitVersion !== commitVersion
    || value.nodeId !== nodeId || value.round !== (start.encounter as Record<string, unknown> | undefined)?.round
    || value.draftVersion !== (start.encounter as Record<string, unknown> | undefined)?.draftVersion
    || (activityId === undefined ? Object.prototype.hasOwnProperty.call(value, 'activityId')
      : value.activityId !== activityId)
    || Object.keys(value).some(key => !receiptKeys.includes(key))) return null;

  const expectedResources = initialResourceBalances(definition, party);
  const partyHp = restorePartyHp(start.partyHp, definition, party);
  const mapRunFacts = startFactState;
  const mapRunStatuses = restoreMapRunStatuses(start, definition, party, value.commandVersion as number);
  const actorResources = restoreActorResourceBalances(start.actorResources, expectedResources.actorResources);
  const teamResources = restoreTeamResourceBalances(start.teamResources, expectedResources.teamResources);
  const partyAgility = restoreAgilitySnapshot(start.partyAgility, initialPartyAgility(definition, party), 'characterId');
  const startEnemyIds = (encounterDef.enemies ?? []).map(enemy => enemy.id);
  const startEncounter = isRecord(start.encounter) ? start.encounter : null;
  const startShields = shieldMap
    ? startEncounter === null ? null : restoreShieldLedger(startEncounter.shields, party.map(member => member.characterId), startEnemyIds)
    : undefined;
  if (start.runId !== runId || start.mapId !== definition.id || !sameReceiptValue(start.party, party)
    || !Number.isSafeInteger(start.playerCost) || (start.playerCost as number) < 0
    || !partyHp || !actorResources || !teamResources || !partyAgility || startEncounter === null || mapRunStatuses === null
    || (shieldMap && (startShields === null || value.shieldReceiptVersion !== 1
      || !sameReceiptValue(value.shieldStart, startShields)))) return null;
  const rawEncounter = startEncounter;
  const encounterNodeId = nodeId;
  const rawActivityId = activityId;
  const encounterSnapshotInput = {
    ...rawEncounter,
    ...(rawActivityId === undefined ? {} : { activityId: rawActivityId }),
    lastCommit: null,
  };
  const encounter = decodeHistoricalEncounter(encounterSnapshotInput, definition, encounterNodeId, party,
    partyHp, actorResources, teamResources, start.playerCost as number, value.commandVersion as number,
    runId, activityId, mapRunFacts ?? undefined);
  if (!encounter || encounter.round !== value.round || encounter.draftVersion !== value.draftVersion) return null;

  const historicalRun: MutableMapRun = {
    runId, mapId: definition.id, party: party.map(member => ({ ...member }),), partyAgility: [...partyAgility],
    partyHp, lastEncounterCommit: null, step:0, lastAccepted:null, playerCost: start.playerCost as number,
    commitVersion: value.commandVersion as number, actorResources, teamResources,
    ...(mapRunFacts === undefined ? {} : { mapRunFacts }),
    ...(mapRunStatuses === undefined ? {} : { mapRunStatuses: [...mapRunStatuses] }),
    status: 'inProgress', currentNodeId: nodeId, visitedNodeIds: [nodeId], completedEncounterNodeIds: [],
    completedActivityIds: [], activeActivity: null, activeEncounter: encounter,
  };
  let plan: MapRunEncounterCommitPlan;
  try { plan = resolveAg1EncounterCommitPlan({ definition, run: historicalRun }); }
  catch { return null; }
  const expected: Record<string, unknown> = {
    executionContractId: 'AG-1', schedulerFormatVersion: plan.schedulerFormatVersion,
    schedulerStartSnapshot: plan.schedulerStartSnapshot, schedulerTerminal: plan.schedulerTerminal,
    executionSequence: plan.executionSequence, settlements: plan.settlements,
    ...(plan.enemyActions.length > 0 ? { enemyActions: plan.enemyActions } : {}),
    ...(plan.ability === null ? {} : { ability: plan.ability }), ...(plan.item === null ? {} : { item: plan.item }),
    ...(plan.programReceiptVersion === undefined ? {} : {
      programReceiptVersion: plan.programReceiptVersion, effectScope: plan.effectScope,
      programVisitCount: plan.programVisits?.length ?? 0, programVisits: plan.programVisits,
      plannedLocals: plan.plannedLocals, effectTrace: plan.effectTrace,
    }),
    ...(plan.cardEffectModifierReceipts === undefined ? {} : { cardEffectModifierReceipts: plan.cardEffectModifierReceipts }),
    ...(plan.statusReceiptVersion === undefined ? {} : {
      statusReceiptVersion: plan.statusReceiptVersion, plannedStatuses: plan.plannedStatuses, statusTrace: plan.statusTrace,
      ...(plan.statusReceiptVersion === 7 ? { plannedMapRunStatuses: plan.plannedMapRunStatuses } : {}),
      ...(plan.statusReceiptVersion !== 1 ? { statusRemoveTrace: plan.statusRemoveTrace } : {}),
      ...(plan.statusReceiptVersion >= 3 ? { statusConsumeTrace: plan.statusConsumeTrace } : {}),
      ...(plan.statusReceiptVersion >= 4 ? { statusCategoryRemoveTrace: plan.statusCategoryRemoveTrace } : {}),
    }),
    ...(plan.plannedMapRunFacts === undefined ? {} : { plannedMapRunFacts: plan.plannedMapRunFacts }),
    plannedEffectRandomState: plan.plannedEffectRandomState,
    ...(plan.shieldReceiptVersion === undefined ? {} : {
      shieldReceiptVersion: plan.shieldReceiptVersion,
      shieldStart: plan.shieldStart,
      plannedShields: plan.plannedShields,
      shieldTrace: plan.shieldTrace,
    }),
    ...(plan.triggerReceiptVersion === undefined ? {} : {
      triggerReceiptVersion: plan.triggerReceiptVersion, triggerTrace: plan.triggerTrace,
      ...(plan.triggerReceiptVersion >= 2 ? { statusExpiryTriggerTrace: plan.statusExpiryTriggerTrace } : {}),
      ...(plan.triggerReceiptVersion === 4 ? { statusDamageTriggerTrace: plan.statusDamageTriggerTrace } : {}),
    }),
  };
  for (const key of [...schedulerKeys.slice(0, 0), 'executionContractId', 'schedulerFormatVersion',
    'schedulerStartSnapshot', 'schedulerTerminal', 'executionSequence', 'settlements', 'enemyActions', 'ability', 'item',
    'programReceiptVersion', 'effectScope', 'programVisitCount', 'programVisits', 'plannedLocals', 'effectTrace',
    'cardEffectModifierReceipts',
    'plannedMapRunFacts', 'plannedEffectRandomState',
    'statusReceiptVersion', 'plannedStatuses', 'statusTrace', 'statusRemoveTrace', 'statusConsumeTrace', 'statusCategoryRemoveTrace',
    'plannedMapRunStatuses',
    'triggerReceiptVersion', 'triggerTrace', 'statusExpiryTriggerTrace', 'statusDamageTriggerTrace',
    'shieldReceiptVersion', 'shieldStart', 'plannedShields', 'shieldTrace']) {
    if (Object.prototype.hasOwnProperty.call(value, key) !== Object.prototype.hasOwnProperty.call(expected, key)
      || (Object.prototype.hasOwnProperty.call(expected, key)
        && !sameReceiptValue(value[key], expected[key]))) return null;
  }

  if (currentEncounter && currentEncounter.round === (value.round as number) + 1 && currentBalances) {
    const startEncounter = start.encounter as Record<string, unknown>;
    // A configured locals scope or a Program receipt is retained on the live
    // successor. An unconfigured, program-free Encounter may omit it.
    const localsExpected = encounterDef.locals !== undefined || plan.plannedLocals !== undefined;
    const statusesExpected = (definition.statuses?.length ?? 0) > 0
      || (Array.isArray(startEncounter.statuses) && startEncounter.statuses.length > 0);
    const checkRows = (actual: unknown, expectedMap: ReadonlyMap<string, number>, identity: (row: Record<string, unknown>) => string) => {
      if (!Array.isArray(actual) || !actual.every(isRecord) || actual.length !== expectedMap.size) return false;
      const seen = new Set<string>();
      for (const row of actual) {
        const key = identity(row);
        if (seen.has(key) || expectedMap.get(key) !== row.value) return false;
        seen.add(key);
      }
      return seen.size === expectedMap.size;
    };
    if (!checkRows(currentBalances.partyActor, plan.actorBalancesAfter, row => actorResourceKey(String(row.characterId), String(row.resourceId)))
      || !checkRows(currentBalances.partyTeam, plan.teamBalancesAfter, row => String(row.resourceId))
      || !checkRows(currentBalances.enemyActor, plan.enemyActorBalancesAfter, row => actorResourceKey(String(row.enemyId), String(row.resourceId)))
      || !checkRows(currentBalances.enemyTeam, plan.enemyTeamBalancesAfter, row => String(row.resourceId))
      || !sameReceiptValue(currentEncounter.partyHp, [...plan.partyHpAfter].map(([characterId, currentHp]) => ({ characterId, currentHp })))
      || !sameReceiptValue(currentEncounter.enemies, [...plan.enemyHpAfter].map(([enemyId, currentHp]) => ({ enemyId, currentHp })))
      || (currentEncounter.locals !== undefined) !== localsExpected
      || (localsExpected && !sameReceiptValue(currentEncounter.locals,
        plan.plannedLocals ?? startEncounter.locals))
      || (currentEncounter.statuses !== undefined) !== statusesExpected
      || (statusesExpected && !sameReceiptValue(currentEncounter.statuses,
        plan.plannedStatuses ?? startEncounter.statuses))
      || (shieldMap && !sameReceiptValue(currentShields, plan.plannedShields))) return null;
  }
  if (value.choiceKey !== mapEncounterChoiceKey(encounter)) return null;
  return {
    requestId: value.requestId as string, operationId:value.operationId as string, choiceKey:value.choiceKey as string, commandVersion: value.commandVersion as number,
    resultingCommitVersion: value.resultingCommitVersion as number, nodeId, ...(activityId === undefined ? {} : { activityId }),
    round: value.round as number, draftVersion: value.draftVersion as number,
    settlements: plan.settlements,
    ...(plan.enemyActions.length > 0 ? { enemyActions: plan.enemyActions } : {}),
    ...(plan.ability === null ? {} : { ability: plan.ability }), ...(plan.item === null ? {} : { item: plan.item }),
    executionContractId: 'AG-1', schedulerFormatVersion: plan.schedulerFormatVersion!,
    schedulerStartSnapshot: plan.schedulerStartSnapshot!, schedulerTerminal: plan.schedulerTerminal!,
    executionSequence: plan.executionSequence!,
    ...(plan.programReceiptVersion === undefined ? {} : {
      programReceiptVersion: plan.programReceiptVersion, effectScope: plan.effectScope!,
      programVisitCount: plan.programVisits!.length, programVisits: plan.programVisits!,
      plannedLocals: plan.plannedLocals!, effectTrace: plan.effectTrace!,
    }),
    ...(plan.cardEffectModifierReceipts === undefined ? {} : { cardEffectModifierReceipts: plan.cardEffectModifierReceipts }),
    ...(plan.statusReceiptVersion === undefined ? {} : {
      statusReceiptVersion: plan.statusReceiptVersion, plannedStatuses: plan.plannedStatuses!, statusTrace: plan.statusTrace!,
      ...(plan.statusReceiptVersion === 7 ? { plannedMapRunStatuses: copyMapRunStatusInstances(plan.plannedMapRunStatuses!) } : {}),
      ...(plan.statusReceiptVersion !== 1 ? { statusRemoveTrace: plan.statusRemoveTrace! } : {}),
      ...(plan.statusReceiptVersion >= 3 ? { statusConsumeTrace: plan.statusConsumeTrace! } : {}),
      ...(plan.statusReceiptVersion >= 4 ? { statusCategoryRemoveTrace: plan.statusCategoryRemoveTrace! } : {}),
    }),
    ...(plan.plannedMapRunFacts === undefined ? {} : { plannedMapRunFacts: copyMapRunFacts(plan.plannedMapRunFacts) }),
    plannedEffectRandomState: copyMapEffectRandomState(plan.plannedEffectRandomState),
    ...(plan.shieldReceiptVersion === undefined ? {} : {
      shieldReceiptVersion: plan.shieldReceiptVersion,
      shieldStart: copyShieldLedger(plan.shieldStart!),
      plannedShields: copyShieldLedger(plan.plannedShields!),
      shieldTrace: Object.freeze(plan.shieldTrace!.map(freezeShieldTraceEntry)),
    }),
    ...(plan.triggerReceiptVersion === undefined ? {} : {
      triggerReceiptVersion: plan.triggerReceiptVersion,
      triggerTrace: Object.freeze(plan.triggerTrace!.map(freezeTriggerTraceEntry)),
      ...(plan.triggerReceiptVersion >= 2 ? {
        statusExpiryTriggerTrace: Object.freeze(plan.statusExpiryTriggerTrace!.map(freezeStatusExpiryTriggerTraceEntry)),
      } : {}),
      ...(plan.triggerReceiptVersion === 4 ? { statusDamageTriggerTrace: Object.freeze(plan.statusDamageTriggerTrace!.map(entry => Object.freeze({
        ...entry, status: freezeDamageRewardStatus(entry.status), holder: Object.freeze({ ...entry.holder }),
      }))) } : {}),
    }),
  };
}
