import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import {
  normalizeMapActionEffects,
  type NormalizedGameplayMapEffectInstruction,
} from '../../../data-services/normalization/gameplay-map-effect-program';
import { planMapEffectSource } from './map-effect-planner';
import type {
  MapRunEncounterSettlementResourceChange,
  MapRunEncounterActionSettlement,
  MapRunEncounterHpChange,
  MapRunEncounterSourceTarget,
} from '../../contracts/map/map-run';
import type { MapEffectResourceLedgerEntry } from '../../contracts/map/map-effects';
import { parseMapRunCardRef } from './map-card-catalog';
import type { GameplayMapEffectStatementDef } from '../../../data-services/contracts/gameplay-map-effects';
import { MapRunError, type SettlementUnitTarget, type SettlementActor, type MapRunSlot } from './map-run-model';
import { isRecord, isNonEmptyId } from './map-run-facts';
import { cloneSourceTarget } from './map-run-snapshot';

export function settlementUnitTarget(
  targetCharacterId: string | null,
  targetEnemyId: string | null,
): SettlementUnitTarget {
  if (targetCharacterId !== null && targetEnemyId !== null) {
    throw new MapRunError(['an Action cannot resolve both a party and Enemy unit target']);
  }
  return targetCharacterId !== null ? { kind: 'partyCharacter', id: targetCharacterId }
    : targetEnemyId !== null ? { kind: 'enemy', id: targetEnemyId } : null;
}

export function normalizeMapRunActionEffects(action: GameplayMapActionDef): ReturnType<typeof normalizeMapActionEffects> {
  try {
    const effectDefinition = Object.prototype.hasOwnProperty.call(action, 'agility')
      ? Object.fromEntries(Object.entries(action).filter(([key]) => key !== 'agility')) as unknown as GameplayMapActionDef
      : action;
    return normalizeMapActionEffects(effectDefinition);
  } catch (error) {
    throw new MapRunError([error instanceof Error ? error.message : String(error)]);
  }
}

export function settlementChangesFor(
  action: GameplayMapActionDef,
  actor: SettlementActor,
  target: SettlementUnitTarget,
  scostDiscount = 0n,
  options: {
    readonly programPlan?: ReturnType<typeof planMapEffectSource>;
    readonly programCostProbe?: boolean;
    readonly onProgramResourceChange?: (change: MapRunEncounterSettlementResourceChange, entry: MapEffectResourceLedgerEntry) => void;
  } = {},
): MapRunEncounterSettlementResourceChange[] {
  const changes: MapRunEncounterSettlementResourceChange[] = [];
  const rawCosts: unknown = action.costs ?? [];
  if (!Array.isArray(rawCosts)) throw new MapRunError([`Action "${action.id}" costs must be an array`]);
  for (const rawCost of rawCosts) {
    if (!isRecord(rawCost) || (rawCost.scope !== 'actor' && rawCost.scope !== 'team')
      || !isNonEmptyId(rawCost.resourceId) || !Number.isSafeInteger(rawCost.amount)
      || (rawCost.amount as number) <= 0) {
      throw new MapRunError([`Action "${action.id}" has an invalid resource cost`]);
    }
    let cost = BigInt(rawCost.amount as number);
    if (rawCost.scope === 'actor' && rawCost.resourceId === 'sCost') {
      const reduction = scostDiscount < cost ? scostDiscount : cost;
      cost -= reduction;
      scostDiscount -= reduction;
    }
    if (rawCost.scope === 'actor' && actor === null) {
      throw new MapRunError([`Actor cost on Action "${action.id}" has no owning unit`]);
    }
    changes.push({
      kind: 'cost',
      scope: rawCost.scope,
      ...(rawCost.scope === 'actor' && actor?.kind === 'partyCharacter' ? { characterId: actor.id } : {}),
      ...(rawCost.scope === 'actor' && actor?.kind === 'enemy' ? { enemyId: actor.id } : {}),
      ...(rawCost.scope === 'team' && actor?.kind === 'enemy' ? { teamSide: 'enemy' as const } : {}),
      resourceId: rawCost.resourceId,
      delta: cost === 0n ? 0 : -Number(cost),
    });
  }

  const effects = normalizeMapRunActionEffects(action);
  const resourceLedger = options.programPlan?.resourceLedger
    ?? (options.programCostProbe || action.effectProgram === undefined ? [] : null);
  if (resourceLedger === null) throw new MapRunError([`Action "${action.id}" must be planned by the authoritative Encounter planner`]);
  for (const entry of resourceLedger) {
    const change: MapRunEncounterSettlementResourceChange = {
      kind: 'effect',
      scope: entry.account === 'sourceTeam' ? 'team' : 'actor',
      ...(entry.identity.kind === 'partyCharacter' ? { characterId: entry.identity.id } : {}),
      ...(entry.identity.kind === 'enemy' ? { enemyId: entry.identity.id } : {}),
      ...(entry.identity.kind === 'team' && entry.identity.side === 'enemy' ? { teamSide: 'enemy' as const } : {}),
      resourceId: entry.resourceId,
      delta: entry.delta,
    };
    changes.push(change);
    options.onProgramResourceChange?.(change, entry);
  }
  return changes;
}

