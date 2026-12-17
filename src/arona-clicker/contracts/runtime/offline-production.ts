import type { ResourceWalletScope } from '../../../data-services/contracts/common';

/** Actual automatic output observed in a committed world; the window supplies its source and owner. */
export type FrozenProductionRate = Readonly<{
  resourceId: string;
  wallet: ResourceWalletScope;
  perTick: number;
}>;

/** Saved with the completed window, wallets and statistics in the same checkpoint. */
export type OfflineSettlementReceipt = Readonly<{
  operationId: string;
  from: number;
  through: number;
  elapsedMs: number;
  effectiveMs: number;
  ticks: number;
  tickMs: number;
  remainderMs: number;
  clipped: boolean;
  sourceRevision: number;
  source: import('./save-checkpoint').SaveBasis;
  rows: readonly Readonly<{ resourceId: string; wallet: ResourceWalletScope; planned: number; actual: number }>[];
}>;

export type OfflineNoSettlementReason =
  'not-eligible' | 'clock-backwards' | 'same-anchor' | 'paused' | 'changed-content' | 'missing-account';
export type OfflineActivation =
  | Readonly<{ kind: 'none'; reason: OfflineNoSettlementReason }>
  | Readonly<{ kind: 'settled'; receipt: OfflineSettlementReceipt }>;

export type OwnedOfflineActivation = Readonly<{
  owner: import('./save-checkpoint').OfflineWindow['owner'];
  activation: OfflineActivation;
}>;
