export type Account = Readonly<{
  kind: 'resource' | 'item' | 'fragment';
  scope: 'global' | 'init';
  id: string;
}>;

export type Amount = Readonly<{ units: string; scale: 0 | 6 }>;

export type PaymentRow = Readonly<{
  account: Account;
  lineId: string;
  quantity: number;
  origin: 'price' | 'offer' | 'onPurchase' | 'duplicate' | 'curve' | 'reward';
  flow: 'debit' | 'grant';
  unit: Amount;
}>;

export type AccountFact = Readonly<{
  rawBefore: number;
  capacity?: number;
}>;

export type AccountSettlement = Readonly<{
  account: Account;
  rawBefore: number;
  before: Amount;
  debit: Amount;
  credit: Amount;
  missing: Amount;
  rawAfterDebit: number | null;
  rawAfter: number | null;
  after: Amount | null;
  capacity?: Amount;
  capacityExceeded: boolean;
}>;

export type PaymentAuthorization = Readonly<{
  payable: boolean;
  accounts: readonly AccountSettlement[];
}>;

export type QuoteStamp = Readonly<{
  instance: string;
  generation: number;
  initId: string | null;
  progressId: string;
  worldProgressId: string | null;
  baseDecision: number;
}>;

export type QuoteTerms<I, P> = Readonly<{ stamp: QuoteStamp; intent: I; price: P }>;
export type PaymentConfirmation<I, P> = Readonly<{ accepted: QuoteTerms<I, P> }>;
export type PaymentQuote<I, P> =
  | Readonly<{ status:'ready'; terms: QuoteTerms<I, P>; payment: PaymentAuthorization }>
  | Readonly<{ status:'blocked'; reason: string; payment?: PaymentAuthorization }>;
