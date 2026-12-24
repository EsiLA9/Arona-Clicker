import { type TagRef, type TagPath, parseTagRef, matchesTag } from "../../../engine/core/tag";
import { type Row, type MapEffectReceiptContext, id, record, type PreparedTagCountLookup, type SourceInfo, sourceKeyFor, receiptRowFor, settlementSource, same, knownFields, exact, safeInt } from "./map-effect-receipt-common";
import { type MapEffectPreparedPartyTagSource, type MapEffectProgramSourceIdentity } from "../../contracts/map/map-effects";
import { type GameplayMapActionDef } from "../../../data-services/contracts/gameplay-map";
import { resolveGameplayMapCandidateSources } from "../../../data-services/validation/gameplay-map-candidate-pools";

export function tagRefPath(value: TagRef): TagPath | null {
  const parsed = parseTagRef(value);
  return parsed ? [`${parsed.modName}:${parsed.path[0]}`, ...parsed.path.slice(1)] : null;
}

export function tagRefMatches(declared: TagRef, query: TagRef): boolean {
  const declaredPath = tagRefPath(declared);
  const queryPath = tagRefPath(query);
  return !!declaredPath && !!queryPath && matchesTag(declaredPath, queryPath);
}

export function preparedPartyTagSourcesFromReceipt(receipt: Row, context: MapEffectReceiptContext): MapEffectPreparedPartyTagSource[] {
  const actionById = new Map((context.map.actions ?? []).map(action => [action.id, action]));
  const seenCharacters = new Set<string>();
  const result: MapEffectPreparedPartyTagSource[] = [];
  for (const row of Array.isArray(receipt.settlements) ? receipt.settlements : []) {
    if (!record(row) || !id(row.characterId) || !id(row.actionId) || seenCharacters.has(row.characterId)) continue;
    seenCharacters.add(row.characterId);
    const action = actionById.get(row.actionId);
    if (!action) continue;
    result.push({
      characterId: row.characterId,
      actionId: action.id,
      origin: row.overrideKind === 'playerCommand' ? 'playerCommand' : 'hand',
      tags: action.tags ?? [],
    });
  }
  return result;
}

export function receiptPreparedTagCountLookup(receipt: Row, context: MapEffectReceiptContext): PreparedTagCountLookup {
  const sources = preparedPartyTagSourcesFromReceipt(receipt, context);
  return (side, tag) => side === 'party'
    ? sources.filter(source => source.tags.some(declared => tagRefMatches(declared, tag))).length
    : 0;
}

export function parseCardInfo(rawId: string): { zone: string; kind: string; id: string; actionId: string } | null {
  try {
    const raw: unknown = JSON.parse(rawId);
    if (!Array.isArray(raw) || raw.length !== 4 || JSON.stringify(raw) !== rawId) return null;
    const [zone, kind, actorId, actionId] = raw;
    if ((zone !== 'hand' && zone !== 'playerCommand') || (kind !== 'partyCharacter' && kind !== 'enemy') || !id(actorId) || !id(actionId)) return null;
    return { zone, kind, id: actorId, actionId };
  } catch { return null; }
}

export function cardReceiver(receipt: Row, card: { zone: string; kind: string; id: string; actionId: string }): Row | null {
  const active = [
    ...(Array.isArray(receipt.settlements) ? receipt.settlements : []),
    ...(Array.isArray(receipt.enemyActions) ? receipt.enemyActions : []),
  ].filter(record);
  const receiver = active.find(row => {
    const kind = id(row.characterId) ? 'partyCharacter' : id(row.enemyId) ? 'enemy' : null;
    const ownerId = id(row.characterId) ? row.characterId : row.enemyId;
    const zone = row.overrideKind === 'playerCommand' ? 'playerCommand' : 'hand';
    return kind === card.kind && ownerId === card.id && row.actionId === card.actionId
      && zone === card.zone && row.skipReason !== 'noLegalTarget';
  });
  return receiver ? { kind: card.kind, id: card.id } : null;
}

export function roleMatchesOwner(action: GameplayMapActionDef, ownerKind: 'partyCharacter' | 'enemy'): boolean {
  const role = action.tendencyRole;
  if (role === undefined || role === 'defense') return true;
  if (role === 'recovery') return ownerKind === 'partyCharacter'
    ? action.target.kind === 'self' || action.target.kind === 'partyCharacter'
    : action.target.kind === 'self' || action.target.kind === 'enemy';
  if (role === 'attack') return ownerKind === 'partyCharacter'
    ? action.target.kind === 'enemy' : action.target.kind === 'partyCharacter';
  return false;
}

