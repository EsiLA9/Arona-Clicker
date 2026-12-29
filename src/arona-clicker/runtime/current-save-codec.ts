import { ACCOUNT_FACT_KEYS } from '../state/progress-owner';
import { characterHistoryKey } from '../state/character-history';
import {
  CHECKPOINT_VERSION,
  type Json,
  type JsonObject,
  type SaveBasis,
  type SaveCheckpoint,
  type SaveClock,
} from '../contracts/runtime/save-checkpoint';
import { at, CheckpointInputError, isJsonObject, readCheckpointJson, rejectInput } from './checkpoint-json';

export type CheckpointIssue = Readonly<{ code: string; path: string; message: string }>;
export type DecodeCheckpointResult =
  | Readonly<{ status: 'decoded'; checkpoint: SaveCheckpoint }>
  | Readonly<{ status: 'rejected'; issue: CheckpointIssue }>;

type ReadField = (value: Json | undefined, path: string) => void;

const id: ReadField = (value, path) => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 1024 || value !== value.trim()) {
    rejectInput('id', path, 'Expected a non-empty stable ID.');
  }
};
const bool: ReadField = (value, path) => {
  if (typeof value !== 'boolean') rejectInput('boolean', path, 'Expected a boolean.');
};
const number: ReadField = (value, path) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) rejectInput('number', path, 'Expected a finite balance.');
};
const count: ReadField = (value, path) => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    rejectInput('number', path, 'Expected a nonnegative safe integer.');
  }
};
const uint32: ReadField = (value, path) => {
  count(value, path);
  if ((value as number) > 0xffff_ffff) rejectInput('number', path, 'Expected a uint32 seed.');
};
const positive: ReadField = (value, path) => {
  count(value, path);
  if (value === 0) rejectInput('number', path, 'Expected a positive safe integer.');
};
const string: ReadField = (value, path) => {
  if (typeof value !== 'string') rejectInput('string', path, 'Expected a string.');
};
const nullableId: ReadField = (value, path) => { if (value !== null) id(value, path); };
const exactlyTrue: ReadField = (value, path) => {
  if (value !== true) rejectInput('boolean', path, 'Read evidence must be true.');
};

function object(value: Json | undefined, path: string): JsonObject {
  if (!isJsonObject(value)) return rejectInput('object', path, 'Expected a save object.');
  return value;
}
function list(value: Json | undefined, path: string): readonly Json[] {
  if (!Array.isArray(value)) return rejectInput('array', path, 'Expected a save array.');
  return value as readonly Json[];
}
const ids: ReadField = (value, path) => {
  const items = list(value, path);
  items.forEach((item, i) => id(item, at(path, i)));
  if (new Set(items).size !== items.length) rejectInput('duplicate', path, 'Repeated identity.');
};
const dictionary = (read: ReadField): ReadField => (value, path) => {
  for (const [key, member] of Object.entries(object(value, path))) {
    const itemPath = at(path, key);
    id(key, itemPath);
    read(member, itemPath);
  }
};

function fields(
  value: Json | undefined, path: string, required: Readonly<Record<string, ReadField>>,
  optional: Readonly<Record<string, ReadField>> = {},
): JsonObject {
  const obj = object(value, path);
  for (const key of Object.keys(obj)) {
    if (!Object.prototype.hasOwnProperty.call(required, key) && !Object.prototype.hasOwnProperty.call(optional, key)) {
      rejectInput('unknown-field', at(path, key), 'Field is not part of the current checkpoint.');
    }
  }
  for (const [key, read] of Object.entries(required)) read(obj[key], at(path, key));
  for (const [key, read] of Object.entries(optional)) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) read(obj[key], at(path, key));
  }
  return obj;
}

