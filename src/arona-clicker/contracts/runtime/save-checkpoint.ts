import type { FrozenProductionRate, OfflineSettlementReceipt } from './offline-production';
import type { CommerceHistory } from '../economy/commerce-history';

/** JSON wire parts retained by bounded domain checkpoints, never a live object. */
export type Json = null | boolean | number | string | readonly Json[] | JsonObject;
export interface JsonObject { readonly [key: string]: Json }

/**
 * Current player checkpoint contract, independent of the storage slot and the
 * prepared instance. The product version is switched when all consumers adopt
 * this contract, not when a second reader happens to be present.
 */
export const CHECKPOINT_VERSION = '5.0.0' as const;

export type SaveBasis = Readonly<{
  ruleVersion: string;
  effectiveDigest: string;
  assetDigest: string;
  materialDigest: string;
}>;

/** Owned by exactly one world checkpoint; timestamps are nonnegative safe epoch milliseconds. */
export type OfflineWindow = Readonly<{
  owner: Readonly<{ scope: 'InitRun'; progressId: string; initId: string; worldProgressId: string }>;
  since: number;
  through: number;
  open: boolean;
  eligibleMs: number;
  remainderMs: number;
  tickMs: number;
  basis: SaveBasis;
  progressRevision: number;
  lastPolicyId: string | null;
  rates: readonly FrozenProductionRate[];
  lastReceipt: OfflineSettlementReceipt | null;
}>;

export type SaveClock =
  | Readonly<{ mode: 'lobby' | 'paused'; savedAt: number; offlineEligible: false }>
  | Readonly<{ mode: 'running'; savedAt: number; offlineEligible: boolean }>;

export type SaveSelection =
  | Readonly<{ kind: 'lobby' }>
  | Readonly<{ kind: 'world'; initId: string; worldProgressId: string }>;

export type CharacterSaveScope = 'roster' | 'gacha' | 'chatRead' | 'equips';
export type SaveScope = 'global' | 'init';

export type CharacterFacts = Readonly<{
  roster?: JsonObject;
  fragments?: Readonly<Record<string, number>>;
  gachaState?: JsonObject;
  chatRead?: Readonly<Record<string, true>>;
  equipmentsOwned?: readonly string[];
}>;

export type HoldingFacts = Readonly<{
  resources: Readonly<Record<string, number>>;
  spotLevels: Readonly<Record<string, number>>;
  spotManagers: Readonly<Record<string, string>>;
  unlockedEnhancements: readonly string[];
  characters: CharacterFacts;
  shopPurchaseRecords: Readonly<Record<string, Readonly<{ purchasedQuantity: number }>>>;
  extras: JsonObject;
}>;

export type GlobalFacts = HoldingFacts & Readonly<{
  gachaSeed: number;
  recentCommerce: CommerceHistory;
  unlockedInits: readonly string[];
  visitedInits: readonly string[];
  informationRevealProgress: JsonObject;
  milestoneProgress: JsonObject;
  /** Real player-owned customizations; not the live view or its caches. */
  customizations: JsonObject;
  /** Global role memory, pool and other account facts not scoped by roster. */
  accountFacts: JsonObject;
}>;

export type RandomState = Readonly<{ algorithm: string; seed: number; cursor: number }>;

export type WorldFacts = HoldingFacts & Readonly<{
  currentAreaId: string | null;
  visitedAreas: readonly string[];
  collectedAreaMapIds: readonly string[];
  inventory: Readonly<Record<string, number>>;
  flags: Readonly<Record<string, string>>;
  triggersCompleted: readonly string[];
  passiveCooldowns: Readonly<{
    entries: Readonly<Record<string, number>>;
    pools: Readonly<Record<string, number>>;
    edges: readonly Readonly<{ poolId: string; childKind: 'entry' | 'pool'; childId: string; frame: number }>[];
  }>;
  studentBlocks: Readonly<Record<string, Readonly<{ entryId: string; setAtFrame: number }>>>;
}>;

export type SessionDomain = 'map' | 'operation';
export type SessionBinding = Readonly<{
  key: string;
  logicalOrigin: string;
  declaredVersion: number;
  rulesDigest: string;
  dependencies: Readonly<Record<string, string>>;
}>;

export type SealedSession = Readonly<{
  kind: 'active' | 'terminal';
  binding: SessionBinding;
  data: JsonObject;
}>;
export type HoldReason = 'missing-content' | 'changed-content';
export type SessionSlot =
  | Readonly<{ kind: 'empty' }>
  | SealedSession
  | Readonly<{ kind: 'held'; reason: HoldReason; material: SealedSession }>;

/** Named streams are kept by the domain. Derived caches, mount IDs and runtime queues are not saved. */
export type WorldCheckpoint = Readonly<{
  initId: string;
  worldProgressId: string;
  totalFrames: number;
  offline: OfflineWindow | null;
  facts: WorldFacts;
  story: JsonObject;
  map: SessionSlot;
  operation: SessionSlot;
  effects: Readonly<{
    nextSerial: number;
    rows: readonly JsonObject[];
    pending: readonly JsonObject[];
  }>;
  /** Press entropy is addressed from Story history; only a passive draw advances a cursor. */
  random: Readonly<{ passivePool: RandomState }>;
}>;

export type SaveCheckpoint = Readonly<{
  version: typeof CHECKPOINT_VERSION;
  basis: SaveBasis;
  progressId: string;
  progressRevision: number;
  selection: SaveSelection;
  clock: SaveClock;
  global: GlobalFacts;
  worlds: readonly WorldCheckpoint[];
  stats: JsonObject;
}>;
