import { type MapRunPartyMember, type MapRunEncounterSourceSettlement, type MapRunEncounterItemSettlement, type MapRunEncounterSettlementResourceChange, type MapRunEncounterActionSettlement, type MapRunActionOverride, type MapRunEncounterHpChange, type MapRunEncounterEnemyActionSettlement } from "../../contracts/map/map-run";
import { type GameplayEncounterDef } from "../../../data-services/contracts/gameplay-map";
import { resolveMapCardEffects, type MapCardActionChoice, mapScostCost, mapCardActorKey } from "./map-card-effects";
import { type MapRunCardRef } from "../../contracts/map/map-cards";
import { parseMapRunCardRef } from "./map-card-catalog";
import { type ResolvedMap } from "./map-run-model";
import { isRecord, isNonEmptyId } from "./map-run-facts";
import { isActorlessSourceAction, parseSourceTarget, settlementChangesFor, restoreHpChangeEntries, settlementUnitTarget } from "./map-encounter-settlement";
import { candidateActionIdsFor } from "./map-run-node";

function restoreActorlessSourceSettlement(
  value: unknown,
  kind: 'ability',
  encounter: NonNullable<ResolvedMap['nodes'][number]['encounter']>,
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): MapRunEncounterSourceSettlement | null;

function restoreActorlessSourceSettlement(
  value: unknown,
  kind: 'item',
  encounter: NonNullable<ResolvedMap['nodes'][number]['encounter']>,
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): MapRunEncounterItemSettlement | null;

function restoreActorlessSourceSettlement(
  value: unknown,
  kind: 'ability' | 'item',
  encounter: NonNullable<ResolvedMap['nodes'][number]['encounter']>,
  definition: ResolvedMap,
  party: readonly MapRunPartyMember[],
): MapRunEncounterSourceSettlement | MapRunEncounterItemSettlement | null {
  if (!isRecord(value)) return null;
  const expectedKeys = kind === 'ability'
    ? ['actionId', 'target', 'playerCostSpent', 'resourceChanges', 'hpChanges']
    : ['itemId', 'actionId', 'target', 'consumedCount', 'resourceChanges', 'hpChanges'];
  if (Object.keys(value).length !== expectedKeys.length || Object.keys(value).some(key => !expectedKeys.includes(key))
    || !isNonEmptyId(value.actionId) || !Array.isArray(value.resourceChanges) || !Array.isArray(value.hpChanges)) return null;
  const action = (definition.actions ?? []).find(candidate => candidate.id === value.actionId);
  if (!isActorlessSourceAction(action)) return null;
  const target = parseSourceTarget(value.target);
  if (!target || target.kind !== action.target.kind) return null;
  if (target.kind === 'partyCharacter' && !party.some(member => member.characterId === target.characterId)) return null;
  const enemyIds = new Set((encounter.enemies ?? []).map(enemy => enemy.id));
  if (target.kind === 'enemy' && !enemyIds.has(target.enemyId)) return null;
  if (kind === 'ability') {
    if (!encounter.abilityActionIds?.includes(value.actionId) || value.playerCostSpent !== 1) return null;
  } else {
    if (!isNonEmptyId(value.itemId) || value.consumedCount !== 1
      || !encounter.itemActions?.some(mapping => mapping.itemId === value.itemId && mapping.actionId === value.actionId)) return null;
  }
  let expectedChanges: MapRunEncounterSettlementResourceChange[];
  try {
    expectedChanges = settlementChangesFor(action, null,
      target.kind === 'partyCharacter' ? { kind: 'partyCharacter', id: target.characterId } : { kind: 'enemy', id: target.enemyId },
      0n, { programCostProbe: true });
  } catch {
    return null;
  }
  const rawResourceChanges = value.resourceChanges as unknown[];
  const projectedCosts = rawResourceChanges.filter((raw): raw is Record<string, unknown> => isRecord(raw) && raw.kind === 'cost');
  if (expectedChanges.length !== projectedCosts.length) return null;
  for (const [index, raw] of projectedCosts.entries()) {
    const expected = expectedChanges[index];
    if (!expected || !isRecord(raw)) return null;
    const expectedKeysForChange = [
      'kind', 'scope',
      ...(expected.characterId === undefined ? [] : ['characterId']),
      ...(expected.enemyId === undefined ? [] : ['enemyId']),
      ...(expected.teamSide === undefined ? [] : ['teamSide']),
      'resourceId', 'delta',
    ];
    if (Object.keys(raw).length !== expectedKeysForChange.length
      || Object.keys(raw).some(key => !expectedKeysForChange.includes(key))
      || raw.kind !== expected.kind || raw.scope !== expected.scope
      || raw.characterId !== expected.characterId || raw.enemyId !== expected.enemyId
      || raw.teamSide !== expected.teamSide || raw.resourceId !== expected.resourceId
      || raw.delta !== expected.delta) return null;
  }
  const expectedIdentity = target.kind === 'enemy'
    ? { kind: 'enemy' as const, id: target.enemyId }
    : { kind: 'partyCharacter' as const, id: target.characterId };
  const hpChanges = restoreHpChangeEntries(value.hpChanges, action, expectedIdentity,
    new Set(party.map(member => member.characterId)), new Set(enemyIds));
  if (!hpChanges) return null;
  const restoredResourceChanges = rawResourceChanges.filter(isRecord)
    .map(change => ({ ...change }) as unknown as MapRunEncounterSettlementResourceChange);
  return kind === 'ability'
    ? {
      actionId: value.actionId,
      target,
      playerCostSpent: 1,
      resourceChanges: restoredResourceChanges,
      hpChanges,
    }
    : {
      itemId: value.itemId as string,
      actionId: value.actionId,
      target,
      consumedCount: 1,
      resourceChanges: restoredResourceChanges,
      hpChanges,
    };
}


