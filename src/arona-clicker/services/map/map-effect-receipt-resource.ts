import { type MapEffectReceiptContext, type Row, id, safeInt, type SourceInfo, record, settlementSource, sourceKeyFor, changeIdentity, same, rulesFor, hasLiveSuccessor, settlementRows, normalizeProgramAction } from "./map-effect-receipt-common";
import { type MapEffectProgramSourceIdentity } from "../../contracts/map/map-effects";
import { type GameplayMapActionDef } from "../../../data-services/contracts/gameplay-map";
import { targetFromSettlement, expectedSourceIdentity, parseCardInfo, cardIsAllowedForSource } from "./map-effect-receipt-sources";

export function balanceFromContext(context: MapEffectReceiptContext, identity: Row, resourceId: string): number | undefined {
  const balances = context.currentBalances;
  if (!balances) return undefined;
  const row = identity.kind === 'partyCharacter' ? balances.partyActor?.find(value => value.characterId === identity.id && value.resourceId === resourceId)
    : identity.kind === 'enemy' ? balances.enemyActor?.find(value => value.enemyId === identity.id && value.resourceId === resourceId)
      : identity.kind === 'team' && identity.side === 'enemy' ? balances.enemyTeam?.find(value => value.resourceId === resourceId)
        : balances.partyTeam?.find(value => value.resourceId === resourceId);
  return row && safeInt(row.value) && row.value >= 0 ? row.value : undefined;
}

