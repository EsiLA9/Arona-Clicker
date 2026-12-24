import { resolveEffectTargetSet } from './map-effect-target-set';
import { applyHitInstruction } from './map-effect-hit-instruction';
import { applyStatusInstruction } from './map-effect-status-instructions';
import { planEffectTriggerReceipts, type MapEffectTriggerEvent } from './map-effect-trigger-planning';
import type { MapEffectAccountIdentity, MapEffectActorIdentity, MapEffectGuardRead, MapEffectHpState, MapEffectMapRunFactsInput, MapEffectMapRunFactsState, MapEffectPlannerOptions, MapEffectRandomState, MapEffectResourceLedgerEntry, MapEffectShieldTraceEntry, MapEffectSourcePlan, MapEffectStatusApplyTraceEntry, MapEffectStatusConsumeTraceEntry, MapEffectStatusCategoryRemoveTraceEntry, MapEffectStatusRemoveTraceEntry, MapEffectTraceEntry, MapEncounterStatusInstance } from '../../contracts/map/map-effects';
import type {
  GameplayMapEffectBalanceAccount,
  GameplayMapEffectWriteAccount,
  GameplayMapEffectTargetSetDef,
  GameplayMapEffectValueDef,
  GameplayMapEffectLoopValueDef,
} from '../../../data-services/contracts/gameplay-map-effects';

import { GAMEPLAY_MAP_EFFECT_LIMITS } from '../../../data-services/contracts/gameplay-map-effects';
import type {
  NormalizedGameplayMapEffectCondition,
  NormalizedGameplayMapEffectInstruction,
  NormalizedGameplayMapEffectLoopCondition,
  NormalizedGameplayMapEffectLoopInstruction,
} from '../../../data-services/normalization/gameplay-map-effect-program';
import { copyMapEncounterStatusInstances } from './map-encounter-statuses';
import {
  copyMapEffectRandomState,
} from './gameplay-b-effect-rng';
import { matchesTag, parseTagRef } from '../../../engine/core/tag';
import type { TagRef, TagPath } from '../../../engine/core/tag';

export { MapEffectPlanError } from './map-effect-planner-shared';
import { MapEffectPlanError, identityKey, validLocalId, validHp } from './map-effect-planner-shared';

function tagRefPath(value: TagRef): TagPath | null {
  const parsed = parseTagRef(value);
  return parsed ? [`${parsed.modName}:${parsed.path[0]}`, ...parsed.path.slice(1)] : null;
}
function matchesTagRef(declared: TagRef, query: TagRef): boolean {
  const declaredPath = tagRefPath(declared);
  const queryPath = tagRefPath(query);
  return !!declaredPath && !!queryPath && matchesTag(declaredPath, queryPath);
}
const cloneLocals = (locals: MapEffectPlannerOptions['input']['locals']) => ({
  counters: Object.fromEntries(Object.entries(locals.counters).map(([id, value]) => [id, { ...value }])),
  flags: { ...locals.flags },
});

type MutableMapRunFacts = {
  readonly counterOrder: readonly string[];
  readonly flagOrder: readonly string[];
  readonly counters: Map<string, { value: number; min: number; max: number }>;
  readonly flags: Map<string, boolean>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && actual.every(key => keys.includes(key));
}