export function candidateActionIdsForOwner(context: MapEffectReceiptContext, ownerKind: 'partyCharacter' | 'enemy', ownerId: string): Set<string> {
  const participant = ownerKind === 'partyCharacter'
    ? context.encounter.participants?.find(row => row.characterId === ownerId) : undefined;
  const enemy = ownerKind === 'enemy'
    ? context.encounter.enemies?.find(row => row.id === ownerId) : undefined;
  try {
    const candidates = resolveGameplayMapCandidateSources(context.map,
      participant?.actions ?? enemy?.actions,
      participant?.candidatePoolIds ?? enemy?.candidatePoolIds);
    return new Set(candidates.filter(candidate => {
      const action = context.map.actions?.find(row => row.id === candidate.actionId);
      return !!action
        && (ownerKind === 'enemy' || action.eligibleCharacterIds.includes(ownerId as never))
        && roleMatchesOwner(action, ownerKind);
    }).map(candidate => candidate.actionId));
  } catch {
    return new Set();
  }
}

export function cardIsCandidate(card: { zone: string; kind: string; id: string; actionId: string }, context: MapEffectReceiptContext): boolean {
  if (card.kind === 'partyCharacter') {
    const action = context.map.actions?.find(row => row.id === card.actionId);
    return candidateActionIdsForOwner(context, 'partyCharacter', card.id).has(card.actionId)
      && !!action?.eligibleCharacterIds.includes(card.id as never);
  }
  if (card.zone !== 'hand') return false;
  return candidateActionIdsForOwner(context, 'enemy', card.id).has(card.actionId);
}

export function cardIsAllowedForSource(card: { zone: string; kind: string; id: string; actionId: string },
  source: MapEffectProgramSourceIdentity, action: GameplayMapActionDef, context: MapEffectReceiptContext): boolean {
  if (action.target.kind !== 'card' || !cardIsCandidate(card, context)) return false;
  const targetAction = context.map.actions?.find(candidate => candidate.id === card.actionId);
  const targetHasSCost = (targetAction?.costs ?? []).some(cost => cost.scope === 'actor' && cost.resourceId === 'sCost' && cost.amount > 0);
  if (!targetHasSCost) return false;
  const sourceKind = source.kind === 'enemy' ? 'enemy' : source.kind === 'partyCharacter' ? 'partyCharacter' : null;
  const sourceId = source.kind === 'enemy' || source.kind === 'partyCharacter' ? source.id : null;
  const allied = sourceKind === card.kind;
  if (action.target.side === 'self' && (sourceKind !== card.kind || sourceId !== card.id)) return false;
  if (action.target.side === 'ally' && !allied) return false;
  if (action.target.side === 'opponent' && allied) return false;
  return true;
}

export function targetIsLegal(source: MapEffectProgramSourceIdentity, action: GameplayMapActionDef, row: Row,
  context: MapEffectReceiptContext): boolean {
  const hasPartyTarget = id(row.targetCharacterId);
  const hasEnemyTarget = id(row.targetEnemyId);
  const hasCardTarget = record(row.targetCard);
  if (row.skipReason !== undefined) {
    if (source.kind === 'partyCharacter') return row.skipReason === 'noLegalTarget'
      && ['partyCharacter', 'enemy', 'card'].includes(action.target.kind)
      && !hasPartyTarget && !hasEnemyTarget && !hasCardTarget;
    if (source.kind === 'enemy') return ['defeated', 'noLegalTarget', 'unaffordable', 'roundEnded'].includes(row.skipReason)
      && (row.skipReason !== 'noLegalTarget' || ['partyCharacter', 'enemy', 'card'].includes(action.target.kind))
      && !hasPartyTarget && !hasEnemyTarget && !hasCardTarget;
    return false;
  }
  if (source.kind === 'ability' || source.kind === 'item') {
    const target = targetFromSettlement(row);
    if (!target || hasCardTarget) return false;
    if (action.target.kind === 'partyCharacter') return target.kind === 'partyCharacter'
      && context.map.partyCharacterIds.includes(target.id as never);
    if (action.target.kind === 'enemy') return target.kind === 'enemy'
      && (context.encounter.enemies ?? []).some(enemy => enemy.id === target.id);
    return false;
  }
  if (action.target.kind === 'none') return !hasPartyTarget && !hasEnemyTarget && !hasCardTarget;
  if (action.target.kind === 'self') return source.kind === 'partyCharacter'
    ? hasPartyTarget && row.targetCharacterId === source.id && !hasEnemyTarget && !hasCardTarget
    : hasEnemyTarget && row.targetEnemyId === source.id && !hasPartyTarget && !hasCardTarget;
  if (action.target.kind === 'partyCharacter') return hasPartyTarget && !hasEnemyTarget && !hasCardTarget
    && context.map.partyCharacterIds.includes(row.targetCharacterId as never);
  if (action.target.kind === 'enemy') return hasEnemyTarget && !hasPartyTarget && !hasCardTarget
    && (context.encounter.enemies ?? []).some(enemy => enemy.id === row.targetEnemyId);
  const card = hasCardTarget && id(row.targetCard.id) ? parseCardInfo(row.targetCard.id) : null;
  return !!card && !hasPartyTarget && !hasEnemyTarget && cardIsAllowedForSource(card, source, action, context);
}

