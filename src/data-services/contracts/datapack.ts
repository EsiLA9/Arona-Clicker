// ============================================================
// data-services/contracts/datapack.ts — Datapack 汇总类型
// ============================================================

import type { Condition, ConditionGroup, Effect, FuncletDef } from '../../engine/types/expression';
import type { CharacterData } from './character-data';
import type { CharacterVariantDef } from './character-variant';
import type { CultivateCurveDef } from './cultivate-curve';
import type { AffectionConfigDef } from './affection-config';
import type { DropTableDef } from './drop-table';
import type { ItemDef } from './item';
import type { EnhancementDef } from './enhancement';
import type { PassivePoolDef } from './passive-pool';
import type { StoryDef } from './story';
import type { StoryDirectoryDef } from './story-directory';
import type { ActiveStoryEntry, PassiveStoryEntry } from './story-entry';
import type {
  ResourceDefinition,
  TagDef,
} from './common';
import type {
  AffectorPackDef,
  TriggerDef,
} from '../../engine/types/trigger';
import type {
  AreaDef,
  InitDef,
  SpotDef,
} from './world';
import type {
  ColorEquipmentDef,
  ColorGroupDef,
  ThemeDesignDef,
} from './color';
import type { ExtraValue } from '../../engine/types/extra';
import type { PicDef } from './pic';
import type { CharaProfileDef } from './chara-profile';
import type { CharacterPersistConfig } from './character-persist';
import type { GachaPoolDef } from './gacha-pool';
import type { ShopDef } from './shop';
import type { FavoriteItemDef, GearConfigDef, GearDef, TraitDef, UniqueWeaponDef } from './character-progression-def';
import type { GameplayMapDef } from './gameplay-map';
import type { AreaMapDef } from './area-map';
import type {
  OperationActionDef,
  OperationCardPoolDef,
  OperationEventContentDef,
  OperationLocationDef,
  OperationStrategyProfileDef,
  StudentOperationProfileDef,
} from './operation';

// --- Datapack 汇总 ---

/** 持久里程碑定义：首次观察到条件成立后，由运行时固化完成事实。 */
export interface MilestoneDef {
  /** 稳定的数据包定义身份。 */
  id: string;
  /** 首次观察时需要成立的现有条件或条件组。 */
  condition: Condition | ConditionGroup;
}

/** Area 首访准入的里程碑监听声明；执行语义由运行时定义。 */
export interface MilestoneListenerDef {
  id: string;
  milestoneId: string;
  areaId: string;
  then: Effect[];
}

/** 玩家可见的成就内容，完成条件由其唯一关联的监听与里程碑提供。 */
export interface AchievementDef {
  id: string;
  listenerId: string;
  title: string;
  clue: string;
  rewardDescription: string;
}

