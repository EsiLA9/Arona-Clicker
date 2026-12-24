import type { Registry } from '../../../data-services/registry/registry';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import type { StarConfirmation, StarQuote, StarSettlement, StarSettlementMutationPort, StarSettlementPort } from '../../contracts/character/star-settlement';
import type { PlayerState } from '../../types/state';
import { detachReceipt, ready } from '../../runtime/command-commit';
import type { CommerceDecisionWindow } from '../economy/commerce-decision-window';
import { numericAmount, PaymentFault } from '../economy/payment-authorization';
import { planStarSettlement } from './star-settlement-plan';

const KIND = 'character.breakthrough';

export class StarSettlementService implements StarSettlementPort {
  constructor(
    private readonly registry: Pick<Registry,'characterVariants'|'cultivateCurves'|'characterScopeOf'>,
    private readonly mutations: StarSettlementMutationPort,
    private readonly getState: () => PlayerState,
    private readonly decisions: CommerceDecisionWindow,
  ) {}

  quote(variantId: string): StarQuote { return detachReceipt(this.quoteForState(variantId)); }

  private quoteForState(variantId: string): StarQuote {
    const state = this.getState();
    try {
      const plan = planStarSettlement(this.registry, state, variantId);
      if (plan.status === 'blocked') return plan;
      const { intent, price } = plan;
      const payment = this.mutations.authorizePayment([price.debit], state);
      if (!payment.payable) return detachReceipt({ status:'blocked', reason:'InsufficientFragments', payment });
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