export function sourceInfos(receipt: Row, context: MapEffectReceiptContext, errors: string[]): Map<string, SourceInfo> {
  const infos = new Map<string, SourceInfo>();
  const actions = new Map((context.map.actions ?? []).map(action => [action.id, action]));
  const add = (source: MapEffectProgramSourceIdentity, actionId: unknown, target: Row | null, targetCard: Row | null) => {
    if (!id(actionId)) return;
    const action = actions.get(actionId);
    if (!action) { errors.push(`unknown Action ${actionId}`); return; }
    const key = sourceKeyFor(source);
    if (infos.has(key)) { errors.push(`duplicate source ${key}`); return; }
    const settlement = receiptRowFor(receipt, source);
    const skipped = settlement.skipReason !== undefined;
    if (!sourceIsLegal(source, action, settlement, context, errors)) return;
    infos.set(key, { source, action, target, targetCard, settlement, skipped });
  };
  const settlements = Array.isArray(receipt.settlements) ? receipt.settlements : [];
  for (const value of settlements) if (record(value) && value.actionId !== null) {
    if (id(value.characterId)) add({ kind: 'partyCharacter', id: value.characterId }, value.actionId,
      targetFromSettlement(value), record(value.targetCard) ? value.targetCard : null);
  }
  if (Array.isArray(receipt.enemyActions)) for (const value of receipt.enemyActions) if (record(value) && value.actionId !== null && id(value.enemyId)) {
    add({ kind: 'enemy', id: value.enemyId }, value.actionId, targetFromSettlement(value), record(value.targetCard) ? value.targetCard : null);
  }
  if (record(receipt.ability)) add({ kind: 'ability', actionId: String(receipt.ability.actionId ?? '') }, receipt.ability.actionId,
    targetFromSettlement(receipt.ability), null);
  if (record(receipt.item)) add({ kind: 'item', itemId: String(receipt.item.itemId ?? ''), actionId: String(receipt.item.actionId ?? '') },
    receipt.item.actionId, targetFromSettlement(receipt.item), null);
  for (const [key, info] of infos) {
    if (info.source.kind === 'partyCharacter' && !context.map.partyCharacterIds.includes(info.source.id as never)) {
      errors.push(`source ${key} is outside the Encounter roster`);
    } else if (info.source.kind === 'enemy') {
      const enemyId = info.source.id;
      if (!(context.encounter.enemies ?? []).some(enemy => enemy.id === enemyId)) errors.push(`source ${key} is outside the Encounter roster`);
    }
  }
  return infos;
}

export function effectReplaySources(receipt: Row, infos: Map<string, SourceInfo>): SourceInfo[] {
  const result: SourceInfo[] = [];
  const addRow = (row: unknown) => {
    if (!record(row)) return;
    const source = settlementSource(row);
    const info = source ? infos.get(sourceKeyFor(source)) : undefined;
    if (info) result.push(info);
  };
  for (const row of Array.isArray(receipt.settlements) ? receipt.settlements : []) addRow(row);
  addRow(receipt.ability);
  addRow(receipt.item);
  for (const row of Array.isArray(receipt.enemyActions) ? receipt.enemyActions : []) addRow(row);
  return result;
}