const basis: ReadField = (value, path) => {
  fields(value, path, { ruleVersion: id, effectiveDigest: id, assetDigest: id, materialDigest: id });
};
const selection: ReadField = (value, path) => {
  const obj = object(value, path);
  if (obj.kind === 'lobby') fields(obj, path, { kind: id });
  else if (obj.kind === 'world') fields(obj, path, { kind: id, initId: id, worldProgressId: id });
  else rejectInput('selection', at(path, 'kind'), 'Unknown checkpoint selection.');
};
const clock: ReadField = (value, path) => {
  const obj = fields(value, path, { mode: id, savedAt: count, offlineEligible: bool });
  if (obj.mode === 'running') return;
  if ((obj.mode !== 'paused' && obj.mode !== 'lobby') || obj.offlineEligible !== false) {
    rejectInput('clock', path, 'A paused world or lobby cannot have offline progression enabled.');
  }
};
const characterFacts: ReadField = (value, path) => {
  fields(value, path, {}, {
    roster: dictionary(object), fragments: dictionary(count), gachaState: dictionary(object),
    chatRead: dictionary(exactlyTrue), equipmentsOwned: ids,
  });
};
const purchaseRecord: ReadField = (value, path) => {
  fields(value, path, { purchasedQuantity: count });
};
const holdingFields = {
  resources: dictionary(number), spotLevels: dictionary(count),
  unlockedEnhancements: ids, characters: characterFacts, shopPurchaseRecords: dictionary(purchaseRecord),
  extras: object,
};
const commerceLedger: ReadField = (value, path) => {
  const seen = new Set<string>();
  const orders = new Set<number>();
  const rows = list(value, path);
  if (rows.length > 4096) rejectInput('commerce-ledger', path, 'Ledger exceeds its display bound.');
  rows.forEach((entry, i) => {
    const p = at(path, i);
    const row = fields(entry, p, {
      account:object,before:object,charged:object,delivered:object,afterDirect:object,after:object,reactions:(v,p)=>void list(v,p),
    }, { diagnostic:id });
    const account = fields(row.account, at(p, 'account'), { kind: id, scope: id, id });
    const scope = account.scope;
    const valid = account.kind === 'resource' ? scope === 'global' || scope === 'init'
      : account.kind === 'fragment' ? scope === 'global' || scope === 'init'
      : account.kind === 'item' && scope === 'init';
    if (!valid) rejectInput('commerce-ledger', p, 'Unknown payment account.');
    const key = JSON.stringify([account.kind, scope, account.id]);
    if (seen.has(key)) rejectInput('commerce-ledger', p, 'Duplicate payment account.');
    seen.add(key);
    const scale = account.kind === 'resource' ? 6 : 0;
    function readUnits(value: Json | undefined, path: string, signed: boolean): bigint {
      const amount = fields(value,path,{units:string,scale:count});
      const unit = amount.units as string;
      if (amount.scale !== scale || unit !== unit.trim() || !/^(0|-?[1-9][0-9]{0,319})$/.test(unit)) {
        rejectInput('commerce-ledger',path,'Invalid canonical payment amount.');
      }
      const result = BigInt(unit);
      const safe = BigInt(Number.MAX_SAFE_INTEGER);
      if (!signed && result < 0n || scale === 0 && (result > safe || result < -safe)) {
        rejectInput('commerce-ledger',path,'Amount is not safely representable.');
      }
      return result;
    }
    const units = (key: string, signed: boolean) => readUnits(row[key],at(p,key),signed);
    const before = units('before',scale === 6), charged = units('charged',false), delivered = units('delivered',false);
    const direct = units('afterDirect',scale === 6), after = units('after',scale === 6);
    const diagnosed = row.diagnostic === 'UnattributedAccountChange';
    if ((row.diagnostic !== undefined && !diagnosed) || (charged > 0n && charged > before) || before - charged + delivered !== direct) {
      rejectInput('commerce-ledger',p,'Archived direct payment does not conserve the balance.');
    }
    let expected = direct;
    let lastOrder = -1;
    const entries = list(row.reactions,at(p,'reactions'));
    entries.forEach((value,index) => {
      const rp = at(at(p,'reactions'),index);
      const item = fields(value,rp,{order:count,fact:object,before:object,signed:object,after:object});
      const fp = at(rp,'fact');
      const fact = fields(item.fact,fp,{sequence:count,cause:(v,p)=>{ if (v !== null) count(v,p); },type:id});
      const order = item.order as number;
      if (order <= lastOrder || orders.has(order) || Number(fact.sequence) >= 4096
          || (fact.cause !== null && Number(fact.cause) >= Number(fact.sequence))) {
        rejectInput('commerce-ledger',rp,'Invalid ordered or causal reference.');
      }
      lastOrder = order;
      orders.add(order);
      const old = readUnits(item.before,at(rp,'before'),scale === 6);
      const change = readUnits(item.signed,at(rp,'signed'),true);
      const next = readUnits(item.after,at(rp,'after'),scale === 6);
      if (change === 0n || old + change !== next || (!diagnosed && expected !== old)) {
        rejectInput('commerce-ledger',rp,'Archived rule write does not conserve the balance.');
      }
      expected = next;
    });
    if (!diagnosed && after !== expected) rejectInput('commerce-ledger',p,'Archived final balance is not proven.');
  });
  if ([...orders].some(order => order >= orders.size)) {
    rejectInput('commerce-ledger',path,'Archived reaction order is not contiguous.');
  }
};
const recentCommerce: ReadField = (value, path) => {
  const records = list(value, path);
  if (records.length > 4) rejectInput('commerce-history', path, 'Too many recent commerce kinds.');
  const kinds = new Set<Json>();
  const operations = new Set<Json>();
  const nullableCount: ReadField = (v, p) => { if (v !== null) count(v,p); };
  records.forEach((entry, i) => {
    const p = at(path,i);
    const row = fields(entry,p,{ operationId:id, worldProgressId:nullableId, display:object });
    const dp = at(p,'display');
    const display = object(row.display,dp);
    if (kinds.has(display.kind) || operations.has(row.operationId)) {
      rejectInput('commerce-history',p,'Duplicate commerce kind or operation.');
    }
    kinds.add(display.kind); operations.add(row.operationId);
    switch (display.kind) {
      case 'init.purchase':
        fields(display, dp, { kind:id, initId:id, ledger:commerceLedger });
        break;
      case 'character.breakthrough':
        fields(display, dp, { kind:id, variantId:id, starsBefore:count, starsAfter:positive, spentFragments:count, ledger:commerceLedger });
        if (Number(display.starsAfter) !== Number(display.starsBefore) + 1) {
          rejectInput('commerce-history',dp,'A breakthrough must advance one star.');
        }
        break;
      case 'shop.checkout': {
        fields(display, dp, { kind:id, shopId:id, spotId:id, lines:(v,p)=>void list(v,p), ledger:commerceLedger });
        const lines = list(display.lines, at(dp,'lines'));
        if (!lines.length || lines.length > 256) rejectInput('commerce-history',dp,'Invalid archived cart size.');
        const entries = new Set<Json>();
        lines.forEach((line, j) => {
          const lp = at(at(dp,'lines'),j);
          const item = fields(line,lp,{entryId:id,quantity:positive,purchasedBefore:count,purchasedAfter:positive,remaining:nullableCount});
          if (entries.has(item.entryId) || Number(item.purchasedAfter) - Number(item.purchasedBefore) !== item.quantity) {
            rejectInput('commerce-history',lp,'Invalid archived stock movement.');
          }
          entries.add(item.entryId);
        });
        break;
      }
      case 'gacha.pull': {
        fields(display, dp, { kind:id, poolId:id, requested:positive, pulls:(v,p)=>void list(v,p) });
        const pulls = list(display.pulls,at(dp,'pulls'));
        if (Number(display.requested) > 10 || !pulls.length || pulls.length > Number(display.requested)) {
          rejectInput('commerce-history',dp,'Invalid archived draw prefix.');
        }
        let previous: JsonObject | undefined;
        const units = new Set<Json>();
        pulls.forEach((pull,j) => {
          const pp = at(at(dp,'pulls'),j);
          const item = fields(pull,pp,{
            operationId:id, variantId:id, duplicate:bool, shards:count,
            pityBefore:count,pityAfter:count,pullsBefore:count,pullsAfter:positive,
            cursorBefore:count,cursorAfter:positive,ledger:commerceLedger,
          });
          if (units.has(item.operationId) || (j === 0 && item.operationId !== row.operationId)
              || Number(item.pullsAfter) - Number(item.pullsBefore) !== 1
              || Number(item.cursorAfter) <= Number(item.cursorBefore)
              || (item.duplicate === false && item.shards !== 0)
              || (previous && (item.pullsBefore !== previous.pullsAfter || item.pityBefore !== previous.pityAfter
                 || item.cursorBefore !== previous.cursorAfter))) {
            rejectInput('commerce-history',pp,'Archived draw prefix is not contiguous.');
          }
          units.add(item.operationId);
          previous = item;
        });
        break;
      }
      default: rejectInput('commerce-history',dp,'Unknown commerce display kind.');
    }
  });
};
const roleUnits: ReadField = (value, path) => {
  number(value, path);
  if ((value as number) < 0) rejectInput('character-history', path, 'Expected nonnegative applied training units.');
};