export function freezeCommitSettlements(
  settlements: readonly MapRunEncounterActionSettlement[],
): readonly MapRunEncounterActionSettlement[] {
  return Object.freeze(settlements.map(settlement => Object.freeze({
    ...settlement,
    ...(settlement.additionalTarget === undefined ? {} : { additionalTarget: cloneSourceTarget(settlement.additionalTarget) }),
    ...(settlement.targetCard ? { targetCard: parseMapRunCardRef(settlement.targetCard)! } : {}),
    ...(settlement.scostCost ? { scostCost: Object.freeze({ ...settlement.scostCost }) } : {}),
    ...(settlement.hpChanges ? { hpChanges: Object.freeze(settlement.hpChanges.map(change => Object.freeze({ ...change }))) } : {}),
    resourceChanges: Object.freeze(settlement.resourceChanges.map(change => Object.freeze({ ...change }))),
  })));
}

export function isActorlessSourceAction(action: GameplayMapActionDef | undefined): action is GameplayMapActionDef {
  if (!action || action.eligibleCharacterIds.length !== 0
    || (action.target.kind !== 'enemy' && action.target.kind !== 'partyCharacter')
    || (action.costs?.length ?? 0) !== 0 || action.effectProgram === undefined) return false;
  let effects: ReturnType<typeof normalizeMapActionEffects>;
  try { effects = normalizeMapRunActionEffects(action); } catch { return false; }
  const hasSourceActorResourceChange = (instructions: readonly NormalizedGameplayMapEffectInstruction[]): boolean =>
    instructions.some(instruction => instruction.op === 'resourceChange'
      ? instruction.account === 'sourceActor'
      : instruction.op === 'when'
        && (hasSourceActorResourceChange(instruction.then)
          || hasSourceActorResourceChange(instruction.else ?? [])));
  return !hasSourceActorResourceChange(effects.resolve);
}

function actionHasE2HpExpansion(action: GameplayMapActionDef): boolean {
  const visit = (instructions: readonly GameplayMapEffectStatementDef[]): boolean =>
    instructions.some(instruction => instruction.op === 'damage' || instruction.op === 'heal'
      ? typeof instruction.target === 'object' || typeof instruction.amount !== 'number' || instruction.repeat !== undefined
      : instruction.op === 'when' && (visit(instruction.then) || visit(instruction.else ?? [])));
  return visit(action.effectProgram?.resolve ?? []);
}