export interface Datapack {
  /** manifest 提供的 Tag 默认命名空间；内置/测试包缺省为 base。 */
  modName?: string;
  name: string;
  version: string;
  inits: InitDef[];
  areas: AreaDef[];
  spots: SpotDef[];
  /** Gameplay B maps with embedded nodes, edges and optional encounters. */
  maps?: GameplayMapDef[];
  /** 独立的区域节点导航图，不承载 Gameplay B 局内状态。 */
  areaMaps?: AreaMapDef[];
  /** Gameplay B Event definitions; locations/actions/profiles are resolved by stable IDs. */
  operationEvents?: OperationEventContentDef[];
  /** Reusable Gameplay B Event locations. */
  operationLocations?: OperationLocationDef[];
  /** Reusable Gameplay B actions; wrappers never duplicate target/effect rules. */
  operationActions?: OperationActionDef[];
  /** Character-specific Gameplay B autonomy profiles. */
  studentOperationProfiles?: StudentOperationProfileDef[];
  /** Reusable Strategy tag biases for Operation Character Hands. */
  operationStrategyProfiles?: OperationStrategyProfileDef[];
  /** Reusable weighted Operation Action sources. */
  operationCardPools?: OperationCardPoolDef[];
  enhancements: EnhancementDef[];
  /** 主线 / 支线 / 羁绊剧情入口。 */
  activeStories: ActiveStoryEntry[];
  /** 随机闲聊入口：当无剧情进行时，按权重随机抽取。 */
  passiveStories: PassiveStoryEntry[];
  /**
   * 被动闲聊池（可选）：树状抽选结构。未声明时全部 entry 进入引擎默认根池。
   */
  passivePools?: PassivePoolDef[];
  stories: StoryDef[];
  /** Explicit Init directory structure and Mod-owned automatic directory presentation. */
  storyDirectories?: StoryDirectoryDef[];
  items: ItemDef[];
  dropTables?: DropTableDef[];
  affectorPacks?: AffectorPackDef[];
  triggerDefs?: TriggerDef[];
  /** 持久里程碑定义。 */
  milestones?: MilestoneDef[];
  /** 按 Area 首访准入的里程碑监听声明。 */
  milestoneListeners?: MilestoneListenerDef[];
  /** 玩家可见成就声明。 */
  achievements?: AchievementDef[];
  funcletDefs: FuncletDef[];
  characters: CharacterData[];
  /**
   * 角色差分（变体）表
   * @label 角色差分
   */
  characterVariants?: CharacterVariantDef[];
  /**
   * 培养曲线表（缺省曲线由引擎默认提供）
   * @label 培养曲线
   */
  cultivateCurves?: CultivateCurveDef[];
  /**
   * 爱用品表
   * @label 爱用品
   */
  favoriteItems?: FavoriteItemDef[];
  /**
   * 专武表
   * @label 专武
   */
  uniqueWeapons?: UniqueWeaponDef[];
  /**
   * 特性表
   * @label 特性
   */
  traits?: TraitDef[];
  /**
   * 装备类型线表（GearId → Def）
   * @label 装备
   */
  gears?: GearDef[];
  /**
   * 装备成长全局配置（经验材料换算与通用升级消耗）
   * @label 装备配置
   * @collapsible
   */
  gearConfig?: GearConfigDef;
  /**
   * 色彩组表（唯一色彩实体：重点色彩组 + 头像渲染方案 + theme-tree 预设）
   * @label 色彩组
   */
  colorGroups?: ColorGroupDef[];
  /**
   * 色彩装备表（收集品：色彩组 + 效用）
   * @label 色彩装备
   */
  colorEquipments?: ColorEquipmentDef[];
  /**
   * 实体配色设计表（Area / 学生差分的可解锁命名主题）
   * @label 配色设计
   */
  themeDesigns?: ThemeDesignDef[];
  /**
   * 卡池表
   * @label 卡池
   */
  gachaPools?: GachaPoolDef[];
  /** Spot 商店表 */
  shops?: ShopDef[];
  /**
   * 图片资产表：`mod:type(pic):id` 三段式索引 → URL / zip 包内图片
   * @label 图片
   */
  pics?: PicDef[];
  /**
   * Chara 头像-人名对声明表：chara 持有自己的 name 表 + avatar 表 + 当前使用 id
   * @label 角色资料
   */
  charaProfiles?: CharaProfileDef[];
  /**
   * Character 系统三层归属声明（缺省见各字段说明）
   * @label 归属配置
   * @collapsible
   */
  characterPersistConfig?: CharacterPersistConfig;
  /**
   * 好感数值配置（缺省 = 引擎内置蔚蓝档案阶梯，见 system/affection-system.ts）
   * @label 好感配置
   * @collapsible
   */
  affectionConfig?: AffectionConfigDef;
  /** @label 资源定义；默认绑定当前世界轮次，标签及排序不参与账户寻址。 */
  resourceDefinitions?: ResourceDefinition[];
  /** 标签表现定义（可选）：为层级 Tag 提供名称、简介等辅助表现，未定义的 Tag 回退路径串。 */
  tags?: TagDef[];
  /**
   * Extra 全局常量表（扁平键 → 节点值）：加载时展开为树并合并进 Registry.extras。
   * 键即 ExtraPath（如 'meta/author'）、/ 分隔、禁空段；与各 Def 的 extra 字段、
   * 运行时 PlayerState.extras 构成三层合并视图（见 docs/13 §5.3）。
   */
  extras?: Record<string, ExtraValue>;
}
