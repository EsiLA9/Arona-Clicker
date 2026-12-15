import type { Registry } from '../../../data-services/registry/registry';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import { commerceLedger } from '../../contracts/economy/commerce-history';
import type { StarConfirmation, StarQuote, StarSettlement } from '../../contracts/character/star-settlement';
import type { PlayerState } from '../../types/state';
import type { StateMutationService } from '../../state/state-mutation-service';
import { detachReceipt, ready } from '../../runtime/command-commit';
import type { CommerceDecisionWindow } from '../economy/commerce-decision-window';
import { authorizePayment, numericAmount, paymentRow, PaymentFault } from '../economy/payment-authorization';
import { readPaymentAccount } from '../economy/payment-accounts';
import { checkBreakthrough, resolveCurve } from '../progression/cultivate-system';

export class StarSettlementService {
  constructor(
    private readonly registry: Registry,
    private readonly mutations: Pick<StateMutationService, 'commitStarSettlement' | 'commandCommit'>,
    private readonly getState: () => PlayerState,
    private readonly decisions: CommerceDecisionWindow,
  ) {}

  quote(variantId: string): StarQuote {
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
      const payment = authorizePayment([debit], account => readPaymentAccount(state, account));
      if (!payment.payable) return detachReceipt({ status:'blocked', reason:'InsufficientFragments', payment });
      return detachReceipt({ status:'ready', terms:{
        stamp:this.decisions.stamp(), intent:{variantId,fromStars:entry.stars},
        price:{debit, maximum:curve.starMax, curveId:variant.curve ?? null},
      }, payment });
    } catch (error) {
      if (error instanceof PaymentFault) return { status:'blocked', reason:error.code };
      throw error;
    }
  }

  breakthrough(confirmation: StarConfirmation): CommandOutcome<StarSettlement, { quote: StarQuote }> {
    const kind = 'character.breakthrough';
    const accepted = confirmation?.accepted;
    const old = this.decisions.compare<StarSettlement>(kind, accepted);
    if (old) return old;
    return this.mutations.commandCommit.execute<StarSettlement, { quote: StarQuote }>(kind, ctx => {
      const { variantId, fromStars } = accepted.intent;
      const quote = this.quote(variantId);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.decisions.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const spent = numericAmount(quote.terms.price.debit.unit);
      const starsAfter = this.mutations.commitStarSettlement(variantId, fromStars, spent, quote.payment);
      const receipt = { variantId, starsBefore: fromStars, starsAfter, spentFragments: spent, payment: quote.payment };
      this.decisions.prepare(kind, accepted, ctx.operationId, receipt);
      this.decisions.remember(ctx.operationId, {
        kind, variantId, starsBefore: fromStars, starsAfter, spentFragments: spent, ledger: commerceLedger(quote.payment.accounts),
      });
      return ready(receipt);
    });
  }
}
