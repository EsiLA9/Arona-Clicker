import { type Row, safeInt, type PreparedTagCountLookup, record, validIdentity, id, type SourceInfo, type MapEffectReceiptContext, normalizeProgramAction, type Rule, rulesFor, same, initialLocals, exact } from "./map-effect-receipt-common";
import { type NormalizedGameplayMapEffectCondition, type NormalizedGameplayMapEffectInstruction } from "../../../data-services/normalization/gameplay-map-effect-program";
import { receiptPreparedTagCountLookup, expectedSourceIdentity, parseCardInfo, cardIsAllowedForSource, cardReceiver } from "./map-effect-receipt-sources";
import { type GameplayEncounterDef } from "../../../data-services/contracts/gameplay-map";

export function evaluateLeaf(read: Row): boolean | null {
  if (read.op === 'hpAtLeast' || read.op === 'hpAtMost') {
    if (!safeInt(read.current) || !safeInt(read.value)) return null;
    return read.op === 'hpAtLeast' ? read.current >= read.value : read.current <= read.value;
  }
  if (read.op === 'hpRatioAtLeast' || read.op === 'hpRatioAtMost') {
    if (![read.current, read.cap, read.numerator, read.denominator].every(safeInt) || (read.cap as number) <= 0 || (read.denominator as number) <= 0) return null;
    const left = BigInt(read.current as number) * BigInt(read.denominator as number);
    const right = BigInt(read.cap as number) * BigInt(read.numerator as number);
    return read.op === 'hpRatioAtLeast' ? left >= right : left <= right;
  }
  if (read.op === 'counter') {
    if (!safeInt(read.current) || !safeInt(read.value)) return null;
    if (read.comparison === 'eq') return read.current === read.value;
    if (read.comparison === 'lt') return read.current < read.value;
    if (read.comparison === 'lte') return read.current <= read.value;
    if (read.comparison === 'gt') return read.current > read.value;
    if (read.comparison === 'gte') return read.current >= read.value;
    return null;
  }
  if (read.op === 'preparedTagCount') {
    if (!safeInt(read.count) || read.count < 0 || !safeInt(read.value)) return null;
    if (read.comparison === 'eq') return read.count === read.value;
    if (read.comparison === 'lt') return read.count < read.value;
    if (read.comparison === 'lte') return read.count <= read.value;
    if (read.comparison === 'gt') return read.count > read.value;
    if (read.comparison === 'gte') return read.count >= read.value;
    return null;
  }
  if (read.op === 'flag') return typeof read.current === 'boolean' && typeof read.value === 'boolean' ? read.current === read.value : null;
  return null;
}

