import type { ReadResourceAmount } from '../../engine/contracts/resource';
import { isGlobalResource } from '../types/ids';

/** Read the same authoritative account as StateMutationService; never fall back from global to local. */
export const readResourceAmount: ReadResourceAmount = (resourceId, state) =>
  (isGlobalResource(resourceId) ? state.globalResources : state.resources)?.[resourceId] ?? 0;
