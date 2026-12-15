import type { Account, Amount } from './payment';
import type { WitnessFact } from '../../../engine/contracts/witness';

/** Display evidence, never a quote, command authorization, or durable replay window. */
export type CommerceLedgerRow = Readonly<{
  account: Account;
  before: Amount;
  charged: Amount;
  delivered: Amount;
  afterDirect: Amount;
  /** Real account writes in the order they occur within synchronous rule facts. */
  reactions: readonly Readonly<{
    order: number; fact: WitnessFact; before: Amount; signed: Amount; after: Amount;
  }>[];
  after: Amount;
  /** A final reading exists, but an unmatched transition prevents exact attribution. */
  diagnostic?: 'UnattributedAccountChange';
}>;

export type CommerceDisplay =
  | Readonly<{ kind: 'init.purchase'; initId: string; ledger: readonly CommerceLedgerRow[] }>
  | Readonly<{
      kind: 'shop.checkout'; shopId: string; spotId: string; ledger: readonly CommerceLedgerRow[];
      lines: readonly Readonly<{
        entryId: string; quantity: number; purchasedBefore: number; purchasedAfter: number; remaining: number | null;
      }>[];
    }>
  | Readonly<{
      kind: 'character.breakthrough'; variantId: string; starsBefore: number; starsAfter: number;
      spentFragments: number; ledger: readonly CommerceLedgerRow[];
    }>
  | Readonly<{
      kind: 'gacha.pull'; poolId: string; requested: number;
      pulls: readonly Readonly<{
        operationId: string; variantId: string; duplicate: boolean; shards: number;
        pityBefore: number; pityAfter: number; pullsBefore: number; pullsAfter: number;
        cursorBefore: number; cursorAfter: number; ledger: readonly CommerceLedgerRow[];
      }>[];
    }>;

export type CommerceHistoryEntry = Readonly<{
  operationId: string;
  worldProgressId: string | null;
  display: CommerceDisplay;
}>;

/** Each player progress retains at most one committed receipt of each commerce kind. */
export type CommerceHistory = readonly CommerceHistoryEntry[];
