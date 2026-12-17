import type {
  WitnessDeclaration, WitnessCoverage, WitnessFact, WitnessFocus, WitnessHandle, WitnessKey, WitnessNumber, WitnessOutcome,
  WitnessRead, WitnessRecord, WitnessRequest, WitnessScope, WitnessStep, WitnessStepKey, WitnessWriter,
} from '../contracts/witness';

const MAX_STEPS = 512;
const TRACE_DETAIL_STEPS = 448;
const MAX_SOURCE_RESERVE = 16 * 1024;
const MAX_FIELD = 1024;
const END_RESERVE = 384;
const ESSENTIAL_RESERVE = 384;
const encoder = new TextEncoder();
const bytes = (o: unknown) => encoder.encode(JSON.stringify(o)).byteLength;
const miss = <T>(why: Extract<WitnessRead<T>, {status: 'missing'}>['why']): WitnessRead<T> => ({ status: 'missing', why });
function cloneFrozen<T>(value: T): T {
  const copy = structuredClone(value);
  function freeze(x: unknown): void {
    if (!x || typeof x !== 'object') return;
    for (const child of Object.values(x)) freeze(child);
    Object.freeze(x);
  }
  freeze(copy);
  return copy;
}
function smallValue(value: unknown, depth = 0): boolean {
  if (depth > 9) return false;
  if (typeof value === 'string') return value.length <= MAX_FIELD;
  if (typeof value === 'number') return Number.isFinite(value);
  if (value === undefined || value === null || typeof value === 'boolean') return true;
  if (!value || typeof value !== 'object' || (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype)) return false;
  const entries = Object.entries(value);
  return entries.length <= 24 && entries.every(([key, child]) => key.length <= MAX_FIELD && smallValue(child, depth + 1));
}
function stamp(scope: WitnessScope): string {
  return JSON.stringify([scope.instanceId, scope.mountEpoch, scope.worldProgressId, scope.generation, scope.contentRevision, scope.adoptionId, scope.reportId]);
}
export function witnessNumber(value: number): WitnessNumber {
  return Number.isFinite(value) ? Object.is(value, -0) ? '-0' : value
    : Number.isNaN(value) ? 'NaN' : value > 0 ? '+Infinity' : '-Infinity';
}

type Header = Omit<WitnessRecord, 'outcome' | 'coverage' | 'result' | 'steps' | 'operation'>;
type Operation = { id: string; kind: string; progressBefore: number };
type Pending = {
  header: Header; operation?: Operation; steps: WitnessStep[]; coverage: WitnessCoverage; result?: WitnessRecord['result'];
  size: number; essentialReserve: number; sourceReserve: number; done: boolean; stored?: WitnessRecord;
};
type Capture = {
  handle: WitnessHandle; stamp: string; targets: WitnessFocus[]; reads: NonNullable<WitnessRequest['reads']>;
  maxRecords: number; maxBytes: number; maxOne: number; next: number; size: number;
  rows: Map<number, Pending>; evictionFloor: number; dropped: number; recentEvictions: Set<number>; cache: WitnessCache;
};

/** Only a bounded number of weak address slots are assigned in a capture. */
export class WitnessCache {
  private readonly values = new WeakMap<object, WitnessStepKey>();
  private issued = 0;
  constructor(private readonly capacity: number) {}
  get(node: object): WitnessStepKey | undefined { return this.values.get(node); }
  set(node: object, key: WitnessStepKey): void {
    if (this.values.has(node)) { this.values.set(node, key); return; }
    if (this.issued >= this.capacity) return;
    this.issued++;
    this.values.set(node, key);
  }
  delete(node: object): void { if (this.values.delete(node)) this.issued--; }
}

/** Per-instance diagnostics. Capacity never controls gameplay, emits events, or owns an RNG. */
export class EngineWitness {
  private cursor = 0;
  private active?: Capture;
  private operation?: Operation;

  constructor(private readonly readScope: () => WitnessScope, private readonly readFrame: () => number,
    private readonly resolveDeclaration?: (table: string, key: string) => WitnessDeclaration | undefined,
  ) {}

  private current(): Capture | undefined {
    if (!this.active) return;
    if (stamp(this.readScope()) !== this.active.stamp) {
      this.stop();
      return;
    }
    return this.active;
  }

