import { type Row, id, type MapEffectReceiptContext, type SourceInfo, record, settlementRows, normalizeProgramAction, settlementSource, sourceKeyFor, safeInt, same, validIdentity, rulesFor } from "./map-effect-receipt-common";
import { type MapEffectProgramSourceIdentity } from "../../contracts/map/map-effects";

export type HpRange = { readonly min: number; readonly max: number };

export type HpRangeMap = Map<string, HpRange[]>;

export function hpActorKey(identity: Row) { return `${identity.kind}:${identity.id}`; }

export function hpCap(identity: Row, context: MapEffectReceiptContext): number | undefined {
  return identity.kind === 'partyCharacter' ? context.map.initialPartyHp.find(row => row.characterId === identity.id)?.maxHp
    : identity.kind === 'enemy' ? context.encounter.enemies?.find(row => row.id === identity.id)?.maxHp : undefined;
}

export function hpInstructionIdentity(instruction: Row, info: SourceInfo): Row | null {
  if (instruction.target === 'source') return info.source.kind === 'partyCharacter' || info.source.kind === 'enemy'
    ? { kind: info.source.kind, id: info.source.id } : null;
  if (record(instruction.target)) return null;
  return info.target;
}

export function hpProjectionMatches(change: Row, identity: Row, delta: number) {
  return identity.kind === 'partyCharacter' ? change.scope === 'party' && change.characterId === identity.id && change.delta === delta
    : identity.kind === 'enemy' && change.scope === 'enemy' && change.enemyId === identity.id && change.delta === delta;
}

export function clampHp(before: number, delta: number, cap: number) {
  if (before === 0) return 0;
  return Math.max(0, Math.min(cap, before + delta));
}

