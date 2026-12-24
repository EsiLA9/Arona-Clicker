import { type MapRunPartyMember, type MapRunEncounterCommitReceipt, type MapRunEncounterProgramScope, type MapRunEncounterProgramVisit, type MapRunPartyHp, type MapRunActorResourceBalance, type MapRunTeamResourceBalance, type MapRunFactState, type MapRunEncounterSnapshot, GAMEPLAY_B_HAND_RNG_ALGORITHM, type MapRunEnemyHp, type MapRunEnemyHand, type MapRunEnemyActorResourceBalance } from "../../contracts/map/map-run";
import { type MapEffectReceiptContext, type MapEffectReceiptBalances, validateMapEffectCommitReceipt } from "./map-effect-receipt-validator";
import { gameplayMapUsesShieldAdd } from "../../../data-services/validation/gameplay-map-effect-context";
import { copyMapRunStatusInstances, validateMapEncounterStatusInstances, validateMapRunStatusInstances, validateMapEncounterStatusTrace } from "./map-encounter-statuses";
import { copyMapEffectRandomState, createMapEffectRandomState } from "./gameplay-b-effect-rng";
import { type MapRunStatusInstance, type MapEffectTraceEntry, type MapEffectStatusTickTraceEntry, type MapEffectRandomState, type MapEncounterStatusInstance } from "../../contracts/map/map-effects";
import { copyMapEncounterLocalsState } from "./map-encounter-locals";
import { drawGameplayBHands } from "./gameplay-b-hand-resolver";
import { resolveGameplayBActionPreview } from "./gameplay-b-action-preview-resolver";
import { type ResolvedMap } from "./map-run-model";
import { isRecord, isNonEmptyId, restoreCandidateSourceSnapshot, isUniqueIdArray } from "./map-run-facts";
import { restoreAgilitySnapshot, initialEnemyAgility, partyHealthForHandDraw } from "./map-run-resources";
import { restoreShieldLedger, freezeProgramSource, freezeProgramTraceEntry } from "./map-run-snapshot";
import { resolveNodeEncounter } from "./map-run-node";
import { readEncounterReceiptHeader } from "./map-encounter-receipt-header";
import { restoreGroupedReceiptSettlements } from "./map-encounter-receipt-settlements";
import { restoreEncounterActionDrafts, restoreEncounterTargetSelections } from "./map-encounter-draft-restore";

