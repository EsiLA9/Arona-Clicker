import type { ResourceWalletScope } from '../../data-services/contracts/common';
import type { ResourceBalanceView } from '../../engine/contracts/resource';
import { progressOwner, type OwnerState, type ProgressOwner } from './progress-owner';

export type WalletOwner = Exclude<ProgressOwner, { scope: 'Init' }>;
export type ResourceAddress = Readonly<{ id: string; owner: WalletOwner }>;

export function resolveResourceAddress(definitions: ResourceWalletDefinitions, id: string,
  state: Readonly<OwnerState>): ResourceAddress | null {
  const wallet = definitions.resourceWalletOf(id);
  const owner = wallet && progressOwner(state, wallet);
  return owner && owner.scope !== 'Init' ? { id, owner } : null;
}

export function sameWalletOwner(left: WalletOwner, right: WalletOwner): boolean {
  return left.scope === right.scope && left.progressId === right.progressId
    && (left.scope === 'Global' || right.scope === 'InitRun'
        && left.initId === right.initId && left.worldProgressId === right.worldProgressId);
}

/** Address resolution and use must refer to the same active owner (never a parked alias). */
export function readResourceAt(address: ResourceAddress, state: ResourceBalanceView & Readonly<OwnerState>): number {
  const current = progressOwner(state, address.owner.scope);
  if (!current || current.scope === 'Init' || !sameWalletOwner(address.owner, current)) {
    throw new Error('ResourceAddressOwnerMismatch');
  }
  return readBucket(address.owner.scope, address.id, state);
}

function readBucket(scope: ResourceWalletScope | undefined, id: string, state: ResourceBalanceView): number {
  const bucket = scope === 'Global' ? state.globalResources : scope === 'InitRun' ? state.resources : undefined;
  return bucket && Object.prototype.hasOwnProperty.call(bucket, id) ? bucket[id]! : 0;
}

export interface ResourceWalletDefinitions {
  resourceWalletOf(resourceId: string): ResourceWalletScope | undefined;
}

/** The effective definition, never the title or the presence of a key in either bucket, picks the wallet. */
export function readResourceAmount(definitions: ResourceWalletDefinitions, resourceId: string, state: ResourceBalanceView): number {
  return readBucket(definitions.resourceWalletOf(resourceId), resourceId, state);
}