export function sourceIsLegal(source: MapEffectProgramSourceIdentity, action: GameplayMapActionDef, settlement: Row,
  context: MapEffectReceiptContext, errors: string[]): boolean {
  let legal = false;
  if (source.kind === 'partyCharacter') {
    legal = action.eligibleCharacterIds.includes(source.id as never)
      && candidateActionIdsForOwner(context, 'partyCharacter', source.id).has(action.id)
      && ((settlement.playerCostSpent === 1) === (settlement.overrideKind === 'playerCommand'))
      && (settlement.overrideKind !== 'swap' || settlement.playerCostSpent === 0);
  } else if (source.kind === 'enemy') {
    legal = candidateActionIdsForOwner(context, 'enemy', source.id).has(action.id);
  } else if (source.kind === 'ability') {
    legal = (context.encounter.abilityActionIds ?? []).includes(action.id)
      && action.eligibleCharacterIds.length === 0
      && (action.target.kind === 'partyCharacter' || action.target.kind === 'enemy')
      && (action.costs?.length ?? 0) === 0 && (action.effectProgram?.prepare?.length ?? 0) === 0;
  } else {
    legal = (context.encounter.itemActions ?? []).some(row => row.itemId === source.itemId && row.actionId === action.id)
      && action.eligibleCharacterIds.length === 0
      && (action.target.kind === 'partyCharacter' || action.target.kind === 'enemy')
      && (action.costs?.length ?? 0) === 0 && (action.effectProgram?.prepare?.length ?? 0) === 0;
  }
  if (legal && !targetIsLegal(source, action, settlement, context)) legal = false;
  if (!legal) errors.push(`source ${sourceKeyFor(source)} is not admitted by the current Encounter`);
  return legal;
}

export function targetFromSettlement(value: Row): Row | null {
  if (id(value.targetCharacterId)) return { kind: 'partyCharacter', id: value.targetCharacterId };
  if (id(value.targetEnemyId)) return { kind: 'enemy', id: value.targetEnemyId };
  if (record(value.target)) {
    if (value.target.kind === 'partyCharacter' && id(value.target.characterId)) return { kind: 'partyCharacter', id: value.target.characterId };
    if (value.target.kind === 'enemy' && id(value.target.enemyId)) return { kind: 'enemy', id: value.target.enemyId };
  }
  return null;
}

export function expectedSourceIdentity(value: unknown, info: SourceInfo): boolean {
  return record(value) && same(value, info.source);
}

