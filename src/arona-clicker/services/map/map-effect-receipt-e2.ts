import { type MapEncounterStatusInstance, type MapEffectProgramSourceIdentity } from "../../contracts/map/map-effects";
import { type Row, type MapEffectReceiptContext, record, id, safeInt, sourceKeyFor, type SourceInfo, rulesFor, same, identityKey, isE2Instruction, validIdentity, initialLocals, normalizeProgramAction } from "./map-effect-receipt-common";
import { type GameplayEncounterDef } from "../../../data-services/contracts/gameplay-map";
import { validateMapEncounterStatusTrace, reverseMapEncounterStatusTrace } from "./map-encounter-statuses";
import { effectReplaySources, preparedPartyTagSourcesFromReceipt } from "./map-effect-receipt-sources";
import { planMapEffectSource } from "./map-effect-planner";

export function reverseStatusApplyTrace(
  receiptStatuses: readonly MapEncounterStatusInstance[],
  trace: readonly Row[],
  context: MapEffectReceiptContext,
  errors: string[],
): readonly MapEncounterStatusInstance[] {
  const statuses = receiptStatuses.map(status => ({ ...status, holder: { ...status.holder }, source: { ...status.source } }));
  const rows = trace.filter(entry => entry.op === 'statusApply');
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!;
    if (!record(row.source) || !record(row.identity) || !id(row.statusId) || !id(row.actionId)
      || !safeInt(row.requestedStacks) || row.requestedStacks < 1
      || !safeInt(row.beforeStacks) || row.beforeStacks < 0
      || !safeInt(row.afterStacks) || row.afterStacks < 1
      || !(row.beforeRemainingRounds === null || (safeInt(row.beforeRemainingRounds) && row.beforeRemainingRounds > 0))
      || !safeInt(row.afterRemainingRounds) || row.afterRemainingRounds < 1
      || !(row.beforeAppliedRound === null || safeInt(row.beforeAppliedRound))
      || !(row.beforeLastTriggeredRound === null || safeInt(row.beforeLastTriggeredRound))
      || !safeInt(row.appliedRound) || !(row.lastTriggeredRound === null || safeInt(row.lastTriggeredRound))) {
      errors.push('Status apply trace has an invalid shape'); return [];
    }
    const source = row.source as unknown as MapEffectProgramSourceIdentity;
    const holder = row.identity as unknown as { kind: 'partyCharacter' | 'enemy'; id: string };
    const key = `${holder.kind}:${holder.id}|${row.statusId}|${sourceKeyFor(source)}|${row.actionId}`;
    const matching = (status: MapEncounterStatusInstance) => `${status.holder.kind}:${status.holder.id}|${status.statusId}|${sourceKeyFor(status.source)}|${status.actionId}` === key;
    const matchIndexes = statuses.flatMap((status, statusIndex) => matching(status) ? [statusIndex] : []);
    if (matchIndexes.length !== 1) { errors.push(`Status apply reverse chain has no unique successor at ${String(row.path)}`); return []; }
    const statusIndex = matchIndexes[0]!;
    const after = statuses[statusIndex]!;
    if (after.stacks !== row.afterStacks || after.remainingRounds !== row.afterRemainingRounds
      || after.appliedRound !== row.appliedRound || after.lastTriggeredRound !== row.lastTriggeredRound
      || row.beforeStacks > after.stacks || row.appliedRound !== Number(row.beforeAppliedRound ?? row.appliedRound)
      || (row.beforeStacks > 0 && !safeInt(row.beforeAppliedRound))
      || (row.beforeStacks === 0) !== (row.beforeRemainingRounds === null)) {
      errors.push(`Status apply reverse chain disagrees at ${String(row.path)}`); return [];
    }
    if (row.beforeStacks === 0) statuses.splice(statusIndex, 1);
    else statuses[statusIndex] = {
      holder: { ...holder }, statusId: row.statusId, source: { ...source }, actionId: row.actionId,
      appliedRound: row.beforeAppliedRound as number,
      lastTriggeredRound: row.beforeLastTriggeredRound as number | null,
      stacks: row.beforeStacks,
      remainingRounds: row.beforeRemainingRounds as number,
    };
  }
  if (statuses.length > 256) errors.push('Status apply reverse chain exceeds the active instance limit');
  return statuses;
}

