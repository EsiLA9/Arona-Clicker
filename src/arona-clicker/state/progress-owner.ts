import type { InitSnapshot, PlayerState } from '../types/state';

/** An owner is a structured address, never a session, frame, location, revision or delimited string. */
export type ProgressOwner =
  | Readonly<{ scope: 'Global'; progressId: string }>
  | Readonly<{ scope: 'Init'; progressId: string; initId: string }>
  | Readonly<{ scope: 'InitRun'; progressId: string; initId: string; worldProgressId: string }>;

export type OwnerState = Pick<PlayerState, 'progressId' | 'activeInit' | 'worldProgressId' | 'initSnapshots'>;
export function progressOwner(state: Readonly<OwnerState>, scope: ProgressOwner['scope'], initId = state.activeInit): ProgressOwner | null {
  if (!state.progressId) return null;
  const { progressId } = state;
  if (scope === 'Global') return { scope, progressId };
  if (!initId) return null;
  if (scope === 'Init') return { scope, progressId, initId };
  const worldProgressId = initId === state.activeInit ? state.worldProgressId :
    state.initSnapshots && Object.prototype.hasOwnProperty.call(state.initSnapshots, initId)
      ? state.initSnapshots[initId]?.worldProgressId : undefined;
  return worldProgressId ? { scope, progressId, initId, worldProgressId } : null;
}

/** Drives the account projector in both directions: adding a fact cannot update only the writer. */
export const ACCOUNT_FACT_KEYS = [
  'worldPool', 'characterHistory', 'accountLevelCap', 'groupsOwned', 'entityThemeDesignsOwned', 'spotTagOverrides',
  'retainedStoryDirectoryProgress',
] as const satisfies readonly (keyof PlayerState)[];
export const CUSTOMIZATION_KEYS = [
  'activeTheme', 'themeLayerOrder', 'entityThemeSlots', 'charaCustom', 'userTheme', 'customThemes',
  'themeAttachments', 'entityPresentationSelections',
] as const satisfies readonly (keyof PlayerState)[];

/** All other PlayerState keys must either have a per-run capture descriptor or declare a custodian here.
 * Per-run 'extras' is named 'initExtras' on the live player. The five character fields and spot/enhancement
 * holdings are partitioned at capture by the same registry definition that owns writes. */
type RunProjection = Exclude<keyof InitSnapshot, 'extras' | 'timedEffects' | 'storyCursors'> | 'initExtras';
type Explicit = Exclude<keyof PlayerState, RunProjection | (typeof ACCOUNT_FACT_KEYS)[number] | (typeof CUSTOMIZATION_KEYS)[number]>;
export const ROOT_FIELD_OWNERS = {
  progressId: 'profile identity', activeInit: 'active selection', initSnapshots: 'parked InitRun owners',
  globalResources: 'Global/wallet', extras: 'Global/extras', recentCommerce: 'Global/commerce',
  gachaSeed: 'Global/random', globalShopPurchaseRecords: 'Global/shop',
  unlockedInits: 'Global/unlocks', visitedInits: 'Global/visits', informationRevealProgress: 'Global/account reveals and unresolved legacy records',
  milestoneProgress: 'Global/milestones', tagEffects: 'derived/Affector', entityEffects: 'derived/Affector',
} as const satisfies Record<Explicit, string>;