export function validateResourceProjection(receipt: Row, trace: Row[], infos: Map<string, SourceInfo>, context: MapEffectReceiptContext, errors: string[]) {
  const events = trace.filter(entry => entry.op === 'resourceSettlement');
  const sources = [
    ...(Array.isArray(receipt.settlements) ? receipt.settlements.filter(record) : []),
    ...(record(receipt.ability) ? [receipt.ability] : []),
    ...(record(receipt.item) ? [receipt.item] : []),
    ...(Array.isArray(receipt.enemyActions) ? receipt.enemyActions.filter(record) : []),
  ];
  const partyRows = sources.filter(row => !id(row.enemyId));
  const enemyRows = sources.filter(row => id(row.enemyId));
  const orderedChanges: { row: Row; source: MapEffectProgramSourceIdentity | null; action: GameplayMapActionDef | null; change: Row; event?: Row }[] = [];
  let eventPosition = 0;
  const verifyRow = (row: Row) => {
    const source = settlementSource(row);
    const info = source ? infos.get(sourceKeyFor(source)) : undefined;
    const action = info?.action ?? null;
    const changes = Array.isArray(row.resourceChanges) ? row.resourceChanges.filter(record) : [];
    if (row.skipReason || !action) {
      if (changes.length) errors.push('skipped or Wait source has resource settlements');
      return;
    }
    const sourceKind = source?.kind;
    const actor = sourceKind === 'partyCharacter' || sourceKind === 'enemy' ? source : null;
    const declaredCosts = new Map<string, number>();
    const declaredScost = (action.costs ?? []).filter(cost => cost.scope === 'actor' && cost.resourceId === 'sCost')
      .reduce((sum, cost) => sum + cost.amount, 0);
    let discount = safeInt(row.scostCost?.paid) ? row.scostCost.paid : declaredScost;
    for (const cost of action.costs ?? []) {
      const actualCost = cost.scope === 'actor' && cost.resourceId === 'sCost' ? Math.min(cost.amount, discount) : cost.amount;
      if (cost.scope === 'actor' && cost.resourceId === 'sCost') discount -= actualCost;
      const identity = cost.scope === 'team'
        ? { kind: 'team', side: sourceKind === 'enemy' ? 'enemy' : 'party' }
        : actor ? actor : null;
      if (!identity) { errors.push(`Action ${action.id} has a cost with no source Actor`); continue; }
      const key = `${JSON.stringify(identity)}|${cost.resourceId}`;
      declaredCosts.set(key, (declaredCosts.get(key) ?? 0) - actualCost);
    }
    const actualCosts = new Map<string, number>();
    for (const change of changes.filter(change => change.kind === 'cost')) {
      const identity = changeIdentity(change);
      if (!identity || !safeInt(change.delta) || change.delta > 0) errors.push(`Action ${action.id} has an invalid cost identity or delta`);
      if (identity) {
        const key = `${JSON.stringify(identity)}|${change.resourceId}`;
        actualCosts.set(key, (actualCosts.get(key) ?? 0) + change.delta);
      }
    }
    if (!same([...actualCosts].filter(([, delta]) => delta !== 0).sort(), [...declaredCosts].filter(([, delta]) => delta !== 0).sort())) {
      errors.push(`Action ${action.id} cost projection disagrees with its declaration and sCost discount`);
    }
    const effectChanges = changes.filter(change => change.kind === 'effect');
    const program = action.effectProgram !== undefined;
    const programEvents = program ? events.filter(event => event.sourceKey === sourceKeyFor(source!) && event.actionId === action.id) : [];
    const eventForChange = new Map<Row, Row>();
    if (programEvents.length !== effectChanges.length) errors.push(`resourceSettlement events for ${action.id} disagree with its actual effect projection`);
    for (let index = 0; index < effectChanges.length; index += 1) {
      const change = effectChanges[index];
      const event = programEvents[index];
      const instruction = event && rulesFor(action).get(String(event.path))?.instruction;
      if (!change || !instruction || instruction.op !== 'resourceChange') {
        errors.push(`resource effect for ${action.id} has no declared instruction`); continue;
      }
      const wanted = instruction.account === 'sourceTeam' ? { kind: 'team', side: sourceKind === 'enemy' ? 'enemy' : 'party' }
        : instruction.account === 'sourceActor' ? actor
          : targetFromSettlement(row);
      const actualIdentity = changeIdentity(change);
      if (instruction.resourceId !== change.resourceId || instruction.delta !== change.delta || !wanted || !same(actualIdentity, wanted)) {
        errors.push(`resource effect for ${action.id} disagrees with its declared account or value`);
      }
      if (eventPosition >= events.length || !event || events[eventPosition] !== event
        || event.sourceKey !== sourceKeyFor(source!) || event.actionId !== action.id || event.resourceId !== change.resourceId
        || event.intentDelta !== change.delta || event.account !== instruction.account || !same(event.identity, wanted)
        || !expectedSourceIdentity(event.source, info!)) errors.push(`resource event for ${action.id} is missing or out of E1 source order`);
      if (!event || !safeInt(event.before) || !safeInt(event.after) || !safeInt(event.delta)
        || event.after < 0 || event.delta !== event.after - event.before || event.delta !== change.delta) {
        errors.push(`resource event for ${action.id} has invalid balances or actual delta`);
      }
      const visit = Array.isArray(receipt.programVisits) ? receipt.programVisits.find((candidate: unknown) => record(candidate)
        && candidate.sourceKey === sourceKeyFor(source!) && candidate.actionId === action.id && candidate.path === event?.path && candidate.kind === 'statement') : null;
      if (!visit) errors.push(`resource event for ${action.id} has no visited resolve statement`);
      eventForChange.set(change, event);
      eventPosition += 1;
    }
    for (const change of changes) orderedChanges.push({ row, source, action, change,
      ...(eventForChange.has(change) ? { event: eventForChange.get(change)! } : {}) });
  };
  for (const row of partyRows) verifyRow(row);
  for (const row of enemyRows) verifyRow(row);
  if (events.length !== eventPosition) errors.push('resourceSettlement contains duplicate or unprojected events');

  // Party/Ability/Item costs are aggregated before any C3 effect; Enemy sources settle cost then effect in declaration order.
  const ordered: typeof orderedChanges = [];
  for (const row of partyRows) ordered.push(...orderedChanges.filter(item => item.row === row && item.change.kind === 'cost'));
  for (const row of partyRows) ordered.push(...orderedChanges.filter(item => item.row === row && item.change.kind === 'effect'));
  for (const row of enemyRows) ordered.push(...orderedChanges.filter(item => item.row === row));
  const accounts = new Map<string, { identity: Row; resourceId: string; changes: typeof ordered }>();
  for (const item of ordered) {
    const identity = changeIdentity(item.change);
    if (!identity) continue;
    const key = `${JSON.stringify(identity)}|${item.change.resourceId}`;
    const account = accounts.get(key) ?? { identity, resourceId: item.change.resourceId, changes: [] as typeof ordered };
    account.changes.push(item); accounts.set(key, account);
  }
  for (const account of accounts.values()) {
    const liveSuccessor = hasLiveSuccessor(receipt, context);
    const finalBalance = liveSuccessor ? balanceFromContext(context, account.identity, account.resourceId) : undefined;
    if (liveSuccessor && finalBalance === undefined) {
      errors.push(`trusted live balance for ${account.resourceId} is missing from the current Encounter snapshot`);
    }
    const total = account.changes.reduce((sum, item) => sum + item.change.delta, 0);
    const firstProgram = account.changes.find(item => item.event);
    let cursor = finalBalance === undefined
      ? firstProgram && safeInt(firstProgram.event?.before)
        ? firstProgram.event!.before - account.changes.slice(0, account.changes.indexOf(firstProgram)).reduce((sum, item) => sum + item.change.delta, 0)
        : undefined
      : finalBalance - total;
    if (cursor !== undefined && (!safeInt(cursor) || cursor < 0)) errors.push(`resource account ${account.resourceId} has an invalid reconstructed starting balance`);
    for (const item of account.changes) {
      if (cursor === undefined) continue;
      const next = cursor + item.change.delta;
      if (!safeInt(next) || next < 0) errors.push(`resource account ${account.resourceId} crosses an invalid intermediate balance`);
      if (item.event && (item.event.before !== cursor || item.event.after !== next)) {
        errors.push(`resource account ${account.resourceId} breaks its cross-source before/after chain`);
      }
      cursor = next;
    }
    if (finalBalance !== undefined && cursor !== finalBalance) errors.push(`resource account ${account.resourceId} disagrees with the trusted live balance`);
  }
}