export function validateStatusApplyEvidence(
  receipt: Row,
  trace: readonly Row[],
  visits: readonly Row[],
  infos: Map<string, SourceInfo>,
  context: MapEffectReceiptContext,
  errors: string[],
): void {
  const applyRows = trace.filter(entry => entry.op === 'statusApply');
  const expectedRefs = new Set<string>();
  for (const visit of visits) {
    if (visit.kind !== 'statement') continue;
    const info = infos.get(String(visit.sourceKey));
    const instruction = info ? rulesFor(info.action).get(String(visit.path))?.instruction : undefined;
    if (instruction?.op === 'statusApply') expectedRefs.add(`${visit.sourceKey}|${visit.actionId}|${visit.path}`);
  }
  const seen = new Set<string>();
  const latestByIdentity = new Map<string, Row>();
  for (const row of applyRows) {
    const info = infos.get(String(row.sourceKey));
    const instruction = info ? rulesFor(info.action).get(String(row.path))?.instruction : undefined;
    const status = context.map.statuses?.find(candidate => candidate.id === row.statusId);
    const target = info && instruction?.op === 'statusApply'
      ? (instruction.target === 'source'
        ? (info.source.kind === 'partyCharacter' || info.source.kind === 'enemy' ? { kind: info.source.kind, id: info.source.id } : null)
        : info.target && ['partyCharacter', 'enemy'].includes(String(info.target.kind))
          ? { kind: info.target.kind, id: String(info.target.id) } : null)
      : null;
    const ref = `${row.sourceKey}|${row.actionId}|${row.path}`;
    const fieldsMatch = info && instruction?.op === 'statusApply' && status
      && row.actionId === info.action.id && same(row.source, info.source)
      && instruction.statusId === row.statusId && instruction.stacks === row.requestedStacks
      && instruction.durationRounds === row.afterRemainingRounds && same(target, row.identity)
      && row.afterStacks === Math.min(status.maxStacks, Number(row.beforeStacks) + Number(row.requestedStacks))
      && (Number(row.beforeStacks) === 0 ? row.appliedRound === receipt.round
        && row.beforeRemainingRounds === null && row.beforeAppliedRound === null && row.beforeLastTriggeredRound === null
        : safeInt(row.beforeAppliedRound) && row.beforeAppliedRound < Number(receipt.round)
          && safeInt(row.beforeRemainingRounds) && Number(row.beforeRemainingRounds) > 0
          && (row.beforeLastTriggeredRound === null || (safeInt(row.beforeLastTriggeredRound) && row.beforeLastTriggeredRound < Number(receipt.round)))
          && row.beforeAppliedRound === row.appliedRound)
      && row.lastTriggeredRound === row.beforeLastTriggeredRound;
    if (!fieldsMatch) errors.push(`Status apply trace at ${String(row.path)} is not admitted by its declared Action`);
    if (!expectedRefs.has(ref) || seen.has(ref)) errors.push(`Status apply trace at ${String(row.path)} does not match one unique program visit`);
    seen.add(ref);
    if (record(row.source) && record(row.identity) && id(row.statusId) && id(row.actionId)) {
      const statusKey = `${identityKey(row.identity)}|${row.statusId}|${sourceKeyFor(row.source as unknown as MapEffectProgramSourceIdentity)}|${row.actionId}`;
      const previous = latestByIdentity.get(statusKey);
      if (previous && (row.beforeStacks !== previous.afterStacks
        || row.beforeRemainingRounds !== previous.afterRemainingRounds
        || row.beforeAppliedRound !== previous.appliedRound
        || row.beforeLastTriggeredRound !== previous.lastTriggeredRound)) {
        errors.push(`Status apply trace chain is discontinuous at ${String(row.path)}`);
      }
      latestByIdentity.set(statusKey, row);
    }
  }
  if (Array.isArray(receipt.plannedStatuses)) {
    for (const row of applyRows) if (row.beforeStacks === 0 && row.appliedRound === receipt.round) {
      const found = receipt.plannedStatuses.some(raw => record(raw)
        && record(raw.holder) && same(raw.holder, row.identity)
        && raw.statusId === row.statusId && raw.actionId === row.actionId && same(raw.source, row.source)
        && raw.appliedRound === row.appliedRound && raw.lastTriggeredRound === row.lastTriggeredRound
        && raw.stacks === row.afterStacks && raw.remainingRounds === row.afterRemainingRounds);
      if (!found) errors.push(`New same-round Status at ${String(row.path)} is absent from plannedStatuses`);
    }
  }
  if (seen.size !== expectedRefs.size || [...expectedRefs].some(ref => !seen.has(ref))) {
    errors.push('Status apply trace does not match all executed Status apply visits');
  }
}

