import type { InitDef } from '../../../data-services/contracts/world';
import type { PlayerState } from '../../types/state';
import type { PaymentAuthorization, PaymentRow } from '../../contracts/economy/payment';
import type { CommerceLedgerRow } from '../../contracts/economy/commerce-history';
import type { InitQuote, InitConfirmation, InitSettlement, InitPurchaseDenial } from '../../contracts/world/init-purchase';
import type { ResourceWalletDefinitions } from '../../state/resource-balances';
import { rejected, type CommandCommitPort, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import { detachReceipt, ready } from '../../runtime/command-commit';
import { paymentRow, resourceAccount, PaymentFault } from './payment-authorization';
import { paymentBlocker } from './payment-accounts';
import type { CommerceDecisionWindow } from './commerce-decision-window';

export interface InitPurchaseOptions {
  getState(): PlayerState;
  init(id:string):InitDef|undefined;
  resourceDefinitions: ResourceWalletDefinitions;
  authorize(rows:readonly PaymentRow[],state:PlayerState):PaymentAuthorization;
  settle(id:string,payment:PaymentAuthorization):readonly CommerceLedgerRow[];
  commandCommit: CommandCommitPort;
  commerce: CommerceDecisionWindow;
}
/** An Init purchase unlocks ownership only; it never enters or parks a world. */
export class InitPurchaseService {
  constructor(private readonly opts:InitPurchaseOptions){}
  private get state():PlayerState{return this.opts.getState();}
  quotePurchase(initId: string): InitQuote { return detachReceipt(this.quoteForState(initId)); }

  private quoteForState(initId: string): InitQuote {
    const init = this.opts.init(initId);
    if (!init) return { status: 'blocked', reason: 'NotFound' };
    if (this.state.unlockedInits.includes(initId)) return { status: 'blocked', reason: 'AlreadyUnlocked' };
    try {
      const price = (init.purchaseCost ?? []).map(({ resourceId, amount }) => paymentRow({
        lineId: initId, account: resourceAccount(this.opts.resourceDefinitions, resourceId), origin: 'price', quantity: 1, flow: 'debit',
      }, amount));
      const payment = this.opts.authorize(price, this.state);
      return payment.payable
        ? { status: 'ready', terms: { stamp:this.opts.commerce.stamp('init.purchase', { initId }, price), intent: { initId }, price }, payment }
        : { status: 'blocked', reason: paymentBlocker(payment.accounts), payment };
    } catch (error) {
      if (error instanceof PaymentFault) return { status: 'blocked', reason: error.code };
      throw error;
    }
  }

  purchaseInit(confirmation: InitConfirmation): CommandOutcome<InitSettlement, InitPurchaseDenial> {
    const kind = 'init.purchase';
    const historical = this.opts.commerce.compare<InitSettlement>(kind, confirmation?.accepted);
    if (historical) return historical;
    return this.opts.commandCommit.execute<InitSettlement, InitPurchaseDenial>(kind, ctx => {
      const accepted = confirmation.accepted;
      const initId = accepted.intent.initId;
      const quote = this.quoteForState(initId);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.opts.commerce.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const ledger = this.opts.settle(initId, quote.payment);
      const receipt = { initId, unlocked: true, payment: quote.payment, applied: quote.terms.price, ledger } as const;
      this.opts.commerce.prepare(kind, accepted, ctx.operationId, receipt);
      this.opts.commerce.remember(ctx.operationId, { kind, initId, ledger });
      return ready(receipt);
    });
  }

}
