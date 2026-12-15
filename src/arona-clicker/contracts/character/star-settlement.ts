import type { CommerceLedgerRow } from '../economy/commerce-history';
import type { PaymentAuthorization, PaymentConfirmation, PaymentQuote, PaymentRow } from '../economy/payment';

export type StarIntent = Readonly<{ variantId:string; fromStars:number }>;
export type StarPrice = Readonly<{ debit:PaymentRow; maximum:number; curveId:string|null }>;
export type StarQuote = PaymentQuote<StarIntent, StarPrice>;
export type StarConfirmation = PaymentConfirmation<StarIntent, StarPrice>;
export type StarSettlement = Readonly<{
  variantId: string;
  starsBefore: number;
  starsAfter: number;
  spentFragments: number;
  payment: PaymentAuthorization;
  ledger: readonly CommerceLedgerRow[];
}>;
