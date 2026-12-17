import type { ResourceWalletScope } from '../../data-services/contracts/common';
import type { PlayerState } from '../types/state';
import type { ResourceWalletDefinitions } from '../state/resource-balances';
import { at, rejectInput } from './checkpoint-json';

export interface CheckpointWalletDefinitions extends ResourceWalletDefinitions {
  resourceDefinitionOwnerOf(resourceId: string): string | undefined;
}

/** Read/write envelopes agree on the physical wallet. Never move or silently discard an owned balance. */
export function verifyCheckpointWallet(
  resources: Readonly<Record<string, number>>,
  expected: ResourceWalletScope,
  definitions: CheckpointWalletDefinitions,
  path: string,
): void {
  for (const resource of Object.keys(resources)) {
    const wallet = definitions.resourceWalletOf(resource);
    const holdingPath = at(path, resource);
    if (!Number.isFinite(resources[resource])) rejectInput('number', holdingPath, 'The saved balance must be finite.');
    if (!wallet) rejectInput('missing-resource', holdingPath, 'The saved resource no longer has a definition: ' + resource);
    if (wallet !== expected) {
      const owner = definitions.resourceDefinitionOwnerOf(resource);
      rejectInput('resource-scope', holdingPath, `The resource ${resource} belongs to a different account (${wallet}, source: ${owner ?? 'unknown'}).`);
    }
  }
}

/** Temporary (non-adopted) save/restore still goes through the same wallet rule. */
export function verifyTemporaryWallets(state: Readonly<PlayerState>, definitions: CheckpointWalletDefinitions): void {
  verifyCheckpointWallet(state.globalResources ?? {}, 'Global', definitions, '$.playerState.globalResources');
  if (!state.activeInit && Object.keys(state.resources).length) {
    rejectInput('unowned-resource', '$.playerState.resources', 'A lobby cannot own a local wallet.');
  }
  verifyCheckpointWallet(state.resources, 'InitRun', definitions, '$.playerState.resources');
  for (const [initId, row] of Object.entries(state.initSnapshots ?? {})) {
    verifyCheckpointWallet(row.resources, 'InitRun', definitions, at(at('$.playerState.initSnapshots', initId), 'resources'));
  }
}
