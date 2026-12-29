import type { Registry } from '../../../data-services/registry/registry';
import type { EffectiveResourceDefinition } from '../../../data-services/contracts/common';
import type { ShopDef, ShopEntryDef, ShopPurchaseScope } from '../../../data-services/contracts/shop';
import type { AronaClickerState } from '../../types/state';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { ValueSystem } from '../../../engine/expression/value-system';
import type { GameEvent } from '../../../engine/types/events';
import type { ShopMutationPort, ShopSettlementCommit } from '../../contracts/runtime/mutation';
import type { SpotFunctionalitySystem } from '../world/spot-functionality';
import type { ShopEntryAvailability, ShopOrder, ShopPriceAgreement, ShopQuote, ShopStockTerm } from '../../contracts/economy/shop-query';
import { spotActionDisclosed } from '../world/spot-action-eligibility';
import { existenceMet } from '../../../engine/visibility/reveal';
import type { PaymentAuthorization,PaymentRow } from '../../contracts/economy/payment';
import { detachReceipt } from '../../runtime/command-commit';
import { itemAccount, numericAmount, paymentRow, PaymentFault, resourceAccount } from './payment-authorization';
import { paymentBlocker } from './payment-accounts';
import type { CommerceDecisionWindow } from './commerce-decision-window';

const DEFAULT_SCOPE: ShopPurchaseScope = Object.freeze({ lifetime: 'init', owner: 'shop' });
const KIND = 'shop.checkout';

/** Read-only shop availability and agreement calculation. Same calculation is
 * sampled for a quote and freshly in the command draft before settling. */
export class ShopQuoteService {
  constructor(
    private readonly registry:Pick<Registry,'shops'|'spots'|'items'|'resourceDefinitions'|'resourceWalletOf'>,
    private readonly conditions:Pick<ConditionSystem,'evaluateExpr'|'evaluateGroup'>,
    private readonly values:Pick<ValueSystem,'evaluate'>,
    private readonly functionalities:Pick<SpotFunctionalitySystem,'actionsOf'>,
    private readonly getState:()=>AronaClickerState,
    private readonly authorizePayment:ShopMutationPort['authorizePayment'],
    private readonly stamp:CommerceDecisionWindow['stamp'],
  ){}
  getShop(shopId: string): Readonly<ShopDef> | null { return this.registry.shops.get(shopId) ?? null; }

  listResourceDefinitions(): readonly EffectiveResourceDefinition[] { return [...this.registry.resourceDefinitions.values()]; }

  availability(shopId: string, spotId: string, entryId: string, functionalityId?:string): ShopEntryAvailability | null {
    const shop = this.registry.shops.get(shopId);
    const entry = shop?.entries.find(candidate => candidate.id === entryId);
    if (!shop || !entry) return null;
    const state = this.getState();
    const revealed = existenceMet(entry.revealTriggers, condition => this.conditions.evaluateExpr(condition, state));
    const conditionSatisfied = revealed && this.shopFunction(shop, spotId, state, functionalityId) !== undefined
      && this.entryConditionMet(shop, entry, state);
    const stockRemaining = remaining(entry, shopId, spotId, state);
    return {
      entryId, revealed, conditionSatisfied, stockRemaining,
      status: !revealed && entry.visibility === 'hidden-until-available' ? 'hidden'
        : stockRemaining === 0 ? 'sold-out' : !conditionSatisfied ? 'locked' : 'available',
    };
  }

  unitPrice(shopId: string, spotId: string, entryId: string, functionalityId?:string): readonly PaymentRow[] | null {
    const availability = this.availability(shopId, spotId, entryId, functionalityId);
    if (!availability || availability.status === 'hidden') return null;
    const entry = this.registry.shops.get(shopId)?.entries.find(candidate => candidate.id === entryId);
    if (!entry) return null;
    try { return this.lineRows(entry, 1, this.getState()).filter(row => row.flow === 'debit'); }
    catch (error) { if (error instanceof PaymentFault) return null; throw error; }
  }

  quote(order: ShopOrder): ShopQuote { return detachReceipt(this.quoteForState(order)); }

