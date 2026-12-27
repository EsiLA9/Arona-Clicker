import type { StoryNodeSnapshot } from './story-node-snapshot';
import type { StoryPresentationSnapshot } from './story-presentation-snapshot';
import type { StoryOutputSnapshot, StoryPlaybackQueueSnapshot, StoryDeferredStart, StoryPlaybackStep, PassiveOrigin } from './story-playback-state';

export type StoryFinishing = Readonly<{
  phase: 'terminal' | 'committed' | 'replay' | 'failed' | 'indeterminate';
  terminalStoryId: string;
  settlementStoryId: string;
  localFlags?: import('./story-run-flags').StoryRunFlags;
  completionId?: readonly [string, string];
  operationId?: string;
  ruleBinding?: string;
  error?: string;
  pendingPresentation?: Readonly<{
    steps: readonly StoryPlaybackStep[];
    nextIndex: number;
    issue?: string;
    retry?: number;
  }>;
}>;

export type StoryContinuation = Readonly<{
  childHistoryId: string; waitKey: string; returnFlags: readonly string[];
}> & ({ readonly state: 'running' } | { readonly state: 'returned'; readonly returnId: string });

/** Acknowledged during playback, published only by successful Entry settlement. */
export type PendingStoryRead = { storyId: string; ordinal: number; choice?: number };

export interface StoryCursorSnapshot {
  readonly pendingReads?: readonly PendingStoryRead[];
  readonly playback: StoryNodeSnapshot;
  readonly isReplay: boolean;
  readonly lastChoiceIndex: number;
  /** Story document whose Choice supplied lastChoiceIndex, even after insert transfers. */
  readonly lastChoiceStoryId: string | null;
  readonly flags: readonly string[];
  readonly continuation?: StoryContinuation;
  readonly called?: boolean;
  readonly continued?: boolean;
  readonly scene?: { readonly type: 'area'; readonly areaId: string } | { readonly type: 'chara'; readonly characterId: string };
  /** Run-scoped visual state, restored under the new runId; never replays gameplay actions. */
  readonly presentation?: StoryPresentationSnapshot;
  readonly output: StoryOutputSnapshot;
  readonly channelOutput?: StoryOutputSnapshot;
  readonly queue?: StoryPlaybackQueueSnapshot;
  readonly documents?: Readonly<Record<string, string>>;
  readonly passiveOrigin?: PassiveOrigin;
  readonly areaDelivery?: Readonly<{ entryId:string; areaId:string; sourceId:string }>;
  readonly finishing?: StoryFinishing & { readonly source: NonNullable<StoryNodeSnapshot['run']>['source'] };
}

/** A global session plus independent chat-owner sessions for one Init. */
export interface StoryCursorCollection {
  readonly format: 'story-playback-v3';
  readonly global: StoryCursorSnapshot;
  readonly chats: Readonly<Record<string, StoryCursorSnapshot>>;
  readonly pendingStarts: readonly StoryDeferredStart[];
  readonly child?: StoryCursorSnapshot;
}