/** Reconstruct ordered Party / Enemy / actorless settlements from validated input;
 * all values stay detached until the full program and state evidence is checked. */
export function restoreGroupedReceiptSettlements(value:Record<string,unknown>&{settlements:unknown[]},
 definition:ResolvedMap,encounterDef:GameplayEncounterDef,party:readonly MapRunPartyMember[],runId:string,
 receiptNodeId:string,activityId:string|undefined,hasEnemyActions:boolean,hasAbility:boolean,hasItem:boolean){
  const enemyRoster = encounterDef.enemies ?? [];
  if (hasEnemyActions !== (enemyRoster.length > 0)) return null;
  const abilitySettlement = hasAbility
    ? restoreActorlessSourceSettlement(value.ability, 'ability', encounterDef, definition, party)
    : null;
  const itemSettlement = hasItem
    ? restoreActorlessSourceSettlement(value.item, 'item', encounterDef, definition, party)
    : null;
  if ((hasAbility && !abilitySettlement) || (hasItem && !itemSettlement)) return null;
  const candidatesByCharacter = new Map<string, Set<string>>();
  const candidateMap = definition;
  for (const participant of encounterDef.participants ?? []) {
    candidatesByCharacter.set(participant.characterId,
      candidateActionIdsFor(candidateMap, participant.actions, participant.candidatePoolIds));
  }
  const restoredSettlements: MapRunEncounterActionSettlement[] = [];
  const actionById = new Map((definition.actions ?? []).map(action => [action.id, action]));
  let cardPlan: ReturnType<typeof resolveMapCardEffects>;
  let activeCardChoices: MapCardActionChoice[] = [];
  try {
    const partyCardChoices = (value.settlements as unknown[]).map(raw => {
      if (!isRecord(raw)) return raw as unknown as MapCardActionChoice;
      return {
        characterId: raw.characterId as string,
        actionId: raw.skipReason === 'noLegalTarget' ? null : raw.actionId as string | null,
        overrideKind: raw.overrideKind as MapRunActionOverride['kind'] | null,
        targetCard: raw.targetCard as MapRunCardRef | undefined,
      } satisfies MapCardActionChoice;
    });
    const enemyCardChoices = hasEnemyActions
      ? (value.enemyActions as unknown[]).map(raw => {
        if (!isRecord(raw)) return raw as unknown as MapCardActionChoice;
        return {
          enemyId: raw.enemyId as string,
          actionId: raw.skipReason === 'noLegalTarget' ? null : raw.actionId as string | null,
          overrideKind: null,
          targetCard: raw.targetCard as MapRunCardRef | undefined,
        } satisfies MapCardActionChoice;
      })
      : [];
    activeCardChoices = [ ...partyCardChoices, ...enemyCardChoices ];
    cardPlan = resolveMapCardEffects(definition, { runId, mapId: definition.id, nodeId: receiptNodeId!,
      activityId: activityId ?? null, round: value.round as number }, partyCardChoices, activeCardChoices);
  } catch { return null; }
  let playerCostSpentTotal = abilitySettlement ? 1 : 0;
  // Each Character may spend at most one PlayerCost per round; Ability spends one more.
  const maxPlayerCostSpent = party.length + (abilitySettlement ? 1 : 0);
  for (const [index, rawSettlement] of value.settlements.entries()) {
    const member = party[index];
    if (!member || !isRecord(rawSettlement)) return null;
    const settlementKeys = Object.keys(rawSettlement);
    const hasEnemyTarget = Object.prototype.hasOwnProperty.call(rawSettlement, 'targetEnemyId');
    const hasHpChanges = Object.prototype.hasOwnProperty.call(rawSettlement, 'hpChanges');
    const hasCardTarget = Object.prototype.hasOwnProperty.call(rawSettlement, 'targetCard');
    const hasScostCost = Object.prototype.hasOwnProperty.call(rawSettlement, 'scostCost');
    const hasSkipReason = Object.prototype.hasOwnProperty.call(rawSettlement, 'skipReason');
    const allowedSettlementKeys = [
      'characterId', 'actionId', 'targetCharacterId', 'targetEnemyId', 'overrideKind', 'playerCostSpent',
      'resourceChanges', 'hpChanges', 'targetCard', 'scostCost', 'skipReason',
    ];
    if (settlementKeys.some(key => !allowedSettlementKeys.includes(key))
      || settlementKeys.length !== 6 + Number(hasEnemyTarget) + Number(hasHpChanges) + Number(hasCardTarget)
        + Number(hasScostCost) + Number(hasSkipReason)
      || rawSettlement.characterId !== member.characterId
      || !(rawSettlement.actionId === null || isNonEmptyId(rawSettlement.actionId))
      || !(rawSettlement.targetCharacterId === null || isNonEmptyId(rawSettlement.targetCharacterId))
      || (hasEnemyTarget && !isNonEmptyId(rawSettlement.targetEnemyId))
      || (hasSkipReason && rawSettlement.skipReason !== 'noLegalTarget')
      || !(rawSettlement.overrideKind === null || rawSettlement.overrideKind === 'swap' || rawSettlement.overrideKind === 'playerCommand')
      || !Number.isSafeInteger(rawSettlement.playerCostSpent)
      || (rawSettlement.playerCostSpent !== 0 && rawSettlement.playerCostSpent !== 1)
      || !Array.isArray(rawSettlement.resourceChanges)) return null;

    const actionId = rawSettlement.actionId as string | null;
    const targetCharacterId = rawSettlement.targetCharacterId as string | null;
    const targetEnemyId = hasEnemyTarget ? rawSettlement.targetEnemyId as string : null;
    const overrideKind = rawSettlement.overrideKind as MapRunActionOverride['kind'] | null;
    playerCostSpentTotal += rawSettlement.playerCostSpent as number;
    if (playerCostSpentTotal > maxPlayerCostSpent) return null;
    if (actionId === null) {
      if (targetCharacterId !== null || targetEnemyId !== null || hasHpChanges || hasCardTarget || hasScostCost || hasSkipReason
        || overrideKind !== null || rawSettlement.playerCostSpent !== 0
        || rawSettlement.resourceChanges.length !== 0) return null;
      restoredSettlements.push({
        characterId: member.characterId, actionId: null, targetCharacterId: null,
        overrideKind: null, playerCostSpent: 0, resourceChanges: [],
      });
      continue;
    }
    const action = actionById.get(actionId);
    if (!action || !action.eligibleCharacterIds.includes(member.characterId)
      || !candidatesByCharacter.get(member.characterId)?.has(actionId)
      || (rawSettlement.playerCostSpent === 1) !== (overrideKind === 'playerCommand')
      || (overrideKind === 'swap' && rawSettlement.playerCostSpent !== 0)) return null;
    if (hasSkipReason) {
      if ((action.target.kind !== 'enemy' && action.target.kind !== 'partyCharacter' && action.target.kind !== 'card')
        || targetCharacterId !== null || targetEnemyId !== null
        || hasHpChanges || hasCardTarget || hasScostCost || rawSettlement.resourceChanges.length !== 0) return null;
      restoredSettlements.push({
        characterId: member.characterId,
        actionId,
        targetCharacterId: null,
        skipReason: 'noLegalTarget',
        overrideKind,
        playerCostSpent: rawSettlement.playerCostSpent as 0 | 1,
        resourceChanges: [],
      });
      continue;
    }
    if (hasCardTarget !== cardPlan.targets.has(member.characterId)
      || (action.target.kind === 'card' && (targetCharacterId !== null || targetEnemyId !== null || !hasCardTarget))) return null;
    if ((action.target.kind === 'none' && (targetCharacterId !== null || targetEnemyId !== null))
      || (action.target.kind === 'self' && (targetCharacterId !== member.characterId || targetEnemyId !== null))
      || (action.target.kind === 'partyCharacter'
        && (!targetCharacterId || targetEnemyId !== null || !party.some(candidate => candidate.characterId === targetCharacterId)))
      || (action.target.kind === 'enemy'
        && (targetCharacterId !== null || !targetEnemyId || !(encounterDef.enemies ?? []).some(enemy => enemy.id === targetEnemyId)))) return null;

    let expectedChanges: MapRunEncounterSettlementResourceChange[];
    let expectedScost: ReturnType<typeof mapScostCost>;
    try {
      const reduction = cardPlan.reductions.get(mapCardActorKey('partyCharacter', member.characterId)) ?? 0n;
      expectedChanges = settlementChangesFor(action, { kind: 'partyCharacter', id: member.characterId },
        settlementUnitTarget(targetCharacterId, targetEnemyId), reduction,
        { programCostProbe: true });
      expectedScost = mapScostCost(action, reduction);
    } catch {
      return null;
    }
    const projectedChanges = rawSettlement.resourceChanges
      .filter((change): change is Record<string, unknown> => isRecord(change) && change.kind === 'cost');
    if (hasScostCost !== (expectedScost !== null)) return null;
    if (expectedScost && (!isRecord(rawSettlement.scostCost) || Object.keys(rawSettlement.scostCost).length !== 3
      || Object.keys(expectedScost).some(key => (rawSettlement.scostCost as Record<string, unknown>)[key]
        !== expectedScost![key as keyof typeof expectedScost]))) return null;
    if (expectedChanges.length !== projectedChanges.length) return null;
    for (const [changeIndex, rawChange] of projectedChanges.entries()) {
      const expected = expectedChanges[changeIndex];
      if (!expected || !isRecord(rawChange)) return null;
      const expectedKeys = [
        'kind', 'scope',
        ...(expected.characterId === undefined ? [] : ['characterId']),
        ...(expected.enemyId === undefined ? [] : ['enemyId']),
        ...(expected.teamSide === undefined ? [] : ['teamSide']),
        'resourceId', 'delta',
      ];
      const changeKeys = Object.keys(rawChange);
      if (changeKeys.length !== expectedKeys.length || changeKeys.some(key => !expectedKeys.includes(key))
        || rawChange.kind !== expected.kind || rawChange.scope !== expected.scope
        || rawChange.characterId !== expected.characterId || rawChange.enemyId !== expected.enemyId
        || rawChange.teamSide !== expected.teamSide || rawChange.resourceId !== expected.resourceId
        || rawChange.delta !== expected.delta) return null;
    }
    let restoredHpChanges: MapRunEncounterHpChange[] | undefined;
    if (hasHpChanges) {
      const expectedIdentity = targetEnemyId !== null ? { kind: 'enemy' as const, id: targetEnemyId }
        : targetCharacterId !== null ? { kind: 'partyCharacter' as const, id: targetCharacterId } : null;
      restoredHpChanges = restoreHpChangeEntries(rawSettlement.hpChanges, action, expectedIdentity,
        new Set(party.map(candidate => candidate.characterId)), new Set(enemyRoster.map(candidate => candidate.id))) ?? undefined;
      if (!restoredHpChanges) return null;
    }
    const restoredResourceChanges = rawSettlement.resourceChanges.filter(isRecord)
      .map(change => ({ ...change }) as unknown as MapRunEncounterSettlementResourceChange);    restoredSettlements.push({
      characterId: member.characterId,
      actionId,
      targetCharacterId,
      ...(targetEnemyId === null ? {} : { targetEnemyId }),
      ...(cardPlan.targets.has(mapCardActorKey('partyCharacter', member.characterId))
        ? { targetCard: cardPlan.targets.get(mapCardActorKey('partyCharacter', member.characterId))! } : {}),
      ...(expectedScost ? { scostCost: expectedScost } : {}),
      overrideKind,
      playerCostSpent: rawSettlement.playerCostSpent as 0 | 1,
      resourceChanges: restoredResourceChanges,
      ...(restoredHpChanges ? { hpChanges: restoredHpChanges } : {}),
    });
  }

  const restoredEnemyActions: MapRunEncounterEnemyActionSettlement[] = [];
  if (hasEnemyActions) {
    const rawRows = value.enemyActions as unknown[];
    if (rawRows.length !== enemyRoster.length) return null;
    const enemyOrder = new Map(enemyRoster.map((enemy, index) => [enemy.id, index]));
    const candidateActionIdsByEnemy = new Map(enemyRoster.map(enemy => [enemy.id,
      candidateActionIdsFor(candidateMap, enemy.actions, enemy.candidatePoolIds)]));
    for (const [index, rawSettlement] of rawRows.entries()) {
      const enemy = enemyRoster[index];
      if (!enemy || !isRecord(rawSettlement) || rawSettlement.enemyId !== enemy.id
        || !(rawSettlement.actionId === null || isNonEmptyId(rawSettlement.actionId))
        || !Array.isArray(rawSettlement.resourceChanges)) return null;
      const hasTargetCharacter = Object.prototype.hasOwnProperty.call(rawSettlement, 'targetCharacterId');
      const hasTargetEnemy = Object.prototype.hasOwnProperty.call(rawSettlement, 'targetEnemyId');
      const hasTargetCard = Object.prototype.hasOwnProperty.call(rawSettlement, 'targetCard');
      const hasSkipReason = Object.prototype.hasOwnProperty.call(rawSettlement, 'skipReason');
      const hasScost = Object.prototype.hasOwnProperty.call(rawSettlement, 'scostCost');
      const hasHpChanges = Object.prototype.hasOwnProperty.call(rawSettlement, 'hpChanges');
      const actionId = rawSettlement.actionId as string | null;
      if (actionId === null) {
        if (Object.keys(rawSettlement).length !== 3 || hasTargetCharacter || hasTargetEnemy || hasTargetCard
          || hasSkipReason || hasScost || hasHpChanges || rawSettlement.resourceChanges.length > 0) return null;
        restoredEnemyActions.push({ enemyId: enemy.id, actionId: null, resourceChanges: [] });
        continue;
      }
      const action = actionById.get(actionId);
      if (!action || !candidateActionIdsByEnemy.get(enemy.id)?.has(actionId)) return null;
      const allowedKeys = [
        'enemyId', 'actionId', 'targetCharacterId', 'targetEnemyId', 'targetCard', 'scostCost',
        'skipReason', 'resourceChanges', 'hpChanges',
      ];
      if (Object.keys(rawSettlement).some(key => !allowedKeys.includes(key))) return null;
      const skipReason = hasSkipReason ? rawSettlement.skipReason : undefined;
      if (hasSkipReason) {
        if (!['defeated', 'noLegalTarget', 'unaffordable', 'roundEnded'].includes(String(skipReason))
          || Object.keys(rawSettlement).length !== 4 || hasTargetCharacter || hasTargetEnemy || hasTargetCard
          || hasScost || hasHpChanges || rawSettlement.resourceChanges.length !== 0
          || (skipReason === 'noLegalTarget' && !['partyCharacter', 'enemy', 'card'].includes(action.target.kind))) return null;
        restoredEnemyActions.push({ enemyId: enemy.id, actionId, skipReason: skipReason as 'defeated' | 'noLegalTarget' | 'unaffordable' | 'roundEnded', resourceChanges: [] });
        continue;
      }

      const targetCharacterId = hasTargetCharacter && isNonEmptyId(rawSettlement.targetCharacterId)
        ? rawSettlement.targetCharacterId : null;
      const targetEnemyId = hasTargetEnemy && isNonEmptyId(rawSettlement.targetEnemyId)
        ? rawSettlement.targetEnemyId : null;
      if ((hasTargetCharacter && targetCharacterId === null) || (hasTargetEnemy && targetEnemyId === null)) return null;
      let targetCard: MapRunCardRef | null = null;
      if (hasTargetCard) {
        targetCard = parseMapRunCardRef(rawSettlement.targetCard);
        if (!targetCard || targetCard.scope.runId !== runId || targetCard.scope.mapId !== definition.id
          || targetCard.scope.nodeId !== receiptNodeId || targetCard.scope.activityId !== (activityId ?? null)
          || targetCard.scope.round !== value.round) return null;
      }
      const targetMatches = action.target.kind === 'none'
        ? targetCharacterId === null && targetEnemyId === null && targetCard === null
        : action.target.kind === 'self'
          ? targetCharacterId === null && targetEnemyId === enemy.id && targetCard === null
          : action.target.kind === 'partyCharacter'
            ? targetCharacterId !== null && targetEnemyId === null && targetCard === null
              && party.some(member => member.characterId === targetCharacterId)
            : action.target.kind === 'enemy'
              ? targetCharacterId === null && targetEnemyId !== null && enemyOrder.has(targetEnemyId) && targetCard === null
              : targetCharacterId === null && targetEnemyId === null && targetCard !== null;
      if (!targetMatches) return null;

      const enemyActorKey = mapCardActorKey('enemy', enemy.id);
      let reduction = cardPlan.reductions.get(enemyActorKey) ?? 0n;
      for (const prior of restoredEnemyActions) {
        if (prior.actionId === null || prior.skipReason !== undefined) continue;
        const priorIndex = enemyOrder.get(prior.enemyId);
        if (priorIndex === undefined || priorIndex >= index) continue;
        const priorAction = actionById.get(prior.actionId);
        if (priorAction?.target.kind !== 'card' || !prior.targetCard) continue;
        try {
          const priorPlan = resolveMapCardEffects(definition, {
            runId, mapId: definition.id, nodeId: receiptNodeId!,
            activityId: activityId ?? null, round: value.round as number,
          }, [{ enemyId: prior.enemyId, actionId: prior.actionId, overrideKind: null, targetCard: prior.targetCard }], activeCardChoices);
          reduction += priorPlan.reductions.get(enemyActorKey) ?? 0n;
        } catch { return null; }
      }
      if (action.target.kind === 'card') {
        try {
          resolveMapCardEffects(definition, {
            runId, mapId: definition.id, nodeId: receiptNodeId!,
            activityId: activityId ?? null, round: value.round as number,
          }, [{ enemyId: enemy.id, actionId, overrideKind: null, targetCard: targetCard! }], activeCardChoices);
        } catch { return null; }
      }

      let expectedChanges: MapRunEncounterSettlementResourceChange[];
      let expectedScost: ReturnType<typeof mapScostCost>;
      try {
        expectedChanges = settlementChangesFor(action, { kind: 'enemy', id: enemy.id },
          settlementUnitTarget(targetCharacterId, targetEnemyId), reduction,
          { programCostProbe: true });
        expectedScost = mapScostCost(action, reduction);
      } catch { return null; }
      const projectedChanges = rawSettlement.resourceChanges
        .filter((change): change is Record<string, unknown> => isRecord(change) && change.kind === 'cost');
      if (hasScost !== (expectedScost !== null)) return null;
      if (expectedScost && (!isRecord(rawSettlement.scostCost) || Object.keys(rawSettlement.scostCost).length !== 3
        || Object.keys(expectedScost).some(key => (rawSettlement.scostCost as Record<string, unknown>)[key]
          !== expectedScost![key as keyof typeof expectedScost]))) return null;
      if (expectedChanges.length !== projectedChanges.length) return null;
      for (const [changeIndex, rawChange] of projectedChanges.entries()) {
        const expected = expectedChanges[changeIndex];
        if (!expected || !isRecord(rawChange)) return null;
        const expectedKeys = [
          'kind', 'scope',
          ...(expected.characterId === undefined ? [] : ['characterId']),
          ...(expected.enemyId === undefined ? [] : ['enemyId']),
          ...(expected.teamSide === undefined ? [] : ['teamSide']),
          'resourceId', 'delta',
        ];
        if (Object.keys(rawChange).length !== expectedKeys.length
          || Object.keys(rawChange).some(key => !expectedKeys.includes(key))
          || rawChange.kind !== expected.kind || rawChange.scope !== expected.scope
          || rawChange.characterId !== expected.characterId || rawChange.enemyId !== expected.enemyId
          || rawChange.teamSide !== expected.teamSide || rawChange.resourceId !== expected.resourceId
          || rawChange.delta !== expected.delta) return null;
      }
      let hpChanges: MapRunEncounterHpChange[] | undefined;
      if (hasHpChanges) {
        const expectedIdentity = targetEnemyId !== null ? { kind: 'enemy' as const, id: targetEnemyId }
          : targetCharacterId !== null ? { kind: 'partyCharacter' as const, id: targetCharacterId } : null;
        hpChanges = restoreHpChangeEntries(rawSettlement.hpChanges, action, expectedIdentity,
          new Set(party.map(candidate => candidate.characterId)), new Set(enemyRoster.map(candidate => candidate.id))) ?? undefined;
        if (!hpChanges) return null;
      }
      const restoredResourceChanges = rawSettlement.resourceChanges.filter(isRecord)
        .map(change => ({ ...change }) as unknown as MapRunEncounterSettlementResourceChange);      restoredEnemyActions.push({
        enemyId: enemy.id, actionId,
        ...(targetCharacterId === null ? {} : { targetCharacterId }),
        ...(targetEnemyId === null ? {} : { targetEnemyId }),
        ...(targetCard === null ? {} : { targetCard }),
        ...(expectedScost ? { scostCost: expectedScost } : {}),
        resourceChanges: restoredResourceChanges,
        ...(hpChanges ? { hpChanges } : {}),
      });
    }
  }

  return {restoredSettlements,restoredEnemyActions,abilitySettlement,itemSettlement};
}
