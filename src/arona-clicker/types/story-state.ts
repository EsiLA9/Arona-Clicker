import type { AreaId, StoryId } from '../../engine/types/ids';

export type CompletionId = readonly [worldProgressId: string, historyId: string];

export type StoryEnding = Readonly<{
  entryId: string;
  rootStoryId: StoryId;
  terminalStoryId: StoryId;
  settlementStoryId: StoryId;
} & ({ type: 'passive' } | { type: 'active'; choiceIndex: number })>;

export type RewardOrigin =
  | Readonly<{ kind: 'first' | 'repeat'; index: number }>
  | Readonly<{ kind: 'conditional'; groupIndex: number; index: number }>;

export type StoryAward = Readonly<{
  ordinal: number;
  origin: RewardOrigin;
  op: string;
  target: string;
  result:
    | { kind: 'effect'; receipt: import('../../engine/contracts/effect-receipt').EffectReceipt }
    | { kind: 'presentation'; displayId: string }
    | { kind: 'requested'; requestId: string };
}>;

export type CompletedStory = StoryEnding & Readonly<{
  completionId: CompletionId;
  operationId: string;
  wasFirst: boolean;
  committedAtFrame: number;
  ruleBinding: string;
  matchedConditions: readonly number[];
  awards: readonly StoryAward[];
  facts: readonly import('../contracts/runtime/command-outcome').FactRef[];
}>;

export type StoryEffectBinding = Readonly<{
  format: 'story-start-binding-1';
  rootStoryId: string;
  source: string;
  definition: string;
}>;

export type StoryEffectStart = Readonly<{
  requestId: string;
  entryId: string;
  owner: string | null;
  worldProgressId: string;
  causalChainId: string;
  handoffCount: number;
  binding: StoryEffectBinding;
  /** Absence permits an automatic attempt; only the current owner's explicit action can bypass this gate once. */
  retryPolicy?: 'explicit-only';
}>;

/** Current-Init receipt for an ActiveStoryEntry delivered to an Area. */
export interface AreaStoryDelivery {
  entryId: StoryId;
  areaId: AreaId;
  /** Stable activation identity, such as a FollowUp id or availability-discovery id. */
  sourceId: string;
  status: 'pending' | 'completed';
}

export interface StoryReadLog {
  readTalkletIndexes: number[];
  chosenChoiceIndexes: Record<number, number[]>;
}

export type StoryEntryReadProgress = 'read' | 'completed';

export interface StoryDirectoryPath {
  readonly folders: readonly { id: string; title: string }[];
  readonly title?: string;
}

/** Player records retained when applying a different set of content packs. */
export interface RetainedStoryDirectoryProgress {
  reads: Record<string, StoryEntryReadProgress>;
  paths: Record<string, StoryDirectoryPath>;
}