const accountFacts: ReadField = (value, path) => {
  const account = fields(value,path,{},Object.fromEntries(ACCOUNT_FACT_KEYS.map(key => [key, () => undefined])));
  if (account.characterHistory === undefined) return;
  const collection = object(account.characterHistory, at(path,'characterHistory'));
  for (const [key, row] of Object.entries(collection)) {
    const rp = at(at(path,'characterHistory'),key);
    const shape = fields(row,rp, {
      protoId:id, variantId:id, characterOrigin:string, variantOrigin:string, acquisitions:positive,
      peakLevel:positive, peakStars:count, peakAffection:positive, appliedExp:roleUnits,
      appliedAffectionExp:roleUnits, spentFragments:count, spentMaterials:dictionary(count),
    });
    const identity = { protoId:shape.protoId as string, variantId:shape.variantId as string,
      characterOrigin:shape.characterOrigin as string, variantOrigin:shape.variantOrigin as string };
    if (!identity.characterOrigin || !identity.variantOrigin || key !== characterHistoryKey(identity)) {
      rejectInput('character-history',rp,'Role history key and selected declaration identities disagree.');
    }
  }
};

const globalFacts: ReadField = (value, path) => {
  fields(value, path, {
    ...holdingFields, unlockedInits: ids, visitedInits: ids, gachaSeed: uint32, recentCommerce,
    informationRevealProgress: object, milestoneProgress: object, customizations: object, accountFacts,
  });
};
const worldFacts: ReadField = (value, path) => {
  const edges: ReadField = (v, p) => {
    const seen = new Set<string>();
    for (const [index, edge] of list(v, p).entries()) {
      const key = at(p, index);
      const row = fields(edge, key, { poolId: id, childKind: id, childId: id, frame: count });
      if (row.childKind !== 'entry' && row.childKind !== 'pool') rejectInput('cooldown-edge', key, 'Unknown passive cooldown edge target.');
      const identity = JSON.stringify([row.poolId, row.childKind, row.childId]);
      if (seen.has(identity)) rejectInput('cooldown-edge', key, 'Duplicate passive cooldown edge.');
      seen.add(identity);
    }
  };
  const cooldowns: ReadField = (v, p) => { fields(v, p, { entries: dictionary(count), pools: dictionary(count), edges }); };
  const block: ReadField = (v, p) => { fields(v, p, { entryId: id, setAtFrame: count }); };
  fields(value, path, {
    ...holdingFields, currentAreaId: nullableId, visitedAreas: ids, collectedAreaMapIds: ids,
    inventory: dictionary(count), flags: dictionary(string), triggersCompleted: ids,
    passiveCooldowns: cooldowns, studentBlocks: dictionary(block),
  }, {initInformationRevealProgress:object});
};
const binding: ReadField = (value, path) => {
  fields(value, path, { key: id, logicalOrigin: id, declaredVersion: positive, rulesDigest: id, dependencies: dictionary(id) });
};
const sealed: ReadField = (value, path) => {
  const obj = fields(value, path, { kind: id, binding, data: object });
  if (obj.kind !== 'active' && obj.kind !== 'terminal') {
    rejectInput('session-kind', at(path, 'kind'), 'A suspended session must wrap one active or terminal session.');
  }
};
const slot: ReadField = (value, path) => {
  const obj = object(value, path);
  switch (obj.kind) {
    case 'empty': fields(obj, path, { kind: id }); return;
    case 'held':
      fields(obj, path, { kind: id, reason: id, material: sealed });
      if (obj.reason !== 'missing-content' && obj.reason !== 'changed-content') {
        rejectInput('hold-reason', at(path, 'reason'), 'Unknown session hold reason.');
      }
      return;
    default: sealed(obj, path);
  }
};
const grantRows: ReadField = (value, path) => {
  list(value, path).forEach((entry, index) => {
    const itemPath = at(path, index);
    const row = object(entry, itemPath);
    positive(row.serial, at(itemPath, 'serial'));
  });
};
const effects: ReadField = (value, path) => {
  fields(value, path, { nextSerial: positive, rows: grantRows, pending: grantRows });
};
const randomState: ReadField = (value, path) => {
  fields(value, path, { algorithm: id, seed: uint32, cursor: count });
};
const randomStreams: ReadField = (value, path) => {
  fields(value, path, { passivePool: randomState });
};
const offlineRates: ReadField = (value, path) => {
  const ids = new Set<Json>();
  list(value, path).forEach((entry, index) => {
    const rowPath = at(path, index);
    const row = fields(entry, rowPath, { resourceId: id, wallet: id, perTick: number });
    if ((row.wallet !== 'Global' && row.wallet !== 'InitRun') || (row.perTick as number) <= 0 || ids.has(row.resourceId!)) {
      rejectInput('offline-rate', rowPath, 'Every frozen offline output must identify a unique resource, wallet and positive rate.');
    }
    ids.add(row.resourceId!);
  });
};
const offlineReceipt: ReadField = (value, path) => {
  if (value === null) return;
  const receipt = fields(value, path, {
    operationId: id, from: count, through: count, elapsedMs: positive, effectiveMs: count, ticks: count,
    tickMs: positive, remainderMs: count, clipped: bool, sourceRevision: count, source: basis,
    rows: (entries, rowsPath) => {
      const ids = new Set<Json>();
      list(entries, rowsPath).forEach((entry, index) => {
        const rowPath = at(rowsPath, index);
        const row = fields(entry, rowPath, { resourceId: id, wallet: id, planned: number, actual: number });
        if ((row.wallet !== 'Global' && row.wallet !== 'InitRun') || (row.planned as number) <= 0
            || (row.actual as number) < 0 || ids.has(row.resourceId!)) {
          rejectInput('offline-receipt-row', rowPath, 'Invalid settled wallet credit.');
        }
        ids.add(row.resourceId!);
      });
    },
  });
  const { through, from, elapsedMs, effectiveMs, clipped, remainderMs, tickMs } = receipt;
  if ((through as number) < (from as number) || (elapsedMs as number) > (through as number) - (from as number)
      || (effectiveMs as number) > (elapsedMs as number) || clipped !== ((effectiveMs as number) < (elapsedMs as number))
      || (remainderMs as number) >= (tickMs as number)) {
    rejectInput('offline-receipt', path, 'Invalid settled offline interval.');
  }
};
const offlineWindow: ReadField = (value, path) => {
  if (value === null) return;
  const row = fields(value, path, {
    owner: (owner, ownerPath) => {
      const address = fields(owner, ownerPath, { scope: id, progressId: id, initId: id, worldProgressId: id });
      if (address.scope !== 'InitRun') rejectInput('offline-owner', ownerPath, 'An offline window must belong to an InitRun.');
    },
    since: count, through: count, open: bool, eligibleMs: count, remainderMs: count,
    tickMs: positive, basis, progressRevision: count, lastPolicyId: nullableId, rates: offlineRates, lastReceipt: offlineReceipt,
  });
  if ((row.since as number) > (row.through as number)
      || (row.eligibleMs as number) > (row.through as number) - (row.since as number)
      || (row.remainderMs as number) >= (row.tickMs as number)
      || isJsonObject(row.lastReceipt) && (row.lastReceipt.through as number) > (row.since as number)) {
    rejectInput('offline-window', path, 'The per-run time window is impossible.');
  }
};
const worlds: ReadField = (value, path) => {
  list(value, path).forEach((entry, index) => fields(entry, at(path, index), {
    initId: id, worldProgressId: id, totalFrames: count, offline: offlineWindow, facts: worldFacts, story: object,
    map: slot, operation: slot, effects, random: randomStreams,
  }));
};

