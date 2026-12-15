import type { Effect } from '../types/expression';
import type { EffectReceiptValue } from './effect-receipt';

/** A trusted runtime source supplies this address; it is not author-controlled effect input. */
export interface EffectExecutionContext {
  readonly origin?: readonly (string | number)[];
}

export type RuntimeEffectResult = Readonly<{
  status: 'changed' | 'noop' | 'scheduled' | 'requested';
  details?: EffectReceiptValue;
}>;

/** Prepares one runtime action without writing. Undefined routes a checked operation to the state writer. */
export type EffectRuntimeHandler = (
  effect: Effect, context: EffectExecutionContext,
) => (() => RuntimeEffectResult) | undefined;
