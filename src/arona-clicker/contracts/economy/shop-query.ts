import type { CommandOutcome } from '../runtime/command-outcome';
import type { EffectiveResourceDefinition } from '../../../data-services/contracts/common';
import type { ShopDef, ShopPurchaseScope } from '../../../data-services/contracts/shop';
import type { CommerceLedgerRow } from './commerce-history';
import type { AccountSettlement, PaymentConfirmation, PaymentQuote, PaymentRow } from './payment';

export interface ShopCartLine { entryId: string; quantity: number; }
export type ShopOrder = Readonly<{ shopId: string; spotId: string; functionalityId?:string; lines: readonly ShopCartLine[] }>;
export type ShopStockTerm = Readonly<{
  entryId: string; quantity: number; scope: ShopPurchaseScope; limit: number | null;
  min: number; maxPerCheckout: number|null; single: boolean;
}>;
export type ShopPriceAgreement = Readonly<{ rows: readonly PaymentRow[]; stock: readonly ShopStockTerm[] }>;
export type ShopQuote = PaymentQuote<ShopOrder, ShopPriceAgreement>;
export type ShopConfirmation = PaymentConfirmation<ShopOrder, ShopPriceAgreement>;

export interface ShopEntryAvailability {
  entryId: string;
  revealed: boolean;
  conditionSatisfied: boolean;
  stockRemaining: number | null;
  status: 'hidden' | 'locked' | 'available' | 'sold-out';
}

export interface ShopCommitReceipt {
  readonly shopId: string;
  readonly spotId: string;
  readonly accounts: readonly AccountSettlement[];
  readonly ledger: readonly CommerceLedgerRow[];
  readonly applied: readonly PaymentRow[];
  readonly lines: readonly {
    readonly entryId: string;
    readonly quantity: number;
    readonly purchasedBefore: number;
    readonly purchasedAfter: number;
    readonly remaining: number | null;
  }[];
}

/** Price preview uses the same resolution as the commitment. It takes an actual Spot and cart. */
export interface ShopQueryPort {
  getShop(shopId: string): Readonly<ShopDef> | null;
  listResourceDefinitions(): readonly EffectiveResourceDefinition[];
  availability(shopId: string, spotId: string, entryId: string, functionalityId?:string): ShopEntryAvailability | null;
  quote(order: ShopOrder): ShopQuote;
  unitPrice(shopId: string, spotId: string, entryId: string, functionalityId?:string): readonly PaymentRow[] | null;
}

export type ShopCheckoutDenial = Readonly<{ quote: ShopQuote }>;
export type ShopCheckoutResult = CommandOutcome<ShopCommitReceipt, ShopCheckoutDenial>;
