import type { ResourceWalletScope } from '../../../data-services/contracts/common';

/** Actual automatic output observed in a committed world; the window supplies its source and owner. */
export type FrozenProductionRate = Readonly<{
  resourceId: string;
  wallet: ResourceWalletScope;
  perTick: number;
}>;
