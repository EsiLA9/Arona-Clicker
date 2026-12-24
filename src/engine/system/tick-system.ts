import type { WitnessWriter } from '../contracts/witness';
import { type EngineWitness, witnessNumber } from '../core/engine-witness';
import type { ProductionResult } from '../contracts/tick';
import type { GameEvent } from '../types/events';
import type { TickState } from '../contracts/state-query';
/** Only the scheduled resource order and a live read of that resource enter settlement. */
export interface FrameYields {
  getResources(): readonly string[];
  evaluateResourceGain(resource: string, state: TickState, purpose: 'production', writer?: WitnessWriter): number;
}
type ProducedFact = Extract<GameEvent, { type: 'spotProduced' }>;

export interface ProductionMutationPort {
  /** Credit exactly once through the active account and return the actual delta of this write. */
  produceResource(resource: string, gain: number, witness?: WitnessWriter): number;
}

/** This service settles production only; the host CommitContext owns frame count, phases and publication. */
export class TickSystem {
  constructor(
    private readonly eventBus: { emit(event: ProducedFact): void },
    private readonly numbers: FrameYields,
    private readonly mutations: ProductionMutationPort,
    private readonly witness?: EngineWitness,
  ) {}

  /** Freeze order, not values. Reactions after resource X are visible when resource Y is evaluated. */
  settleSequential(state: TickState, frame: number): readonly ProductionResult[] {
    if (state.totalFrames !== frame) throw new Error('ProductionFrameOutOfScope');
    const order = this.numbers.getResources();
    const rows: ProductionResult[] = [];
    for (const resource of order) {
      const writer = this.witness?.numeric(resource, 'production');
      try {
        const computed = this.numbers.evaluateResourceGain(resource, state, 'production', writer);
        if (!Number.isFinite(computed)) throw new Error(`InvalidProductionGain:${frame}:${resource}`);
        if (computed <= 0) {
          if (writer) { writer.step({kind: 'not-run', reason: 'nonpositive-gain'}); writer.finish(witnessNumber(computed)); }
          continue;
        }
        const amount = this.mutations.produceResource(resource, computed, writer);
        if (!Number.isFinite(amount) || amount < 0) throw new Error(`InvalidProductionCredit:${frame}:${resource}`);
        if (writer) writer.finish(witnessNumber(computed));
        if (amount === 0) continue;
        const row = { scope: 'resource', frame, resource, amount } as const;
        rows.push(row);
        this.eventBus.emit({ type: 'spotProduced', ...row });
      } catch (error) {
        if (writer) { writer.step({ kind: 'fault', code: 'production-failed' }); writer.finish(); }
        throw error;
      }
    }
    return rows;
  }
}