  quoteForState(order: ShopOrder): ShopQuote {
    try {
      const request = normalizeOrder(order);
      const { shopId, spotId } = request;
      const shop = this.registry.shops.get(shopId);
      const state = this.getState();
      if (!shop) return { status: 'blocked', reason: 'ShopNotFound' };
      const functionalityId=this.shopFunction(shop,spotId,state,request.functionalityId);
      if (functionalityId===undefined) return { status: 'blocked', reason: 'ShopUnavailable' };
      const intent={...request,functionalityId};
      const price: { rows: PaymentRow[]; stock: ShopStockTerm[] } = { rows: [], stock: [] };
      for (const line of intent.lines) {
        const entry = shop.entries.find(candidate => candidate.id === line.entryId);
        if (!entry) return { status: 'blocked', reason: 'UnknownShopEntry' };
        const availability = this.availability(shopId, spotId, entry.id, functionalityId)!;
        if (availability.status !== 'available') return {
          status: 'blocked', reason: availability.status === 'hidden' ? 'UnknownShopEntry' : availability.status,
        };
        const { quantity } = line;
        if (availability.stockRemaining !== null && quantity > availability.stockRemaining) return { status: 'blocked', reason: 'StockInsufficient' };
        const term: ShopStockTerm = {
          entryId: entry.id, quantity, scope: entry.purchase?.scope ?? DEFAULT_SCOPE,
          limit: stockLimit(entry), min: entry.purchase?.min ?? 1,
          maxPerCheckout: entry.purchase?.maxPerCheckout ?? null,
          single: entry.purchase?.quantity === 'single',
        };
        if (quantity < term.min || (term.maxPerCheckout !== null && quantity > term.maxPerCheckout) || (term.single && quantity !== 1)) {
          return { status:'blocked', reason: 'QuantityNotAllowed' };
        }
        price.stock.push(term);
        price.rows.push(...this.lineRows(entry, quantity, state));
      }
      const payment = this.authorizePayment(price.rows, state, itemId => this.registry.items.get(itemId)?.maxStack);
      if (!payment.payable) return detachReceipt({ status: 'blocked', reason: paymentBlocker(payment.accounts), payment });
      return { status: 'ready', terms: { stamp: this.stamp(KIND, intent, price), intent, price }, payment };
    } catch (error) {
      if (error instanceof PaymentFault) return { status: 'blocked', reason: error.code };
      throw error;
    }
  }

  private shopFunction(shop: ShopDef, spotId: string, state: AronaClickerState, functionalityId?:string): string|undefined {
    const spot = this.registry.spots.get(spotId);
    if (!spot || spot.areaId !== state.currentAreaId || (shop.condition && !this.conditions.evaluateGroup(shop.condition, state))) return;
    const disclosed=spotActionDisclosed(spot,state,condition=>this.conditions.evaluateExpr(condition,state));
    const candidates=this.functionalities.actionsOf(spot,state,disclosed).filter(row=>row.ready).map(row=>row.definition).filter(fn=>fn.kind==='shop'&&fn.shopId===shop.id
      &&(functionalityId===undefined||fn.id===functionalityId));
    return candidates.length===1?candidates[0].id:undefined;
  }

  private entryConditionMet(shop: ShopDef, entry: ShopEntryDef, state: AronaClickerState): boolean {
    const section = shop.sections?.find(candidate => candidate.id === entry.sectionId);
    return (!entry.sectionId || !!section)
      && (!section?.condition || this.conditions.evaluateGroup(section.condition, state))
      && (!entry.condition || this.conditions.evaluateGroup(entry.condition, state));
  }

  private lineRows(entry: ShopEntryDef, quantity: number, state: AronaClickerState): PaymentRow[] {
    const lineId = entry.id;
    const rows = entry.price.unitCosts.map(cost => paymentRow({
      account: cost.type === 'resource' ? resourceAccount(this.registry, cost.resourceId) : itemAccount(cost.itemId),
      lineId, quantity, origin: 'price', flow: 'debit',
    }, this.values.evaluate(cost.amount, state)));
    rows.push(paymentRow({
      account: entry.offer.type === 'resource' ? resourceAccount(this.registry, entry.offer.resourceId) : itemAccount(entry.offer.itemId),
      lineId, quantity, origin: 'offer', flow: 'grant',
    }, entry.offer.type === 'resource' ? this.values.evaluate(entry.offer.amount, state) : entry.offer.amount));
    for (const effect of entry.onPurchase ?? []) {
      if (typeof effect.value !== 'number' || effect.owner !== undefined || effect.notice !== undefined
        || (effect.op !== 'addResource' && effect.op !== 'addItem')) throw new PaymentFault('InvalidShopGrant');
      rows.push(paymentRow({
        account: effect.op === 'addResource' ? resourceAccount(this.registry, effect.target) : itemAccount(effect.target),
        lineId, quantity: 1, origin: 'onPurchase', flow: 'grant',
      }, effect.value));
    }
    return rows;
  }

}

function stockLimit(entry: ShopEntryDef): number|null {
    if (!entry.stock || entry.stock.type === 'unlimited') return null;
    return entry.stock.type === 'once' ? 1 : entry.stock.max;
  }

