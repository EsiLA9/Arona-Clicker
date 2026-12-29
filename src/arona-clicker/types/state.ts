import type { OfflineWindow } from '../contracts/runtime/save-checkpoint';
import type { CharacterHistory } from '../state/character-history';
import type { AreaId, EnhancementId, InitId, ItemId, SpotId, StoryId } from '../../engine/types/ids';
import type { ExtraCompound } from '../../engine/types/extra';
import type { CharaCustomOverride } from './chara-profile';
import type { TagEffectRecord } from '../../engine/expression/tag-effect';
import type {
  CharacterAcquireVia,
  ChatMessageId,
  ColorGroupId,
  EquipmentId,
  GachaPoolId,
  VariantId,
} from '../../engine/types/character';
import type { ActiveThemeSelection, EntityThemeSlot, ThemeOrderScope } from '../../engine/types/theme';
import type { SpotTagOverrideState } from '../../engine/contracts/state-query';
import type { Character } from './ids';
import type { StoredCustomTheme, ThemeAttachment, UserThemeState } from './user-theme';
import type { EntityPresentationKey } from '../../data-services/contracts/entity-presentation';
import type { AreaStoryDelivery, CompletedStory, StoryEffectStart, StoryEntryReadProgress, StoryReadLog } from './story-state';
import type { GachaPoolState, VariantProgress } from './character';
import type { ShopPurchaseRecord } from '../../data-services/contracts/shop';
import type { SavedTimedAffectorEffects } from '../../engine/contracts/timed-affector';
import type { StoryCursorCollection } from '../../engine/contracts/story-cursor';

export type SpotTagOverride = SpotTagOverrideState;

export type InformationRevealEntityKind = import('../../engine/contracts/world-information').InformationEntityKind;
export type InformationRevealTarget = string;
export type RevealedInformationTarget = import('../../engine/contracts/world-information').InformationTargetRef;

export interface InformationRevealProgress {
  revealed: RevealedInformationTarget[];
  /** First genuine entry into a discovery-configured map, in this same owner. */
  enteredMapIds?:string[];
  /** Global ownership migration is performed once, never after a subsequent content revision. */
  scopeVersion?:1;
  /** Legacy facts whose owner/run cannot be proved; retained, never treated as current knowledge. */
  unresolved?:RevealedInformationTarget[];
}

export interface MilestoneProgress {
  completed: string[];
}

