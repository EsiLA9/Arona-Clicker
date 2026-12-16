import type { TickResult } from '../contracts/tick';
import type { StatsContext } from '../contracts/stats';
import type { AffectorState } from '../contracts/affector';
import type { Effect } from './expression';
import type { ChatTextKind, ChatTextStyle } from '../contracts/chat-presentation';
import type { Character } from './ids';
import type { ExtraPath, ExtraValue } from './extra';
import type { EngineTalklet } from '../contracts/talklet';
import type { ActiveThemeSelection } from './theme';
import type { WorldInformationTargetRef } from '../contracts/world-information';

/** Why a StoryNode playback source released its temporary presentation resources. */
export type StoryRunEndReason = 'completed' | 'replaced' | 'cancelled' | 'failed';

export type GameEvent =
  // Before/after are account facts; don't reconstruct either from an IEEE-754 delta.
  | { type: 'resourceChanged'; resource: string; delta: number; oldValue: number; newValue: number }
  | { type: 'spotLevelChanged'; spotId: string; newLevel: number; oldLevel?: number }
  | {
      type: 'spotDefinitionChanged';
      spotId: string;
      operation: 'create' | 'replace' | 'delete' | 'suspend' | 'resume';
      previousAreaId?: string;
      nextAreaId?: string;
    }
  | { type: 'initDefinitionChanged'; initId: string }
  | { type: 'areaDefinitionChanged'; areaId: string }
  | { type: 'areaMapDefinitionChanged'; areaMapId: string }
  | { type: 'areaTopologyChanged'; areaIds: string[] }
  | { type: 'managerChanged'; spotId: string; newManager: Character }
  | { type: 'enhancementAdded'; enhancementId: string }
  | { type: 'enhancementRemoved'; enhancementId: string }
  | { type: 'itemCollected'; itemId: string; count: number; newTotal: number }
  | { type: 'initEntered'; initId: string }
  | { type: 'initUnlocked'; initId: string }
  | { type: 'areaEntered'; areaId: string; fromAreaId: string | null }
  | { type: 'areaMapCollected'; mapId: string }
  | { type: 'informationRevealed'; target: WorldInformationTargetRef }
  | { type: 'storyAreaTraveled'; areaId: string; owner?: string | null; runId?: string }
  | { type: 'storyTriggered'; storyId: string; owner?: string | null; runId?: string; replayId?: string; isolated?: boolean; isReplay?: boolean; context?: { type: 'area'; areaId: string } | { type: 'chara'; characterId: string } }
  | { type: 'storyEffectStartQueued'; worldProgressId: string; requestId: string; entryId: string }
  | { type: 'storyPlaybackChanged'; owner: string | null; replayId?: string }
  | { type: 'storyContextMoved'; context: { type: 'area'; areaId: string } | { type: 'chara'; characterId: string }; owner: string | null; runId?: string; replayId?: string }
  | { type: 'storyRunEnded'; owner: string | null; runId: string; reason: StoryRunEndReason; replayId?: string;
      /** Only private rereading returns to the Story page; a channel ID alone does not imply replay. */
      isReplay?: boolean }
  | { type: 'storyCompleted'; storyId: string; entryId: string; completionId: readonly [string, string]; wasFirst: boolean }
  | { type: 'poolGateChanged'; poolId: string; available: boolean }
  | { type: 'tick'; frame: number }
  | { type: 'frameSettled'; result: TickResult }
  | { type: 'flagChanged'; flag: string; value: string }
  | { type: 'extraChanged'; path: ExtraPath; value?: ExtraValue }
  | { type: 'spotProduced'; scope: 'resource'; frame: number; resource: string; amount: number }
  | { type: 'spotTagChanged'; spotId: string; tag: string; added: boolean }
  | { type: 'tagCollectedChanged'; kind: string }
  | { type: 'affectorMounted'; instanceId: string; packId: string; mountEntityId: string }
  | { type: 'affectorStateChanged'; instanceId: string; oldState: AffectorState; newState: AffectorState | 'Removed' }
  | { type: 'affectorUnmounted'; instanceId: string; reason: string }
  | { type: 'affectorEntriesChanged'; instanceId: string }
  | { type: 'affectorRuntimeChanged'; instanceIds: string[] }
  | { type: 'userThemeChanged'; enabled: boolean }
  | { type: 'characterAcquired'; variantId: string; via: 'gacha' | 'story' | 'event'; duplicate: boolean; shards: number; bonusResources: Record<string, number> }
  | { type: 'characterProgressChanged'; variantId: string; domain: 'level' | 'star' | 'skill' | 'gear' | 'favorite' | 'uniqueWeapon' | 'affection' | 'trait' | 'colorEquipment'; before?: number; after?: number; source: string }
  | { type: 'groupUnlocked'; groupId: string }
  | { type: 'equipmentCollected'; equipmentId: string }
  | { type: 'equipmentEquipped'; variantId: string; equipmentId: string }
  | { type: 'themeChanged'; groupId: string | null; selection: ActiveThemeSelection }
  | { type: 'entityThemeChanged'; entityKey: string }
  | { type: 'entityPresentationChanged'; entityKey: string; optionId: string | null }
  | { type: 'entityPresentationEffectRequested'; effect: Effect }
  | { type: 'entityDesignUnlocked'; entityKey: string; designId: string }
  | { type: 'chatReadChanged'; messageId: string }
  | { type: 'gachaResolved'; poolId: string; count: number; stop?: string }
  | { type: 'shopPurchased'; shopId: string; spotId: string; entryId: string; quantity: number; resourceCosts: Record<string, number>; itemCosts: Record<string, number>; resourceGrants: Record<string, number>; itemGrants: Record<string, number> }
  | { type: 'passiveCooldownsChanged'; cooldowns: Record<string, number> }
  | { type: 'studentBlockChanged'; variantId: string; blocked: boolean; entryId?: string }
  | { type: 'charaCustomChanged'; character: Character }
  | { type: 'themeEffectRequested'; effect: Effect }
  | { type: 'chatFlowEffectRequested'; effect: Effect }
  | { type: 'chatFlowCleared'; owner?: string | null; runId?: string; replayId?: string }
  | { type: 'chatTextClearedAll'; owner?: string | null; runId?: string; replayId?: string }
  | {
      type: 'chatTextShown'; id: string; text?: string; talklet?: EngineTalklet; x?: number; y?: number;
      align?: 'left' | 'center' | 'right'; kind?: ChatTextKind; style?: ChatTextStyle; title?: string;
      buttonText?: string; targetStoryId?: string;
      /** Minimal engine-side request shape; it deliberately does not import the data-services contract. */
      cardRequest?: { entryId: string; entryType: 'active'; owner: string | null; intent: 'card' };
      owner?: string | null; runId?: string; replayId?: string;
    }
  | { type: 'chatTextCleared'; id: string; owner?: string | null; runId?: string; replayId?: string }
  | { type: 'openingTitleShown'; title?: string; owner?: string | null; runId?: string }
  & { stats?: StatsContext };

export type EventHandler = (event: GameEvent) => void;