export function validateGuard(condition: NormalizedGameplayMapEffectCondition, reads: readonly unknown[], position: { value: number }, errors: string[], paths: string[], preparedTagCount: PreparedTagCountLookup): boolean | null {
  paths.push(condition.originPath);
  const next = (): Row | null => {
    const raw = reads[position.value++];
    if (!record(raw)) { errors.push('guard reads are missing or malformed'); return null; }
    return raw;
  };
  if (condition.kind === 'all' || condition.kind === 'any') {
    const childResults: boolean[] = [];
    for (const child of condition.conditions) {
      if (condition.kind === 'all' && childResults.includes(false) || condition.kind === 'any' && childResults.includes(true)) break;
      const result = validateGuard(child, reads, position, errors, paths, preparedTagCount);
      if (result === null) return null;
      childResults.push(result);
    }
    const actual = condition.kind === 'all' ? childResults.every(Boolean) : childResults.some(Boolean);
    const node = next();
    if (!node || node.path !== condition.originPath || node.op !== condition.kind || node.result !== actual) errors.push(`guard ${condition.originPath} has an invalid ${condition.kind} summary`);
    return actual;
  }
  if (condition.kind === 'not') {
    const nested = validateGuard(condition.condition, reads, position, errors, paths, preparedTagCount);
    if (nested === null) return null;
    const actual = !nested;
    const node = next();
    if (!node || node.path !== condition.originPath || node.op !== 'not' || node.result !== actual) errors.push(`guard ${condition.originPath} has an invalid not summary`);
    return actual;
  }
  const leaf = next();
  if (!leaf) return null;
  const expectedPreparedCount = condition.kind === 'preparedTagCount'
    ? preparedTagCount(condition.side, condition.tag) : undefined;
  const actual = condition.kind === 'preparedTagCount'
    ? comparePreparedTagCount(expectedPreparedCount!, condition.comparison, condition.value)
    : evaluateLeaf(leaf);
  if (leaf.path !== condition.originPath || leaf.op !== condition.kind || actual === null || leaf.result !== actual) {
    errors.push(`guard ${condition.originPath} has an invalid read or result`);
    return null;
  }
  if ('target' in condition && (!validIdentity(leaf.identity)
    || (leaf.identity.kind !== 'partyCharacter' && leaf.identity.kind !== 'enemy'))) errors.push(`guard ${condition.originPath} has an invalid Actor`);
  if ((condition.kind === 'counter' || condition.kind === 'flag')
    && (!validIdentity(leaf.identity) || leaf.identity.kind !== 'encounterLocal')) errors.push(`guard ${condition.originPath} has an invalid local identity`);
  if (condition.kind === 'counter' && (leaf.counterId !== condition.counterId || leaf.comparison !== condition.comparison || leaf.value !== condition.value)) errors.push(`guard ${condition.originPath} disagrees with its Counter declaration`);
  if (condition.kind === 'flag' && (leaf.flagId !== condition.flagId || leaf.value !== condition.value)) errors.push(`guard ${condition.originPath} disagrees with its Flag declaration`);
  if (condition.kind === 'preparedTagCount' && (leaf.side !== condition.side || leaf.tag !== condition.tag
    || leaf.count !== expectedPreparedCount || leaf.comparison !== condition.comparison || leaf.value !== condition.value)) {
    errors.push(`guard ${condition.originPath} disagrees with the frozen Prepared Tag snapshot`);
  }
  if (condition.kind === 'hpAtLeast' || condition.kind === 'hpAtMost') if (leaf.value !== condition.value) errors.push(`guard ${condition.originPath} threshold mismatch`);
  if (condition.kind === 'hpRatioAtLeast' || condition.kind === 'hpRatioAtMost') if (leaf.numerator !== condition.numerator || leaf.denominator !== condition.denominator) errors.push(`guard ${condition.originPath} ratio mismatch`);
  return actual;
}

export function comparePreparedTagCount(count: number, comparison: string, value: number): boolean | null {
  if (!safeInt(count) || count < 0 || !safeInt(value) || value < 0) return null;
  if (comparison === 'eq') return count === value;
  if (comparison === 'lt') return count < value;
  if (comparison === 'lte') return count <= value;
  if (comparison === 'gt') return count > value;
  if (comparison === 'gte') return count >= value;
  return null;
}

export function compareKnownRead(read: Row, values: Map<string, number | boolean>, errors: string[]) {
  const key = record(read.identity) && (read.identity.kind === 'partyCharacter' || read.identity.kind === 'enemy')
    ? `${read.identity.kind}:${read.identity.id}`
    : read.op === 'counter' ? `counter:${String(read.counterId)}` : read.op === 'flag' ? `flag:${String(read.flagId)}` : null;
  if (!key || !values.has(key)) return;
  const value = values.get(key)!;
  const observed = read.op === 'flag' || read.op === 'counter' ? read.current : read.current;
  if (observed !== value) errors.push(`guard read ${key} breaks the traced value chain`);
}

