import type { GachaQuote } from '../../arona-clicker/contracts/economy/gacha-query';
import type { CommerceDisplay } from '../../arona-clicker/contracts/economy/commerce-history';

/** Visit-local UI state; no DOM, no durable commerce record. */
type StoredPull=Extract<CommerceDisplay,{kind:'gacha.pull'}>['pulls'][number];
export type KnownPull=Pick<StoredPull,'operationId'|'variantId'|'duplicate'|'shards'|'ledger'>;
export type GachaVisitBatch={ id:string;poolId:string;worldProgressId:string|null;requested:number;results:readonly KnownPull[];status:'committed'|'stopped'|'indeterminate'|'persisted';message?:string;uncertainUnit?:string };
export interface NextGachaPageState {
  id:string;spotId?:string;scope:'own'|'global';poolId:string|null;
  recent:GachaVisitBatch[];busy:boolean;uncertain:boolean;
  displayedOffers?:Readonly<Record<number,GachaQuote>>;
}

/** Settings browsing state, separate from the remembered renderer preference. */
export type NextSettingsSection='home'|'appearance'|'help';
export type NextSettingsDetail='renderer'|'theme'|'custom'|'lab';
