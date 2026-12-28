import type { WitnessWriter } from '../contracts/witness';
import { witnessNumber } from '../core/engine-witness';
import type { Effect, ValueExpression } from '../types';
import type { EffectRuntimeState } from '../contracts/state-query';
import type { EffectExecutionContext, EffectRuntimeHandler, RuntimeEffectResult } from '../contracts/effect-runtime';
import type { StateMutationPort } from '../contracts/mutation';
import type { EffectReceipt } from '../contracts/effect-receipt';
import { ValueSystem } from '../expression/value-system';
import { describeEffectOperation } from '../contracts/effect-runtime';

const VALUE_EXPRESSION_TYPES = new Set<string>([
  'const', 'value', 'add', 'sub', 'mul', 'div', 'min', 'max', 'pow', 'floor', 'ceil', 'round', 'clamp',
]);

export class EffectBatchFault extends Error {
  constructor(
    readonly effectIndex: number, readonly op: string, readonly target: string,
    readonly cause: unknown, readonly receipts: readonly EffectReceipt[],
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'EffectBatchFault';
  }
}

/** Resolve all batch expressions once, then execute the one admitted sequence in declaration order. */
export class EffectEngine {
  private _state?: EffectRuntimeState;
  private readState?: () => EffectRuntimeState;

  constructor(
    private readonly mutations: StateMutationPort,
    private readonly valueSystem?: ValueSystem,
    private readonly prepareRuntimeEffect?: EffectRuntimeHandler,
  ) {}

  setState(state: EffectRuntimeState): void { this._state = state; }
  setStateReader(read: () => EffectRuntimeState): void { this.readState = read; }

  applyEffects(effects: readonly Effect[], context: EffectExecutionContext = {}, witness?: WitnessWriter): void {
    this.execute(effects, context, undefined, false, witness);
  }

  applyEffectsWithReceipts(
    effects: readonly Effect[], onReceipt?: (receipt: EffectReceipt) => void, context: EffectExecutionContext = {},
  ): EffectReceipt[] {
    return this.execute(effects, context, onReceipt, true);
  }

  /** Freeze an authored numeric read at a domain-owned batch boundary, without spending or emitting. */
  prepareNumericEffect(effect: Effect): Effect {
    return this.resolve(effect, this.readState?.() ?? this._state);
  }

  private execute(
    effects: readonly Effect[], context: EffectExecutionContext, onReceipt?: (receipt: EffectReceipt) => void, requireReceipts = false, witness?: WitnessWriter,
  ): EffectReceipt[] {
    const receipts: EffectReceipt[] = [];
    const state = this.readState?.() ?? this._state;
    const plan = effects.map((authored, index) => {
      try {
        const effect = this.resolve(authored, state, witness);
        const spec = describeEffectOperation(effect.op)!;
        if (spec.dispatch === 'unavailable' || spec.dispatch === 'story-operation') throw new Error('EffectOperationUnsupportedHere');
        if (spec.dispatch === 'mutation') return { effect, runtime: undefined };
        const runtime = this.prepareRuntimeEffect?.(effect, { ...context, effectIndex: index });
        if (!runtime) throw new Error('EffectDomainOwnerMissing');
        return { effect, runtime };
      } catch (error) {
        throw new EffectBatchFault(index, authored.op, authored.target, error, []);
      }
    });

    for (const [index, { effect, runtime }] of plan.entries()) {
      const accept = (result: EffectReceipt | RuntimeEffectResult) => {
        const receipt = Object.freeze({ op: effect.op, target: effect.target, ...result, effectIndex: index });
        receipts.push(receipt);
        if (witness) {
          const details = receipt.details as { serial?: number; startsAt?: number } | undefined;
          witness.step({ kind: 'effect', index, op: receipt.op, target: receipt.target, result: receipt.status,
            delta: 'delta' in receipt && typeof receipt.delta === 'number' ? witnessNumber(receipt.delta) : undefined,
            serial: details?.serial, startsAt: details?.startsAt });
        }
        onReceipt?.(receipt);
      };
      try {
        if (runtime) accept(runtime());
        else if (this.mutations.applyEffectsWithReceipts) this.mutations.applyEffectsWithReceipts([effect], accept);
        else {
          if (requireReceipts) throw new Error('EffectReceiptsUnavailable');
          // An injected engine fixture can supply a state-only mutation writer.
          this.mutations.applyEffects([effect]);
        }
      } catch (error) {
        throw new EffectBatchFault(index, effect.op, effect.target, error, [...receipts]);
      }
    }
    return receipts;
  }

  private resolve(effect: Effect, state: EffectRuntimeState | undefined, witness?: WitnessWriter): Effect {
    const spec = describeEffectOperation(effect.op);
    if (!spec) throw new Error('UnknownEffectOperation');
    if (spec.dispatch === 'affector-declaration') throw new Error('AffectorDeclarationIsNotAnEffectCommand');
    if (!spec.numeric) return effect;
    let value = effect.value;
    if (value && typeof value === 'object' && 'type' in value
      && typeof value.type === 'string' && VALUE_EXPRESSION_TYPES.has(value.type)) {
      if (!this.valueSystem || !state) throw new Error('EffectValueEvaluatorMissing');
      value = this.valueSystem.evaluate(value as ValueExpression, state, witness);
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('EffectNumberRequired');
    if ((spec.numeric === 'integer' || spec.numeric === 'nonnegative-integer') && !Number.isSafeInteger(value)) {
      throw new Error('EffectIntegerRequired');
    }
    if ((spec.numeric === 'nonnegative' || spec.numeric === 'nonnegative-integer') && value < 0) {
      throw new Error('EffectNonnegativeValueRequired');
    }
    return { ...effect, value };
  }
}
