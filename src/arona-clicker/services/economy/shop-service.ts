import type { Registry } from '../../../data-services/registry/registry';
import type { EffectiveResourceDefinition } from '../../../data-services/contracts/common';
import type { ShopDef, ShopEntryDef, ShopPurchaseScope } from '../../../data-services/contracts/shop';
import type { AronaClickerState } from '../../types/state';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { ValueSystem } from '../../../engine/expression/value-system';
import type { GameEvent } from '../../../engine/types/events';
import type { StateMutationService } from '../../state/state-mutation-service';
import type { SpotFunctionalitySystem } from '../world/spot-functionality';
import type {
  ShopCommitReceipt, ShopConfirmation, ShopEntryAvailability, ShopOrder, ShopPriceAgreement, ShopQueryPort, ShopQuote, ShopStockTerm,
} from '../../contracts/economy/shop-query';
import { existenceMet } from '../../../engine/visibility/reveal';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import type { PaymentRow } from '../../contracts/economy/payment';
import { ready, detachReceipt } from '../../runtime/command-commit';
import { itemAccount, numericAmount, paymentRow, PaymentFault, resourceAccount } from './payment-authorization';
import { paymentBlocker } from './payment-accounts';
import type { CommerceDecisionWindow } from './commerce-decision-window';

export type ShopCheckoutDenial = Readonly<{ quote: ShopQuote }>;
export type ShopCheckoutResult = CommandOutcome<ShopCommitReceipt, ShopCheckoutDenial>;

const DEFAULT_SCOPE: ShopPurchaseScope = Object.freeze({ lifetime: 'init', owner: 'shop' });
const KIND = 'shop.checkout';

export class ShopService implements ShopQueryPort {
  constructor(
    private readonly registry: Registry,
    private readonly conditions: ConditionSystem,
    private readonly values: ValueSystem,
    private readonly mutations: StateMutationService,
    private readonly functionalities: SpotFunctionalitySystem,
    private readonly getState: () => AronaClickerState,
    private readonly decisions: CommerceDecisionWindow,
  ) {}

  getShop(shopId: string): Readonly<ShopDef> | null { return this.registry.shops.get(shopId) ?? null; }

  listResourceDefinitions(): readonly EffectiveResourceDefinition[] { return [...this.registry.resourceDefinitions.values()]; }

  availability(shopId: string, spotId: string, entryId: string): ShopEntryAvailability | null {
    const shop = this.registry.shops.get(shopId);
    const entry = shop?.entries.find(candidate => candidate.id === entryId);
    if (!shop || !entry) return null;
    const state = this.getState();
    const revealed = existenceMet(entry.revealTriggers, condition => this.conditions.evaluateExpr(condition, state));
    const conditionSatisfied = revealed && this.shopAccessible(shop, spotId, state)
      && this.entryConditionMet(shop, entry, state);
    const stockRemaining = this.remaining(entry, shopId, spotId, state);
    return {
      entryId, revealed, conditionSatisfied, stockRemaining,
      status: !revealed && entry.visibility === 'hidden-until-available' ? 'hidden'
        : stockRemaining === 0 ? 'sold-out' : !conditionSatisfied ? 'locked' : 'available',
    };
  }

  unitPrice(shopId: string, spotId: string, entryId: string): readonly PaymentRow[] | null {
    const availability = this.availability(shopId, spotId, entryId);
    if (!availability || availability.status === 'hidden') return null;
    const entry = this.registry.shops.get(shopId)?.entries.find(candidate => candidate.id === entryId);
    if (!entry) return null;
    try { return this.lineRows(entry, 1, this.getState()).filter(row => row.flow === 'debit'); }
    catch (error) { if (error instanceof PaymentFault) return null; throw error; }
  }

  quote(order: ShopOrder): ShopQuote { return detachReceipt(this.quoteForState(order)); }

  private quoteForState(order: ShopOrder): ShopQuote {
    try {
      const intent = normalizeOrder(order);
      const { shopId, spotId } = intent;
      const shop = this.registry.shops.get(shopId);
      const state = this.getState();
      if (!shop) return { status: 'blocked', reason: 'ShopNotFound' };
      if (!this.shopAccessible(shop, spotId, state)) return { status: 'blocked', reason: 'ShopUnavailable' };
      const price: { rows: PaymentRow[]; stock: ShopStockTerm[] } = { rows: [], stock: [] };
      for (const line of intent.lines) {
        const entry = shop.entries.find(candidate => candidate.id === line.entryId);
        if (!entry) return { status: 'blocked', reason: 'UnknownShopEntry' };
        const availability = this.availability(shopId, spotId, entry.id)!;
        if (availability.status !== 'available') return {
          status: 'blocked', reason: availability.status === 'hidden' ? 'UnknownShopEntry' : availability.status,
        };
        const { quantity } = line;
        if (availability.stockRemaining !== null && quantity > availability.stockRemaining) return { status: 'blocked', reason: 'StockInsufficient' };
        const term: ShopStockTerm = {
          entryId: entry.id, quantity, scope: entry.purchase?.scope ?? DEFAULT_SCOPE,
          limit: this.stockLimit(entry), min: entry.purchase?.min ?? 1,
          maxPerCheckout: entry.purchase?.maxPerCheckout ?? null,
          single: entry.purchase?.quantity === 'single',
        };
        if (quantity < term.min || (term.maxPerCheckout !== null && quantity > term.maxPerCheckout) || (term.single && quantity !== 1)) {
          return { status:'blocked', reason: 'QuantityNotAllowed' };
        }
        price.stock.push(term);
        price.rows.push(...this.lineRows(entry, quantity, state));
      }
      const payment = this.mutations.authorizePayment(price.rows, state, itemId => this.registry.items.get(itemId)?.maxStack);
      if (!payment.payable) return detachReceipt({ status: 'blocked', reason: paymentBlocker(payment.accounts), payment });
      return { status: 'ready', terms: { stamp: this.decisions.stamp(KIND, intent, price), intent, price }, payment };
    } catch (error) {
      if (error instanceof PaymentFault) return { status: 'blocked', reason: error.code };
      throw error;
    }
  }