export function canonicalVisits(infos: Map<string, SourceInfo>, sourceOrder: readonly string[], trace: Row[], receipt: Row, context: MapEffectReceiptContext, errors: string[]): Row[] {
  const preparedTagCount = receiptPreparedTagCountLookup(receipt, context);
  const partyPrepare: Row[] = [];
  const partyResolve: Row[] = [];
  const actorlessResolve: Row[] = [];
  const enemyFlow: Row[] = [];
  const walkStatements = (list: readonly NormalizedGameplayMapEffectInstruction[], info: SourceInfo, sourceKey: string,
    readsByPath: Map<string, Row>, resolve: Row[]): void => {
    for (const statement of list) {
      resolve.push({ sourceKey, actionId: info.action.id, path: statement.originPath, kind: 'statement' });
      if (statement.op !== 'when') continue;
      const event = readsByPath.get(statement.originPath);
      const reads = event && Array.isArray(event.reads) ? event.reads : [];
      const conditions: string[] = [];
      const position = { value: 0 };
      const result = validateGuard(statement.condition, reads, position, errors, conditions, preparedTagCount);
      if (position.value !== reads.length) errors.push(`guard ${statement.originPath} contains unreachable reads`);
      if (!event || result === null || event.result !== result) errors.push(`cannot rebuild selected branch at ${statement.originPath}`);
      for (const path of conditions) resolve.push({ sourceKey, actionId: info.action.id, path, kind: 'condition' });
      if (result === true) walkStatements(statement.then, info, sourceKey, readsByPath, resolve);
      else if (result === false) walkStatements(statement.else ?? [], info, sourceKey, readsByPath, resolve);
    }
  };
  const readsBySourcePath = new Map<string, Row>();
  for (const event of trace) if (event.op === 'when') readsBySourcePath.set(`${event.sourceKey}|${event.actionId}|${event.path}`, event);
  for (const sourceKey of sourceOrder) {
    const info = infos.get(sourceKey);
    if (!info || info.skipped || !info.action.effectProgram) continue;
    const normalized = normalizeProgramAction(info.action);
    if (!normalized) continue;
    const isParty = info.source.kind === 'partyCharacter';
    const isEnemy = info.source.kind === 'enemy';
    const localResolve = isParty ? partyResolve : isEnemy ? enemyFlow : actorlessResolve;
    const localPrepare = isEnemy ? enemyFlow : partyPrepare;
    for (const leaf of normalized.prepare) localPrepare.push({
      sourceKey, actionId: info.action.id, path: leaf.originPath, kind: 'prepare',
    });
    if (normalized.prepare.length > 0 && !info.targetCard) errors.push(`program prepare source ${info.action.id} has no selected CardRef`);
    const guards = new Map<string, Row>();
    for (const [key, event] of readsBySourcePath) if (key.startsWith(`${sourceKey}|${info.action.id}|`)) guards.set(event.path, event);
    walkStatements(normalized.resolve, info, sourceKey, guards, localResolve);
  }
  return [...partyPrepare, ...partyResolve, ...actorlessResolve, ...enemyFlow].map(visit => ({ ...visit, mode: 'program', source: infos.get(String(visit.sourceKey))?.source,
    actionId: infos.get(String(visit.sourceKey))?.action.id }));
}

