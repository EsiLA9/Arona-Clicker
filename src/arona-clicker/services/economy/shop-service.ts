import type { Registry } from '../../../data-services/registry/registry';
import type { AronaClickerState } from '../../types/state';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { ValueSystem } from '../../../engine/expression/value-system';
import type { ShopMutationPort } from '../../contracts/runtime/mutation';
import type { SpotFunctionalitySystem } from '../world/spot-functionality';
import type { ShopCommitReceipt, ShopConfirmation, ShopOrder, ShopQueryPort, ShopCheckoutResult, ShopCheckoutDenial } from '../../contracts/economy/shop-query';
import { rejected } from '../../contracts/runtime/command-outcome';
import { ready } from '../../runtime/command-commit';
import type { CommerceDecisionWindow } from './commerce-decision-window';
import { ShopQuoteService, planShopSettlement } from './shop-quote';

export type { ShopCheckoutResult,ShopCheckoutDenial } from '../../contracts/economy/shop-query';
const KIND = 'shop.checkout';

/** Owns one accepted basket transaction and receipt, not quote/stock computation. */
export class ShopService implements ShopQueryPort {
  private readonly quotes:ShopQuoteService;
  constructor(
    registry:Registry,
    conditions:ConditionSystem,
    values:ValueSystem,
    private readonly mutations:ShopMutationPort,
    functionalities:SpotFunctionalitySystem,
    private readonly getState:()=>AronaClickerState,
    private readonly decisions:CommerceDecisionWindow,
  ){
    this.quotes=new ShopQuoteService({
      get shops(){return registry.shops;},get spots(){return registry.spots;},get items(){return registry.items;},
      get resourceDefinitions(){return registry.resourceDefinitions;},resourceWalletOf:id=>registry.resourceWalletOf(id),
    },{evaluateExpr:(...args)=>conditions.evaluateExpr(...args),evaluateGroup:(...args)=>conditions.evaluateGroup(...args)},
    {evaluate:(...args)=>values.evaluate(...args)},{actionsOf:(...args)=>functionalities.actionsOf(...args)},getState,
      (rows,state,capacity)=>mutations.authorizePayment(rows,state,capacity),
      (...args)=>decisions.stamp(...args));
  }
  getShop(id:string){return this.quotes.getShop(id);}
  listResourceDefinitions(){return this.quotes.listResourceDefinitions();}
  availability(shopId:string,spotId:string,entryId:string,functionalityId?:string){return this.quotes.availability(shopId,spotId,entryId,functionalityId);}
  unitPrice(shopId:string,spotId:string,entryId:string,functionalityId?:string){return this.quotes.unitPrice(shopId,spotId,entryId,functionalityId);}
  quote(order:ShopOrder){return this.quotes.quote(order);}
  checkout(confirmation: ShopConfirmation): ShopCheckoutResult {
    const old = this.decisions.compare<ShopCommitReceipt>(KIND, confirmation?.accepted);
    if (old) return old;
    return this.mutations.commandCommit.execute<ShopCommitReceipt, ShopCheckoutDenial>(KIND, ctx => {
      const accepted = confirmation.accepted;
      const quote = this.quotes.quoteForState(accepted.intent);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.decisions.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const { shopId, spotId } = quote.terms.intent;
      const { price } = quote.terms;
      const state = this.getState();
      const {commit,lines}=planShopSettlement(quote.terms.intent,price,quote.payment,state);
      const ledger=this.mutations.commitShopSettlement(commit);
      const receipt:ShopCommitReceipt={
        shopId,spotId,accounts:quote.payment.accounts,applied:price.rows,ledger,lines,
      };
      this.decisions.prepare(KIND, accepted, ctx.operationId, receipt);
      this.decisions.remember(ctx.operationId, {
        kind: KIND, shopId, spotId, lines: receipt.lines, ledger,
      });
      return ready(receipt);
    });
  }

}
