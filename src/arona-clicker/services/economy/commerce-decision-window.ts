import type { CommerceDisplay, CommerceHistoryEntry } from '../../contracts/economy/commerce-history';
import type { QuoteStamp, QuoteTerms } from '../../contracts/economy/payment';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import { detachReceipt, type CommandCommit } from '../../runtime/command-commit';

type Scope = Omit<QuoteStamp, 'instance' | 'baseDecision'>;
type Record = Readonly<{
  kind: string; base: number; signature: string; operationId: string; result: unknown;
}>;

function canonical(input: unknown): string {
  let count = 0;
  function visit(value: unknown, depth: number): unknown {
    if (++count > 4096 || depth > 16) throw new Error('CommerceTermsTooLarge');
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (Array.isArray(value)) return value.map(child => visit(child, depth + 1));
    if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) throw new Error('InvalidCommerceTerms');
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, child]) => [key, visit(child, depth + 1)]));
  }
  return JSON.stringify(visit(input, 0));
}

/** A small per-instance window, not authoritative inventory or a persistent command log. */
export class CommerceDecisionWindow {
  private readonly instance = globalThis.crypto.randomUUID();
  private next = 0;
  private last?: Record;
  private prepared?: Record;

  constructor(
    private readonly commits: CommandCommit, private readonly scope: () => Scope,
    private readonly stageDisplay?: (entry: CommerceHistoryEntry) => void,
  ) {
    commits.addParticipant(() => {
      if (this.prepared) throw new Error('CommerceDecisionAlreadyPrepared');
      return {
        install: () => {
          if (!this.prepared) return;
          this.last = this.prepared;
          this.next++;
          this.prepared = undefined;
        },
        discard: () => { this.prepared = undefined; },
      };
    });
  }

  stamp(): QuoteStamp { return { ...this.scope(), instance: this.instance, baseDecision: this.next }; }

  compare<T>(kind: string, terms: QuoteTerms<unknown, unknown>): CommandOutcome<T, never> | undefined {
    if (this.commits.isQuarantined) return rejected('unavailable', 'CommandStateQuarantined');
    if (this.commits.isBusy) return rejected('unavailable', 'Busy');
    const current = this.stamp();
    const accepted = terms?.stamp;
    if (accepted?.instance !== current.instance || accepted.generation !== current.generation || accepted.initId !== current.initId
      || accepted.progressId !== current.progressId || accepted.worldProgressId !== current.worldProgressId) {
      return rejected('conflict', 'StaleCommerceBinding');
    }
    const base = accepted.baseDecision;
    if (!Number.isSafeInteger(base) || base < 0 || base > this.next || this.next >= Number.MAX_SAFE_INTEGER) {
      return rejected('conflict', 'InvalidCommerceDecision');
    }
    let signature: string;
    try { signature = this.signature(terms); }
    catch { return rejected('denied', 'InvalidCommerceTerms'); }
    if (base === this.next) return undefined;
    if (base !== this.last?.base) return rejected('conflict', 'CommerceDecisionExpired');
    if (kind !== this.last.kind || signature !== this.last.signature) return rejected('conflict', 'CommerceDecisionConflict');
    const original = this.commits.lookup(this.last.operationId);
    return Object.freeze({
      status: 'committed', operationId: this.last.operationId,
      replayed: true, result: this.last.result as T,
      notificationWarnings: original.state === 'committed' ? original.warnings : [],
    });
  }

  samePrice<I,P>(accepted: QuoteTerms<I,P>, effective: QuoteTerms<I,P>): boolean {
    return this.signature(accepted) === this.signature(effective);
  }

  prepare<T>(kind: string, terms: QuoteTerms<unknown, unknown>, operationId: string, result: T): void {
    if (this.prepared || terms.stamp.baseDecision !== this.next) throw new Error('CommerceDecisionConflict');
    this.prepared = Object.freeze({
      kind, base: terms.stamp.baseDecision, signature: this.signature(terms), operationId,
      result: detachReceipt(result),
    });
  }

  /** Presentation-only record travels with PlayerState; it is never read by compare(). */
  remember(operationId: string, display: CommerceDisplay): void {
    this.stageDisplay?.(detachReceipt({ operationId, worldProgressId: this.scope().worldProgressId, display }));
  }

  /** The batch owner may extend its already committed prefix, never spend again. */
  updateBatch<T>(operationId: string, result: T): void {
    if (this.last?.operationId !== operationId) throw new Error('UnknownCommerceBatch');
    this.last = Object.freeze({ ...this.last, result: detachReceipt(result) });
  }

  private signature(terms: QuoteTerms<unknown, unknown>): string { return canonical([terms.intent, terms.price]); }
}