import { sameReceiptValue } from './map-restore-equality';
import { restoreAg1EncounterCommitReceipt } from './map-encounter-history-restore';
export function restoreEncounterCommitReceipt(
  raw: unknown,
  definition: ResolvedMap,
  expectedNodeId: string | null,
  party: readonly MapRunPartyMember[],
  encounterRound: number | null,
  commitVersion: number,
  runId: string,
  activityId?: string,
  currentEncounter?: MapEffectReceiptContext['currentEncounter'],
  currentBalances?: MapEffectReceiptBalances,
  currentShields?: unknown,
): MapRunEncounterCommitReceipt | null {
  const header=readEncounterReceiptHeader(raw,definition,expectedNodeId,party,encounterRound,commitVersion,activityId);
  if(!header)return null;
  const {value,receiptNodeId,encounterDef,hasSchedulerReceipt,hasEnemyActions,hasAbility,hasItem,hasStatusReceipt,programReceiptFields}=header;
  if (definition.executionContractId === 'AG-1') {
    if (!hasSchedulerReceipt || value.executionContractId !== 'AG-1') return null;
    return restoreAg1EncounterCommitReceipt(restoreEncounterSnapshot,value, definition, encounterDef, receiptNodeId!, party,
      commitVersion, runId, activityId, currentEncounter, currentBalances, currentShields);
  }
  if (hasSchedulerReceipt || value.executionContractId !== 'E1-GROUPED-1') return null;
  const rows=restoreGroupedReceiptSettlements(value,definition,encounterDef,party,runId,receiptNodeId,activityId,hasEnemyActions,hasAbility,hasItem);
  if(!rows)return null;
  const {restoredSettlements,restoredEnemyActions,abilitySettlement,itemSettlement}=rows;

  const hasProgramReceipt = programReceiptFields.some(field => Object.prototype.hasOwnProperty.call(value, field));
  if (hasProgramReceipt) {
    const validation = validateMapEffectCommitReceipt(value, {
      runId,
      map: definition,
      encounter: encounterDef,
      ...(currentEncounter === undefined ? {} : { currentEncounter }),
      ...(currentBalances === undefined ? {} : { currentBalances }),
    });
    if (!validation.ok) return null;
  }

  let receiptMapRunStatuses: readonly MapRunStatusInstance[] | undefined;
  if (hasStatusReceipt) {
    const receiptStatuses = validateMapEncounterStatusInstances(value.plannedStatuses, {
      map: definition,
      encounter: encounterDef,
      currentRound: (value.round as number) + 1,
    });
    if (!receiptStatuses) return null;
    const receiptHp: Record<string, { current: number; cap: number }> = {};
    if (currentEncounter) {
      for (const row of currentEncounter.partyHp ?? []) {
        const cap = definition.initialPartyHp.find(hp => hp.characterId === row.characterId)?.maxHp;
        if (cap !== undefined) receiptHp[`partyCharacter:${row.characterId}`] = { current: row.currentHp, cap };
      }
      for (const row of currentEncounter.enemies ?? []) {
        const cap = (encounterDef.enemies ?? []).find(enemy => enemy.id === row.enemyId)?.maxHp;
        if (cap !== undefined) receiptHp[`enemy:${row.enemyId}`] = { current: row.currentHp, cap };
      }
    } else if (Array.isArray(value.statusTrace)) {
      for (const entry of value.statusTrace) {
        if (!isRecord(entry) || !isRecord(entry.holder)) continue;
        const holder = entry.holder;
        if ((holder.kind !== 'partyCharacter' && holder.kind !== 'enemy')
          || typeof holder.id !== 'string' || !Number.isSafeInteger(entry.hpAfter)) continue;
        const cap = holder.kind === 'partyCharacter'
          ? definition.initialPartyHp.find(hp => hp.characterId === holder.id)?.maxHp
          : (encounterDef.enemies ?? []).find(enemy => enemy.id === holder.id)?.maxHp;
        if (cap !== undefined) receiptHp[`${holder.kind}:${holder.id}`] = { current: entry.hpAfter as number, cap };
      }
    }
    const receiptTrace = value.statusTrace as unknown[];
    if (value.statusReceiptVersion === 7) {
      receiptMapRunStatuses = validateMapRunStatusInstances(value.plannedMapRunStatuses, {
        map: definition,
        partyCharacterIds: party.map(member => member.characterId),
        currentCommitVersion: value.resultingCommitVersion as number,
      }) ?? undefined;
      if (!receiptMapRunStatuses) return null;
    } else {
      const tickSkipped = !currentEncounter && receiptStatuses.length === 0 && receiptTrace.length === 0;
      const statusPlan = validateMapEncounterStatusTrace({
        statusReceiptVersion: value.statusReceiptVersion,
        statusTrace: receiptTrace,
        round: value.round as number,
        definitions: definition.statuses ?? [],
        plannedStatuses: receiptStatuses,
        receiptHp,
        partyOrder: party.map(member => member.characterId),
        enemyOrder: (encounterDef.enemies ?? []).map(enemy => enemy.id),
        tickSkipped,
      });
      if (!statusPlan) return null;
    }
    if (currentEncounter?.statuses !== undefined && JSON.stringify(currentEncounter.statuses) !== JSON.stringify(receiptStatuses)) return null;
  }

  let programReceipt: Pick<MapRunEncounterCommitReceipt,
    'programReceiptVersion' | 'effectScope' | 'programVisitCount' | 'programVisits' | 'plannedLocals' | 'effectTrace'> = {};
  if (hasProgramReceipt) {
    try {
      programReceipt = {
        programReceiptVersion: value.programReceiptVersion as 1 | 2,
        effectScope: Object.freeze({ ...(value.effectScope as MapRunEncounterProgramScope) }),
        programVisitCount: value.programVisitCount as number,
        programVisits: Object.freeze((value.programVisits as MapRunEncounterProgramVisit[]).map(visit => Object.freeze({
          ...visit,
          source: freezeProgramSource(visit.source),
        }))),
        plannedLocals: copyMapEncounterLocalsState(value.plannedLocals, encounterDef.locals),
        effectTrace: Object.freeze((value.effectTrace as MapEffectTraceEntry[]).map(freezeProgramTraceEntry)),
      };
    } catch {
      return null;
    }
  }

  let statusReceipt: Pick<MapRunEncounterCommitReceipt,
    'statusReceiptVersion' | 'plannedStatuses' | 'statusTrace' | 'plannedMapRunStatuses'> = {};
  if (hasStatusReceipt) {
    try {
      statusReceipt = {
        statusReceiptVersion: value.statusReceiptVersion as 1 | 2 | 3 | 4 | 5 | 6 | 7,
        plannedStatuses: validateMapEncounterStatusInstances(value.plannedStatuses, {
          map: definition,
          encounter: encounterDef,
          currentRound: (value.round as number) + 1,
        }) ?? (() => { throw new Error('invalid receipt planned Statuses'); })(),
        statusTrace: Object.freeze((value.statusTrace as MapEffectStatusTickTraceEntry[]).map(entry => Object.freeze({
          ...entry,
          holder: Object.freeze({ ...entry.holder }),
          source: freezeProgramSource(entry.source),
          statusBefore: Object.freeze({ ...entry.statusBefore,
            holder: Object.freeze({ ...entry.statusBefore.holder }), source: freezeProgramSource(entry.statusBefore.source) }),
          statusAfter: entry.statusAfter === null ? null : Object.freeze({ ...entry.statusAfter,
            holder: Object.freeze({ ...entry.statusAfter.holder }), source: freezeProgramSource(entry.statusAfter.source) }),
        }) as MapEffectStatusTickTraceEntry)),
        ...(receiptMapRunStatuses === undefined ? {} : { plannedMapRunStatuses: copyMapRunStatusInstances(receiptMapRunStatuses) }),
      };
    } catch {
      return null;
    }
  }

  return {
    requestId:value.requestId, operationId:value.operationId, choiceKey:value.choiceKey,
    executionContractId:'E1-GROUPED-1',
    commandVersion: value.commandVersion as number,
    resultingCommitVersion: value.resultingCommitVersion as number,
    nodeId: receiptNodeId!,
    ...(activityId === undefined ? {} : { activityId }),
    round: value.round as number,
    draftVersion: value.draftVersion as number,
    settlements: restoredSettlements,
    ...(hasEnemyActions ? { enemyActions: restoredEnemyActions } : {}),
    ...(abilitySettlement ? { ability: abilitySettlement } : {}),
    ...(itemSettlement ? { item: itemSettlement } : {}),
    ...programReceipt,
    ...statusReceipt,
  };
}

