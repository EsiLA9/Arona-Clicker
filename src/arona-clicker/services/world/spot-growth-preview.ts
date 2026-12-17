import type { ValueExpression } from '../../../engine/contracts/expression';
import type { Registry } from '../../../data-services/registry/registry';
import type { PaymentOptionDef } from '../../../data-services/contracts/cost';
import type { SpotDef } from '../../../data-services/contracts/world';
import { TICK_INTERVAL_MS } from '../../../engine/system/tick-system';
import type { GameNumQueryPort } from '../../../engine/contracts/game-num-query';
import type { ValueSystem } from '../../../engine/expression/value-system';
import type { PlayerState } from '../../types/state';
import type { GrowthEstimate, SpotGrowthPreview } from '../../contracts/world/spot-query';
import type { PaymentOptionView } from '../economy/payment-service';
import { spotYieldExpression } from './spot-yield-expression';

type Numbers = Pick<GameNumQueryPort, 'evaluateResourceGain' | 'evaluateSpotYields'>;

export interface GrowthPreviewInput {
  registry: Pick<Registry, 'areas' | 'spots'>;
  numbers: Numbers;
  values: ValueSystem;
  state: PlayerState;
  spot: SpotDef;
  maxLevel?: number;
  levelConditionMet: boolean;
  options: readonly PaymentOptionView[];
  definitions: readonly PaymentOptionDef[];
  /** Unknown rules must refuse prediction, not change the currently evaluated gain or quoted amount. */
  hasOtherTimedOrAutomaticRules: boolean;
}

/** Does not execute a frame, mount an Affector, resolve a random branch or simulate a write. */
export function previewSpotGrowth(input: GrowthPreviewInput): SpotGrowthPreview {
  const { state, spot, registry, maxLevel, levelConditionMet, options, definitions, numbers, values } = input;
  const level = state.spotLevels[spot.id] ?? 0;
  const targetLevel = level + 1;
  const action = level > 0 ? 'upgrade' : 'unlock';
  const cap = !Number.isSafeInteger(targetLevel) || (maxLevel !== undefined && targetLevel > maxLevel);
  const blockedBy = cap ? 'cap' : !levelConditionMet ? 'condition' : options.length ? null : 'no-route';
  const yields = numbers.evaluateSpotYields(spot.id, state);
  const stable = new Map<string, boolean>();
  const resources = new Set([...Object.keys(yields), ...options.flatMap(option =>
    option.costs.flatMap(cost => cost.type === 'resource' ? [cost.id] : []))]);
  const worldRates = Object.fromEntries([...resources].map(id => {
    const gain = numbers.evaluateResourceGain(id, state);
    return [id, Number.isFinite(gain) ? Math.max(gain, 0) : NaN];
  }));
  function isStableResource(resourceId: string, current: number): boolean {
    const previous = stable.get(resourceId);
    if (previous !== undefined) return previous;
    // We can only certify isolated constant flows or those depending on the unchanged owned level.
    let plain = !input.hasOtherTimedOrAutomaticRules;
    let total = 0;
    if (plain) for (const other of registry.spots.values()) {
      if (registry.areas.get(other.areaId)?.initId !== state.activeInit) continue;
      const amount = plainSpotYield(other, resourceId, state, values);
      if (amount === undefined) { plain = false; break; }
      total += amount;
    }
    const result = plain && total === current;
    stable.set(resourceId, result);
    return result;
  }

  const forecast = (quote: PaymentOptionView): GrowthEstimate => {
    if (blockedBy === 'condition' || !quote.conditionMet) return { kind: 'unknown', reason: 'condition' };
    if (quote.status === 'invalid') return { kind: 'unknown', reason: 'invalid-price' };
    if (quote.affordable) return { kind: 'ready' };
    const definition = definitions.find(candidate => candidate.id === quote.id);
    if (!definition || definition.condition || definition.costs.some(cost => !staticNumber(cost.amount))) {
      return { kind: 'unknown', reason: 'variable-price' };
    }
    let ticks = 0;
    for (const cost of quote.costs) {
      if (cost.missing <= 0) continue;
      if (cost.type === 'item') return { kind: 'unknown', reason: 'item-shortage' };
      const rate = worldRates[cost.id];
      if (!Number.isFinite(rate) || !isStableResource(cost.id, rate)) return { kind: 'unknown', reason: 'variable-rate' };
      if (rate <= 0 || cost.owned + rate === cost.owned) return { kind: 'unknown', reason: 'zero-rate' };
      ticks = Math.max(ticks, Math.ceil(cost.missing / rate));
    }
    const milliseconds = ticks * TICK_INTERVAL_MS;
    return ticks > 0 && Number.isSafeInteger(milliseconds) ? { kind: 'ticks', ticks, milliseconds }
      : { kind: 'unknown', reason: 'outside-estimate' };
  };

  let nextYields: SpotGrowthPreview['nextYields'];
  const target = spot.levelUpgrades?.find(row => row.level === targetLevel);
  if (!blockedBy && !input.hasOtherTimedOrAutomaticRules && !target?.condition && !target?.effects.length) {
    const nextState: PlayerState = { ...state, spotLevels: { ...state.spotLevels, [spot.id]: targetLevel } };
    const outputs = new Set((spot.functionalities ?? []).filter(isProduction).flatMap(fn => fn.resource ? [fn.resource] : []));
    const projected: NonNullable<SpotGrowthPreview['nextYields']>[number][] = [];
    for (const resourceId of outputs) {
      const current = yields[resourceId] ?? 0;
      const simple = plainSpotYield(spot, resourceId, state, values);
      const next = plainSpotYield(spot, resourceId, nextState, values);
      if (simple === undefined || next === undefined || simple !== current) {
        projected.length = 0;
        break;
      }
      projected.push({ resourceId, current, next, delta: next - current });
    }
    if (projected.length) nextYields = projected;
  }
  return {
    level, targetLevel, action, blockedBy, yields, worldRates, nextYields,
    options: cap ? [] : options.map(quote => ({ quote, estimate: forecast(quote) })),
  };
}

function isProduction(fn: { kind: string }): boolean { return fn.kind === 'flow' || fn.kind === 'linearYield'; }

function plainSpotYield(spot: SpotDef, resource: string, state: PlayerState, values: ValueSystem): number | undefined {
  let result = 0;
  for (const fn of spot.functionalities ?? []) {
    if (!isProduction(fn) || fn.resource !== resource || (fn.requiresOwned !== false && !(state.spotLevels[spot.id] > 0))) continue;
    if (fn.condition || (fn.kind === 'flow' && typeof fn.amount !== 'number')) return;
    const amount = spotYieldExpression(spot.id, fn);
    result += typeof amount === 'number' ? amount : values.evaluate(amount, state);
    if (!Number.isFinite(result) || result < 0) return;
  }
  return result;
}

/** Only value-free arithmetic is stable for the estimate; funclets and state inputs are not sampled ahead. */
function staticNumber(expr: ValueExpression, depth = 0): boolean {
  if (depth > 24) return false;
  const child = (value: ValueExpression) => staticNumber(value, depth + 1);
  switch (expr.type) {
    case 'const': return Number.isFinite(expr.value);
    case 'value': return expr.value.source === 'const';
    case 'floor': case 'round': case 'ceil': return child(expr.expr);
    case 'clamp': return child(expr.expr) && child(expr.min) && child(expr.max);
    default: return child(expr.left) && child(expr.right);
  }
}
