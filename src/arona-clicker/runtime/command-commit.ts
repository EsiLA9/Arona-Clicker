import type { EngineWitness } from '../../engine/core/engine-witness';
import type { EventBus, ObservationBatch } from '../../engine/core/event-bus';
import type { GameEvent } from '../../engine/types/events';
import {
  rejected,
  type CommandLookup, type CommandOutcome, type CommandRejection, type CommandPreparation, type NotificationWarning, type PreparedOwnerWrite,
} from '../contracts/runtime/command-outcome';

export interface CommitDraft {
  /** No observers, arbitrary callbacks or IO once installation starts. */
  install(): void;
  /** Discard prepared values or restore derived work local to this draft. */
  discard(): void;
}

export type CommitContext = CommandPreparation;

type OperationRecord = Extract<CommandLookup, { state: 'committed' | 'indeterminate' }>;

type Prepared<T> = Readonly<{ kind: 'ready'; result: T }>;
export type CommandDecision<T, D> = Prepared<T> | CommandRejection<D>;

export function ready<T>(result: T): Prepared<T> {
  return { kind: 'ready', result };
}

function describe(error: unknown): string {
  try { return (error instanceof Error ? error.message : String(error)).slice(0, 320); }
  catch { return 'Command execution failed'; }
}

export function detachReceipt<T>(value: T): T {
  const copy = structuredClone(value);
  function freeze(object: unknown): void {
    if (!object || typeof object !== 'object' || Object.isFrozen(object)) return;
    if (Object.getPrototypeOf(object) !== Object.prototype && !Array.isArray(object)) throw new Error('ReceiptMustBePlainData');
    Object.freeze(object);
    for (const child of Object.values(object)) freeze(child);
  }
  freeze(copy);
  return copy;
}

/**
 * One synchronous installation boundary for the current game instance.
 * Domains own the decision and replay windows. This index is diagnostic; an
 * absent operation never authorizes a second gameplay write.
 */
export class CommandCommit {
  private readonly idPrefix = 'operation:' + globalThis.crypto.randomUUID();
  private sequence = 0;
  private progressRevision = 0;
  private active?: string;
  private preparation?: CommandPreparation;
  private fault?: Extract<CommandLookup, { state: 'indeterminate' }>;
  private readonly records = new Map<string, OperationRecord>();
  private readonly participants: (() => CommitDraft)[] = [];
  private rollbackProjection?: () => void;
  private witness?: EngineWitness;

  constructor(private readonly bus: EventBus, private readonly assertWrite: () => void = () => {}) {}

  get isBusy(): boolean { return this.active !== undefined || this.bus.dispatching; }
  get isQuarantined(): boolean { return this.fault !== undefined; }
  readSaveRevision(): number | null | 'indeterminate' {
    return this.isQuarantined ? 'indeterminate' : this.active !== undefined || this.bus.preparing || this.bus.dispatching ? null : this.progressRevision;
  }

  /** One detached candidate restores the checkpoint meter without claiming a command. */
  restoreSaveRevision(revision: number): void {
    this.assertWrite();
    if (this.isQuarantined || this.isBusy || this.sequence !== 0 || !Number.isSafeInteger(revision) || revision < 0) {
      throw new Error('InvalidCandidateProgressRevision');
    }
    this.progressRevision = revision;
  }

  /** Legacy direct owners with a known real write update the same local meter. */
  markProgressChanged(): void {
    this.assertWrite();
    if (this.active) return; // the whole command advances once at installation
    this.advanceRevision();
  }

  private advanceRevision(): void {
    if (this.progressRevision >= Number.MAX_SAFE_INTEGER) throw new Error('ProgressRevisionExhausted');
    this.progressRevision++;
  }

  setWitness(witness: EngineWitness): void { this.witness = witness; }

  /** Runtime wiring is the only owner that registers private write participants. */
  addParticipant(begin: () => CommitDraft): void { this.participants.push(begin); }
  onRejectedDraft(rebuildProjection: () => void): void { this.rollbackProjection = rebuildProjection; }

  lookup(operationId: string): CommandLookup {
    return this.records.get(operationId)
      ?? (this.active === operationId ? { state: 'in-progress', operationId } : { state: 'unknown' });
  }

  assertPreparation(context: CommandPreparation): void {
    if (this.preparation !== context || this.active !== context.operationId || !this.bus.preparing) {
      throw new Error('InvalidCommandPreparation');
    }
  }