  checkout(confirmation: ShopConfirmation): ShopCheckoutResult {
    const old = this.decisions.compare<ShopCommitReceipt>(KIND, confirmation?.accepted);
    if (old) return old;
    return this.mutations.commandCommit.execute<ShopCommitReceipt, ShopCheckoutDenial>(KIND, ctx => {
      const accepted = confirmation.accepted;
      const quote = this.quoteForState(accepted.intent);
      if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
      if (!this.decisions.samePrice(accepted, quote.terms)) return rejected('conflict', 'TermsChanged', { quote });
      const { shopId, spotId } = quote.terms.intent;
      const { price } = quote.terms;
      const state = this.getState();
      const purchases = price.stock.map(term => {
        const key = this.recordKey(term.scope, shopId, spotId, term.entryId);
        const purchasedBefore = this.recorded(term.scope, key, state);
        const purchasedAfter = purchasedBefore + term.quantity;
        if (!Number.isSafeInteger(purchasedAfter)) throw new Error('PurchaseCountOverflow');
        return { ...term, key, purchasedBefore, purchasedAfter };
      });
      const ledger = this.mutations.commitShopSettlement({
        payment: quote.payment,
        records: purchases.map(p => ({ lifetime: p.scope.lifetime, key: p.key, quantity: p.purchasedAfter })),
        purchasedEvents: price.stock.map(term => this.purchasedEvent(shopId, spotId, term, price)),
      });
      const receipt: ShopCommitReceipt = {
        shopId, spotId, accounts: quote.payment.accounts, applied: price.rows, ledger,
        lines: purchases.map(({ entryId, quantity, purchasedBefore, purchasedAfter, limit }) => ({
          entryId, quantity, purchasedBefore, purchasedAfter, remaining: limit === null ? null : limit - purchasedAfter,
        })),
      };
      this.decisions.prepare(KIND, accepted, ctx.operationId, receipt);
      this.decisions.remember(ctx.operationId, {
        kind: KIND, shopId, spotId, lines: receipt.lines, ledger,
      });
      return ready(receipt);
    });
  }

  private shopAccessible(shop: ShopDef, spotId: string, state: AronaClickerState): boolean {
    const spot = this.registry.spots.get(spotId);
    return !!spot && spot.areaId === state.currentAreaId
      && this.functionalities.functionalitiesOf(spot, state).some(fn => fn.kind === 'shop' && fn.shopId === shop.id)
      && (!shop.condition || this.conditions.evaluateGroup(shop.condition, state));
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

  private stockLimit(entry: ShopEntryDef): number|null {
    if (!entry.stock || entry.stock.type === 'unlimited') return null;
    return entry.stock.type === 'once' ? 1 : entry.stock.max;
  }

  private recorded(scope: ShopPurchaseScope, key: string, state: AronaClickerState): number {
    const records = scope.lifetime === 'global' ? state.globalShopPurchaseRecords : state.shopPurchaseRecords;
    const count = records?.[key]?.purchasedQuantity ?? 0;
    if (!Number.isSafeInteger(count) || count < 0) throw new PaymentFault('InvalidStockRecord');
    return count;
  }

  private remaining(entry: ShopEntryDef, shopId: string, spotId: string, state: AronaClickerState): number|null {
    const limit = this.stockLimit(entry);
    if (limit === null) return null;
    if (!Number.isSafeInteger(limit) || limit < 0) throw new PaymentFault('InvalidStockLimit');
    const scope = entry.purchase?.scope ?? DEFAULT_SCOPE;
    return Math.max(0, limit - this.recorded(scope, this.recordKey(scope, shopId, spotId, entry.id), state));
  }

  private recordKey(scope: ShopPurchaseScope, shopId: string, spotId: string, entryId: string): string {
    return JSON.stringify([scope.owner, scope.owner === 'shop' ? shopId : spotId, shopId, entryId]);
  }

  private purchasedEvent(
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
}

function normalizeOrder(order: ShopOrder): ShopOrder {
  if (!order || typeof order.shopId !== 'string' || typeof order.spotId !== 'string'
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
  return { shopId: order.shopId, spotId: order.spotId, lines: [...combined].map(([entryId, quantity]) => ({ entryId, quantity })) };
}