  start(request: WitnessRequest): WitnessHandle {
    const inputs = request.targets;
    const maxRecords = request.maxRecords ?? 128;
    const maxBytes = request.maxBytes ?? 512 * 1024;
    const reads = request.reads ?? 'settlement';
    if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > 8 || !['settlement', 'settlement-and-queries'].includes(reads)
      || !Number.isSafeInteger(maxRecords) || maxRecords < 1 || maxRecords > 1024
      || !Number.isSafeInteger(maxBytes) || maxBytes < 8192 || maxBytes > 4 * 1024 * 1024) throw new Error('InvalidWitnessRequest');
    const key = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_FIELD;
    const targets = inputs.map((target): WitnessFocus => {
      switch (target.kind) {
        case 'resource': if (key(target.resource)) return { kind: 'resource', resource: target.resource }; break;
        case 'spot': if (key(target.spot) && key(target.resource)) return { kind: 'spot', spot: target.spot, resource: target.resource }; break;
        case 'rule': if (key(target.rule)) return { kind: 'rule', rule: target.rule }; break;
        case 'event': if (key(target.type)) return { kind: 'event', type: target.type }; break;
      }
      throw new Error('InvalidWitnessFocus');
    });
    const scope = this.readScope();
    const handle = cloneFrozen({ captureId: ++this.cursor, scope });
    this.active = { handle, stamp: stamp(scope), targets, reads, maxRecords, maxBytes, maxOne: Math.min(65536, Math.floor(maxBytes / 4)),
      next: 0, size: 0, rows: new Map(), dropped: 0, evictionFloor: 0, recentEvictions: new Set(), cache: new WitnessCache(Math.min(65536, maxRecords * MAX_STEPS)) };
    return handle;
  }

  stop(handle?: WitnessHandle): void {
    if (handle && (this.active?.handle.captureId !== handle.captureId || this.active.stamp !== stamp(handle.scope))) return;
    this.active = undefined;
    this.operation = undefined;
  }

  beginOperation(id: string, kind: string, progressBefore: number): void {
    if (this.hasCapture()) this.operation = { id, kind, progressBefore };
  }
  finishOperation(outcome: Exclude<WitnessOutcome, 'read-only'>, progressAfter?: number): void {
    const op = this.operation;
    this.operation = undefined;
    const session = this.active;
    if (!op || !session) return;
    try {
      for (const row of session.rows.values()) {
        if (row.operation === op) this.publish(row, outcome, progressAfter);
      }
    } catch { this.stop(); }
  }
  private hasCapture(): boolean {
    try { return Boolean(this.current()); } catch { this.stop(); return false; }
  }

  /** Untraced queries can still replace the normal numeric cache. Never reference their stale predecessors. */
  get enabled(): boolean { return this.active !== undefined; }

  get cache(): WitnessCache | undefined {
    // Scope validation already occurs at the invocation boundary.
    return this.active?.cache;
  }

  numeric(resource: string, purpose: 'production' | 'query', spot?: string): WitnessWriter | undefined {
    try {
      const session = this.current();
      if (!session || (purpose === 'query' && session.reads !== 'settlement-and-queries') || (purpose === 'production' && !this.operation)) return;
      if (!session.targets.some(target => spot === undefined
        ? (target.kind === 'resource' || purpose === 'production' && target.kind === 'spot') && target.resource === resource
        : target.kind === 'spot' && target.spot === spot && target.resource === resource)) return;
      return this.begin(session, spot === undefined ? { kind: 'resource', resource } : { kind: 'spot', spot, resource }, purpose);
    } catch { this.stop(); }
  }

  rule(rule: string, type: string, fact?: WitnessFact): WitnessWriter | undefined {
    try {
      const session = this.current();
      if (!session || !this.operation || !session.targets.some(target =>
        target.kind === 'rule' && target.rule === rule || target.kind === 'event' && target.type === type)) return;
      return this.begin(session, { kind: 'rule', rule }, 'rule', fact);
    } catch { this.stop(); }
  }

  private locate(step: WitnessStep): WitnessStep {
    const read = this.resolveDeclaration;
    if (!read) return step;
    if (step.kind === 'decision') {
      const origin = step.origin[0];
      const key = step.origin[1];
      const declaration = origin === 'global' ? read('triggerDefs', step.rule)
        : origin === 'init' && typeof key === 'string' ? read('inits', key)
          : origin === 'reaction' && typeof key === 'string' ? read('activeStories', key) ?? read('passiveStories', key) : undefined;
      return declaration ? { ...step, declaration } : step;
    }
    if ((step.kind !== 'fold' && step.kind !== 'bound') || !step.contributedBy) return step;
    const contribution = step.contributedBy;
    const { family, owner } = contribution.source;
    const effectiveRule = read('affectorPacks', contribution.rule);
    const ownerDeclaration = family === 'spotOwn' ? read('spots', owner[0])
      : family === 'enhancementOwn' || family === 'enhancementFn' ? read('enhancements', owner[0])
        : family === 'equipped' ? read('colorEquipments', owner[2])
          : family === 'inventory' ? read('items', owner[0])
            : family === 'trigger' && owner[0] === 'global' ? read('triggerDefs', owner[1]) : undefined;
    return effectiveRule || ownerDeclaration ? { ...step, contributedBy: { ...contribution, effectiveRule, ownerDeclaration } } : step;
  }

  private begin(session: Capture, subject: WitnessFocus, purpose: Header['purpose'], fact?: WitnessFact): WitnessWriter | undefined {
    const seq = ++session.next;
    const header: Header = { key: { captureId: session.handle.captureId, recordSeq: seq }, scope: session.handle.scope, subject,
      frame: this.readFrame(), purpose, ...(fact ? { fact } : {}) };
    const sourceReserve = Math.min(MAX_SOURCE_RESERVE, Math.floor(session.maxOne / 3));
    const size = bytes(header) + END_RESERVE + ESSENTIAL_RESERVE + sourceReserve;
    if (size > session.maxOne) { session.dropped++; return; }
    while (session.rows.size >= session.maxRecords || session.size + size > session.maxBytes) {
      const first = session.rows.entries().next().value;
      if (!first || !first[1].stored) { session.dropped++; return; }
      session.size -= first[1].size;
      session.rows.delete(first[0]);
      session.evictionFloor = first[0];
      session.recentEvictions.add(first[0]);
      if (session.recentEvictions.size > 1024) session.recentEvictions.delete(session.recentEvictions.values().next().value!);
    }
    const row: Pending = { header, operation: this.operation, steps: [], coverage: 'complete', size, essentialReserve: ESSENTIAL_RESERVE, sourceReserve, done: false };
    session.rows.set(seq, row);
    session.size += size;
    return Object.freeze({
      fact,
      step: (input: WitnessStep) => {
        if (session !== this.active || row.done || row.coverage === 'capture-fault') return;
        const essential = input.kind === 'settle' || input.kind === 'fault';
        const source = (input.kind === 'fold' || input.kind === 'bound') && !!input.contributedBy;
        if (row.coverage !== 'complete' && !essential && !source) return;
        try {
          const step = this.locate(input);
          const limit = essential ? MAX_STEPS : source ? MAX_STEPS - 2 : TRACE_DETAIL_STEPS;
          if (row.steps.length >= limit || !smallValue(step)) {
            row.coverage = 'truncated'; return;
          }
          const sizeOfStep = bytes(step) + 1;
          if (essential && sizeOfStep <= row.essentialReserve) row.essentialReserve -= sizeOfStep;
          else if (source && sizeOfStep <= row.sourceReserve) row.sourceReserve -= sizeOfStep;
          else {
            if (row.size + sizeOfStep > session.maxOne || session.size + sizeOfStep > session.maxBytes) {
              row.coverage = 'truncated'; return;
            }
            row.size += sizeOfStep;
            session.size += sizeOfStep;
          }
          row.steps.push(cloneFrozen(step));
          return { ...header.key, step: row.steps.length - 1 };
        } catch { row.coverage = 'capture-fault'; }
      },
      finish: (result?: WitnessRecord['result']) => {
        if (session !== this.active || row.done) return;
        row.done = true;
        row.result = result;
        if (!row.operation) try { this.publish(row, 'read-only'); } catch { this.stop(); }
      },
    });
  }

  private publish(row: Pending, outcome: WitnessOutcome, progressAfter?: number): void {
    const { header, steps, coverage, operation, result } = row;
    row.done = true;
    row.stored = Object.freeze({ ...header, key: Object.freeze(header.key), subject: Object.freeze(header.subject),
      ...(header.fact ? { fact: Object.freeze({ ...header.fact }) } : {}),
      ...(operation ? { operation: Object.freeze({ ...operation, ...(progressAfter === undefined ? {} : { progressAfter }) }) } : {}),
      outcome, coverage, ...(result === undefined ? {} : { result }), steps: Object.freeze(steps),
    });
  }

  private read<T>(handle: WitnessHandle, fn: (session: Capture) => WitnessRead<T>): WitnessRead<T> {
    if (stamp(this.readScope()) !== stamp(handle.scope)) return miss('expired-scope');
    const session = this.current();
    return session?.handle.captureId === handle.captureId ? fn(session) : miss('closed');
  }
  list(handle: WitnessHandle, after = 0, take = 32): WitnessRead<{
    records: readonly WitnessRecord[]; latest: number; evictionFloor: number; dropped: number;
  }> {
    return this.read(handle, session => ({
      status: 'ok',
      value: Object.freeze({ records: Object.freeze([...session.rows.values()].flatMap(row =>
        row.stored && row.header.key.recordSeq > after ? [row.stored] : []).slice(0, Math.max(1, Math.min(128, take)))),
        latest: session.next, evictionFloor: session.evictionFloor, dropped: session.dropped }),
    }));
  }
  get(handle: WitnessHandle, key: WitnessKey): WitnessRead<WitnessRecord> {
    return this.read(handle, session => {
      if (key.captureId !== session.handle.captureId) return miss('unknown-key');
      const row = session.rows.get(key.recordSeq);
      return row?.stored ? { status: 'ok', value: row.stored }
        : miss(row ? 'in-progress' : session.recentEvictions.has(key.recordSeq) || !session.dropped && key.recordSeq > 0 && key.recordSeq <= session.evictionFloor ? 'evicted' : 'unknown-key');
    });
  }
  expand(handle: WitnessHandle, key: WitnessStepKey): WitnessRead<WitnessStep> {
    const parent = this.get(handle, key);
    if (parent.status !== 'ok') return parent;
    const step = parent.value.steps[key.step];
    return step ? { status: 'ok', value: step } : miss('unknown-key');
  }
  pin(handle: WitnessHandle, key: WitnessKey): WitnessRead<WitnessRecord> {
    const read = this.get(handle, key);
    return read.status === 'ok' ? { status: 'ok', value: cloneFrozen(read.value) } : read;
  }
}