export function validateE2BatchStructures(trace: Row[], infos: Map<string, SourceInfo>, errors: string[]): void {
  for (const [sourceKey, info] of infos) for (const rule of rulesFor(info.action).values()) {
    const instruction = rule.instruction;
    if (!instruction || (instruction.op !== 'damage' && instruction.op !== 'heal') || !isE2Instruction(instruction)) continue;
    const rows = trace.filter(entry => entry.sourceKey === sourceKey && entry.actionId === info.action.id && entry.path === rule.path);
    const markers = rows.filter(entry => entry.op === 'targetSet');
    if (markers.length !== 1) { errors.push(`E2 instruction ${rule.path} must have one TargetSet expansion record`); continue; }
    const marker = markers[0]!;
    const selector = typeof instruction.target === 'object' ? instruction.target.set : null;
    const selection = selector ? 'set' : 'primary';
    if (marker.selection !== selection || !same(marker.selector, selector) || !Array.isArray(marker.identities)
      || !safeInt(marker.repeatCount) || marker.repeatCount < 0 || marker.repeatCount > 8) {
      errors.push(`E2 TargetSet record at ${rule.path} disagrees with its instruction`); continue;
    }
    const identities = marker.identities as Row[];
    const seen = new Set<string>();
    for (const identity of identities) {
      if (!validIdentity(identity) || !['partyCharacter', 'enemy'].includes(String(identity.kind))) {
        errors.push(`E2 TargetSet at ${rule.path} contains an invalid identity`); continue;
      }
      const key = identityKey(identity);
      if (seen.has(key)) errors.push(`E2 TargetSet at ${rule.path} contains a duplicate identity`);
      seen.add(key);
      if (selector) {
        const expectedKind = selector.side === 'party' ? 'partyCharacter' : 'enemy';
        if (identity.kind !== expectedKind) errors.push(`E2 TargetSet at ${rule.path} contains the wrong side`);
      } else if (!info.target || !same(identity, info.target)) errors.push(`E2 primary expansion at ${rule.path} changed its selected target`);
    }
    if (identities.length > 32 || (selector?.limit !== undefined && identities.length > selector.limit)) {
      errors.push(`E2 TargetSet at ${rule.path} exceeds its declared result limit`);
    }
    const hits = rows.filter(entry => entry.op === instruction.op);
    const expectedHitCount = identities.length * marker.repeatCount;
    if (hits.length !== expectedHitCount) errors.push(`E2 hit count at ${rule.path} disagrees with its TargetSet / repeat`);
    for (let index = 0; index < hits.length; index += 1) {
      const event = hits[index]!;
      const batch = record(event.batch) ? event.batch : null;
      const targetIndex = Math.floor(index / Math.max(marker.repeatCount, 1));
      const hitIndex = index % Math.max(marker.repeatCount, 1);
      if (!batch || batch.targetIndex !== targetIndex || batch.hitIndex !== hitIndex
        || batch.targetCount !== identities.length || batch.repeatCount !== marker.repeatCount
        || !same(event.identity, identities[targetIndex])) errors.push(`E2 hit ordering at ${rule.path} is invalid`);
    }
  }
}

