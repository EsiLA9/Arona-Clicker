import type { PaymentAuthorization } from '../economy/payment';
import type { StateMutationPort } from '../../../engine/contracts/mutation';
import type { AreaStoryDelivery, CompletedStory } from '../../types/story-state';
import type { CharaCustomOverride } from '../../types/chara-profile';
import type { PlayerState } from '../../types/state';
import type { StoryDirectoryPath } from '../../types/story-state';

export interface StateMutationHostPort extends StateMutationPort {
  setState(state: PlayerState): void;
}

export interface EnhancementMutationPort extends StateMutationHostPort {
  addEnhancement(enhancementId: string): boolean;
  removeEnhancement(enhancementId: string): boolean;
}

export interface InventoryMutationPort extends StateMutationHostPort {
  addItem(itemId: string, count: number, maxStack?: number): number;
  removeItem(itemId: string, count: number): boolean;
}

export interface SpotMutationPort extends StateMutationHostPort {
  setSpotLevel(spotId: string, level: number): void;
  commitSpotTransaction(commit: SpotTransactionCommit): void;
  setManager(spotId: string, character: import('../../../engine/types/index').Character): void;
  applySpotTagChange(spotId: string, tag: import('../../../engine/core/tag').TagPath, added: boolean): void;
}

export interface SpotTransactionCommit {
  spotId: string;
  newLevel: number;
  resourceDeltas: Record<string, number>;
  itemDeltas: Record<string, number>;
}

export interface InitMutationPort extends StateMutationHostPort {
  commitInitSettlement(initId: string, payment: PaymentAuthorization): void;
  unlockInit(initId: string): boolean;
  setSpotLevel(spotId: string, level: number): void;
}

export interface GachaMutationPort extends StateMutationHostPort {
  commitGachaPull(pool: import('../../../data-services/contracts/gacha-pool').GachaPoolDef,
    variantId: string, counters: { pity: number; pulls: number }): ReturnType<GachaMutationPort['acquireCharacter']>;
  acquireCharacter(variantId: string, via: import('../../../engine/types/index').CharacterAcquireVia, dupRewards?: import('../../../data-services/contracts/gacha-pool').DupRewards): { duplicate: boolean; shards: number; bonusResources: Record<string, number> };
  setGachaCounters(poolId: string, counters: { pity: number; pulls: number }): void;
}

export interface AvailabilityMutationPort extends StateMutationHostPort {
  mergeIntoWorldPool(variantIds: string[]): void;
}

export interface ColorMutationPort extends StateMutationHostPort {
  unlockEntityDesign(entityKey: string, designId: string): boolean;
  setEntityThemeSlot(entityKey: string, slot: import('../../../engine/types/index').EntityThemeSlot | null): boolean;
  unlockGroup(groupId: string): boolean;
}

export interface ColorEquipmentMutationPort extends StateMutationHostPort {
  collectEquipment(equipmentId: string): boolean;
  unlockGroup(groupId: string): boolean;
}

export interface CharacterProfileMutationPort extends StateMutationHostPort {
  setCharaCustom(character: import('../../../engine/types/index').Character, override: CharaCustomOverride): void;
  clearCharaCustom(character: import('../../../engine/types/index').Character): void;
}

export interface StoryMutationPort extends StateMutationHostPort {
  completeStory(story: CompletedStory, sourceEntryId?: string, onCommitted?: () => void, directoryPath?: StoryDirectoryPath): void;
  createAreaStoryDelivery(delivery: Omit<AreaStoryDelivery, 'status'>): boolean;
  recordStoryRead(storyId: string, talkletIndex: number, choiceIndex?: number, sourceEntryId?: string, directoryPath?: StoryDirectoryPath): void;
  setPassiveCooldowns(cooldowns: Record<string, number>): void;
  setStudentBlock(variantId: string, entryId: string): void;
}

export interface UiMutationPort extends StateMutationHostPort {
  markChatRead(messageId: string): void;
  equipEquipment(variantId: string, equipmentId: string): { ok: boolean; reason?: string };
  unequipEquipment(variantId: string): boolean;
  /** 装备（Gear）：装配到空槽 / 喂经验 / 升 tier。不提供卸下。 */
  equipGear(variantId: string, slotIndex: number): { ok: boolean; reason?: string };
  feedGearExp(variantId: string, slotIndex: number, itemId: string, count: number): { ok: boolean; reason?: string };
  upgradeGearTier(variantId: string, slotIndex: number): { ok: boolean; reason?: string };
  addExp(variantId: string, amount: number): { ok: boolean; newLevel: number; newExp: number };
  addAffectionExp(variantId: string, amount: number): { ok: boolean; newLevel: number; newExp: number };
  breakthroughStar(variantId: string): { ok: boolean; reason?: string; newStars?: number };
  activateTheme(groupId: string | null): boolean;
  activateCustomTheme(customThemeId: string): boolean;
  setThemeLayerOrder(order: import('../../../engine/types/index').ThemeOrderScope[]): boolean;
  setEntityThemeSlot(entityKey: string, slot: import('../../../engine/types/index').EntityThemeSlot | null): boolean;
  setEntityPresentationSelection(entityKey: string, optionId: string | null): boolean;
  clearEntityPresentationSelection(entityKey: string): boolean;
}

export interface RuntimeMutationPort extends StateMutationHostPort {
  clearStudentBlock(variantId: string): void;
}