  execute<T, D = never>(kind: string, decide: (context: CommitContext) => CommandDecision<T, D>): CommandOutcome<T, D> {
    try { this.assertWrite(); } catch (error) { return rejected('unavailable', describe(error)); }
    if (this.isQuarantined) return rejected('unavailable', 'CommandStateQuarantined');
    if (this.isBusy || this.bus.preparing) return rejected('unavailable', 'Busy');
    if (this.sequence >= Number.MAX_SAFE_INTEGER) return rejected('unavailable', 'CommandSequenceExhausted');
    const operationId = this.idPrefix + ':' + (++this.sequence);
    this.active = operationId;
    this.witness?.beginOperation(operationId, kind, this.progressRevision);

    let stage: 'preparing' | 'installing' | 'committed' = 'preparing';
    let capture: ObservationBatch<GameEvent> | undefined;
    const drafts: CommitDraft[] = [];
    const owners: PreparedOwnerWrite[] = [];
    const deliveries: { label: string; work: () => void }[] = [];
    let result: T;
    try {
      capture = this.bus.beginObservationBatch();
      for (const begin of this.participants) drafts.push(begin());
      const context: CommitContext = {
        operationId,
        facts: () => capture!.facts.map(({ index, cause, eventType }) => ({ operationId, sequence: index, cause, type: eventType })),
        stageOwner: write => {
          if (stage !== 'preparing' || this.active !== operationId || !this.bus.preparing || owners.includes(write)) {
            throw new Error('InvalidPreparedOwnerWrite');
          }
          owners.push(write);
        },
        afterCommit: (label, work) => {
          this.assertPreparation(context);
          deliveries.push({ label, work });
        },
      };
      this.preparation = context;
      const decision = decide(context);
      if ('status' in decision) {
        capture.close();
        const rollbackError = this.discard(drafts, Boolean(capture?.facts.length));
        this.witness?.finishOperation(rollbackError ? 'indeterminate' : 'rejected-attempt');
        return rollbackError ? this.quarantine(operationId, kind, rollbackError) : decision;
      }
      if (!owners.every(write=>write.preflight())) throw new Error('PreparedOwnerChanged');
      result = detachReceipt(decision.result);
      this.assertWrite();
      capture.close();

      stage = 'installing';
      for (const draft of drafts) draft.install();
      for (const owner of owners) owner.install();
      this.advanceRevision();
      this.remember({ state: 'committed', operationId, kind, result, delivery: 'notifying', warnings: [] });
      stage = 'committed';
      this.witness?.finishOperation('committed', this.progressRevision);
      const warnings: NotificationWarning[] = [];
      const warn = (observer: string, error: unknown) => warnings.push(Object.freeze({
        eventIndex: -1, eventType: kind, observer, code: 'DeliveryFailed', message: describe(error),
      }));
      try { warnings.push(...capture.publish()); }
      catch (error) { warn('event-publication', error); }
      for (const { label, work } of deliveries) {
        try { work(); } catch (error) { warn(label, error); }
      }
      const publishedWarnings = Object.freeze(warnings);
      this.remember({ state: 'committed', operationId, kind, result, delivery: 'complete', warnings: publishedWarnings });
      return Object.freeze({ status: 'committed', operationId, result, replayed: false, notificationWarnings: publishedWarnings });
    } catch (error) {
      capture?.close();
      const rollbackError = this.discard(drafts, Boolean(capture?.facts.length));
      this.witness?.finishOperation(stage !== 'preparing' || rollbackError ? 'indeterminate' : 'rejected-attempt');
      if (stage !== 'preparing' || rollbackError) return this.quarantine(operationId, kind, rollbackError ?? describe(error));
      return Object.freeze({
        ...rejected('rule-fault', 'CommandPreparationFailed'),
        diagnostic: Object.freeze({ operationId, message: describe(error) }),
      });
    } finally {
      this.preparation = undefined;
      this.active = undefined;
    }
  }

  /** A synchronous series has one already-committed first unit and may stop after its real prefix. */
  recordCompositeResult<T>(operationId: string, kind: string, result: T, warnings: readonly NotificationWarning[]): void {
    const original = this.records.get(operationId);
    if (original?.state !== 'committed' || original.delivery !== 'complete') throw new Error('InvalidCompositeOperation');
    this.remember({ state:'committed', operationId, kind, result:detachReceipt(result), delivery:'complete', warnings: Object.freeze([...warnings]) });
  }

  private discard(drafts: readonly CommitDraft[], changedProjection: boolean): string | undefined {
    let failure: string | undefined;
    for (const draft of [...drafts].reverse()) {
      try { draft.discard(); } catch (error) { failure ??= describe(error); }
    }
    if (changedProjection) {
      try { this.rollbackProjection?.(); } catch (error) { failure ??= describe(error); }
    }
    return failure;
  }

  private quarantine(operationId: string, kind: string, reason: string) {
    this.fault = Object.freeze({ state: 'indeterminate', operationId, kind, reason });
    this.remember(this.fault);
    return Object.freeze({ status: 'indeterminate', operationId, reason } as const);
  }

  private remember(record: OperationRecord): void {
    this.records.set(record.operationId, Object.freeze(record));
    if (this.records.size > 128) {
      const oldest = this.records.keys().next().value;
      if (oldest !== undefined && oldest !== this.fault?.operationId) this.records.delete(oldest);
    }
  }
}
