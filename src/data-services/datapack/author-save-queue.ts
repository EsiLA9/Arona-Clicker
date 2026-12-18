import { AuthorStorageAbort, AuthorWriteConflict, sameBatch, type ActionTicket, type AuthorBatch, type AuthorRecordRef,
  AuthorSaveUnconfirmed, type AuthorSaveOutcome, type AuthorSaveReceipt } from './author-save-contract';

/** These are source edits, not UI dirty hints; a missing scope means the action is indivisible. */
export interface AuthorLeafScope {
  readonly leaves: readonly string[];
  /** Explicit, view-local continuous input channel. Cross-view edits never supersede one another. */
  readonly channel?: string;
}

type Resolution = AuthorSaveOutcome extends infer R ? R extends AuthorSaveOutcome
  ? Omit<R, keyof ActionTicket> : never : never;

interface Attempt {
  readonly ticket: ActionTicket;
  finish(resolution: Resolution): void;
  outcome?: AuthorSaveOutcome;
}

interface Entry<Copy> {
  copy: Copy;
  readonly actionId: string;
  readonly requestedRevision: number;
  readonly scope?: AuthorLeafScope;
  attempt: Attempt;
  barrier: boolean;
}

interface FrozenWrite {
  /** Must wait for the durability boundary. May throw even after commit if the response was lost. */
  write(): Promise<AuthorSaveReceipt>;
  inspect(): Promise<AuthorSaveReceipt | undefined>;
  accept(receipt: AuthorSaveReceipt): void;
}

interface Flight<Copy> {
  readonly entries: readonly Entry<Copy>[];
  readonly batch: AuthorBatch;
  readonly write: FrozenWrite;
  uncertainty?: { cause: unknown };
  verifying?: Promise<void>;
}

const WAIT_MS = 150;
const MAX_WAIT_MS = 1_000;

/** One queue per attached author session. It has no access to directory or runtime scheduling. */
export class AuthorSaveQueue<Copy extends { readonly revision: number }> {
  private readonly byCopy = new WeakMap<Copy, Entry<Copy>>();
  private readonly byTicket = new WeakMap<ActionTicket, Entry<Copy>>();
  private readonly pending: Entry<Copy>[] = [];
  private readonly unconfirmedWaiters = new Set<() => void>();
  private flight?: Flight<Copy>;
  private timer?: ReturnType<typeof setTimeout>;
  private firstPendingTime = 0;
  private acceptedCount = 0;
  private lastFailedAt = -1;
  private closed = false;
  private blocked?: 'storage' | 'conflict';

  constructor(readonly record: AuthorRecordRef, readonly sessionId: string,
    private readonly freeze: (copy: Copy, batch: AuthorBatch, leaves: readonly string[]) => FrozenWrite,
    private readonly onResult: (copy: Copy, outcome: AuthorSaveOutcome) => void,
    private readonly canSupersede: () => boolean) {}

  get dirty(): boolean { return this.pending.length > 0 || Boolean(this.flight); }
  get state(): 'saved' | 'pending' | 'failed' | 'conflict' | 'checking' {
    if (this.flight?.uncertainty) return 'checking';
    if (this.blocked) return this.blocked === 'storage' ? 'failed' : 'conflict';
    return this.dirty ? 'pending' : 'saved';
  }

  ticket(copy: Copy): ActionTicket | undefined {
    return this.byCopy.get(copy)?.attempt.ticket;
  }

  owns(ticket: ActionTicket): boolean { return this.byTicket.has(ticket); }

  accept(copy: Copy, scope?: AuthorLeafScope): ActionTicket {
    if (this.closed) throw new Error('作者会话已关闭。');
    const actionId = crypto.randomUUID();
    const entry = { copy, actionId, requestedRevision: copy.revision, scope,
      attempt: this.newAttempt(copy.revision, actionId, 1), barrier: false };
    this.byCopy.set(copy, entry);
    this.byTicket.set(entry.attempt.ticket, entry);
    this.acceptedCount++;
    if (this.blocked === 'conflict') {
      this.pending.push(entry);
      this.finish(entry, { status: 'conflict', reason: 'blocked-by-prior-action', message: '请先核对更早的作者文件冲突。' });
      return entry.attempt.ticket;
    }
    if (!this.pending.length) this.firstPendingTime = Date.now();
    this.pending.push(entry);
    this.recomputeSupersessions();
    if (this.blocked === 'storage') this.blocked = undefined;
    this.schedule();
    return entry.attempt.ticket;
  }

  save(ticket: ActionTicket): Promise<AuthorSaveOutcome> {
    const entry = this.byTicket.get(ticket);
    if (!entry) throw new Error('保存票据不属于本作者会话。');
    if (entry.attempt.ticket !== ticket || entry.attempt.outcome) return ticket.result;
    entry.barrier = true;
    if (this.flight?.uncertainty) void this.inspectFlight(this.flight);
    else this.start();
    return ticket.result;
  }