export function validateSettlementShapes(receipt: Row, errors: string[]) {
  const checkRows = (rows: unknown, kind: 'party' | 'enemy' | 'ability' | 'item') => {
    if (!Array.isArray(rows)) return;
    const fields = kind === 'party'
      ? ['characterId', 'actionId', 'targetCharacterId', 'targetEnemyId', 'targetCard', 'scostCost', 'skipReason', 'overrideKind', 'playerCostSpent', 'resourceChanges', 'hpChanges']
      : kind === 'enemy'
        ? ['enemyId', 'actionId', 'targetCharacterId', 'targetEnemyId', 'targetCard', 'scostCost', 'skipReason', 'resourceChanges', 'hpChanges']
        : kind === 'ability'
          ? ['actionId', 'target', 'playerCostSpent', 'resourceChanges', 'hpChanges']
          : ['itemId', 'actionId', 'target', 'consumedCount', 'resourceChanges', 'hpChanges'];
    const required = kind === 'party' ? ['characterId', 'actionId', 'targetCharacterId', 'overrideKind', 'playerCostSpent', 'resourceChanges']
      : kind === 'enemy' ? ['enemyId', 'actionId', 'resourceChanges']
        : kind === 'ability' ? ['actionId', 'target', 'playerCostSpent', 'resourceChanges']
          : ['itemId', 'actionId', 'target', 'consumedCount', 'resourceChanges'];
    for (const raw of rows) {
      if (!record(raw) || !knownFields(raw, required, fields.filter(field => !required.includes(field)))) {
        errors.push(`${kind} settlement has unknown or missing fields`); continue;
      }
      const expectedOwner = kind === 'party' ? raw.characterId : kind === 'enemy' ? raw.enemyId : undefined;
      if ((kind === 'party' || kind === 'enemy') && !id(expectedOwner)) errors.push(`${kind} settlement has an invalid owner identity`);
      if (raw.actionId !== null && !id(raw.actionId)) errors.push(`${kind} settlement has an invalid Action identity`);
      if (kind === 'party' && (!['playerCommand', 'swap', null].includes(raw.overrideKind) || ![0, 1].includes(raw.playerCostSpent))) {
        errors.push('Party settlement has an invalid override or PlayerCost value');
      }
      if (kind === 'ability' && raw.playerCostSpent !== 1) errors.push('Ability settlement must retain its PlayerCost');
      if (kind === 'item' && (!id(raw.itemId) || raw.consumedCount !== 1)) errors.push('Item settlement has an invalid Item identity or debit');
      if ((kind === 'ability' || kind === 'item') && (!record(raw.target)
        || (raw.target.kind === 'partyCharacter'
          ? !exact(raw.target, ['kind', 'characterId']) || !id(raw.target.characterId)
          : raw.target.kind === 'enemy' ? !exact(raw.target, ['kind', 'enemyId']) || !id(raw.target.enemyId) : true))) {
        errors.push(`${kind} settlement has an invalid target identity`);
      }
      if (raw.skipReason !== undefined && !['noLegalTarget', 'defeated', 'unaffordable', 'roundEnded'].includes(String(raw.skipReason))) {
        errors.push(`${kind} settlement has an unknown skip reason`);
      }
      if (Object.prototype.hasOwnProperty.call(raw, 'targetCard')) {
        if (!record(raw.targetCard) || !knownFields(raw.targetCard, ['kind', 'id', 'scope']) || raw.targetCard.kind !== 'card' || !id(raw.targetCard.id)
          || !record(raw.targetCard.scope) || !exact(raw.targetCard.scope, ['runId', 'mapId', 'nodeId', 'activityId', 'round'])) {
          errors.push(`${kind} targetCard has an invalid nested shape`);
        }
      }
      if (Object.prototype.hasOwnProperty.call(raw, 'scostCost')
        && (!record(raw.scostCost) || !exact(raw.scostCost, ['original', 'discount', 'paid'])
          || ![raw.scostCost.original, raw.scostCost.discount, raw.scostCost.paid].every(safeInt))) {
        errors.push(`${kind} sCost projection has an invalid shape`);
      }
      const changes = raw.resourceChanges;
      if (!Array.isArray(changes)) { errors.push(`${kind} resourceChanges must be an array`); continue; }
      for (const change of changes) {
        if (!record(change) || !knownFields(change, ['kind', 'scope', 'resourceId', 'delta'], ['characterId', 'enemyId', 'teamSide'])
          || !['cost', 'effect'].includes(String(change.kind)) || !['actor', 'team'].includes(String(change.scope))
          || !id(change.resourceId) || !safeInt(change.delta)) {
          errors.push(`${kind} resource change has unknown or missing fields`); continue;
        }
        const actorFields = Number(id(change.characterId)) + Number(id(change.enemyId));
        if ((change.scope === 'actor' && actorFields !== 1)
          || (change.scope === 'team' && (actorFields !== 0 || (change.teamSide !== undefined && change.teamSide !== 'enemy')))) {
          errors.push(`${kind} resource change has an invalid account identity`);
        }
      }
      if (Object.prototype.hasOwnProperty.call(raw, 'hpChanges')) {
        if (!Array.isArray(raw.hpChanges)) { errors.push(`${kind} hpChanges must be an array`); continue; }
        for (const change of raw.hpChanges) if (!record(change)
          || !knownFields(change, ['scope', 'delta'], ['characterId', 'enemyId'])
          || !['party', 'enemy'].includes(String(change.scope)) || !safeInt(change.delta)
          || (change.scope === 'party' ? !id(change.characterId) || change.enemyId !== undefined
            : !id(change.enemyId) || change.characterId !== undefined)) errors.push(`${kind} HP change has unknown or invalid fields`);
      }
    }
  };
  checkRows(receipt.settlements, 'party');
  checkRows(receipt.enemyActions, 'enemy');
  if (Object.prototype.hasOwnProperty.call(receipt, 'ability')) checkRows([receipt.ability], 'ability');
  if (Object.prototype.hasOwnProperty.call(receipt, 'item')) checkRows([receipt.item], 'item');
}