function cloneMapRunFacts(input: MapEffectMapRunFactsInput | undefined, actionId: string): MutableMapRunFacts | null {
  if (input === undefined) return null;
  if (!isRecord(input) || !hasExactKeys(input, ['declarations', 'state'])
    || !isRecord(input.declarations)
    || Object.keys(input.declarations).some(key => key !== 'counters' && key !== 'flags')) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid MapRun Facts snapshot`);
  }
  const declarations = input.declarations as Record<string, unknown>;
  const state: unknown = input.state;
  const declaredCounters: unknown = declarations.counters ?? [];
  const declaredFlags: unknown = declarations.flags ?? [];
  if (!Array.isArray(declaredCounters) || !Array.isArray(declaredFlags)
    || !isRecord(state) || !hasExactKeys(state, ['counters', 'flags'])
    || !Array.isArray(state.counters) || !Array.isArray(state.flags)) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid MapRun Facts declaration or state`);
  }
  if (declaredCounters.length + declaredFlags.length > GAMEPLAY_MAP_EFFECT_LIMITS.locals) {
    throw new MapEffectPlanError(`Action "${actionId}" exceeds the MapRun Facts limit of ${GAMEPLAY_MAP_EFFECT_LIMITS.locals}`);
  }

  const counters = new Map<string, { value: number; min: number; max: number }>();
  const flags = new Map<string, boolean>();
  const ids = new Set<string>();
  for (const [index, raw] of declaredCounters.entries()) {
    if (!isRecord(raw) || !hasExactKeys(raw, ['id', 'initial', 'min', 'max'])
      || !validLocalId(raw.id) || ids.has(raw.id)
      || !Number.isSafeInteger(raw.initial) || !Number.isSafeInteger(raw.min) || !Number.isSafeInteger(raw.max)
      || (raw.min as number) > (raw.max as number)
      || (raw.initial as number) < (raw.min as number) || (raw.initial as number) > (raw.max as number)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid or duplicate MapRun Fact Counter declaration at index ${index}`);
    }
    const value = state.counters[index];
    if (!isRecord(value) || !hasExactKeys(value, ['id', 'value']) || value.id !== raw.id
      || !Number.isSafeInteger(value.value) || (value.value as number) < (raw.min as number)
      || (value.value as number) > (raw.max as number)) {
      throw new MapEffectPlanError(`Action "${actionId}" has a missing or invalid MapRun Counter "${raw.id}" state`);
    }
    ids.add(raw.id);
    counters.set(raw.id, { value: value.value as number, min: raw.min as number, max: raw.max as number });
  }
  if (state.counters.length !== declaredCounters.length) {
    throw new MapEffectPlanError(`Action "${actionId}" has an undeclared or duplicate MapRun Counter state`);
  }
  for (const [index, raw] of declaredFlags.entries()) {
    if (!isRecord(raw) || !hasExactKeys(raw, ['id', 'initial'])
      || !validLocalId(raw.id) || ids.has(raw.id) || typeof raw.initial !== 'boolean') {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid or duplicate MapRun Fact Flag declaration at index ${index}`);
    }
    const value = state.flags[index];
    if (!isRecord(value) || !hasExactKeys(value, ['id', 'value']) || value.id !== raw.id
      || typeof value.value !== 'boolean') {
      throw new MapEffectPlanError(`Action "${actionId}" has a missing or invalid MapRun Flag "${raw.id}" state`);
    }
    ids.add(raw.id);
    flags.set(raw.id, value.value);
  }
  if (state.flags.length !== declaredFlags.length) {
    throw new MapEffectPlanError(`Action "${actionId}" has an undeclared or duplicate MapRun Flag state`);
  }
  return {
    counterOrder: declaredCounters.map(value => (value as { id: string }).id),
    flagOrder: declaredFlags.map(value => (value as { id: string }).id),
    counters,
    flags,
  };
}

