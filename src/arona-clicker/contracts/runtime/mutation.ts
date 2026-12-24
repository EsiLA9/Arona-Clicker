import type { CommandCommitPort, CommandPreparation } from './command-outcome';
import type { GameEvent } from '../../../engine/types/events';
import type { CommerceLedgerRow } from '../economy/commerce-history';
import type { PaymentAuthorization, PaymentRow } from '../economy/payment';
import type { StateMutationPort } from '../../../engine/contracts/mutation';
import type { AreaStoryDelivery, CompletedStory, StoryEffectStart } from '../../types/story-state';
import type { CharaCustomOverride } from '../../types/chara-profile';
import type { PlayerState } from '../../types/state';
import type { StoryDirectoryPath } from '../../types/story-state';

export interface StateMutationHostPort extends StateMutationPort {
  setState(state: PlayerState): void;
}

export interface PaymentMutationPort {
  authorizePayment(lines: readonly PaymentRow[], state: Readonly<PlayerState>,
    itemCapacity?: (itemId: string) => number | undefined): PaymentAuthorization;
}

export interface EnhancementMutationPort extends StateMutationHostPort, PaymentMutationPort {
  addEnhancement(enhancementId: string): boolean;
  removeEnhancement(enhancementId: string): boolean;
}

export interface InventoryMutationPort extends StateMutationHostPort {
  addItem(itemId: string, count: number, maxStack?: number): number;
  removeItem(itemId: string, count: number): boolean;
}

export interface SpotMutationPort extends StateMutationHostPort, PaymentMutationPort {
  setSpotLevel(spotId: string, level: number): void;
  commitSpotTransaction(commit: SpotTransactionCommit): void;
  canMutateSpot(spotId: string): boolean;
  applySpotTagChange(spotId: string, tag: import('../../../engine/core/tag').TagPath, added: boolean): void;
}

export interface SpotTransactionCommit {
  spotId: string;
  newLevel: number;
  payment: PaymentAuthorization;
}

export interface InitMutationPort extends StateMutationHostPort, PaymentMutationPort {
  assertWriteAuthorized(): void;
  commitInitSettlement(initId: string, payment: PaymentAuthorization): readonly CommerceLedgerRow[];
  recordAreaArrival(context: CommandPreparation, areaId: string): {firstVisit:boolean};
  unlockInit(initId: string): boolean;
  setSpotLevel(spotId: string, level: number): void;
}

export interface ShopSettlementCommit {
  payment: PaymentAuthorization;
  records: readonly { lifetime: 'global' | 'init'; key: string; quantity: number }[];
  purchasedEvents: readonly Extract<GameEvent, { type: 'shopPurchased' }>[];
}
export interface ShopMutationPort extends PaymentMutationPort {
  readonly commandCommit: CommandCommitPort;
  commitShopSettlement(commit: ShopSettlementCommit): readonly CommerceLedgerRow[];
}

export interface GachaMutationPort extends PaymentMutationPort {
  commitGachaSettlement(
    poolId: string, variantId: string, counters: import('../../types/character').GachaPoolState,
    rewards: import('../../../data-services/contracts/gacha-pool').DupRewards, payment: PaymentAuthorization,
  ): {
    value: { duplicate: boolean; shards: number; bonusResources: Record<string, number> };
    ledger: readonly CommerceLedgerRow[];
  };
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
  commitStoryCompletion(
    story: CompletedStory, directoryPath?: StoryDirectoryPath, sourceDelivery?: Pick<AreaStoryDelivery,'entryId'|'areaId'|'sourceId'>,
  ): void;
  writeCompletionFacts(completionId: CompletedStory['completionId'], facts: CompletedStory['facts']): CompletedStory;
  enqueueStoryEffectStart(start: StoryEffectStart): boolean;
  takeStoryEffectStart(request: StoryEffectStart): boolean;
  requireExplicitStoryEffectRetry(request: StoryEffectStart): boolean;
  createAreaStoryDelivery(delivery: Omit<AreaStoryDelivery, 'status'>): boolean;
  recordStoryRead(storyId: string, talkletIndex: number, choiceIndex?: number, sourceEntryId?: string, directoryPath?: StoryDirectoryPath): void;
  commitPassiveDrawCursor(worldProgressId:string, expected:number): void;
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