export function validatePrepareCostProjection(receipt: Row, trace: Row[], context: MapEffectReceiptContext, errors: string[]) {
  const rows = settlementRows(receipt);
  const actions = new Map((context.map.actions ?? []).map(action => [action.id, action]));
  for (const row of rows) if (record(row.targetCard)) {
    const card = id(row.targetCard.id) ? parseCardInfo(row.targetCard.id) : null;
    const source = settlementSource(row);
    const action = id(row.actionId) ? actions.get(row.actionId) : undefined;
    if (!card || !source || !action || !cardIsAllowedForSource(card, source, action, context)
      || !same(row.targetCard.scope, receipt.effectScope)) {
      errors.push(`source ${String(row.actionId)} has an invalid scoped CardRef candidate`);
    }
  }
  const discounts = new Map<string, number>();
  const targetKey = (card: { kind: string; id: string; actionId: string }) => `${card.kind}:${card.id}:${card.actionId}`;
  const rowKey = (row: Row) => id(row.characterId) ? `partyCharacter:${row.characterId}:${String(row.actionId)}`
    : id(row.enemyId) ? `enemy:${row.enemyId}:${String(row.actionId)}` : null;
  const sourceOf = (row: Row) => settlementSource(row);
  const prepareFor = (row: Row): { amount: number; sourceKey: string | null; action: GameplayMapActionDef | null } => {
    if (!id(row.actionId)) return { amount: 0, sourceKey: null, action: null };
    const action = actions.get(row.actionId) ?? null;
    if (!action) return { amount: 0, sourceKey: null, action: null };
    const source = sourceOf(row);
    const sourceKey = source ? sourceKeyFor(source) : null;
    const leaves = normalizeProgramAction(action)?.prepare ?? [];
    const expectedProgram = row.skipReason ? 0 : leaves.length;
    const events = trace.filter(entry => entry.op === 'discountSCost' && entry.actionId === action.id
      && (sourceKey === null || entry.sourceKey === sourceKey));
    if (events.length !== expectedProgram || events.some(event => !record(row.targetCard) || !same(event.targetCard, row.targetCard))) {
      errors.push(`program prepare trace for ${action.id} disagrees with its source phase`);
    }
    if (row.skipReason) {
      if (events.length > 0) errors.push(`skipped source ${action.id} has a prepare event`);
      return { amount: 0, sourceKey, action };
    }
    const amount = leaves.reduce((sum, leaf) => sum + leaf.amount, 0);
    if (amount === 0) return { amount, sourceKey, action };
    if (action.target.kind !== 'card' || !record(row.targetCard) || !id(row.targetCard.id)
      || !same(row.targetCard.scope, receipt.effectScope)) {
      errors.push(`Action ${action.id} has prepare declarations without a selected scoped CardRef`);
      return { amount: 0, sourceKey, action };
    }
    const card = parseCardInfo(row.targetCard.id);
    if (!card || !source || !cardIsAllowedForSource(card, source, action, context)) {
      errors.push(`Action ${action.id} selected an unknown CardRef candidate`);
      return { amount: 0, sourceKey, action };
    }
    return { amount, sourceKey, action };
  };
  const addDiscount = (map: Map<string, number>, row: Row) => {
    const prepared = prepareFor(row);
    if (prepared.amount === 0 || !record(row.targetCard)) return;
    const card = parseCardInfo(String(row.targetCard.id));
    if (!card) return;
    const key = targetKey(card);
    map.set(key, (map.get(key) ?? 0) + prepared.amount);
  };
  const partyRows = rows.filter(row => !id(row.enemyId));
  const enemyRows = rows.filter(row => id(row.enemyId));
  const partyDiscounts = new Map<string, number>();
  for (const row of partyRows) addDiscount(partyDiscounts, row);
  const validateCost = (row: Row, available: Map<string, number>) => {
    const key = rowKey(row);
    if (!key) return;
    const targetAction = actions.get(String(row.actionId));
    const original = (targetAction?.costs ?? []).reduce((sum, cost) => cost.scope === 'actor' && cost.resourceId === 'sCost' ? sum + cost.amount : sum, 0);
    if (row.skipReason) {
      if (row.scostCost !== undefined) errors.push(`skipped Action ${String(row.actionId)} has an sCost settlement`);
      return;
    }
    const total = available.get(key) ?? 0;
    const expected = Math.min(total, original);
    if (original === 0) {
      if (row.scostCost !== undefined) errors.push(`sCost settlement for ${String(row.actionId)} is unexpected`);
    } else if (!record(row.scostCost) || row.scostCost.original !== original || row.scostCost.discount !== expected
      || row.scostCost.paid !== original - expected) errors.push(`sCost settlement for ${String(row.actionId)} disagrees with prepare timing`);
  };
  for (const row of partyRows) {
    const key = rowKey(row);
    if (key) validateCost(row, partyDiscounts);
  }
  const enemyDiscounts = new Map(partyDiscounts);
  for (const row of enemyRows) {
    const key = rowKey(row);
    if (key) validateCost(row, enemyDiscounts);
    // An Enemy's prepare runs only after its own cost preflight and can discount
    // later Enemy sources; it cannot affect Party, Ability/Item, itself, or earlier Enemies.
    addDiscount(enemyDiscounts, row);
  }
}