export function restoreEncounterSnapshot(
  value: unknown,
  definition: ResolvedMap,
  expectedNodeId: string,
  party: readonly MapRunPartyMember[],
  partyHp: readonly MapRunPartyHp[],
  actorResources: readonly MapRunActorResourceBalance[],
  teamResources: readonly MapRunTeamResourceBalance[],
  playerCost: number,
  commitVersion: number,
  runId: string,
  activityId?: string,
  rootMapRunFacts?: MapRunFactState,
): MapRunEncounterSnapshot | null {
  if (!isRecord(value)) return null;
  const candidateSourceSnapshot = restoreCandidateSourceSnapshot(value.candidateSourceSnapshot, value, definition);
  if (candidateSourceSnapshot === null
    || (value.round === 1 && candidateSourceSnapshot !== undefined
      && !sameReceiptValue(candidateSourceSnapshot.mapRunFacts, rootMapRunFacts))) return null;
  const hasOverrides = Object.prototype.hasOwnProperty.call(value, 'overrides');
  const hasLegacyOverride = Object.prototype.hasOwnProperty.call(value, 'override');
  const hasTargetSelections = Object.prototype.hasOwnProperty.call(value, 'targetSelections');
  const hasDraftVersion = Object.prototype.hasOwnProperty.call(value, 'draftVersion');
  const abilityDraftSnapshot: unknown = Object.prototype.hasOwnProperty.call(value, 'abilityDraft') ? value.abilityDraft : null;
  const itemDraftSnapshot: unknown = Object.prototype.hasOwnProperty.call(value, 'itemDraft') ? value.itemDraft : null;
  const statusSnapshot: unknown = Object.prototype.hasOwnProperty.call(value, 'statuses') ? value.statuses : undefined;
  const hasStatuses = Object.prototype.hasOwnProperty.call(value, 'statuses');
  const shieldMap = gameplayMapUsesShieldAdd(definition);
  const hasShields = Object.prototype.hasOwnProperty.call(value, 'shields');
  const hasEffectRandomState = Object.prototype.hasOwnProperty.call(value, 'effectRandomState');
  let effectRandomState: MapEffectRandomState | undefined;
  if (definition.executionContractId === 'AG-1') {
    try { effectRandomState = copyMapEffectRandomState(value.effectRandomState); }
    catch { return null; }
  } else if (hasEffectRandomState) return null;
  const isLegacyDraftSnapshot = !hasOverrides && !hasLegacyOverride && !hasTargetSelections && !hasDraftVersion;
  // Snapshots written before multiple overrides used one nullable `override`; migrate it into the list form.
  const overridesSnapshot: unknown = isLegacyDraftSnapshot
    ? []
    : hasOverrides
      ? value.overrides
      : hasLegacyOverride
        ? (value.override === null || value.override === undefined ? [] : [value.override])
        : [];
  const targetSelectionsSnapshot: unknown = isLegacyDraftSnapshot ? [] : value.targetSelections;
  const draftVersionSnapshot: unknown = isLegacyDraftSnapshot ? 0 : value.draftVersion;
  const lastCommitSnapshot: unknown = Object.prototype.hasOwnProperty.call(value, 'lastCommit') ? value.lastCommit : null;

  if (value.nodeId !== expectedNodeId
    || (value.activityId ?? null) !== (activityId ?? null)
    || (activityId !== undefined && !isNonEmptyId(value.activityId))
    || !Number.isSafeInteger(value.round) || (value.round as number) < 1
    || !Number.isSafeInteger(draftVersionSnapshot) || (draftVersionSnapshot as number) < 0
    || !Number.isSafeInteger(value.drawCursorStart) || (value.drawCursorStart as number) < 0
    || !isRecord(value.randomState)
    || value.randomState.algorithm !== GAMEPLAY_B_HAND_RNG_ALGORITHM
    || !Number.isSafeInteger(value.randomState.seed)
    || !Number.isSafeInteger(value.randomState.cursor) || (value.randomState.cursor as number) < 0
    || (value.drawCursorStart as number) > (value.randomState.cursor as number)
    || (value.round === 1 && value.drawCursorStart !== 0)
    || !Array.isArray(overridesSnapshot)
    || !(lastCommitSnapshot === null || isRecord(lastCommitSnapshot))
    || !Array.isArray(targetSelectionsSnapshot)
    || !Array.isArray(value.hands)
    || value.hands.length !== party.length
    || !Array.isArray(value.enemyHands)
    || !Array.isArray(value.enemyActorResources)
    || !Array.isArray(value.enemyTeamResources)
    || !Array.isArray(value.enemies)
    || (hasStatuses && !Array.isArray(statusSnapshot))
    || (shieldMap !== hasShields)
    || (!hasStatuses && (definition.statuses?.length ?? 0) > 0)) return null;

  const savedHands: { characterId: string; actionIds: string[] }[] = [];
  for (const [index, row] of value.hands.entries()) {
    const partyMember = party[index];
    if (!partyMember || !isRecord(row)
      || row.characterId !== partyMember.characterId
      || !isUniqueIdArray(row.actionIds)
      || row.actionIds.length > 3) return null;
    savedHands.push({ characterId: partyMember.characterId, actionIds: [...row.actionIds] });
  }

  const targetSelections=restoreEncounterTargetSelections(targetSelectionsSnapshot,party);
  if(!targetSelections)return null;

  const node = definition.nodes.find(candidate => candidate.id === expectedNodeId);
  const encounterDef = resolveNodeEncounter(node, activityId);
  if (!node || !encounterDef) return null;
  const hasLocals = Object.prototype.hasOwnProperty.call(value, 'locals');
  let locals: MapRunEncounterSnapshot['locals'];
  if (hasLocals) {
    try {
      const restoredLocals = copyMapEncounterLocalsState(value.locals, encounterDef.locals);
      if (encounterDef.locals === undefined
        && (Object.keys(restoredLocals.counters).length > 0 || Object.keys(restoredLocals.flags).length > 0)) return null;
      locals = restoredLocals;
    } catch {
      return null;
    }
  } else if (encounterDef.locals !== undefined) {
    return null;
  }
  const expectedEnemyDefinitions = encounterDef.enemies ?? [];
  const shields = shieldMap
    ? restoreShieldLedger(value.shields, party.map(member => member.characterId), expectedEnemyDefinitions.map(enemy => enemy.id))
    : undefined;
  if (shieldMap && shields === null) return null;
  const enemyAgility = restoreAgilitySnapshot(
    Object.prototype.hasOwnProperty.call(value, 'enemyAgility') ? value.enemyAgility : undefined,
    initialEnemyAgility(definition, encounterDef),
    'enemyId',
  );
  if (enemyAgility === null) return null;
  if (value.enemies.length !== expectedEnemyDefinitions.length) return null;
  const enemies: MapRunEnemyHp[] = [];
  for (const [index, rawEnemy] of value.enemies.entries()) {
    const expectedEnemy = expectedEnemyDefinitions[index];
    if (!expectedEnemy || !isRecord(rawEnemy) || Object.keys(rawEnemy).length !== 2
      || Object.keys(rawEnemy).some(key => !['enemyId', 'currentHp'].includes(key))
      || rawEnemy.enemyId !== expectedEnemy.id
      || !Number.isSafeInteger(rawEnemy.currentHp) || (rawEnemy.currentHp as number) < 0
      || (rawEnemy.currentHp as number) > expectedEnemy.maxHp) return null;
    enemies.push({ enemyId: expectedEnemy.id, currentHp: rawEnemy.currentHp as number });
  }
  if (expectedEnemyDefinitions.length > 0 && enemies.every(enemy => enemy.currentHp === 0)) return null;

  let statuses: readonly MapEncounterStatusInstance[] | undefined;
  if (hasStatuses || (definition.statuses?.length ?? 0) > 0) {
    statuses = validateMapEncounterStatusInstances(statusSnapshot ?? [], {
      map: definition,
      encounter: encounterDef,
      currentRound: value.round as number,
      candidateSourceSnapshot,
    }) ?? undefined;
    if (statuses === undefined) return null;
  }

  if (value.enemyHands.length !== expectedEnemyDefinitions.length) return null;
  const enemyHands: MapRunEnemyHand[] = [];
  for (const [index, row] of value.enemyHands.entries()) {
    const expectedEnemy = expectedEnemyDefinitions[index];
    if (!expectedEnemy || !isRecord(row) || Object.keys(row).length !== 2
      || Object.keys(row).some(key => !['enemyId', 'actionIds'].includes(key))
      || row.enemyId !== expectedEnemy.id || !isUniqueIdArray(row.actionIds) || row.actionIds.length > 3) return null;
    enemyHands.push({ enemyId: expectedEnemy.id, actionIds: [...row.actionIds] });
  }

  const expectedEnemyIds = new Set(expectedEnemyDefinitions.map(enemy => enemy.id));
  const enemyActorResources: MapRunEnemyActorResourceBalance[] = [];
  const enemyActorResourceKeys = new Set<string>();
  for (const row of value.enemyActorResources) {
    if (!isRecord(row) || Object.keys(row).length !== 3
      || Object.keys(row).some(key => !['enemyId', 'resourceId', 'value'].includes(key))
      || !isNonEmptyId(row.enemyId) || !expectedEnemyIds.has(row.enemyId)
      || !isNonEmptyId(row.resourceId) || !Number.isSafeInteger(row.value) || (row.value as number) < 0) return null;
    const key = JSON.stringify([row.enemyId, row.resourceId]);
    if (enemyActorResourceKeys.has(key)) return null;
    enemyActorResourceKeys.add(key);
    enemyActorResources.push({ enemyId: row.enemyId, resourceId: row.resourceId, value: row.value as number });
  }
  for (const enemy of expectedEnemyDefinitions) {
    for (const resource of enemy.initialResources ?? []) {
      if (!enemyActorResourceKeys.has(JSON.stringify([enemy.id, resource.resourceId]))) return null;
    }
  }

  const enemyTeamResources: MapRunTeamResourceBalance[] = [];
  const enemyTeamResourceIds = new Set<string>();
  for (const row of value.enemyTeamResources) {
    if (!isRecord(row) || Object.keys(row).length !== 2
      || Object.keys(row).some(key => !['resourceId', 'value'].includes(key))
      || !isNonEmptyId(row.resourceId) || !Number.isSafeInteger(row.value) || (row.value as number) < 0
      || enemyTeamResourceIds.has(row.resourceId)) return null;
    enemyTeamResourceIds.add(row.resourceId);
    enemyTeamResources.push({ resourceId: row.resourceId, value: row.value as number });
  }
  for (const resource of encounterDef.initialEnemyTeamResources ?? []) {
    if (!enemyTeamResourceIds.has(resource.resourceId)) return null;
  }

  const drafts=restoreEncounterActionDrafts(definition,encounterDef,party,partyHp,enemies,abilityDraftSnapshot,itemDraftSnapshot,savedHands,overridesSnapshot);
  if(!drafts)return null;
  const {abilityDraft,itemDraft,overrides}=drafts;
  const drawCursorStart = value.drawCursorStart as number;
  let expectedDraw: ReturnType<typeof drawGameplayBHands>;
  try {
    expectedDraw = drawGameplayBHands({
      partyCharacterIds: party.map(member => member.characterId),
      enemies: expectedEnemyDefinitions,
      enemyHealth: enemies.map(enemy => ({
        enemyId: enemy.enemyId,
        currentHp: enemy.currentHp,
        maxHp: expectedEnemyDefinitions.find(definition => definition.id === enemy.enemyId)!.maxHp,
      })),
      enemyActorResources,
      enemyTeamResources,
      livingPartyCharacterIds: partyHp.filter(row => row.currentHp > 0).map(row => row.characterId),
      livingEnemyIds: enemies.filter(enemy => enemy.currentHp > 0).map(enemy => enemy.enemyId),
      participants: encounterDef.participants,
      actions: definition.actions,
      candidatePools: definition.candidatePools,
      executionContractId: definition.executionContractId,
      mapRunFacts: definition.mapRunFacts,
      candidateSourceSnapshot,
      actorResources,
      teamResources,
        partyHealth: partyHealthForHandDraw(definition, party, partyHp),
      randomState: {
        algorithm: GAMEPLAY_B_HAND_RNG_ALGORITHM,
        seed: value.randomState.seed as number,
        cursor: drawCursorStart,
      },
    });
  } catch {
    return null;
  }
  if (expectedDraw.randomState.cursor !== value.randomState.cursor
    || expectedDraw.hands.some((hand, index) => hand.characterId !== savedHands[index]?.characterId
      || hand.actionIds.length !== savedHands[index]?.actionIds.length
      || hand.actionIds.some((actionId, actionIndex) => actionId !== savedHands[index]?.actionIds[actionIndex]))
    || expectedDraw.enemyHands.some((hand, index) => hand.enemyId !== enemyHands[index]?.enemyId
      || hand.actionIds.length !== enemyHands[index]?.actionIds.length
      || hand.actionIds.some((actionId, actionIndex) => actionId !== enemyHands[index]?.actionIds[actionIndex]))) return null;

  const receiptCurrentEncounter: NonNullable<MapEffectReceiptContext['currentEncounter']> = {
    nodeId: expectedNodeId,
    ...(activityId === undefined ? {} : { activityId }),
    round: value.round as number,
    ...(locals === undefined ? {} : { locals }),
    ...(statuses === undefined ? {} : { statuses }),
    partyHp: partyHp.map(row => ({ characterId: row.characterId, currentHp: row.currentHp })),
    enemies: enemies.map(row => ({ enemyId: row.enemyId, currentHp: row.currentHp })),
  };
  const receiptCurrentBalances: MapEffectReceiptBalances = {
    partyActor: actorResources,
    partyTeam: teamResources,
    enemyActor: enemyActorResources,
    enemyTeam: enemyTeamResources,
  };
  const lastCommit = lastCommitSnapshot === null
    ? null
    : restoreEncounterCommitReceipt(lastCommitSnapshot, definition, expectedNodeId, party, value.round as number,
      commitVersion, runId, activityId, receiptCurrentEncounter, receiptCurrentBalances, shieldMap ? shields : undefined);
  if (lastCommitSnapshot !== null && lastCommit === null) return null;
  if (definition.executionContractId === 'AG-1') {
    if (!effectRandomState || (lastCommit !== null
      && !sameReceiptValue(lastCommit.plannedEffectRandomState, effectRandomState))) return null;
    if (lastCommit === null && value.round === 1) {
      try {
        if (!sameReceiptValue(effectRandomState, createMapEffectRandomState(value.randomState.seed as number))) return null;
      } catch { return null; }
    }
  }

  const restored: MapRunEncounterSnapshot = {
    nodeId: expectedNodeId,
    ...(locals === undefined ? {} : { locals }),
    ...(statuses === undefined ? {} : { statuses }),
    ...(shieldMap ? { shields: shields! } : {}),
    ...(activityId === undefined ? {} : { activityId }),
    round: value.round as number,
    hands: savedHands,
    enemyHands,
    enemyActorResources,
    enemyTeamResources,
    overrides,
    targetSelections,
    ...(abilityDraft === null ? {} : { abilityDraft }),
    ...(itemDraft === null ? {} : { itemDraft }),
    enemies,
    ...(enemyAgility === undefined ? {} : { enemyAgility }),
    draftVersion: draftVersionSnapshot as number,
    drawCursorStart,
    randomState: {
      algorithm: GAMEPLAY_B_HAND_RNG_ALGORITHM,
      seed: value.randomState.seed as number,
      cursor: value.randomState.cursor as number,
    },
    ...(effectRandomState === undefined ? {} : { effectRandomState: copyMapEffectRandomState(effectRandomState) }),
    ...(candidateSourceSnapshot === undefined ? {} : { candidateSourceSnapshot }),
    lastCommit,
  };
  try {
    resolveGameplayBActionPreview({
      runId,
      definition,
      encounter: restored,
      party,
      partyHp,
      playerCost,
      actorResources,
      teamResources,
    });
  } catch {
    return null;
  }
  return restored;
}
