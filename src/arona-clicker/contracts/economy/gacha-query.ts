import type { GachaPoolDef } from '../../../data-services/contracts/gacha-pool';
import type { GachaPoolState } from '../../types/character';
import type { CommerceLedgerRow } from './commerce-history';
import type { PaymentAuthorization, PaymentConfirmation, PaymentQuote, PaymentRow } from './payment';

export type GachaRoute = {kind:'general'} | {kind:'spot'; spotId:string; functionalityId?:string; tab:'own'|'global'};
export type GachaIntent = Readonly<{poolId:string; count:number; via:GachaRoute}>;
export type GachaPriceAgreement = Readonly<{
  cost: PaymentRow;
  drawable: readonly string[];
  ruleBinding: string;
  pity: number;
  pulls: number;
  cursor: number;
}>;
export type GachaQuote = PaymentQuote<GachaIntent, GachaPriceAgreement>;
export type GachaConfirmation = PaymentConfirmation<GachaIntent, GachaPriceAgreement>;

export type PullReceipt = Readonly<{
  numberInBatch: number;
  operationId: string;
  variantId: string;
  duplicate: boolean;
  shards: number;
  bonusResources: Readonly<Record<string, number>>;
  before: GachaPoolState;
  after: GachaPoolState;
  payment: PaymentAuthorization;
  ledger: readonly CommerceLedgerRow[];
}>;
export type PullBatch = Readonly<{
  poolId: string;
  requested: number;
  completed: number;
  results: readonly PullReceipt[];
  stop?: Readonly<{ at: number; reason: string; diagnostic?: string }>;
}>;

export interface GachaQueryPort {
  getPool(poolId: string): GachaPoolDef | undefined;
  countersOf(poolId: string): Readonly<{ pity: number; pulls: number }>;
  quotePull(input: GachaIntent): GachaQuote;
}
