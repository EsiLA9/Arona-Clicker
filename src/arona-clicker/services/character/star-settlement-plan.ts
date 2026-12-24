import type { Registry } from '../../../data-services/registry/registry';
import type { PlayerState } from '../../types/state';
import type { StarIntent, StarPrice } from '../../contracts/character/star-settlement';
import { paymentRow } from '../economy/payment-authorization';
import { checkBreakthrough, resolveCurve } from '../progression/cultivate-system';

type StarCatalog = Pick<Registry, 'characterVariants' | 'cultivateCurves' | 'characterScopeOf'>;
export type StarPlan = { status: 'ready'; intent: StarIntent; price: StarPrice } | { status: 'blocked'; reason: string };

/** Read the exact adopted variant and its curve; no stamps, payment authority or write state.
 * Keep debit terms even on insufficient fragments so the wallet can explain the shortfall. */
export function planStarSettlement(catalog: StarCatalog, state: Readonly<PlayerState>, variantId: string): StarPlan {
  const variant = catalog.characterVariants.get(variantId);
  if (!variant) return { status: 'blocked', reason: 'UnknownVariant' };
  const entry = state.roster?.[variantId];
  if (!entry) return { status: 'blocked', reason: 'VariantNotOwned' };
  const curve = resolveCurve(variant.curve ? catalog.cultivateCurves.get(variant.curve) : undefined);
  const checked = checkBreakthrough(curve, state, variant, entry);
  if (checked.cost === undefined) return { status: 'blocked', reason: checked.reason ?? 'InvalidStarCurve' };
  const debit = paymentRow({ account: { kind: 'fragment', scope: catalog.characterScopeOf('roster'), id: variantId },
    lineId: variantId, quantity: 1, origin: 'curve', flow: 'debit' }, checked.cost);
  return { status: 'ready', intent: { variantId, fromStars: entry.stars }, price: { debit, maximum: curve.starMax, curveId: variant.curve ?? null } };
}