  retry(ticket: ActionTicket): ActionTicket {
    const entry = this.byTicket.get(ticket);
    if (!entry || entry.attempt.ticket !== ticket || !this.pending.includes(entry)
      || entry.attempt.outcome?.status !== 'failed' || !entry.attempt.outcome.retryable
      || this.closed || this.blocked === 'conflict') {
      throw new Error('此作者保存尝试不能重试。');
    }
    this.blocked = undefined;
    this.advanceAttempt(entry);
    entry.barrier = true;
    this.start();
    return entry.attempt.ticket;
  }

  /** An explicit save on the current copy may retry; an already-issued ticket never changes its result. */
  saveCopy(copy: Copy, stopOnUnconfirmed = false): Promise<AuthorSaveOutcome> | undefined {
    const entry = this.byCopy.get(copy);
    if (!entry) return;
    const attempt = entry.attempt;
    const result = this.pending.includes(entry) && attempt.outcome?.status === 'failed' && attempt.outcome.retryable
      ? this.retry(attempt.ticket).result : this.save(attempt.ticket);
    if (!stopOnUnconfirmed) return result;
    // An adoption may stop waiting. The accepted action and exact original ticket remain owned by the queue.
    return new Promise((resolve, reject) => {
      const close = () => this.unconfirmedWaiters.delete(unconfirmed);
      const unconfirmed = () => { close(); reject(new AuthorSaveUnconfirmed()); };
      this.unconfirmedWaiters.add(unconfirmed);
      void result.then(outcome => { close(); resolve(outcome); }, error => { close(); reject(error); });
    });
  }

  /** The accepted action keeps its identity when an unrelated committed leaf changes its working base. */
  rebaseInFlight(from: Copy, to: Copy): void {
    const entry = this.byCopy.get(from);
    if (!entry || (this.flight && this.flight.entries[this.flight.entries.length - 1]) !== entry || this.closed) throw new Error('此作者保存前缀已失效。');
    entry.copy = to;
    this.byCopy.set(to, entry);
  }

  /** Replace the persisted base after explicit conflict reconciliation, never while a result is unknown. */
  reconcile(): readonly Copy[] {
    if (this.flight || this.closed) throw new Error('请先确认正在提交的作者动作。');
    this.clearTimer();
    this.blocked = undefined;
    const discarded = this.pending.splice(0);
    for (const entry of discarded) this.finish(entry, {
      status: 'failed', reason: 'session-closed', message: '此尝试已由明确核对后的新操作接管。', retryable: false,
    });
    return discarded.map(entry => entry.copy);
  }

  /** No discarded prefix can subsequently write to a new session with the same directory id. */
  close(): void {
    this.closed = true;
    this.clearTimer();
    for (const entry of this.pending.splice(0)) this.finish(entry, {
      status: 'failed', reason: 'session-closed', message: '作者会话已关闭或所属包已移除。', retryable: false,
    });
  }

  private newAttempt(revision: number, actionId: string, attempt: number): Attempt {
    let resolve!: (outcome: AuthorSaveOutcome) => void;
    const requested = Object.freeze({ ...this.record, sessionId: this.sessionId, revision });
    const action = Object.freeze({ actionId, sessionId: this.sessionId, attempt, requested });
    const ticket = Object.freeze({ ...action, result: new Promise<AuthorSaveOutcome>(done => { resolve = done; }) });
    const state: Attempt = { ticket, finish: resolution => {
      const outcome: AuthorSaveOutcome = Object.freeze({ ...action, ...resolution });
      state.outcome = outcome;
      resolve(outcome);
    } };
    return state;
  }

  private advanceAttempt(entry: Entry<Copy>): void {
    entry.attempt = this.newAttempt(entry.requestedRevision, entry.actionId, entry.attempt.ticket.attempt + 1);
    this.byTicket.set(entry.attempt.ticket, entry);
  }

