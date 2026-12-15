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
  resources: dictionary(number), spotLevels: dictionary(count), spotManagers: dictionary(id),
  unlockedEnhancements: ids, characters: characterFacts, shopPurchaseRecords: dictionary(purchaseRecord),
  extras: object,
};
const globalFacts: ReadField = (value, path) => {
  fields(value, path, {
    ...holdingFields, unlockedInits: ids, visitedInits: ids, gachaSeed: uint32,
    informationRevealProgress: object, milestoneProgress: object, customizations: object, accountFacts: object,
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
  });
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
  fields(value, path, {}, { storyPress: randomState, passivePool: randomState, loot: randomState });
};
const worlds: ReadField = (value, path) => {
  list(value, path).forEach((entry, index) => fields(entry, at(path, index), {
    initId: id, worldProgressId: id, totalFrames: count, facts: worldFacts, story: object,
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
  readFacts(): Omit<SaveCheckpoint, 'version' | 'basis' | 'clock' | 'progressRevision'>;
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
      ...reader.readFacts(), version: CHECKPOINT_VERSION, basis: contentBasis, clock: anchor, progressRevision: before,
    });
    const after = reader.readRevision();
    if (after === 'indeterminate') return Object.freeze({ status: 'indeterminate' });
    if (after !== before) return Object.freeze({ status: 'busy' });
    return result.status === 'decoded' ? Object.freeze({ status: 'captured', checkpoint: result.checkpoint }) : result;
  } catch (error) {
    return Object.freeze({ status: 'rejected', issue: checkpointIssue(error) });
  }
}