function recorded(scope: ShopPurchaseScope, key: string, state: AronaClickerState): number {
    const records = scope.lifetime === 'global' ? state.globalShopPurchaseRecords : state.shopPurchaseRecords;
    const count = records?.[key]?.purchasedQuantity ?? 0;
    if (!Number.isSafeInteger(count) || count < 0) throw new PaymentFault('InvalidStockRecord');
    return count;
  }

function remaining(entry: ShopEntryDef, shopId: string, spotId: string, state: AronaClickerState): number|null {
    const limit = stockLimit(entry);
    if (limit === null) return null;
    if (!Number.isSafeInteger(limit) || limit < 0) throw new PaymentFault('InvalidStockLimit');
    const scope = entry.purchase?.scope ?? DEFAULT_SCOPE;
    return Math.max(0, limit - recorded(scope, recordKey(scope, shopId, spotId, entry.id), state));
  }

function recordKey(scope: ShopPurchaseScope, shopId: string, spotId: string, entryId: string): string {
    return JSON.stringify([scope.owner, scope.owner === 'shop' ? shopId : spotId, shopId, entryId]);
  }

function purchasedEvent(
    shopId: string, spotId: string, term: ShopStockTerm, price: ShopPriceAgreement,
  ): Extract<GameEvent, {type:'shopPurchased'}> {
    const event: Extract<GameEvent, {type:'shopPurchased'}> = {
      type: 'shopPurchased', shopId, spotId, entryId: term.entryId, quantity: term.quantity,
      resourceCosts: {}, itemCosts: {}, resourceGrants: {}, itemGrants: {},
    };
    for (const row of price.rows) {
      if (row.lineId !== term.entryId) continue;
      const bucket = row.account.kind === 'resource'
        ? (row.flow === 'debit' ? event.resourceCosts : event.resourceGrants)
        : (row.flow === 'debit' ? event.itemCosts : event.itemGrants);
      const id = row.account.id;
      bucket[id] = (bucket[id] ?? 0) + numericAmount({
        units: (BigInt(row.unit.units) * BigInt(row.quantity)).toString(), scale: row.unit.scale,
      });
    }
    return event;
  }

function normalizeOrder(order: ShopOrder): ShopOrder {
  if (!order || typeof order.shopId !== 'string' || typeof order.spotId !== 'string'
    || (order.functionalityId!==undefined && (typeof order.functionalityId!=='string'||!order.functionalityId))
    || !Array.isArray(order.lines) || !order.lines.length || order.lines.length > 256) {
    throw new PaymentFault('InvalidShopOrder');
  }
  const combined = new Map<string, number>();
  for (const { entryId, quantity } of order.lines) {
    if (typeof entryId !== 'string' || !entryId || !Number.isSafeInteger(quantity) || quantity < 1) throw new PaymentFault('InvalidQuantity');
    const sum = quantity + (combined.get(entryId) ?? 0);
    if (!Number.isSafeInteger(sum)) throw new PaymentFault('InvalidQuantity');
    combined.set(entryId, sum);
  }
  return { shopId: order.shopId, spotId: order.spotId, ...(order.functionalityId!==undefined?{functionalityId:order.functionalityId}:{}), lines: [...combined].map(([entryId, quantity]) => ({ entryId, quantity })) };
}


/** Pure plan after the accepted agreement is revalidated: no account debits,
 * stock updates, event publication, or decision recording here. */
export function planShopSettlement(intent:ShopOrder,price:ShopPriceAgreement,payment:PaymentAuthorization,state:AronaClickerState) {
  const {shopId,spotId}=intent;
  const purchases=price.stock.map(term=>{
    const key=recordKey(term.scope,shopId,spotId,term.entryId);
    const purchasedBefore=recorded(term.scope,key,state);
    const purchasedAfter=purchasedBefore+term.quantity;
    if(!Number.isSafeInteger(purchasedAfter))throw new Error('PurchaseCountOverflow');
    return {...term,key,purchasedBefore,purchasedAfter};
  });
  const commit:ShopSettlementCommit={
    payment,records:purchases.map(p=>({lifetime:p.scope.lifetime,key:p.key,quantity:p.purchasedAfter})),
    purchasedEvents:price.stock.map(term=>purchasedEvent(shopId,spotId,term,price)),
  };
  const lines=purchases.map(({entryId,quantity,purchasedBefore,purchasedAfter,limit})=>({
    entryId,quantity,purchasedBefore,purchasedAfter,remaining:limit===null?null:limit-purchasedAfter,
  }));
  return {commit,lines};
}