export interface PlayerState {
  /** Identity of the current player progress, shared by its worlds. */
  progressId: string;
  /** Present only while a world is selected. Persisted with that world's checkpoint. */
  worldProgressId?: string;
  offline?: OfflineWindow | null;
  /** Persisted root for independent "one pool / one owning scope" draw streams. */
  gachaSeed: number;
  recentCommerce?: import('../contracts/economy/commerce-history').CommerceHistory;
  resources: Record<string, number>;
  globalResources?: Record<string, number>;
  spotLevels: Record<SpotId, number>;
  unlockedEnhancements: EnhancementId[];
  activeInit: InitId;
  currentAreaId?: AreaId;
  visitedAreas?: AreaId[];
  visitedInits?: InitId[];
  totalFrames: number;
  tagEffects?: Record<string, TagEffectRecord[]>;
  entityEffects?: Record<string, TagEffectRecord[]>;
  storyLog: CompletedStory[];
  storyEffectStarts?: StoryEffectStart[];
  /** AreaHero ActiveStory deliveries and completion receipts, scoped to the current Init. */
  areaStoryDeliveries?: AreaStoryDelivery[];
  storyReadLogs?: Record<StoryId, StoryReadLog>;
  /** Current-Init evidence of formal reading, keyed by the source Entry. */
  storyEntryReads?: Record<string, StoryEntryReadProgress>;
  /** Last known directory path for player-held records in the active Init. */
  storyDirectoryPaths?: Record<string, import('./story-state').StoryDirectoryPath>;
  /** A player-owned record indexed by its original Init, including unloaded Inits. */
  retainedStoryDirectoryProgress?: Record<string, import('./story-state').RetainedStoryDirectoryProgress>;
  inventory: Record<ItemId, number>;
  flags: Record<string, string>;
  unlockedInits: InitId[];
  triggersCompleted?: string[];
  initExtras?: ExtraCompound;
  initSnapshots?: Record<InitId, InitSnapshot>;
  extras?: ExtraCompound;
  roster?: Record<VariantId, VariantProgress>;
  fragments?: Record<VariantId, number>;
  gachaState?: Record<GachaPoolId, GachaPoolState>;
  activeTheme?: ActiveThemeSelection;
  themeLayerOrder?: ThemeOrderScope[];
  groupsOwned?: ColorGroupId[];
  equipmentsOwned?: EquipmentId[];
  spotTagOverrides?: Record<SpotId, SpotTagOverrideState>;
  entityThemeSlots?: Record<string, EntityThemeSlot>;
  entityThemeDesignsOwned?: Record<string, string[]>;
  chatRead?: Record<ChatMessageId, true>;
  /** Cursor of the active world, advanced only after an accepted passive random prompt. */
  passiveDrawCursor?: number;
  passiveCooldowns?: Record<string, number>;
  studentBlocks?: Record<VariantId, { entryId: string; setAtFrame: number }>;
  charaCustom?: Partial<Record<Character, CharaCustomOverride>>;
  userTheme?: UserThemeState;
  customThemes?: Record<string, StoredCustomTheme>;
  themeAttachments?: Record<string, ThemeAttachment>;
  /** Global 表现偏好：只保存实体附加内容 ID，不保存最终文本或主题。 */
  entityPresentationSelections?: Record<EntityPresentationKey, string>;
  worldPool?: VariantId[];
  /** Global actual acquisition and cultivation facts. */
  characterHistory?: CharacterHistory;
  /** 账号级角色等级开放上限（缺省 = 无上限）；提升机制后续接入。 */
  accountLevelCap?: number;
  /** 跨世界线的 Shop 购买事实（key 经 ShopPurchaseRecord resolver 生成）。 */
  globalShopPurchaseRecords?: Record<string, ShopPurchaseRecord>;
  /** 当前 Init 的 Shop 购买事实（随 InitSnapshot 保存）。 */
  shopPurchaseRecords?: Record<string, ShopPurchaseRecord>;
  /** Save 范围内单调增长的 Information Reveal 已知事实。 */
  informationRevealProgress?: InformationRevealProgress;
  initInformationRevealProgress?:InformationRevealProgress;
  /** Current-Init map collection; viewing a map never changes Area travel history. */
  collectedAreaMapIds?: string[];
  /** Save 范围内单调增长的 Milestone 完成事实。 */
  milestoneProgress?: MilestoneProgress;
}

export interface InitSnapshot {
  worldProgressId?: string;
  offline?: OfflineWindow | null;
  resources: Record<string, number>;
  spotLevels: Record<SpotId, number>;
  visitedAreas: AreaId[];
  totalFrames: number;
  inventory: Record<ItemId, number>;
  unlockedEnhancements: EnhancementId[];
  storyLog: CompletedStory[];
  storyEffectStarts?: StoryEffectStart[];
  passiveDrawCursor?: PlayerState['passiveDrawCursor'];
  passiveCooldowns?: PlayerState['passiveCooldowns'];
  studentBlocks?: PlayerState['studentBlocks'];
  areaStoryDeliveries?: AreaStoryDelivery[];
  storyReadLogs?: Record<StoryId, StoryReadLog>;
  storyEntryReads?: PlayerState['storyEntryReads'];
  storyDirectoryPaths?: PlayerState['storyDirectoryPaths'];
  flags: Record<string, string>;
  triggersCompleted: string[];
  currentAreaId?: AreaId;
  collectedAreaMapIds?: string[];
  initInformationRevealProgress?:InformationRevealProgress;
  extras?: ExtraCompound;
  roster?: Record<VariantId, VariantProgress>;
  fragments?: Record<VariantId, number>;
  gachaState?: Record<GachaPoolId, GachaPoolState>;
  chatRead?: Record<ChatMessageId, true>;
  equipmentsOwned?: EquipmentId[];
  shopPurchaseRecords?: Record<string, ShopPurchaseRecord>;
  storyCursors?: StoryCursorCollection;
  /** Parked logical grant facts; never runtime MountId. */
  timedEffects?: SavedTimedAffectorEffects;
}

export type AronaClickerState = PlayerState;
export type AronaClickerInitSnapshot = InitSnapshot;
