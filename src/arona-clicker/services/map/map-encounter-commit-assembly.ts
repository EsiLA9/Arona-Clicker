import type { MapRunEncounterCommitCommand, MapRunEncounterCommitReceipt, MapRunSuccessResult, MapRunFailureResult } from '../../contracts/map/map-run';
import { MapRunError, type MapRunSlot, type MutableMapRun, type MapRunEncounterCommitPlan, type PreparedMapRunEncounterCommitState } from './map-run-model';
import { actorResourceKey } from './map-run-resources';
import { resolveNodeEncounter, advanceCompletedActivity, nextActivityRandomState, createEncounterSnapshot, getMapDefinitionAtNode } from './map-run-node';
import { snapshotOf, freezeEnemyActionSettlements, freezeTriggerTraceEntry, freezeStatusExpiryTriggerTraceEntry, freezeDamageRewardStatus, recordMapStep } from './map-run-snapshot';
import { copyMapRunFacts } from './map-run-facts';
import { copyMapEffectRandomState } from './gameplay-b-effect-rng';
import { copyMapRunStatusInstances } from './map-encounter-statuses';
import { successResultFor } from './map-run-progression';

/** Assemble precisely one detached transition after eligibility and plan resolution. No live slot or token access. */
export function assembleEncounterCommit(
  currentSlot: MapRunSlot, plan: MapRunEncounterCommitPlan, command: MapRunEncounterCommitCommand,
  operationId: string, input: readonly ['encounter', string, string | null, number, number, number, string], terminalSlot: MapRunSlot | null,
): Omit<PreparedMapRunEncounterCommitState, 'installed' | 'baseTerminal'> {
  const currentEncounter = currentSlot.run.activeEncounter!;
  const nextPlayerCost = currentSlot.run.playerCost - plan.playerCostRequired;

  const commitVersion = currentSlot.run.commitVersion + 1;
  if (!Number.isSafeInteger(commitVersion)) throw new MapRunError(['the MapRun Commit version is exhausted']);
  const nextActorResources = currentSlot.run.actorResources.map(balance => ({
    ...balance,
    value: plan.actorBalancesAfter.get(actorResourceKey(balance.characterId, balance.resourceId)) ?? balance.value,
  }));
  const nextTeamResources = currentSlot.run.teamResources.map(balance => ({
    ...balance,
    value: plan.teamBalancesAfter.get(balance.resourceId) ?? balance.value,
  }));
  const nextEnemyActorResources = [...plan.enemyActorBalancesAfter].map(([key, value]) => {
    const identity = JSON.parse(key) as [string, string];
    return { enemyId: identity[0], resourceId: identity[1], value };
  });
  const nextEnemyTeamResources = [...plan.enemyTeamBalancesAfter].map(([resourceId, value]) => ({ resourceId, value }));
  const commitNode = currentSlot.definition.nodes.find(candidate => candidate.id === currentEncounter.nodeId);
  const commitEncounterDef = resolveNodeEncounter(commitNode, currentEncounter.activityId);
  if (!commitEncounterDef) {
    throw new MapRunError([`Encounter "${currentEncounter.nodeId}" is not declared by the current Map`]);
  }
  const receipt: MapRunEncounterCommitReceipt = {
    requestId:command.requestId,operationId,choiceKey:command.choiceKey,
    executionContractId:plan.executionContractId,
    commandVersion: command.expectedCommitVersion,
    resultingCommitVersion: commitVersion,
    nodeId: currentEncounter.nodeId,
    ...(currentEncounter.activityId === undefined ? {} : { activityId: currentEncounter.activityId }),
    round: currentEncounter.round,
    draftVersion: currentEncounter.draftVersion,
    settlements: plan.settlements,
    ...(plan.enemyActions.length > 0 ? { enemyActions: freezeEnemyActionSettlements(plan.enemyActions) } : {}),
    ...(plan.ability === null ? {} : { ability: plan.ability }),
    ...(plan.item === null ? {} : { item: plan.item }),
    ...(plan.schedulerFormatVersion === undefined ? {} : {
      schedulerFormatVersion: plan.schedulerFormatVersion,
      schedulerStartSnapshot: plan.schedulerStartSnapshot,
      schedulerTerminal: plan.schedulerTerminal,
      executionSequence: plan.executionSequence,
      ...(plan.plannedMapRunFacts === undefined ? {} : { plannedMapRunFacts: copyMapRunFacts(plan.plannedMapRunFacts) }),
    plannedEffectRandomState: copyMapEffectRandomState(plan.plannedEffectRandomState),
    }),
    ...(plan.programReceiptVersion === undefined ? {} : {
      programReceiptVersion: plan.programReceiptVersion,
      effectScope: plan.effectScope,
      programVisitCount: plan.programVisits?.length ?? 0,
      programVisits: plan.programVisits,
      plannedLocals: plan.plannedLocals,
      effectTrace: plan.effectTrace,
    }),
    ...(plan.cardEffectModifierReceipts === undefined ? {} : { cardEffectModifierReceipts: plan.cardEffectModifierReceipts }),
    ...(plan.statusReceiptVersion === undefined ? {} : {
      statusReceiptVersion: plan.statusReceiptVersion,
      plannedStatuses: plan.plannedStatuses,
      ...(plan.statusReceiptVersion === 7 ? { plannedMapRunStatuses: plan.plannedMapRunStatuses } : {}),
        statusTrace: plan.statusTrace,
        ...(plan.statusReceiptVersion !== 1 ? { statusRemoveTrace: plan.statusRemoveTrace } : {}),
        ...(plan.statusReceiptVersion >= 3 ? { statusConsumeTrace: plan.statusConsumeTrace } : {}),
        ...(plan.statusReceiptVersion >= 4 ? { statusCategoryRemoveTrace: plan.statusCategoryRemoveTrace } : {}),
    }),
    ...(plan.shieldReceiptVersion === undefined ? {} : {
      shieldReceiptVersion: plan.shieldReceiptVersion,
      shieldStart: plan.shieldStart,
      plannedShields: plan.plannedShields,
      shieldTrace: plan.shieldTrace,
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
  const nextPartyHp = currentSlot.run.party.map(member => ({
    characterId: member.characterId,
    currentHp: plan.partyHpAfter.get(member.characterId) ?? 0,
  }));
  const nextEnemyHp = currentEncounter.enemies.map(enemy => ({
    enemyId: enemy.enemyId,
    currentHp: plan.enemyHpAfter.get(enemy.enemyId) ?? enemy.currentHp,
  }));
  const baseRun: MutableMapRun = {
    ...currentSlot.run,
    ...recordMapStep(currentSlot.run,input,{kind:'encounter',commitVersion},operationId),
    playerCost: nextPlayerCost,
    commitVersion,
    partyHp: nextPartyHp,
    lastEncounterCommit: receipt,
    actorResources: nextActorResources,
    teamResources: nextTeamResources,
    ...(plan.plannedMapRunFacts === undefined ? {} : { mapRunFacts: copyMapRunFacts(plan.plannedMapRunFacts) }),
    ...(plan.plannedMapRunStatuses === undefined ? {} : { mapRunStatuses: [...copyMapRunStatusInstances(plan.plannedMapRunStatuses)] }),
  };
  let nextRun: MutableMapRun;
  let successAtExit = false;
  if (plan.terminal === 'failure') {
    nextRun = { ...baseRun, activeEncounter: null, activeActivity: null, status: 'failure' };
  } else if (plan.terminal === 'victory') {
    const advanced = advanceCompletedActivity(
      currentSlot.definition,
      baseRun,
      currentEncounter.nodeId,
      currentEncounter.activityId,
      nextActivityRandomState(currentEncounter.randomState),
    );
    successAtExit = advanced.success;
    nextRun = { ...advanced.run, status: advanced.success ? 'success' : 'inProgress' };
  } else {
    const drawnEncounter = createEncounterSnapshot(
      getMapDefinitionAtNode(currentSlot.definition, currentEncounter.nodeId),
      currentEncounter.nodeId,
      commitEncounterDef,
      currentSlot.run.party,
      nextActorResources,
      nextTeamResources,
      nextPartyHp,
      {
        round: currentEncounter.round + 1,
        randomState: currentEncounter.randomState,
        retainedEnemies: nextEnemyHp,
        retainedEnemyActorResources: nextEnemyActorResources,
        retainedEnemyTeamResources: nextEnemyTeamResources,
        activityId: currentEncounter.activityId,
        retainedLocals: plan.programReceiptVersion !== undefined ? plan.plannedLocals : currentEncounter.locals,
        retainedStatuses: plan.statusReceiptVersion !== undefined ? plan.plannedStatuses : currentEncounter.statuses,
        retainedEffectRandomState: plan.plannedEffectRandomState,
        retainedShields: plan.plannedShields,
        retainedCandidateSourceSnapshot: currentEncounter.candidateSourceSnapshot,
      },
    );
    nextRun = { ...baseRun, activeEncounter: { ...drawnEncounter, lastCommit: receipt } };
  }
  const snapshot = snapshotOf(nextRun);
  let nextSlot: MapRunSlot | null = { ...currentSlot, run: nextRun };
  let nextResult: MapRunSuccessResult | null = null;
  let nextFailureResult: MapRunFailureResult | null = null;
  let nextTerminalSlot = terminalSlot;
  if (plan.terminal === 'failure') {
    nextFailureResult = Object.freeze({
      runId: nextRun.runId,
      mapId: nextRun.mapId,
      outcome: 'failure',
      failedNodeId: currentEncounter.nodeId,
      reason: 'partyDefeated',
    });
    nextSlot = null;
    nextTerminalSlot = {definition:currentSlot.definition,run:nextRun};
  }
  if (successAtExit) {
    nextResult = successResultFor(currentSlot.definition, nextRun);
    nextSlot = null;
    nextTerminalSlot = {definition:currentSlot.definition,run:nextRun};
  }
  return {
    snapshot,
    itemId: plan.item?.itemId ?? null,
    baseSlot: currentSlot,
    nextSlot,
    result: nextResult,
    failureResult: nextFailureResult,
    terminalSlot: nextTerminalSlot,
    replayed: false,
  };
}
