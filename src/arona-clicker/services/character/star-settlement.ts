import type { Registry } from '../../../data-services/registry/registry';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import type { StarConfirmation, StarQuote, StarSettlement } from '../../contracts/character/star-settlement';
import type { PlayerState } from '../../types/state';
import type { StateMutationService } from '../../state/state-mutation-service';
import { detachReceipt, ready } from '../../runtime/command-commit';
import type { CommerceDecisionWindow } from '../economy/commerce-decision-window';
import { numericAmount, paymentRow, PaymentFault } from '../economy/payment-authorization';
import { checkBreakthrough, resolveCurve } from '../progression/cultivate-system';

const KIND = 'character.breakthrough';

export class StarSettlementService {
  constructor(
    private readonly registry: Registry,
    private readonly mutations: Pick<StateMutationService, 'commitStarSettlement' | 'commandCommit' | 'authorizePayment'>,
    private readonly getState: () => PlayerState,
    private readonly decisions: CommerceDecisionWindow,
  ) {}

  quote(variantId: string): StarQuote { return detachReceipt(this.quoteForState(variantId)); }

  private quoteForState(variantId: string): StarQuote {
    const state = this.getState();
    const variant = this.registry.characterVariants.get(variantId);
    if (!variant) return { status:'blocked', reason:'UnknownVariant' };
    const entry = state.roster?.[variantId];
    if (!entry) return { status:'blocked', reason:'VariantNotOwned' };
    const curve = resolveCurve(variant.curve ? this.registry.cultivateCurves.get(variant.curve) : undefined);
    const checked = checkBreakthrough(curve, state, variant, entry);
    if (checked.cost === undefined) return { status:'blocked', reason:checked.reason ?? 'InvalidStarCurve' };
    try {
      const debit = paymentRow({
        account: { kind:'fragment', scope:this.registry.characterScopeOf('roster'), id:variantId },
        lineId:variantId, quantity:1, origin:'curve', flow:'debit',
      }, checked.cost);
      const payment = this.mutations.authorizePayment([debit], state);
      if (!payment.payable) return detachReceipt({ status:'blocked', reason:'InsufficientFragments', payment });
      const intent = { variantId, fromStars: entry.stars };
      const price = { debit, maximum: curve.starMax, curveId: variant.curve ?? null };
      return { status:'ready', terms:{ stamp:this.decisions.stamp(KIND, intent, price), intent, price }, payment };
    } catch (error) {
      if (error instanceof PaymentFault) return { status:'blocked', reason:error.code };
      throw error;
    }
  }

  breakthrough(confirmation: StarConfirmation): CommandOutcome<StarSettlement, { quote: StarQuote }> {
    const accepted = confirmation?.accepted;
    const old = this.decisions.compare<StarSettlement>(KIND, accepted);
    if (old) return old;
    return this.mutations.commandCommit.execute<StarSettlement, { quote: StarQuote }>(KIND, ctx => {
      const { variantId, fromStars } = accepted.intent;
      const quote = this.quoteForState(variantId);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.decisions.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const spent = numericAmount(quote.terms.price.debit.unit);
      const {value:starsAfter,ledger} = this.mutations.commitStarSettlement(variantId, fromStars, spent, quote.payment);
      const receipt = { variantId, starsBefore: fromStars, starsAfter, spentFragments: spent, payment: quote.payment, ledger };
      this.decisions.prepare(KIND, accepted, ctx.operationId, receipt);
      this.decisions.remember(ctx.operationId, {
        kind:KIND, variantId, starsBefore: fromStars, starsAfter, spentFragments: spent, ledger,
      });
      return ready(receipt);
    });
  }
}
