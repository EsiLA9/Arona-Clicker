import type { SpotFunctionalityView } from '../../../engine/contracts/spot-functionality-query';
import { Expr, value, type ValueExpression } from '../../../engine/types';

/** The normal continuous-production expression. Preview and live mounting share this formula. */
export function spotYieldExpression(spotId: string, fn: SpotFunctionalityView, ownerId = spotId): number | ValueExpression {
  const start = fn.startLevel ?? 0;
  if (!Number.isSafeInteger(start) || start < 0) throw new Error('InvalidSpotFunctionalityStartLevel:' + ownerId + ':' + fn.id);
  if (fn.kind === 'flow' && fn.amount !== undefined) return fn.amount;
  if (fn.kind === 'linearYield' && fn.amountPerLevel !== undefined && Number.isFinite(fn.amountPerLevel)) {
    return Expr.mul(Expr.max(Expr.sub(Expr.val(value('spotLevel', { spot: spotId })), Expr.const(start)), Expr.const(0)),
      Expr.const(fn.amountPerLevel));
  }
  throw new Error('InvalidSpotFunctionalityAmount:' + ownerId + ':' + fn.id);
}
