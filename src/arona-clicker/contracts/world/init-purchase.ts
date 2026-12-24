import type { PaymentAuthorization, PaymentConfirmation, PaymentQuote, PaymentRow } from '../economy/payment';
import type { CommerceLedgerRow } from '../economy/commerce-history';

export type InitPurchaseIntent = Readonly<{ initId: string }>;
export type InitQuote = PaymentQuote<InitPurchaseIntent, readonly PaymentRow[]>;
export type InitConfirmation = PaymentConfirmation<InitPurchaseIntent, readonly PaymentRow[]>;
export type InitPurchaseDenial = Readonly<{ quote: InitQuote }>;
export type InitSettlement = Readonly<{
  initId: string; unlocked: true; payment: PaymentAuthorization; applied: readonly PaymentRow[]; ledger: readonly CommerceLedgerRow[];
}>;
