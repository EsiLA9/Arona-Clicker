import type { CommandCommitPort, CommandOutcome } from '../runtime/command-outcome';
import type { PlayerState } from '../../types/state';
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

/** Settlement consumes one wallet authority and one transaction writer; no concrete services. */
export interface StarSettlementMutationPort {
  readonly commandCommit: CommandCommitPort;
  authorizePayment(lines: readonly PaymentRow[], state: Readonly<PlayerState>): PaymentAuthorization;
  commitStarSettlement(variantId: string, expectedStars: number, spent: number, payment: PaymentAuthorization): {
    value: number; ledger: readonly CommerceLedgerRow[];
  };
}
export interface StarSettlementPort {
  quote(variantId: string): StarQuote;
  breakthrough(confirmation: StarConfirmation): CommandOutcome<StarSettlement, { quote: StarQuote }>;
}