export function validateHpProjection(receipt: Row, trace: Row[], infos: Map<string, SourceInfo>, context: MapEffectReceiptContext,
  errors: string[]): HpRangeMap {
  const ranges: HpRangeMap = new Map();
  if (receipt.round === 1) {
    for (const enemy of context.encounter.enemies ?? []) ranges.set(`enemy:${enemy.id}`, [{ min: enemy.initialHp, max: enemy.initialHp }]);
  }
  const rows = settlementRows(receipt);
  const hpOps = ['hpChange', 'damage', 'heal'];
  const getInstructions = (info: SourceInfo) => info.action.effectProgram
    ? normalizeProgramAction(info.action)!.resolve.filter(instruction => hpOps.includes(instruction.op))
    : [];
  const rowFor = (key: string) => rows.find(row => { const source = settlementSource(row); return source && sourceKeyFor(source) === key; });
  const processSource = (info: SourceInfo, key: string) => {
    const row = rowFor(key) ?? info.settlement;
    const actual = Array.isArray(row.hpChanges) ? row.hpChanges.filter(record) : [];
    if (info.skipped) { if (actual.length) errors.push(`skipped Action ${info.action.id} has HP changes`); return; }
    const instructions = getInstructions(info);
    const programEvents = info.action.effectProgram
      ? trace.filter(entry => hpOps.includes(String(entry.op)) && entry.sourceKey === key && entry.actionId === info.action.id) : [];
    if (actual.length !== programEvents.length) errors.push(`HP trace for ${info.action.id} disagrees with its settlement projection`);
    const applyHp = (instruction: Row | undefined, event: Row | undefined, change: Row | undefined) => {
      const identity = event && record(event.identity) ? event.identity : null;
      const cap = identity ? hpCap(identity, context) : undefined;
      if (!identity || !safeInt(cap) || !change || !safeInt(change.delta)) { errors.push(`HP projection for ${info.action.id} has no valid target or delta`); return; }
      const e2 = !!instruction && (record(instruction.target) || typeof instruction.amount !== 'number' || instruction.repeat !== undefined);
      const expectedIdentity = e2 ? identity : instruction ? hpInstructionIdentity(instruction, info) : null;
      if (!expectedIdentity || !same(identity, expectedIdentity) || !hpProjectionMatches(change, identity, change.delta)) errors.push(`HP projection for ${info.action.id} changed its declared target`);
      if (e2 && instruction && record(instruction.target) && record(instruction.target.set)) {
        const expectedKind = instruction.target.set.side === 'party' ? 'partyCharacter' : 'enemy';
        if (identity.kind !== expectedKind) errors.push(`E2 HP event for ${info.action.id} changed TargetSet side`);
      }
      const keyActor = hpActorKey(identity);
      if (!event || !safeInt(event.before) || !safeInt(event.after) || !safeInt(event.delta)) {
        errors.push(`program HP event for ${info.action.id} has unsafe values`); return;
      }
      const current = ranges.get(keyActor);
      if (!current) ranges.set(keyActor, [{ min: event.before, max: event.before }]);
      else if (!current.some(range => event.before >= range.min && event.before <= range.max)) errors.push(`program HP event for ${info.action.id} breaks the mixed-source chain`);
      let after: number;
      if (instruction?.op === 'damage' || instruction?.op === 'heal') {
        const amount = e2 ? event.amount : instruction.amount;
        if (event.op !== instruction.op || !safeInt(amount) || amount < 0 || (!e2 && amount <= 0)
          || (!e2 && event.amount !== instruction.amount)) {
          errors.push(`program ${String(instruction.op)} event for ${info.action.id} disagrees with its declared amount`); return;
        }
        let expected = 0;
        if (event.before > 0) {
          const currentHp = BigInt(event.before);
          const requested = BigInt(amount);
          const maximum = BigInt(cap);
          const proposed = instruction.op === 'damage' ? currentHp - requested : currentHp + requested;
          expected = instruction.op === 'damage'
            ? Number(proposed <= 0n ? 0n : proposed)
            : Number(proposed >= maximum ? maximum : proposed);
        }
        after = expected;
      } else {
        if (instruction?.op !== 'hpChange' || !safeInt(instruction.delta)) {
          errors.push(`program HP event for ${info.action.id} has no matching instruction`); return;
        }
        after = clampHp(event.before, instruction.delta, cap);
      }
      if (event.after !== after || event.delta !== after - event.before || change.delta !== event.delta) errors.push(`program HP event for ${info.action.id} has an invalid actual delta`);
      ranges.set(keyActor, [{ min: event.after, max: event.after }]);
    };
    if (info.action.effectProgram) {
      let hpIndex = 0;
      for (const event of trace.filter(entry => entry.sourceKey === key && entry.actionId === info.action.id)) {
        if (event.op === 'when' && Array.isArray(event.reads)) {
          for (const read of event.reads) if (record(read)
            && (read.op === 'hpAtLeast' || read.op === 'hpAtMost' || read.op === 'hpRatioAtLeast' || read.op === 'hpRatioAtMost')
            && validIdentity(read.identity) && (read.identity.kind === 'partyCharacter' || read.identity.kind === 'enemy')) {
            const current = ranges.get(hpActorKey(read.identity));
            if (current && safeInt(read.current) && !current.some(range => read.current >= range.min && read.current <= range.max)) {
              errors.push(`guard HP read ${hpActorKey(read.identity)} breaks the mixed-source chain`);
            }
          }
        }
        if (!hpOps.includes(String(event.op))) continue;
        const instruction = rulesFor(info.action).get(event.path)?.instruction as unknown as Row | undefined;
        applyHp(instruction, event, actual[hpIndex]);
        hpIndex += 1;
      }
    }
  };
  const byPhase = (source: MapEffectProgramSourceIdentity) => {
    const info = infos.get(sourceKeyFor(source)); return info ? [info] : [];
  };
  const partySources = (receipt.settlements as unknown[] ?? []).filter(record).flatMap(row => {
    const source = settlementSource(row); return source?.kind === 'partyCharacter' ? byPhase(source) : [];
  });
  const ability = record(receipt.ability) ? settlementSource(receipt.ability) : null;
  const item = record(receipt.item) ? settlementSource(receipt.item) : null;
  const actorlessSources = [ability, item].filter((source): source is MapEffectProgramSourceIdentity => source !== null);
  const enemySources = (receipt.enemyActions as unknown[] ?? []).filter(record).flatMap(row => {
    const source = settlementSource(row); return source?.kind === 'enemy' ? byPhase(source) : [];
  });
  for (const info of [...partySources, ...actorlessSources.map(source => infos.get(sourceKeyFor(source))!).filter(Boolean), ...enemySources]) {
    processSource(info, sourceKeyFor(info.source));
  }
  return ranges;
}

export function validateCurrentSnapshot(receipt: Row, context: MapEffectReceiptContext, hpRanges: HpRangeMap, errors: string[]) {
  const current = context.currentEncounter;
  if (!current || current.nodeId !== receipt.nodeId || (current.activityId ?? null) !== (receipt.activityId ?? null)) return;
  if (!safeInt(current.round) || current.round <= Number(receipt.round)) return;
  if (current.round !== Number(receipt.round) + 1) { errors.push('current Encounter is not the immediate successor of this receipt'); return; }
  if (!record(receipt.plannedLocals) || !record(current.locals) || !same(receipt.plannedLocals, current.locals)) {
    errors.push('plannedLocals disagree with the live Encounter snapshot');
  }
  for (const [key, ranges] of hpRanges) {
    const separator = key.indexOf(':');
    const kind = separator < 0 ? '' : key.slice(0, separator);
    const actorId = separator < 0 ? '' : key.slice(separator + 1);
    const currentHp = kind === 'partyCharacter'
      ? current.partyHp?.find(row => row.characterId === actorId)?.currentHp
      : current.enemies?.find(row => row.enemyId === actorId)?.currentHp;
    if (!safeInt(currentHp) || !ranges.some(range => currentHp >= range.min && currentHp <= range.max)) {
      errors.push(`live HP for ${actorId} disagrees with the completed mixed-source chain`);
    }
  }
  const hasResourceChanges = settlementRows(receipt).some(row => Array.isArray(row.resourceChanges) && row.resourceChanges.length > 0);
  if (hasResourceChanges && context.currentBalances == null) {
    errors.push('live resource balances are required to close the current Encounter chain');
  }
}
