import type { Effect, EffectOp } from './effect';
import type { EffectReceiptValue } from './effect-receipt';

type NumericEffect = 'finite' | 'integer' | 'nonnegative' | 'nonnegative-integer';
type Dispatch = 'mutation' | 'story-request' | 'story-operation' | 'timed-grant'
  | 'presentation' | 'theme-by-scope' | 'affector-declaration' | 'unavailable';
type EffectSpec = Readonly<{
  dispatch: Dispatch;
  numeric?: NumericEffect;
  milestone: boolean;
  editor: boolean;
}>;

const m = (numeric?: NumericEffect): EffectSpec => ({ dispatch: 'mutation', numeric, editor: true, milestone: true });
const p: EffectSpec = Object.freeze({ dispatch: 'presentation', editor: true, milestone: true });
const declaration: EffectSpec = Object.freeze({ dispatch: 'affector-declaration', editor: true, milestone: false });

/**
 * One exhaustive ownership map. The existing effect executor enforces dispatch;
 * declaration consumers and ordinary editor/milestone validation share it.
 * "mutation" and "story-request" are necessary business stages, "presentation"
 * emits an observation to be delivered after installation by the owning command.
 * "theme-by-scope" delegates that split to the validated scope of this effect.
 */
export const EFFECT_EXECUTION: Readonly<Record<EffectOp, EffectSpec>> = Object.freeze({
  setResource: m('finite'), addResource: m('finite'),
  setSpotLevel: m('nonnegative-integer'), addSpotLevel: m('integer'),
  addEnhancement: m(), addItem: m('nonnegative-integer'),
  // Legacy spelling remains reserved in the schema; only the typed item domain can roll a table.
  loot: { dispatch: 'unavailable', editor: false, milestone: false },
  unlockInit: m(),
  acquireAreaMap: { ...m(), editor: false, milestone: false },
  revealInformation: { ...m(), editor: false, milestone: false },
  setFlag: m(),
  triggerStory: { dispatch: 'story-request', editor: true, milestone: true },
  applyAffector: { dispatch: 'timed-grant', editor: false, milestone: false },
  travelToArea: { dispatch: 'story-operation', editor: true, milestone: false },
  setSpotMaxLevel: declaration, removeSpotMaxLevel: declaration,
  setExtra: m(), addExtra: m('finite'), removeExtra: m(),
  grantCharacter: m(), addAffectionExp: m('nonnegative'),
  setTheme: { dispatch: 'theme-by-scope', editor: true, milestone: true },
  setEntityPresentation: p, clearEntityPresentation: p,
  clearAllChatFlow: p, showChatText: p, clearIdChatFlow: p, clearAllChatText: p, showOpeningTitle: p,
} satisfies Record<EffectOp, EffectSpec>);
for (const spec of Object.values(EFFECT_EXECUTION)) Object.freeze(spec);

export function describeEffectOperation(op: unknown): EffectSpec | undefined {
  return typeof op === 'string' && Object.prototype.hasOwnProperty.call(EFFECT_EXECUTION, op)
    ? EFFECT_EXECUTION[op as EffectOp] : undefined;
}

export const DECLARATIVE_EFFECT_OPS: ReadonlySet<EffectOp> = new Set(
  (Object.keys(EFFECT_EXECUTION) as EffectOp[]).filter(op => EFFECT_EXECUTION[op].dispatch === 'affector-declaration'),
);

/** A trusted runtime source supplies this address; it is not author-controlled effect input. */
export interface EffectExecutionContext {
  readonly origin?: readonly (string | number)[];
  readonly effectIndex?: number;
}

export type RuntimeEffectResult = Readonly<{
  status: 'changed' | 'noop' | 'scheduled' | 'requested';
  details?: EffectReceiptValue;
}>;

/** Prepares one domain-specific runtime action without writing. */
export type EffectRuntimeHandler = (
  effect: Effect, context: EffectExecutionContext,
) => (() => RuntimeEffectResult) | undefined;
