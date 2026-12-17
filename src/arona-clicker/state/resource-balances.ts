import type { ResourceWalletScope } from '../../data-services/contracts/common';
import type { ResourceBalanceView } from '../../engine/contracts/resource';

export interface ResourceWalletDefinitions {
  resourceWalletOf(resourceId: string): ResourceWalletScope | undefined;
}

/** The effective definition, never the title or the presence of a key in either bucket, picks the wallet. */
export function readResourceAmount(definitions: ResourceWalletDefinitions, resourceId: string, state: ResourceBalanceView): number {
  const scope = definitions.resourceWalletOf(resourceId);
  const bucket = scope === 'Global' ? state.globalResources : scope === 'InitRun' ? state.resources : undefined;
  return bucket && Object.prototype.hasOwnProperty.call(bucket, resourceId) ? bucket[resourceId]! : 0;
}
