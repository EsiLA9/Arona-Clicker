// ============================================================
// data-services/contracts/world.ts — 世界数据包声明
// ============================================================

import type { TagPath } from '../../engine/core/tag';
import type { AreaId, InitId, SpotId, StoryId } from '../../engine/types/ids';
import type { ConditionGroup, Effect, ValueExpression } from '../../engine/types/expression';
import type { ColorGroupId, GachaPoolId } from '../../engine/types/character';
import type { ThemeDef } from '../../engine/types/theme';
import type { ResourceAmount } from '../../engine/contracts/resource';
import type { RevealTrigger } from '../../engine/types/reveal';
import type { WorldInformationDef, WorldInformationTarget } from './world-reveal';
import type { TriggerDef } from '../../engine/types/trigger';
import type { ExtraCompound } from '../../engine/types/extra';
import type { ShopId } from './shop';
import type { PaymentOptionDef } from './cost';
import type { DefMetadata } from './common';
import type { EntityPresentationDef } from './entity-presentation';
import type { PlayPresentation } from './play-view';

export interface EntryEffectDef {
  first?: boolean;
  condition?: ConditionGroup;
  effects: Effect[];
}

export interface InitDef {
  /** @label ID */
  id: InitId;
  /** @label 名称 */
  name: string;
  /** @label 描述 */
  description: string;
  enterEffects?: EntryEffectDef[];
  /** @label 默认区域 */
  defaultAreas: AreaId[];
  /** @label 起始剧情 */
  startStoryId?: StoryId;
  triggers?: TriggerDef[];
  revealTriggers?: RevealTrigger[];
  /** @label 购买费用 */
  purchaseCost?: ResourceAmount[];
  /** @label 世界倾斜数值 */
  worldTilt?: string;
  /** @label 倾斜值展示别名 */
  worldTiltAlias?: string;
  /** @label 选择页主题 */
  themeId?: string;
  theme?: ThemeDef;
  /** @label 实体表现内容 */
  presentation?: EntityPresentationDef;
  playPresentation?: PlayPresentation;
  /** @label 标签 */
  tags?: TagPath[];
  extra?: ExtraCompound;
}

export interface AreaDef {
  /** 区域导航图入口；多个 Area 可以共享，不影响真实邻接。 @ref areaMaps */
  navigationMapId?: string;
  /** @label ID */
  id: AreaId;
  /** @ref pics */
  coverPicId?: string;
  /** @label 所属世界线 */
  initId: InitId;
  /** @label 名称 */
  name: string;
  /** @label 描述 */
  description: string;
  /** @label 默认设施 */
  defaultSpots: SpotId[];
  enterEffects?: EntryEffectDef[];
  /** @label 相邻区域 */
  adjacentAreaIds?: AreaId[];
  /** 已到访区域默认允许快速路线通过；false 时必须在此停下。 */
  quickPassage?: boolean;
  reveal?: WorldInformationDef;
  /** Current conditions for entering this Area; remembered knowledge never substitutes for access. */
  enterCondition?: ConditionGroup;
  /** Information granted by an actual visit; omitted defaults to existence and name. */
  onVisitReveal?: WorldInformationTarget[];
  /** @label 标签 */
  tags?: TagPath[];
  themeId?: string;
  theme?: ThemeDef;
  /** @label 实体表现内容 */
  presentation?: EntityPresentationDef;
  playPresentation?: PlayPresentation;
  extra?: ExtraCompound;
}

export interface SpotDef {
  /** @label ID */
  id: SpotId;
  /** @ref pics */
  iconPicId?: string;
  /** 创建 / 修改时间；历史内容可缺省，由 Registry 查询层按极早值处理。 */
  metadata?: DefMetadata;
  /** @label 所属区域 */
  areaId: AreaId;
  /** @label 名称 */
  name: string;
  /** @label 描述 */
  description: string;
  /** Spot 解锁支付方案；多个方案之间为 OR，同一方案的 costs 为 AND。 */
  purchaseOptions: PaymentOptionDef[];
  /** @label 条件文本 */
  conditionText?: string;
  levelUpgrades?: LevelUpgradeDef[];
  /** @label 等级上限 */
  maxLevel?: number;
  /** @label 标签 */
  tags: TagPath[];
  /** @label 跨世界线共享 */
  global?: boolean;
  revealTriggers?: RevealTrigger[];
  functionalities?: SpotFunctionalityDef[];
  gachaPools?: GachaPoolId[];
  /** @label 设施主题 */
  themeId?: string;
  theme?: ThemeDef;
  /** @label 实体表现内容 */
  presentation?: EntityPresentationDef;
  /** @label 默认色组 @ref colorGroups */
  colorGroupId?: ColorGroupId;
  extra?: ExtraCompound;
}

export const spotFunctionalityKinds=['flow','clickYield','linearYield','parkInit','retireInitRun','gacha','shop','mapEntry'] as const;
export type SpotFunctionalityKind=typeof spotFunctionalityKinds[number];
/** Explicitly provided operations never mount production flow a second time. */
export {spotProvidedFunctionKinds} from '../../engine/contracts/provided-functionality';
export interface SpotFunctionalityDef {
  id: string;
  /** 默认 true；为 false 时可在未持有 Spot 时纳入可用功能列表。 */
  requiresOwned?: boolean;
  condition?: ConditionGroup;
  kind: SpotFunctionalityKind;
  /** @ref shops */
  shopId?: ShopId;
  /** mapEntry 的目标地图。 @ref maps */
  mapId?: string;
  /**
   * mapEntry 的入口按钮文案，作者可直接写成“进入 XXX”；缺省时使用内置
   * “开始地图 / 继续地图”。只影响按钮文字，不改变入口校验或状态。
   */
  mapEntryLabel?: string;
  resource?: string;
  /** clickYield takes a finite positive number, never a dynamic expression. */
  amount?: number | ValueExpression;
  amountPerLevel?: number;
  /** 可选起算等级；0 表示 Lv.1 即按等级计入，1 表示从 Lv.2 开始增加。 */
  startLevel?: number;
  /** Main production and additive flow are independent of startLevel. */
  productionLane?: 'product' | 'extra';
  extra?: ExtraCompound;
}

export interface LevelUpgradeDef {
  level: number;
  /** 该等级的支付方案；多个方案之间为 OR，同一方案的 costs 为 AND。 */
  paymentOptions: PaymentOptionDef[];
  condition?: ConditionGroup;
  effects: Effect[];
}