export function validateStateTrace(trace: Row[], visits: Row[], infos: Map<string, SourceInfo>, receipt: Row, context: MapEffectReceiptContext,
  e2Refs: ReadonlySet<string>, errors: string[]) {
  const preparedTagCount = receiptPreparedTagCountLookup(receipt, context);
  const rules = new Map<string, Rule>();
  for (const info of infos.values()) for (const [path, rule] of rulesFor(info.action)) rules.set(`${info.action.id}|${path}`, rule);
  const visitsByRef = new Map<string, Row>();
  for (const visit of visits) visitsByRef.set(`${visit.sourceKey}|${visit.actionId}|${visit.path}`, visit);
  const stateEntries = trace.filter(entry => entry.op !== 'resourceSettlement' && entry.op !== 'discountSCost'
    && !e2Refs.has(`${String(entry.sourceKey)}|${String(entry.actionId)}|${String(entry.path)}`));
  const discountEntries = trace.filter(entry => entry.op === 'discountSCost');
  const prepareVisits = visits.filter(visit => visit.kind === 'prepare');
  if (discountEntries.length !== prepareVisits.length) errors.push('discountSCost trace count disagrees with prepare visits');
  for (const visit of prepareVisits) {
    const info = infos.get(String(visit.sourceKey));
    const rule = rules.get(`${String(visit.actionId)}|${String(visit.path)}`);
    const event = discountEntries.find(entry => entry.sourceKey === visit.sourceKey && entry.actionId === visit.actionId && entry.path === visit.path);
    if (!info || !rule || !event || event.amount !== rule.prepareAmount || !expectedSourceIdentity(event.source, info)
      || !record(event.targetCard) || !id(event.targetCard.id) || !record(event.targetCard.scope)
      || !same(event.targetCard.scope, receipt.effectScope)) errors.push(`prepare trace ${visit.path} is missing or disagrees with its declared discount`);
    if (info && record(event?.targetCard) && info.targetCard && !same(event.targetCard, info.targetCard)) errors.push(`prepare trace ${visit.path} changed its selected CardRef`);
    if (record(event?.targetCard)) {
      const card = parseCardInfo(String(event.targetCard.id));
      if (!card || !info || !cardIsAllowedForSource(card, info.source, info.action, context)) errors.push(`prepare trace ${visit.path} targets an unknown CardRef candidate`);
      const receiver = card ? cardReceiver(receipt, card) : null;
      if (!same(event.receiver, receiver)) errors.push(`prepare trace ${visit.path} has an invalid receiver`);
    }
  }
  let cursor = 0;
  const local = initialLocals(context.encounter, receipt.round);
  const known = new Map<string, number | boolean>();
  if (receipt.round === 1) {
    for (const [key, state] of local.counters) if (state.value !== undefined) known.set(`counter:${key}`, state.value);
    for (const [key, value] of local.flags) if (value !== undefined) known.set(`flag:${key}`, value);
  }
  const expectedConditionVisits: string[] = [];
  for (const visit of visits) {
    if (!exact(visit, ['sourceKey', 'source', 'actionId', 'path', 'kind', 'mode'])) errors.push('program visit has unknown or missing fields');
    if (visit.kind === 'prepare') continue;
    if (e2Refs.has(`${String(visit.sourceKey)}|${String(visit.actionId)}|${String(visit.path)}`)) continue;
    const info = infos.get(String(visit.sourceKey));
    const rule = rules.get(`${String(visit.actionId)}|${String(visit.path)}`);
    if (!info || !rule || !rule.instruction) continue;
    const op = rule.op;
    if (op === 'resourceChange') continue;
    if (op === 'when') {
      const entry = stateEntries[cursor++];
      if (!entry || entry.op !== 'when' || entry.sourceKey !== visit.sourceKey || entry.actionId !== visit.actionId || entry.path !== visit.path
        || !expectedSourceIdentity(entry.source, info)) { errors.push(`trace is missing the when at ${visit.path}`); continue; }
      const reads = Array.isArray(entry.reads) ? entry.reads : [];
      const position = { value: 0 };
      const conditionPaths: string[] = [];
      const evaluated = rule.condition ? validateGuard(rule.condition, reads, position, errors, conditionPaths, preparedTagCount) : null;
      expectedConditionVisits.push(...conditionPaths.map(path => `${visit.sourceKey}|${visit.actionId}|${path}`));
      if (position.value !== reads.length) errors.push(`guard ${visit.path} contains unreachable reads`);
      if (evaluated === null || entry.result !== evaluated) errors.push(`guard ${visit.path} selected the wrong branch`);
      for (const raw of reads) if (record(raw)) {
        compareKnownRead(raw, known, errors);
        const conditionRule = rules.get(`${String(visit.actionId)}|${String(raw.path)}`)?.condition;
        if (conditionRule && conditionRule.kind !== 'all' && conditionRule.kind !== 'any' && conditionRule.kind !== 'not') {
          if ('target' in conditionRule) {
            const expected = (conditionRule.target === 'source' ? info.source : info.target) as Row | null;
            if (!expected || !same(raw.identity, expected)) errors.push(`guard read ${raw.path} has the wrong selected Actor`);
            const cap = expected?.kind === 'partyCharacter' ? context.map.initialPartyHp.find(row => row.characterId === expected.id)?.maxHp
              : expected?.kind === 'enemy' ? context.encounter.enemies?.find(enemy => enemy.id === expected.id)?.maxHp : undefined;
            if ((raw.op === 'hpAtLeast' || raw.op === 'hpAtMost')
              && (!safeInt(raw.current) || raw.current < 0 || !safeInt(cap) || raw.current > cap)) errors.push(`guard read ${raw.path} has an invalid HP value`);
            if ((raw.op === 'hpRatioAtLeast' || raw.op === 'hpRatioAtMost')
              && (!safeInt(raw.current) || raw.current < 0 || !safeInt(cap) || raw.current > cap || raw.cap !== cap)) errors.push(`guard read ${raw.path} has an invalid HP ratio base`);
          } else if (conditionRule.kind === 'counter') {
            const declaration = context.encounter.locals?.counters?.find(counter => counter.id === conditionRule.counterId);
            if (!declaration || raw.identity?.kind !== 'encounterLocal' || raw.counterId !== conditionRule.counterId
              || !safeInt(raw.current) || raw.current < declaration.min || raw.current > declaration.max) errors.push(`guard read ${raw.path} has an invalid Counter`);
          } else if (conditionRule.kind === 'flag') {
            if (!(context.encounter.locals?.flags ?? []).some(flag => flag.id === conditionRule.flagId)
              || raw.identity?.kind !== 'encounterLocal' || raw.flagId !== conditionRule.flagId || typeof raw.current !== 'boolean') errors.push(`guard read ${raw.path} has an invalid Flag`);
          }
        }
      }
      continue;
    }
    const entry = stateEntries[cursor++];
    if (!entry || entry.op !== op || entry.sourceKey !== visit.sourceKey || entry.actionId !== visit.actionId || entry.path !== visit.path
      || !expectedSourceIdentity(entry.source, info)) { errors.push(`trace is missing ${op} at ${visit.path}`); continue; }
    const instruction = rule.instruction as unknown as Row;
    if (op === 'hpChange') {
      const target = (instruction.target === 'source' ? info.source : info.target) as Row | null;
      if (!target || !record(entry.identity) || entry.identity.kind !== target.kind || entry.identity.id !== target.id) errors.push(`hpChange ${visit.path} has an invalid target`);
      if (![entry.before, entry.after, entry.delta].every(safeInt) || !safeInt(instruction.delta)) { errors.push(`hpChange ${visit.path} has unsafe values`); continue; }
      const cap = target?.kind === 'partyCharacter' ? context.map.initialPartyHp.find(row => row.characterId === target.id)?.maxHp
        : target?.kind === 'enemy' ? context.encounter.enemies?.find(row => row.id === target.id)?.maxHp : undefined;
      if (!safeInt(cap) || entry.before < 0 || entry.before > cap || entry.after < 0 || entry.after > cap) errors.push(`hpChange ${visit.path} exceeds its declared cap`);
      const calc = entry.before === 0 ? 0 : Number(BigInt(entry.before) + BigInt(instruction.delta) <= 0n ? 0n
        : BigInt(entry.before) + BigInt(instruction.delta) >= BigInt(cap ?? 0) ? BigInt(cap ?? 0) : BigInt(entry.before) + BigInt(instruction.delta));
      if (entry.after !== calc || entry.delta !== entry.after - entry.before) errors.push(`hpChange ${visit.path} has an invalid actual delta`);
      void target;
    } else if (op === 'damage' || op === 'heal') {
      const target = info.target as Row | null;
      const amount = instruction.amount;
      if (!target || (target.kind !== 'partyCharacter' && target.kind !== 'enemy')
        || !validIdentity(entry.identity) || entry.identity.kind !== target.kind || entry.identity.id !== target.id) {
        errors.push(`${op} ${visit.path} has an invalid primary identity`);
      }
      if (!safeInt(amount) || amount <= 0 || entry.amount !== amount
        || ![entry.before, entry.after, entry.delta].every(safeInt)) {
        errors.push(`${op} ${visit.path} has an invalid amount or unsafe values`);
        continue;
      }
      const cap = target?.kind === 'partyCharacter'
        ? context.map.initialPartyHp.find(row => row.characterId === target.id)?.maxHp
        : target?.kind === 'enemy' ? context.encounter.enemies?.find(enemy => enemy.id === target.id)?.maxHp : undefined;
      if (!safeInt(cap) || cap <= 0 || entry.before < 0 || entry.before > cap || entry.after < 0 || entry.after > cap) {
        errors.push(`${op} ${visit.path} exceeds its declared HP range`);
        continue;
      }
      let expected = 0;
      if (entry.before > 0) {
        const requested = BigInt(amount);
        const current = BigInt(entry.before);
        const maximum = BigInt(cap);
        const proposed = op === 'damage' ? current - requested : current + requested;
        expected = op === 'damage'
          ? Number(proposed <= 0n ? 0n : proposed)
          : Number(proposed >= maximum ? maximum : proposed);
      }
      if (entry.after !== expected || entry.delta !== entry.after - entry.before) {
        errors.push(`${op} ${visit.path} has an invalid clamped actual delta`);
      }
    } else if (op === 'counterAdd') {
      const declaration = context.encounter.locals?.counters?.find(counter => counter.id === instruction.counterId);
      if (!declaration || entry.counterId !== instruction.counterId || entry.identity?.kind !== 'encounterLocal'
        || ![entry.before, entry.after, entry.delta].every(safeInt)) { errors.push(`counterAdd ${visit.path} has an invalid declaration or values`); continue; }
      const mathematical = BigInt(entry.before) + BigInt(instruction.delta);
      if (mathematical > BigInt(Number.MAX_SAFE_INTEGER) || mathematical < BigInt(Number.MIN_SAFE_INTEGER)) errors.push(`counterAdd ${visit.path} overflows a safe integer`);
      const result = Math.max(declaration.min, Math.min(declaration.max, Number(mathematical)));
      if (entry.before < declaration.min || entry.before > declaration.max || entry.after !== result || entry.delta !== result - entry.before) errors.push(`counterAdd ${visit.path} has an invalid saturated delta`);
      const key = `counter:${instruction.counterId}`;
      if (known.has(key) && known.get(key) !== entry.before) errors.push(`counterAdd ${visit.path} breaks the Counter chain`);
      known.set(key, entry.after);
      local.counters.get(instruction.counterId)!.value = entry.after;
    } else if (op === 'flagSet') {
      if (!local.flags.has(instruction.flagId) || entry.flagId !== instruction.flagId || entry.identity?.kind !== 'encounterLocal'
        || typeof entry.before !== 'boolean' || entry.after !== instruction.value) { errors.push(`flagSet ${visit.path} has an invalid declaration or value`); continue; }
      const key = `flag:${instruction.flagId}`;
      if (known.has(key) && known.get(key) !== entry.before) errors.push(`flagSet ${visit.path} breaks the Flag chain`);
      known.set(key, entry.after);
      local.flags.set(instruction.flagId, entry.after);
    }
  }
  const actualConditionVisits = visits.filter(visit => visit.kind === 'condition')
    .map(visit => `${visit.sourceKey}|${visit.actionId}|${visit.path}`);
  if (!same(actualConditionVisits, expectedConditionVisits)) errors.push('condition visits disagree with the reached guard nodes or short-circuit path');
  if (cursor !== stateEntries.length) errors.push('effectTrace contains an event with no ordered program visit');
  return { known, local };
}

export function validatePlannedLocals(value: Row, encounter: GameplayEncounterDef, errors: string[]) {
  const counters = record(value.counters) ? value.counters : {};
  const flags = record(value.flags) ? value.flags : {};
  const defs = encounter.locals;
  for (const definition of defs?.counters ?? []) {
    const state = counters[definition.id];
    if (!record(state) || !exact(state, ['value', 'min', 'max']) || !safeInt(state.value) || state.value < definition.min || state.value > definition.max
      || state.min !== definition.min || state.max !== definition.max) errors.push(`planned Counter ${definition.id} is invalid`);
  }
  for (const key of Object.keys(counters)) if (!(defs?.counters ?? []).some(definition => definition.id === key)) errors.push(`planned Counter ${key} is undeclared`);
  for (const definition of defs?.flags ?? []) if (typeof flags[definition.id] !== 'boolean') errors.push(`planned Flag ${definition.id} is invalid`);
  for (const key of Object.keys(flags)) if (!(defs?.flags ?? []).some(definition => definition.id === key)) errors.push(`planned Flag ${key} is undeclared`);
}