  private clearTimer(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private schedule(): void {
    this.clearTimer();
    if (this.closed || this.blocked || !this.pending.length || this.flight) return;
    const delay = Math.max(0, Math.min(WAIT_MS, this.firstPendingTime + MAX_WAIT_MS - Date.now()));
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.start();
    }, delay);
  }

  private recomputeSupersessions(): void {
    if (!this.canSupersede()) return; // A proposed root cannot prove a no-change write.
    for (let i = 1; i < this.pending.length; ++i) {
      const a = this.pending[i - 1];
      const b = this.pending[i];
      if (a.barrier || !a.scope?.channel || a.scope.channel !== b.scope?.channel
        || a.scope.leaves.length !== 1 || b.scope.leaves.length !== 1 || a.scope.leaves[0] !== b.scope.leaves[0]) continue;
      this.pending.splice(--i, 1);
      this.finish(a, { status: 'superseded', replacement: b.actionId });
    }
  }

  private start(): void {
    if (this.closed || this.blocked || this.flight || !this.pending.length) return;
    this.clearTimer();
    const leaves = new Set(this.pending[0].scope?.leaves);
    let count = 1;
    while (leaves.size && count < this.pending.length && !this.pending[count - 1].barrier) {
      const next = this.pending[count].scope?.leaves;
      if (!next?.length || next.some(key => leaves.has(key))) break;
      for (const leaf of next) leaves.add(leaf);
      count++;
    }
    const entries = this.pending.splice(0, count);
    for (const entry of entries) if (entry.attempt.outcome) this.advanceAttempt(entry);
    const batch = Object.freeze({ ...this.record, batchId: crypto.randomUUID(),
      actions: Object.freeze(entries.map(({ attempt: { ticket: { result: _result, ...action } } }) => Object.freeze(action))) });
    try {
      const write = this.freeze(entries[entries.length - 1].copy, batch, [...leaves]);
      const flight: Flight<Copy> = { entries, batch, write };
      this.flight = flight;
      void this.writeFlight(flight);
    } catch (cause) {
      this.failUncommitted(entries, cause);
    }
  }

  private async writeFlight(flight: Flight<Copy>): Promise<void> {
    let receipt: AuthorSaveReceipt;
    try {
      receipt = await flight.write.write();
      if (!sameBatch(flight.batch, receipt)) throw new Error('作者保存回执与本次提交不符。');
    } catch (cause) {
      if (cause instanceof AuthorStorageAbort || cause instanceof AuthorWriteConflict) {
        this.flight = undefined;
        this.failUncommitted(flight.entries, cause);
        return;
      }
      // Do not reissue a non-idempotent operation before proving whether its transaction completed.
      flight.uncertainty = { cause };
      await this.inspectFlight(flight);
      return;
    }
    this.succeed(flight, receipt);
  }

  private inspectFlight(flight: Flight<Copy>): Promise<void> {
    if (flight.verifying) return flight.verifying;
    const check = async () => {
      let receipt: AuthorSaveReceipt | undefined;
      const unconfirmed = () => { for (const notify of this.unconfirmedWaiters) notify(); };
      try { receipt = await flight.write.inspect(); }
      catch { unconfirmed(); return; } // A failed inspection is not evidence of rollback.
      if (receipt && !sameBatch(flight.batch, receipt)) { unconfirmed(); return; }
      if (receipt) this.succeed(flight, receipt);
      else {
        this.flight = undefined;
        this.failUncommitted(flight.entries, flight.uncertainty?.cause);
      }
    };
    flight.verifying = check().finally(() => { delete flight.verifying; });
    return flight.verifying;
  }

  private succeed(flight: Flight<Copy>, receipt: AuthorSaveReceipt): void {
    flight.write.accept(receipt);
    this.flight = undefined;
    // Restore queue state before publishing. Listeners are diagnostic, not part of the storage result.
    for (const entry of flight.entries) this.finish(entry, { status: 'saved', receipt });
    if (this.pending.some(entry => entry.barrier)) this.start();
    else this.schedule();
  }

  private failUncommitted(entries: readonly Entry<Copy>[], cause: unknown): void {
    const message = cause instanceof Error ? cause.message : String(cause);
    if (cause instanceof AuthorWriteConflict) {
      this.blocked = 'conflict';
      if (!this.closed) this.pending.unshift(...entries);
      for (const entry of entries) this.finish(entry, { status: 'conflict', reason: cause.reason, message, path: cause.path });
      for (const entry of this.pending.slice(entries.length)) this.finish(entry,
        { status: 'conflict', reason: 'blocked-by-prior-action', message: '请先核对更早的作者文件冲突。' });
      return;
    }
    const laterWork = this.pending.length > 0 && this.acceptedCount !== this.lastFailedAt;
    this.lastFailedAt = this.acceptedCount;
    this.blocked = 'storage';
    if (!this.closed) this.pending.unshift(...entries);
    for (const entry of entries) {
      entry.barrier = false;
      this.finish(entry, { status: 'failed', reason: this.closed ? 'session-closed' : 'storage', message, retryable: !this.closed });
    }
    if (this.closed) return;
    if (laterWork) {
      this.blocked = undefined;
      this.recomputeSupersessions();
      this.start();
    } else {
      for (const entry of this.pending.slice(entries.length)) this.finish(entry, { status: 'failed', reason: 'storage',
        message: '更早的作者文件尚未保存，请重试。', retryable: true });
    }
  }

  private finish(entry: Entry<Copy>, resolution: Resolution): void {
    if (entry.attempt.outcome) return;
    entry.attempt.finish(resolution);
    const outcome = entry.attempt.outcome!;
    // Publish outside the synchronous state update and isolate observer failure.
    queueMicrotask(() => {
      try { this.onResult(entry.copy, outcome); }
      catch (error) { console.error('Author save observer failed', error); }
    });
  }
}
