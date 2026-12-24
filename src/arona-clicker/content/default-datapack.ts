import type { Datapack } from '../../data-services/contracts/datapack';
import bundledDatapack from './base-pack/content.json';

/** Compatibility fixture for callers that need the published product datapack. */
export const defaultDatapack = bundledDatapack as unknown as Datapack;

export const DEFAULT_INIT_ID = 'base:init:schale_office';