export function checkpointIssue(error: unknown): CheckpointIssue {
  if (error instanceof CheckpointInputError) {
    return Object.freeze({ code: error.code, path: error.path, message: error.message });
  }
  return Object.freeze({ code: 'checkpoint-fault', path: '$', message: 'The checkpoint could not be checked.' });
}

/** Decode the current envelope and its owned fields. Domain semantics are checked by planRestore. */
export function decodeSaveCheckpoint(input: unknown): DecodeCheckpointResult {
  try {
    const wire = object(readCheckpointJson(input), '$');
    if (wire.version !== CHECKPOINT_VERSION) {
      return rejectInput('unsupported-save-format', '$.version', 'Only save format ' + CHECKPOINT_VERSION + ' can be restored.');
    }
    fields(wire, '$', {
      version: id, basis, progressId: id, progressRevision: count, selection, clock, global: globalFacts,
      worlds, stats: object,
    });
    return Object.freeze({ status: 'decoded', checkpoint: wire as unknown as SaveCheckpoint });
  } catch (error) {
    return Object.freeze({ status: 'rejected', issue: checkpointIssue(error) });
  }
}

export interface CheckpointReader {
  /** null while processing a command/frame; indeterminate on a quarantined owner. */
  readRevision(): number | null | 'indeterminate';
  /** Read-only projection captured at the same committed boundary; no live caches. */
  readFacts(revision: number): Omit<SaveCheckpoint, 'version' | 'basis' | 'clock' | 'progressRevision'>;
}
export type CaptureCheckpointResult =
  | Readonly<{ status: 'busy' | 'indeterminate' }>
  | Readonly<{ status: 'captured'; checkpoint: SaveCheckpoint }>
  | Readonly<{ status: 'rejected'; issue: CheckpointIssue }>;

/** Only captures a committed revision, with a caller-owned and deterministic clock. */
export function captureCheckpoint(
  reader: CheckpointReader, contentBasis: SaveBasis, anchor: SaveClock,
): CaptureCheckpointResult {
  try {
    const before = reader.readRevision();
    if (before === null || before === 'indeterminate') {
      return Object.freeze({ status: before === null ? 'busy' : 'indeterminate' });
    }
    const result = decodeSaveCheckpoint({
      ...reader.readFacts(before), version: CHECKPOINT_VERSION, basis: contentBasis, clock: anchor, progressRevision: before,
    });
    const after = reader.readRevision();
    if (after === 'indeterminate') return Object.freeze({ status: 'indeterminate' });
    if (after !== before) return Object.freeze({ status: 'busy' });
    return result.status === 'decoded' ? Object.freeze({ status: 'captured', checkpoint: result.checkpoint }) : result;
  } catch (error) {
    return Object.freeze({ status: 'rejected', issue: checkpointIssue(error) });
  }
}
