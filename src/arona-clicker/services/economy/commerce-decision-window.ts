import type { CommerceDisplay, CommerceHistoryEntry } from '../../contracts/economy/commerce-history';
import type { QuoteStamp, QuoteTerms } from '../../contracts/economy/payment';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import { detachReceipt, type CommandCommit } from '../../runtime/command-commit';
import { PaymentFault } from './payment-authorization';

type Scope = Omit<QuoteStamp, 'instance' | 'decisionId'>;
type Record = Readonly<{
  decisionId: number; signature: string; operationId: string; result: unknown;
}>;

// A rendered quote owns one decision. Quote rereads with identical terms reuse it;
// neither the clock nor another settlement consumes that decision.
const MAX_PENDING_OFFERS = 256;
const MAX_RECENT_RECEIPTS = 32;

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
  private readonly pending = new Map<string, number>();
  private readonly receipts = new Map<number, Record>();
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
          const receipt = this.prepared;
          this.pending.delete(receipt.signature);
          this.receipts.set(receipt.decisionId, receipt);
          if (this.receipts.size > MAX_RECENT_RECEIPTS) this.receipts.delete(this.receipts.keys().next().value!);
          this.prepared = undefined;
        },
        discard: () => { this.prepared = undefined; },
      };
    });
  }

  stamp(kind: string, intent: unknown, price: unknown): QuoteStamp {
    const scope = this.scope();
    let signature: string;
    try { signature = this.offeredSignature(scope, kind, intent, price); }
    catch { throw new PaymentFault('InvalidCommerceTerms'); }
    let decisionId = this.pending.get(signature);
    if (decisionId === undefined) {
      if (this.next >= Number.MAX_SAFE_INTEGER) throw new PaymentFault('CommerceDecisionSequenceExhausted');
      decisionId = ++this.next;
      this.pending.set(signature, decisionId);
      if (this.pending.size > MAX_PENDING_OFFERS) this.pending.delete(this.pending.keys().next().value!);
    }
    return { ...scope, instance: this.instance, decisionId };
  }

  compare<T>(kind: string, terms: QuoteTerms<unknown, unknown>): CommandOutcome<T, never> | undefined {
    if (this.commits.isQuarantined) return rejected('unavailable', 'CommandStateQuarantined');
    if (this.commits.isBusy) return rejected('unavailable', 'Busy');
    const current = this.scope();
    const accepted = terms?.stamp;
    if (accepted?.instance !== this.instance || accepted.generation !== current.generation || accepted.initId !== current.initId
      || accepted.progressId !== current.progressId || accepted.worldProgressId !== current.worldProgressId) {
      return rejected('conflict', 'StaleCommerceBinding');
    }
    const { decisionId } = accepted;
    if (!Number.isSafeInteger(decisionId) || decisionId <= 0 || decisionId > this.next) {
      return rejected('conflict', 'InvalidCommerceDecision');
    }
    let signature: string;
    try { signature = this.offeredSignature(current, kind, terms.intent, terms.price); }
    catch { return rejected('denied', 'InvalidCommerceTerms'); }
    const receipt = this.receipts.get(decisionId);
    if (!receipt) {
      return this.pending.get(signature) === decisionId ? undefined : rejected('conflict', 'CommerceDecisionExpired');
    }
    if (signature !== receipt.signature) return rejected('conflict', 'CommerceDecisionConflict');
    const original = this.commits.lookup(receipt.operationId);
    return Object.freeze({
      status: 'committed', operationId: receipt.operationId,
      replayed: true, result: receipt.result as T,
      notificationWarnings: original.state === 'committed' ? original.warnings : [],
    });
  }

  samePrice<I,P>(accepted: QuoteTerms<I,P>, effective: QuoteTerms<I,P>): boolean {
    return canonical([accepted.intent, accepted.price]) === canonical([effective.intent, effective.price]);
  }

  prepare<T>(kind: string, terms: QuoteTerms<unknown, unknown>, operationId: string, result: T): void {
    const signature = this.offeredSignature(this.scope(), kind, terms.intent, terms.price);
    const { decisionId } = terms.stamp;
    if (this.prepared || this.pending.get(signature) !== decisionId) throw new Error('CommerceDecisionConflict');
    this.prepared = Object.freeze({ decisionId, signature, operationId, result: detachReceipt(result) });
  }

  /** Presentation-only record travels with PlayerState; it is never read by compare(). */
  remember(operationId: string, display: CommerceDisplay): void {
    this.stageDisplay?.(detachReceipt({ operationId, worldProgressId: this.scope().worldProgressId, display }));
  }

  /** The batch owner may extend its already committed prefix, never spend again. */
  updateBatch<T>(decisionId: number, operationId: string, result: T): void {
    const receipt = this.receipts.get(decisionId);
    if (receipt?.operationId !== operationId) throw new Error('UnknownCommerceBatch');
    this.receipts.set(decisionId, Object.freeze({ ...receipt, result: detachReceipt(result) }));
  }

  private offeredSignature(scope: Scope, kind: string, intent: unknown, price: unknown): string {
    return canonical([scope.generation, scope.initId, scope.progressId, scope.worldProgressId, kind, intent, price]);
  }
}