export function receiptLocalState(value: unknown, encounter: GameplayEncounterDef): { counters: Record<string, { value: number; min: number; max: number }>; flags: Record<string, boolean> } | null {
  if (!record(value) || !record(value.counters) || !record(value.flags)) return null;
  const counters: Record<string, { value: number; min: number; max: number }> = {};
  const flags: Record<string, boolean> = {};
  for (const definition of encounter.locals?.counters ?? []) {
    const row = value.counters[definition.id];
    if (!record(row) || !safeInt(row.value) || row.min !== definition.min || row.max !== definition.max
      || row.value < definition.min || row.value > definition.max) return null;
    counters[definition.id] = { value: row.value, min: definition.min, max: definition.max };
  }
  for (const definition of encounter.locals?.flags ?? []) {
    if (typeof value.flags[definition.id] !== 'boolean') return null;
    flags[definition.id] = value.flags[definition.id];
  }
  return { counters, flags };
}

/** Replay all source plans when a receipt contains E2 syntax, including the stable TargetSet and Value results. */
export function validateE2PlanReplay(receipt: Row, trace: Row[], infos: Map<string, SourceInfo>, context: MapEffectReceiptContext, errors: string[]): void {
  const hasE2 = [...infos.values()].some(info => [...rulesFor(info.action).values()].some(rule => isE2Instruction(rule.instruction)));
  const hasStatusApply = [...infos.values()].some(info => [...rulesFor(info.action).values()].some(rule => rule.instruction?.op === 'statusApply'));
  if (!hasE2 && !hasStatusApply) return;

  const finalHp: Record<string, number> = {};
  let statusPostProgramHp: Readonly<Record<string, { current: number; cap: number }>> | null = null;
  let statusPostProgramStatuses: readonly MapEncounterStatusInstance[] | null = null;
  const snapshot = context.currentEncounter;
  // A closed Encounter has no trustworthy live Enemy HP checkpoint; its latest receipt is validated
  // structurally and against declared caps/projections below, but cannot be fully re-evaluated.
  if (!snapshot) return;
  for (const row of snapshot.partyHp ?? []) if (id(row.characterId) && safeInt(row.currentHp)) finalHp[`partyCharacter:${row.characterId}`] = row.currentHp;
  for (const row of snapshot.enemies ?? []) if (id(row.enemyId) && safeInt(row.currentHp)) finalHp[`enemy:${row.enemyId}`] = row.currentHp;

  let plannedStatuses: readonly MapEncounterStatusInstance[] = [];
  if (hasStatusApply) {
    if (receipt.statusReceiptVersion !== 1 || !Array.isArray(receipt.plannedStatuses) || !Array.isArray(receipt.statusTrace)) {
      errors.push('Status program receipt is missing its versioned Status fields'); return;
    }
    const receiptHp = Object.fromEntries(Object.entries(finalHp).map(([key, current]) => {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator); const actorId = key.slice(separator + 1);
      const cap = kind === 'partyCharacter' ? context.map.initialPartyHp.find(row => row.characterId === actorId)?.maxHp
        : context.encounter.enemies?.find(enemy => enemy.id === actorId)?.maxHp;
      return [key, { current, cap: safeInt(cap) ? cap : 1 }];
    }));
    const validatedTick = validateMapEncounterStatusTrace({
      statusReceiptVersion: receipt.statusReceiptVersion,
      statusTrace: receipt.statusTrace,
      round: Number(receipt.round),
      definitions: context.map.statuses ?? [],
      plannedStatuses: receipt.plannedStatuses as MapEncounterStatusInstance[],
      receiptHp,
      partyOrder: [...context.map.partyCharacterIds].map(String),
      enemyOrder: (context.encounter.enemies ?? []).map(enemy => enemy.id),
      tickSkipped: false,
    });
    const reversedTick = reverseMapEncounterStatusTrace(
      receipt.plannedStatuses as MapEncounterStatusInstance[], receiptHp, receipt.statusTrace, Number(receipt.round));
    if (!validatedTick || !reversedTick) { errors.push('Status round-end trace does not replay against the active Encounter checkpoint'); return; }
    plannedStatuses = reverseStatusApplyTrace(reversedTick.statuses, trace, context, errors);
    if (plannedStatuses.length > 256) { errors.push('Status program replay exceeds the active instance limit'); return; }
    statusPostProgramHp = reversedTick.hp;
    statusPostProgramStatuses = reversedTick.statuses;
    for (const [key, state] of Object.entries(reversedTick.hp)) finalHp[key] = state.current;
  }

  const currentHp = { ...finalHp };
  if (snapshot) {
    for (let index = trace.length - 1; index >= 0; index -= 1) {
      const event = trace[index]!;
      if (!['hpChange', 'damage', 'heal'].includes(String(event.op))) continue;
      if (!record(event.identity) || !['partyCharacter', 'enemy'].includes(String(event.identity.kind))
        || !id(event.identity.id) || !safeInt(event.before) || !safeInt(event.after)) {
        errors.push('E2 receipt cannot reconstruct an HP event'); return;
      }
      const key = identityKey(event.identity);
      if (!Object.prototype.hasOwnProperty.call(currentHp, key) || currentHp[key] !== event.after) {
        errors.push(`E2 receipt HP reverse chain disagrees at ${event.path}`); return;
      }
      currentHp[key] = event.before;
    }
  }

  let locals: { counters: Record<string, { value: number; min: number; max: number }>; flags: Record<string, boolean> } | null;
  if (snapshot?.locals !== undefined) locals = receiptLocalState(snapshot.locals, context.encounter);
  else if (!snapshot && receipt.round === 1) {
    const initial = initialLocals(context.encounter, 1);
    locals = {
      counters: Object.fromEntries([...initial.counters.entries()].flatMap(([key, state]) => state.value === undefined ? [] : [[key, { value: state.value, min: state.min, max: state.max }]])),
      flags: Object.fromEntries([...initial.flags.entries()].flatMap(([key, value]) => value === undefined ? [] : [[key, value]])),
    };
  } else if (receipt.plannedLocals !== undefined) locals = receiptLocalState(receipt.plannedLocals, context.encounter);
  else locals = null;
  if (!locals) { errors.push('E2 receipt replay cannot read the active checkpoint Counter/Flag state'); return; }
  if (snapshot) {
    for (let index = trace.length - 1; index >= 0; index -= 1) {
      const event = trace[index]!;
      if (event.op === 'counterAdd') {
        const current = locals.counters[String(event.counterId)];
        if (!current || !safeInt(event.before) || !safeInt(event.after) || current.value !== event.after) {
          errors.push(`E2 receipt Counter reverse chain disagrees at ${event.path}`); return;
        }
        locals.counters[String(event.counterId)] = { ...current, value: event.before };
      } else if (event.op === 'flagSet') {
        const current = locals.flags[String(event.flagId)];
        if (typeof current !== 'boolean' || typeof event.before !== 'boolean' || typeof event.after !== 'boolean' || current !== event.after) {
          errors.push(`E2 receipt Flag reverse chain disagrees at ${event.path}`); return;
        }
        locals.flags[String(event.flagId)] = event.before;
      }
    }
  }

  const hp = Object.fromEntries(Object.entries(currentHp).map(([key, value]) => {
    const separator = key.indexOf(':');
    const kind = key.slice(0, separator);
    const idValue = key.slice(separator + 1);
    const cap = kind === 'partyCharacter' ? context.map.initialPartyHp.find(row => row.characterId === idValue)?.maxHp
      : context.encounter.enemies?.find(row => row.id === idValue)?.maxHp;
    if (!safeInt(cap) || cap <= 0 || value < 0 || value > cap) errors.push(`E2 receipt replay has invalid starting HP for ${key}`);
    return [key, { current: value, cap: safeInt(cap) ? cap : 1 }];
  }));
  const rosterOrder = { party: [...context.map.partyCharacterIds], enemy: (context.encounter.enemies ?? []).map(enemy => enemy.id) };
  const mutableLocals = () => ({
    counters: Object.fromEntries(Object.entries(locals!.counters).map(([key, value]) => [key, { ...value }])),
    flags: { ...locals!.flags },
  });
  for (const info of effectReplaySources(receipt, infos)) {
    if (info.skipped || !info.action.effectProgram) continue;
    const source = info.source;
    const sourceActor = source.kind === 'partyCharacter' || source.kind === 'enemy' ? { kind: source.kind, id: source.id } : null;
    const primary = info.target && ['partyCharacter', 'enemy'].includes(String(info.target.kind))
      ? { kind: info.target.kind, id: String(info.target.id) } : null;
    const sourceKey = sourceKeyFor(source);
    const effects = normalizeProgramAction(info.action);
    if (!effects) continue;
    let plan: ReturnType<typeof planMapEffectSource>;
    try {
      plan = planMapEffectSource({
        input: {
          sourceKey, actionId: info.action.id, source: sourceActor as { kind: 'partyCharacter' | 'enemy'; id: string } | null,
          primary: primary as { kind: 'partyCharacter' | 'enemy'; id: string } | null,
          sourceTeam: { kind: 'team', side: source.kind === 'enemy' ? 'enemy' : 'party' },
          preparedPartyTagSources: preparedPartyTagSourcesFromReceipt(receipt, context),
          hp, locals: mutableLocals(), round: receipt.round, targetOrder: rosterOrder,
          ...(hasStatusApply ? {
            sourceIdentity: source,
            statusDefinitions: context.map.statuses ?? [],
            statuses: plannedStatuses,
          } : {}),
        },
        effects,
        visit: () => undefined,
      });
    } catch (error) {
      errors.push(`E2 receipt replay failed for ${info.action.id}: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const expected = plan.trace.filter(entry => entry.op !== 'resourceChange');
    const actual = trace.filter(entry => entry.sourceKey === sourceKey && entry.actionId === info.action.id
      && entry.op !== 'discountSCost' && entry.op !== 'resourceSettlement' && entry.op !== 'resourceChange')
      .map(entry => {
        const { mode: _mode, ...withoutMode } = entry;
        if (entry.op === 'statusApply') return withoutMode;
        const { source: _source, ...withoutSource } = withoutMode;
        return withoutSource;
      });
    if (!same(actual, expected)) errors.push(`E2 receipt trace for ${info.action.id} does not match a replayed source plan`);
    if (hasStatusApply) plannedStatuses = plan.plannedStatuses;
    Object.assign(hp, plan.hp);
    locals = {
      counters: Object.fromEntries(Object.entries(plan.locals.counters).map(([key, value]) => [key, { ...value }])),
      flags: { ...plan.locals.flags },
    };
  }
  if (snapshot) {
    if (statusPostProgramHp) {
      if (!same(plannedStatuses, statusPostProgramStatuses)) {
        errors.push('Status receipt replay final Status list disagrees with the round-end pre-state');
      }
      for (const [key, state] of Object.entries(hp)) if (statusPostProgramHp[key]?.current !== state.current) {
        errors.push(`E2 receipt replay pre-tick HP differs for ${key}`);
      }
    } else {
      const finalActual = Object.fromEntries((snapshot.partyHp ?? []).map(row => [`partyCharacter:${row.characterId}`, row.currentHp]));
      for (const row of snapshot.enemies ?? []) finalActual[`enemy:${row.enemyId}`] = row.currentHp;
      for (const [key, state] of Object.entries(hp)) if (finalActual[key] !== state.current) errors.push(`E2 receipt replay final HP differs for ${key}`);
    }
  }
  const finalDeclared = receiptLocalState(receipt.plannedLocals, context.encounter);
  if (finalDeclared && !same(locals, finalDeclared)) errors.push('E2 receipt replay final Counter/Flag state disagrees with plannedLocals');
}