export function restoreHpChangeEntries(
  value: unknown,
  action: GameplayMapActionDef,
  expectedIdentity: { readonly kind: 'partyCharacter' | 'enemy'; readonly id: string } | null,
  partyIds: ReadonlySet<string>,
  enemyIds: ReadonlySet<string>,
): MapRunEncounterHpChange[] | null {
  if (!Array.isArray(value)) return null;
  const expanded = actionHasE2HpExpansion(action);
  const result: MapRunEncounterHpChange[] = [];
  for (const raw of value) {
    if (!isRecord(raw) || !Number.isSafeInteger(raw.delta)) return null;
    if (raw.scope === 'party') {
      if (Object.keys(raw).length !== 3 || Object.keys(raw).some(key => !['scope', 'characterId', 'delta'].includes(key))
        || !isNonEmptyId(raw.characterId) || !partyIds.has(raw.characterId)
        || (!expanded && (expectedIdentity?.kind !== 'partyCharacter' || expectedIdentity.id !== raw.characterId))) return null;
      result.push({ scope: 'party', characterId: raw.characterId, delta: raw.delta as number });
    } else if (raw.scope === 'enemy') {
      if (Object.keys(raw).length !== 3 || Object.keys(raw).some(key => !['scope', 'enemyId', 'delta'].includes(key))
        || !isNonEmptyId(raw.enemyId) || !enemyIds.has(raw.enemyId)
        || (!expanded && (expectedIdentity?.kind !== 'enemy' || expectedIdentity.id !== raw.enemyId))) return null;
      result.push({ scope: 'enemy', enemyId: raw.enemyId, delta: raw.delta as number });
    } else return null;
  }
  return result;
}

export function actorlessSourceAction(slot: MapRunSlot, actionId: string, label: string): GameplayMapActionDef {
  const action = (slot.definition.actions ?? []).find(candidate => candidate.id === actionId);
  if (!isActorlessSourceAction(action)) {
    throw new MapRunError([`${label} Action "${actionId}" is not a legal actorless source`]);
  }
  return action;
}

export function parseSourceTarget(value: unknown): MapRunEncounterSourceTarget | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const keys = Object.keys(value);
  if (value.kind === 'partyCharacter' && keys.length === 2
    && keys.every(key => ['kind', 'characterId'].includes(key)) && isNonEmptyId(value.characterId)) {
    return { kind: 'partyCharacter', characterId: value.characterId };
  }
  if (value.kind === 'enemy' && keys.length === 2
    && keys.every(key => ['kind', 'enemyId'].includes(key)) && isNonEmptyId(value.enemyId)) {
    return { kind: 'enemy', enemyId: value.enemyId };
  }
  return undefined;
}

export function validateSourceTarget(
  target: MapRunEncounterSourceTarget | null,
  action: GameplayMapActionDef,
  slot: MapRunSlot,
  label: string,
): asserts target is MapRunEncounterSourceTarget {
  const encounter = slot.run.activeEncounter;
  if (!target || action.target.kind !== target.kind) {
    throw new MapRunError([`${label} Action "${action.id}" has an invalid or missing target`]);
  }
  if (target.kind === 'partyCharacter') {
    const isKnownPartyMember = slot.run.party.some(member => member.characterId === target.characterId);
    const isDowned = (slot.run.partyHp.find(row => row.characterId === target.characterId)?.currentHp ?? 0) <= 0;
    const allowsDownedTarget = action.target.kind === 'partyCharacter' && action.target.includeDefeated === true;
    if (!isKnownPartyMember || (isDowned && !allowsDownedTarget)) {
      throw new MapRunError([`${label} Action "${action.id}" targets a downed or unknown party member`]);
    }
  } else if (!encounter?.enemies.some(enemy => enemy.enemyId === target.enemyId && enemy.currentHp > 0)) {
    throw new MapRunError([`${label} Action "${action.id}" targets a defeated or unknown Enemy`]);
  }
}

export function validateAdditionalSourceTarget(target: MapRunEncounterSourceTarget | null,
  action: GameplayMapActionDef, primary: MapRunEncounterSourceTarget | null, slot: MapRunSlot,
  label: string): asserts target is MapRunEncounterSourceTarget {
  if (!action.additionalTarget || !target || target.kind !== action.additionalTarget) {
    throw new MapRunError([`${label} Action "${action.id}" has an invalid or missing additional target`]);
  }
  validateSourceTarget(target, { ...action, target: { kind: action.additionalTarget } } as GameplayMapActionDef, slot, label);
  if (primary && primary.kind === target.kind
    && ((primary.kind === 'partyCharacter' && target.kind === 'partyCharacter' && primary.characterId === target.characterId)
      || (primary.kind === 'enemy' && target.kind === 'enemy' && primary.enemyId === target.enemyId))) {
    throw new MapRunError([`${label} Action "${action.id}" additional target must differ from its primary target`]);
  }
}