function validateResourceBalanceSnapshot(snapshot: unknown, actionId: string): void {
  if (!isRecord(snapshot) || !hasExactKeys(snapshot, ['actors', 'teams'])
    || !isRecord(snapshot.actors) || !isRecord(snapshot.teams)) {
    throw new MapEffectPlanError(`Action "${actionId}" has an invalid resource balance snapshot`);
  }
  for (const [actorKey, rawBalances] of Object.entries(snapshot.actors)) {
    const separator = actorKey.indexOf(':');
    const kind = actorKey.slice(0, separator);
    const id = actorKey.slice(separator + 1);
    if (separator <= 0 || !id || (kind !== 'partyCharacter' && kind !== 'enemy') || !isRecord(rawBalances)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid Actor resource account "${actorKey}"`);
    }
    for (const [resourceId, value] of Object.entries(rawBalances)) {
      if (!validLocalId(resourceId) || !Number.isSafeInteger(value) || (value as number) < 0) {
        throw new MapEffectPlanError(`Action "${actionId}" has an invalid Actor resource balance for "${actorKey}"`);
      }
    }
  }
  for (const [side, rawBalances] of Object.entries(snapshot.teams)) {
    if ((side !== 'party' && side !== 'enemy') || !isRecord(rawBalances)) {
      throw new MapEffectPlanError(`Action "${actionId}" has an invalid Team resource account "${side}"`);
    }
    for (const [resourceId, value] of Object.entries(rawBalances)) {
      if (!validLocalId(resourceId) || !Number.isSafeInteger(value) || (value as number) < 0) {
        throw new MapEffectPlanError(`Action "${actionId}" has an invalid Team resource balance for "${side}"`);
      }
    }
  }
}

function compareNumber(current: number, comparison: string, value: number): boolean {
  switch (comparison) {
    case 'eq': return current === value;
    case 'lt': return current < value;
    case 'lte': return current <= value;
    case 'gt': return current > value;
    case 'gte': return current >= value;
    default: throw new MapEffectPlanError(`Unknown Counter comparison "${comparison}"`);
  }
}

function checkedCounter(value: MapEffectPlannerOptions['input']['locals']['counters'][string] | undefined, id: string, actionId: string) {
  if (!value || !Number.isSafeInteger(value.value) || !Number.isSafeInteger(value.min)
    || !Number.isSafeInteger(value.max) || value.min > value.max
    || value.value < value.min || value.value > value.max) {
    throw new MapEffectPlanError(`Action "${actionId}" has no valid Counter "${id}" state`);
  }
  return value;
}

export function planMapEffectSource(options: MapEffectPlannerOptions): MapEffectSourcePlan {
  const { input, effects } = options;
  let effectRandomState: MapEffectRandomState | undefined;
  if (input.effectRandomState !== undefined) {
    try {
      effectRandomState = copyMapEffectRandomState(input.effectRandomState);
    } catch (error) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has invalid Effect Random state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const mapRunFacts = cloneMapRunFacts(input.mapRunFacts, input.actionId);
  if (input.resourceBalances !== undefined) validateResourceBalanceSnapshot(input.resourceBalances, input.actionId);
  const preparedCharacters = new Set<string>();
  for (const prepared of input.preparedPartyTagSources) {
    if (!prepared.characterId || !prepared.actionId || !['hand', 'playerCommand'].includes(prepared.origin)
      || preparedCharacters.has(prepared.characterId)
      || (input.targetOrder !== undefined && !input.targetOrder.party.includes(prepared.characterId))) {
      throw new MapEffectPlanError('Prepared Party Tag snapshot contains an invalid or duplicate source');
    }
    preparedCharacters.add(prepared.characterId);
    if (prepared.tags.some(tag => !tagRefPath(tag))) {
      throw new MapEffectPlanError(`Prepared Party Tag snapshot contains an invalid TagRef for Action "${prepared.actionId}"`);
    }
  }
  if ((input.statuses?.length ?? 0) > 256) {
    throw new MapEffectPlanError('Encounter Status instance limit of 256 exceeded');
  }
  const hp = Object.fromEntries(Object.entries(input.hp).map(([key, value]) => [key, { ...value }])) as Record<string, MapEffectHpState>;
  let shields: Record<string, number> | undefined;
  if (input.shields !== undefined) {
    if (!isRecord(input.shields)) throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Shield ledger`);
    shields = {};
    for (const [key, value] of Object.entries(input.shields)) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator);
      const id = key.slice(separator + 1);
      if (separator <= 0 || (kind !== 'partyCharacter' && kind !== 'enemy') || !validLocalId(id)
        || key !== `${kind}:${id}` || !Number.isSafeInteger(value) || (value as number) <= 0) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid Shield pool for "${key}"`);
      }
      const identity: MapEffectActorIdentity = { kind, id };
      if (!Object.prototype.hasOwnProperty.call(hp, key)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" Shield pool "${key}" does not resolve to an Actor`);
      }
      validHp(hp[key], identity, input.actionId);
      shields[key] = value as number;
    }
  }
  if (input.additionalTarget !== undefined && input.additionalTarget !== null) {
    const identity = input.additionalTarget;
    if (!isRecord(identity) || !hasExactKeys(identity, ['kind', 'id'])
      || (identity.kind !== 'partyCharacter' && identity.kind !== 'enemy') || !validLocalId(identity.id)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid additional target identity`);
    }
    validHp(hp[identityKey(identity as MapEffectActorIdentity)], identity as MapEffectActorIdentity, input.actionId);
    if ((input.primary?.kind === identity.kind && input.primary.id === identity.id)
      || (input.source?.kind === 'partyCharacter' && identity.kind === 'partyCharacter' && input.source.id === identity.id)) {
      throw new MapEffectPlanError(`Action "${input.actionId}" additional target must differ from its source and primary`);
    }
  }
  const locals = cloneLocals(input.locals);
  const resourceLedger: MapEffectResourceLedgerEntry[] = [];
  const triggerEvents: MapEffectTriggerEvent[] = [];
  let nextTriggerHitGroup = 1;
  const cardEffectModifierIntents: MapEffectSourcePlan['cardEffectModifierIntents'][number][] = [];
  const trace: MapEffectTraceEntry[] = [];
  const shieldTrace: MapEffectShieldTraceEntry[] = [];
  const plannedStatuses: MapEncounterStatusInstance[] = (input.statuses ?? []).map(status => ({
    ...status,
    holder: { ...status.holder },
    source: { ...status.source },
  }));
  const statusApplyTrace: MapEffectStatusApplyTraceEntry[] = [];
  const statusRemoveTrace: MapEffectStatusRemoveTraceEntry[] = [];
  const statusCategoryRemoveTrace: MapEffectStatusCategoryRemoveTraceEntry[] = [];
  const statusConsumeTrace: MapEffectStatusConsumeTraceEntry[] = [];
  let expansionCount = 0;
  let loopTarget: MapEffectActorIdentity | null = null;
  let loopTargetCount = 1;
  const instructions = options.instructions ?? effects.resolve;
  const pendingModifier = options.pendingCardEffectModifier;
  if (pendingModifier !== undefined && (typeof pendingModifier.sourceKey !== 'string' || !pendingModifier.sourceKey
    || typeof pendingModifier.actionId !== 'string' || !pendingModifier.actionId
    || !Number.isSafeInteger(pendingModifier.delta) || pendingModifier.delta === 0)) {
    throw new MapEffectPlanError('Pending card effect modifier has invalid source identity or delta');
  }
  if (pendingModifier !== undefined && (instructions.length !== 1
    || (instructions[0]?.op !== 'damage' && instructions[0]?.op !== 'heal')
    || !instructions[0]?.originPath.endsWith('.effectProgram.resolve[0]'))) {
    throw new MapEffectPlanError('Pending card effect modifier requires exactly one top-level damage or heal statement');
  }
  if (effects.budget === 'program-4096' && !options.visit) {
    throw new MapEffectPlanError(`Action "${input.actionId}" requires the outer round visit-budget entry`);
  }
  const actorFor = (unit: 'source' | 'primary' | 'loopTarget') => {
    if (unit === 'loopTarget') {
      if (!loopTarget) throw new MapEffectPlanError(`Action "${input.actionId}" has no bound loopTarget identity`);
      return loopTarget;
    }
    const identity = unit === 'source' ? input.source : input.primary;
    if (!identity) throw new MapEffectPlanError(`Action "${input.actionId}" has no bound ${unit} identity`);
    return identity;
  };
  const checkedMapRunCounter = (id: string) => {
    const counter = mapRunFacts?.counters.get(id);
    if (!counter) throw new MapEffectPlanError(`Action "${input.actionId}" reads or writes missing MapRun Counter "${id}"`);
    return counter;
  };
  const checkedMapRunFlag = (id: string) => {
    const value = mapRunFacts?.flags.get(id);
    if (typeof value !== 'boolean') throw new MapEffectPlanError(`Action "${input.actionId}" reads or writes missing MapRun Flag "${id}"`);
    return value;
  };
  const identityForBalanceAccount = (account: GameplayMapEffectBalanceAccount): MapEffectAccountIdentity => {
    if (account === 'additionalActor') {
      if (!input.additionalTarget) throw new MapEffectPlanError(`Action "${input.actionId}" has no bound additionalTarget identity`);
      return input.additionalTarget;
    }
    if (account === 'sourceActor') return actorFor('source');
    if (account === 'primaryActor') return actorFor('primary');
    if (account === 'loopTargetActor') return actorFor('loopTarget');
    return input.sourceTeam;
  };
  const readResourceBalance = (account: GameplayMapEffectBalanceAccount, resourceId: string): number => {
    if (!validLocalId(resourceId)) throw new MapEffectPlanError(`Action "${input.actionId}" reads an invalid resource ID`);
    const identity = identityForBalanceAccount(account);
    const balances = input.resourceBalances;
    if (!balances) throw new MapEffectPlanError(`Action "${input.actionId}" has no source-start resource balance snapshot`);
    let rawValue: unknown;
    if (identity.kind === 'team') {
      const teams = balances.teams as unknown as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(teams, identity.side)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has no materialized ${identity.side} Team resource account`);
      }
      const teamBalances = teams[identity.side];
      if (!isRecord(teamBalances) || !Object.prototype.hasOwnProperty.call(teamBalances, resourceId)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has no declared ${identity.side} Team resource "${resourceId}"`);
      }
      rawValue = teamBalances[resourceId];
    } else {
      const actors = balances.actors as unknown as Record<string, unknown>;
      const key = identityKey(identity);
      if (!Object.prototype.hasOwnProperty.call(actors, key)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has no materialized ${identity.kind} "${identity.id}" resource account`);
      }
      const actorBalances = actors[key];
      if (!isRecord(actorBalances) || !Object.prototype.hasOwnProperty.call(actorBalances, resourceId)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has no declared resource "${resourceId}" for ${identity.kind} "${identity.id}"`);
      }
      rawValue = actorBalances[resourceId];
    }
    if (!Number.isSafeInteger(rawValue) || (rawValue as number) < 0) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid balance for resource "${resourceId}"`);
    }
    return rawValue as number;
  };
  const plannedMapRunFacts = (): MapEffectMapRunFactsState | undefined => mapRunFacts === null ? undefined : Object.freeze({
    counters: Object.freeze(mapRunFacts.counterOrder.map(id => Object.freeze({ id, value: mapRunFacts.counters.get(id)!.value }))),
    flags: Object.freeze(mapRunFacts.flagOrder.map(id => Object.freeze({ id, value: mapRunFacts.flags.get(id)! }))),
  });
  const evaluateValue = (
    value: GameplayMapEffectValueDef | GameplayMapEffectLoopValueDef,
    recipient: MapEffectActorIdentity | null,
    targetCount: number,
  ): number => {
    const checked = (result: bigint, path: string): number => {
      if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(Number.MIN_SAFE_INTEGER)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" Value at ${path} exceeds the safe integer range`);
      }
      return Number(result);
    };
    const readUnit = (unit: 'source' | 'primary' | 'target' | 'loopTarget', field: 'hp' | 'hpCap' | 'missingHp'): number => {
      const identity = unit === 'target' ? recipient : actorFor(unit);
      if (!identity) throw new MapEffectPlanError(`Action "${input.actionId}" has no bound ${unit} identity for Value`);
      const state = validHp(hp[identityKey(identity)], identity, input.actionId);
      return field === 'hp' ? state.current : field === 'hpCap' ? state.cap : state.cap - state.current;
    };
    const visit = (node: GameplayMapEffectValueDef | GameplayMapEffectLoopValueDef, path: string): number => {
      if (node.kind === 'literal') {
        if (!Number.isSafeInteger(node.value)) throw new MapEffectPlanError(`Action "${input.actionId}" has an unsafe Value literal`);
        return node.value;
      }
      if (node.kind === 'hp' || node.kind === 'hpCap' || node.kind === 'missingHp') return readUnit(node.unit, node.kind);
      if (node.kind === 'counter') return checkedCounter(locals.counters[node.counterId], node.counterId, input.actionId).value;
      if (node.kind === 'mapRunCounter') return checkedMapRunCounter(node.counterId).value;
      if (node.kind === 'resourceBalance') return readResourceBalance(node.account, node.resourceId);
      if (node.kind === 'round') {
        if (!Number.isSafeInteger(input.round) || (input.round ?? 0) < 1) throw new MapEffectPlanError(`Action "${input.actionId}" has no valid Round Value`);
        return input.round!;
      }
      if (node.kind === 'targetCount') return targetCount;
      if (node.kind === 'abs') {
        const operand = nodeValue(node.value, `${path}.value`);
        return checked(operand < 0n ? -operand : operand, path);
      }
      if (node.kind === 'clamp') {
        const current = nodeValue(node.value, `${path}.value`);
        const minimum = nodeValue(node.min, `${path}.min`);
        const maximum = nodeValue(node.max, `${path}.max`);
        if (minimum > maximum) throw new MapEffectPlanError(`Action "${input.actionId}" has a Value clamp with min greater than max`);
        return checked(current < minimum ? minimum : current > maximum ? maximum : current, path);
      }
      if (!('left' in node) || !('right' in node)) throw new MapEffectPlanError(`Action "${input.actionId}" has an incomplete Value operation`);
      const left = nodeValue(node.left, `${path}.left`);
      const right = nodeValue(node.right, `${path}.right`);
      switch (node.kind) {
        case 'add': return checked(left + right, path);
        case 'sub': return checked(left - right, path);
        case 'mul': return checked(left * right, path);
        case 'min': return checked(left < right ? left : right, path);
        case 'max': return checked(left > right ? left : right, path);
        case 'divFloor': {
          if (right === 0n) throw new MapEffectPlanError(`Action "${input.actionId}" Value at ${path} divides by zero`);
          let quotient = left / right;
          const remainder = left % right;
          if (remainder !== 0n && ((left < 0n) !== (right < 0n))) quotient -= 1n;
          return checked(quotient, path);
        }
        default: throw new MapEffectPlanError(`Action "${input.actionId}" has unknown Value operation`);
      }
    };
    const nodeValue = (node: GameplayMapEffectValueDef | GameplayMapEffectLoopValueDef, path: string): bigint => BigInt(visit(node, path));
    return visit(value, 'value');
  };
  const resolveSet = (selector: GameplayMapEffectTargetSetDef, path: string) => {
    const {nextRandomState, ...selection} = resolveEffectTargetSet(selector, path, input, hp, effectRandomState);
    if (nextRandomState !== undefined) effectRandomState = nextRandomState;
    return selection;
  };
  const accountFor = (account: GameplayMapEffectWriteAccount): MapEffectAccountIdentity => {
    if (account === 'sourceTeam') return input.sourceTeam;
    if (account === 'additionalActor') {
      if (!input.additionalTarget) throw new MapEffectPlanError(`Action "${input.actionId}" has no bound additionalTarget identity`);
      return input.additionalTarget;
    }
    if (account === 'loopTargetActor') return actorFor('loopTarget');
    return actorFor(account === 'sourceActor' ? 'source' : 'primary');
  };
  const recordVisit = (path: string, kind: 'statement' | 'condition') => {
    if (effects.budget === 'program-4096') {
      options.visit!({ sourceKey: input.sourceKey, actionId: input.actionId, path, kind });
    }
  };

  const evaluate = (condition: NormalizedGameplayMapEffectCondition | NormalizedGameplayMapEffectLoopCondition, reads: MapEffectGuardRead[]): boolean => {
    recordVisit(condition.originPath, 'condition');
    let result: boolean;
    if (condition.kind === 'all') {
      result = true;
      for (const child of condition.conditions) {
        if (!evaluate(child, reads)) { result = false; break; }
      }
    } else if (condition.kind === 'any') {
      result = false;
      for (const child of condition.conditions) {
        if (evaluate(child, reads)) { result = true; break; }
      }
    } else if (condition.kind === 'not') {
      result = !evaluate(condition.condition, reads);
    } else if (condition.kind === 'hpAtLeast' || condition.kind === 'hpAtMost') {
      const identity = actorFor(condition.target);
      const current = validHp(hp[identityKey(identity)], identity, input.actionId).current;
      result = condition.kind === 'hpAtLeast' ? current >= condition.value : current <= condition.value;
      reads.push({ path: condition.originPath, op: condition.kind, identity: { ...identity }, current, value: condition.value, result });
    } else if (condition.kind === 'hpRatioAtLeast' || condition.kind === 'hpRatioAtMost') {
      const identity = actorFor(condition.target);
      const state = validHp(hp[identityKey(identity)], identity, input.actionId);
      const left = BigInt(state.current) * BigInt(condition.denominator);
      const right = BigInt(state.cap) * BigInt(condition.numerator);
      result = condition.kind === 'hpRatioAtLeast' ? left >= right : left <= right;
      reads.push({ path: condition.originPath, op: condition.kind, identity: { ...identity }, current: state.current, cap: state.cap, numerator: condition.numerator, denominator: condition.denominator, result });
    } else if (condition.kind === 'preparedTagCount') {
      const count = input.preparedPartyTagSources.filter(prepared => prepared.tags.some(tag => matchesTagRef(tag, condition.tag))).length;
      result = compareNumber(count, condition.comparison, condition.value);
      reads.push({ path: condition.originPath, op: 'preparedTagCount', side: condition.side, tag: condition.tag,
        count, comparison: condition.comparison, value: condition.value, result });
    } else if (condition.kind === 'counter') {
      const counter = checkedCounter(locals.counters[condition.counterId], condition.counterId, input.actionId);
      result = compareNumber(counter.value, condition.comparison, condition.value);
      reads.push({ path: condition.originPath, op: 'counter', identity: { kind: 'encounterLocal' }, counterId: condition.counterId, current: counter.value, comparison: condition.comparison, value: condition.value, result });
    } else if (condition.kind === 'flag') {
      const current = locals.flags[condition.flagId];
      if (typeof current !== 'boolean') throw new MapEffectPlanError(`Action "${input.actionId}" reads missing Flag "${condition.flagId}"`);
      result = current === condition.value;
      reads.push({ path: condition.originPath, op: 'flag', identity: { kind: 'encounterLocal' }, flagId: condition.flagId, current, value: condition.value, result });
    } else if (condition.kind === 'mapRunCounter') {
      if (!Number.isSafeInteger(condition.value)) throw new MapEffectPlanError(`Action "${input.actionId}" has an unsafe MapRun Counter comparison value`);
      const counter = checkedMapRunCounter(condition.counterId);
      if (!['eq', 'lt', 'lte', 'gt', 'gte'].includes(condition.comparison)) {
        throw new MapEffectPlanError(`Action "${input.actionId}" has an unknown MapRun Counter comparison "${condition.comparison}"`);
      }
      result = compareNumber(counter.value, condition.comparison, condition.value);
      reads.push({ path: condition.originPath, op: 'mapRunCounter',
        counterId: condition.counterId, current: counter.value, comparison: condition.comparison, value: condition.value, result });
    } else if (condition.kind === 'mapRunFlag') {
      if (typeof condition.value !== 'boolean') throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid MapRun Flag comparison value`);
      const current = checkedMapRunFlag(condition.flagId);
      result = current === condition.value;
      reads.push({ path: condition.originPath, op: 'mapRunFlag', flagId: condition.flagId, current, value: condition.value, result });
    } else if (condition.kind === 'resourceAtLeast') {
      if (!Number.isSafeInteger(condition.value) || condition.value < 0) {
        throw new MapEffectPlanError(`Action "${input.actionId}" resourceAtLeast threshold must be a non-negative safe integer`);
      }
      const identity = identityForBalanceAccount(condition.account);
      const current = readResourceBalance(condition.account, condition.resourceId);
      result = current >= condition.value;
      reads.push({ path: condition.originPath, op: 'resourceAtLeast', account: condition.account,
        identity: { ...identity }, current, value: condition.value, result });
    } else {
      throw new MapEffectPlanError(`Unknown condition kind "${condition.kind}"`);
    }
    if (condition.kind === 'all' || condition.kind === 'any' || condition.kind === 'not') {
      reads.push({ path: condition.originPath, op: condition.kind, result });
    }
    return result;
  };

  const apply = (list: readonly (NormalizedGameplayMapEffectInstruction | NormalizedGameplayMapEffectLoopInstruction)[]): void => {
    for (const instruction of list) {
      recordVisit(instruction.originPath, 'statement');
      if (instruction.op === 'when') {
        const reads: MapEffectGuardRead[] = [];
        const result = evaluate(instruction.condition, reads);
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath, op: 'when', result, reads });
        apply(result ? instruction.then : instruction.else ?? []);
      } else if (instruction.op === 'damage' || instruction.op === 'heal') {
        ({expansionCount, nextTriggerHitGroup} = applyHitInstruction(instruction, input,
          {resolveSet, actorFor, evaluateValue}, {hp, shields, plannedStatuses}, {trace, shieldTrace, triggerEvents},
          {expansionCount, nextTriggerHitGroup}, pendingModifier, loopTarget));
      } else if (instruction.op === 'revive') {
        if (!Number.isSafeInteger(instruction.amount) || instruction.amount <= 0) {
          throw new MapEffectPlanError(`Action "${input.actionId}" revive amount must be a positive safe integer`);
        }
        const identity = actorFor('primary');
        if (identity.kind !== 'partyCharacter') {
          throw new MapEffectPlanError(`Action "${input.actionId}" revive requires a Party Character primary target`);
        }
        const state = validHp(hp[identityKey(identity)], identity, input.actionId);
        const beforeHp = state.current;
        const restoredHp = beforeHp === 0 ? Math.min(instruction.amount, state.cap) : 0;
        const afterHp = beforeHp === 0 ? restoredHp : beforeHp;
        hp[identityKey(identity)] = { ...state, current: afterHp };
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'revive', identity: { ...identity }, requestedHp: instruction.amount, restoredHp,
          beforeHp, afterHp, outcome: beforeHp === 0 ? 'revived' : 'alreadyAlive' });
      } else if (instruction.op === 'forTargets') {
        const resolvedSet = resolveSet(instruction.targetSet, instruction.originPath);
        const identities = resolvedSet.identities;
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'forTargets', selector: { ...instruction.targetSet }, identities: identities.map(identity => ({ ...identity })),
          ...(resolvedSet.random ? { random: { ...resolvedSet.random } } : {}) });
        for (let iterationIndex = 0; iterationIndex < identities.length; iterationIndex += 1) {
          const identity = identities[iterationIndex]!;
          trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
            op: 'forTarget', selectorPath: instruction.originPath, iterationIndex, targetCount: identities.length,
            identity: { ...identity } });
          const previousLoopTarget = loopTarget;
          const previousLoopTargetCount = loopTargetCount;
          loopTarget = { ...identity };
          loopTargetCount = identities.length;
          try {
            apply(instruction.body);
          } finally {
            loopTarget = previousLoopTarget;
            loopTargetCount = previousLoopTargetCount;
          }
        }
      } else if (instruction.op === 'shieldAdd') {
        if (shields === undefined) {
          throw new MapEffectPlanError(`Action "${input.actionId}" shieldAdd requires a detached Shield ledger`);
        }
        const identity = actorFor(instruction.target);
        const state = validHp(hp[identityKey(identity)], identity, input.actionId);
        const amount = typeof instruction.amount === 'number'
          ? instruction.amount : evaluateValue(instruction.amount, identity, loopTargetCount);
        if (!Number.isSafeInteger(amount) || amount <= 0) {
          throw new MapEffectPlanError(`Action "${input.actionId}" shieldAdd amount must be a positive safe integer`);
        }
        const key = identityKey(identity);
        const before = shields[key] ?? 0;
        const added = state.current > 0 ? amount : 0;
        let after = before;
        if (state.current > 0) {
          const mathematical = BigInt(before) + BigInt(amount);
          if (mathematical > BigInt(Number.MAX_SAFE_INTEGER)) {
            throw new MapEffectPlanError(`Action "${input.actionId}" Shield addition exceeds safe integer range`);
          }
          after = Number(mathematical);
        }
        if (after === 0) delete shields[key];
        else shields[key] = after;
        shieldTrace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'shieldAdd', identity: { ...identity }, requestedAmount: amount, shieldBefore: before,
          added, shieldAfter: after, outcome: state.current > 0 ? 'applied' : 'notApplied/defeated' });
      } else if (instruction.op === 'hpChange') {
        const identity = actorFor(instruction.target);
        const before = validHp(hp[identityKey(identity)], identity, input.actionId).current;
        const state = hp[identityKey(identity)]!;
        const proposed = BigInt(before) + BigInt(instruction.delta);
        const after = before === 0 ? 0 : Number(proposed <= 0n ? 0n : proposed >= BigInt(state.cap) ? BigInt(state.cap) : proposed);
        hp[identityKey(identity)] = { ...state, current: after };
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath, op: 'hpChange', identity: { ...identity }, before, after, delta: after - before });
      } else if (instruction.op === 'counterAdd') {
        const counter = checkedCounter(locals.counters[instruction.counterId], instruction.counterId, input.actionId);
        const mathematical = BigInt(counter.value) + BigInt(instruction.delta);
        if (mathematical > BigInt(Number.MAX_SAFE_INTEGER) || mathematical < BigInt(Number.MIN_SAFE_INTEGER)) {
          throw new MapEffectPlanError(`Action "${input.actionId}" Counter "${instruction.counterId}" addition exceeds safe integer range`);
        }
        const before = counter.value;
        const after = Math.max(counter.min, Math.min(counter.max, Number(mathematical)));
        locals.counters[instruction.counterId] = { ...counter, value: after };
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath, op: 'counterAdd', identity: { kind: 'encounterLocal' }, counterId: instruction.counterId, before, after, delta: after - before });
      } else if (instruction.op === 'flagSet') {
        if (typeof locals.flags[instruction.flagId] !== 'boolean') throw new MapEffectPlanError(`Action "${input.actionId}" writes missing Flag "${instruction.flagId}"`);
        const before = locals.flags[instruction.flagId]!;
        locals.flags[instruction.flagId] = instruction.value;
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath, op: 'flagSet', identity: { kind: 'encounterLocal' }, flagId: instruction.flagId, before, after: instruction.value });
      } else if (instruction.op === 'cardEffectModifier') {
        if (instruction.path !== 'resolve[0].amount' || instruction.operation !== 'add'
          || !Number.isSafeInteger(instruction.delta) || instruction.delta === 0) {
          throw new MapEffectPlanError(`Action "${input.actionId}" has an invalid card effect modifier`);
        }
        cardEffectModifierIntents.push({ sourceKey: input.sourceKey, actionId: input.actionId,
          path: instruction.path, delta: instruction.delta });
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'cardEffectModifier', delta: instruction.delta });
      } else if (instruction.op === 'statusApply' || instruction.op === 'statusRemove'
        || instruction.op === 'statusRemoveCategory' || instruction.op === 'statusConsume') {
        applyStatusInstruction(instruction, input, plannedStatuses, actorFor, {
          statusApplyTrace, statusRemoveTrace, statusCategoryRemoveTrace, statusConsumeTrace, trace,
        });
      } else if (instruction.op === 'resourceChange') {
        if (!Number.isSafeInteger(instruction.delta) || instruction.delta === 0) {
          throw new MapEffectPlanError(`Action "${input.actionId}" resourceChange delta must be a non-zero safe integer`);
        }
        const identity = accountFor(instruction.account);
        const targetSideActor = instruction.account === 'additionalActor' || instruction.account === 'loopTargetActor';
        const currentHp = targetSideActor && (identity.kind === 'partyCharacter' || identity.kind === 'enemy')
          ? validHp(hp[identityKey(identity)], identity, input.actionId).current : 1;
        const effectiveDelta = targetSideActor && currentHp <= 0 ? 0 : instruction.delta;
        resourceLedger.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          account: instruction.account, identity: { ...identity }, resourceId: instruction.resourceId,
          delta: effectiveDelta, intentDelta: instruction.delta });
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath, op: 'resourceChange', identity: { ...identity }, resourceId: instruction.resourceId, delta: instruction.delta });
      } else if (instruction.op === 'mapRunCounterAdd') {
        if (!Number.isSafeInteger(instruction.delta) || instruction.delta === 0) {
          throw new MapEffectPlanError(`Action "${input.actionId}" MapRun Counter delta must be a non-zero safe integer`);
        }
        const counter = checkedMapRunCounter(instruction.counterId);
        const mathematical = BigInt(counter.value) + BigInt(instruction.delta);
        if (mathematical > BigInt(Number.MAX_SAFE_INTEGER) || mathematical < BigInt(Number.MIN_SAFE_INTEGER)) {
          throw new MapEffectPlanError(`Action "${input.actionId}" MapRun Counter "${instruction.counterId}" addition exceeds safe integer range`);
        }
        const before = counter.value;
        const after = Math.max(counter.min, Math.min(counter.max, Number(mathematical)));
        mapRunFacts!.counters.set(instruction.counterId, { ...counter, value: after });
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'mapRunCounterAdd', counterId: instruction.counterId,
          before, after, delta: after - before, requestedDelta: instruction.delta });
      } else if (instruction.op === 'mapRunFlagSet') {
        if (typeof instruction.value !== 'boolean') {
          throw new MapEffectPlanError(`Action "${input.actionId}" MapRun Flag value must be boolean`);
        }
        const before = checkedMapRunFlag(instruction.flagId);
        mapRunFacts!.flags.set(instruction.flagId, instruction.value);
        trace.push({ sourceKey: input.sourceKey, actionId: input.actionId, path: instruction.originPath,
          op: 'mapRunFlagSet', flagId: instruction.flagId,
          before, after: instruction.value });
      } else {
        throw new MapEffectPlanError(`Action "${input.actionId}" has unknown effect instruction "${(instruction as { op?: unknown }).op}"`);
      }
    }
  };

  apply(instructions);
  const {triggerTrace, statusDamageTriggerTrace} = planEffectTriggerReceipts(options, triggerEvents, resourceLedger);
  const plannedFacts = plannedMapRunFacts();
  return {
    hp,
    locals,
    ...(plannedFacts === undefined ? {} : { plannedMapRunFacts: plannedFacts }),
    ...(effectRandomState === undefined ? {} : { effectRandomState: copyMapEffectRandomState(effectRandomState) }),
    resourceLedger,
    cardEffectModifierIntents: Object.freeze(cardEffectModifierIntents.map(intent => Object.freeze({ ...intent }))),
    trace,
    triggerTrace: Object.freeze(triggerTrace.map(entry => entry.event === 'enemyDefeated'
      ? Object.freeze({ ...entry,
        target: Object.freeze({ kind: 'enemy' as const, id: entry.target.id }),
        rewardRecipient: Object.freeze({ kind: 'partyCharacter' as const, id: entry.rewardRecipient.id }) })
      : Object.freeze({ ...entry, target: Object.freeze({ ...entry.target }) }))),
    statusDamageTriggerTrace: Object.freeze(statusDamageTriggerTrace),
    plannedStatuses: copyMapEncounterStatusInstances(plannedStatuses),
    ...(shields === undefined ? {} : { plannedShields: shields, shieldTrace }),
    statusApplyTrace,
    statusRemoveTrace,
    statusCategoryRemoveTrace,
    statusConsumeTrace,
    prepareDiscounts: effects.prepare.map(leaf => ({ ...leaf })),
    expansionCount,
  };
}
