import type { AchievementDef, MilestoneDef, MilestoneListenerDef } from '../contracts/datapack';
import type { CharacterData } from '../contracts/character-data';
import type { CharacterVariantDef } from '../contracts/character-variant';
import type { CultivateCurveDef } from '../contracts/cultivate-curve';
import type { AffectionConfigDef } from '../contracts/affection-config';
import type { CharaProfileDef } from '../contracts/chara-profile';
import type { DropTableDef } from '../contracts/drop-table';
import type { ItemDef } from '../contracts/item';
import type { EnhancementDef } from '../contracts/enhancement';
import type { PassivePoolDef } from '../contracts/passive-pool';
import type { StoryDef } from '../contracts/story';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../contracts/story-entry';
import type { CharacterPersistConfig } from '../contracts/character-persist';
import type { GachaPoolDef } from '../contracts/gacha-pool';
import type { ColorEquipmentDef, ColorGroupDef, ThemeDesignDef } from '../contracts/color';
import type { FavoriteItemDef, GearConfigDef, GearDef, TraitDef, UniqueWeaponDef } from '../contracts/character-progression-def';
import type { ShopDef } from '../contracts/shop';
import type { OperationActionDef, OperationCardPoolDef, OperationEventContentDef, OperationLocationDef, OperationStrategyProfileDef, StudentOperationProfileDef } from '../contracts/operation';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import type { AreaMapDef } from '../contracts/area-map';
import type { AreaDef, InitDef, SpotDef } from '../contracts/world';
import type { PicDef } from '../contracts/pic';
import type { EffectiveResourceDefinition, ResolvedTagDef } from '../contracts/common';
import type { RegisteredStoryDirectory } from './story-directory-validation';
import type { Character } from '../../engine/types/ids';
import type { FuncletDef } from '../../engine/types/expression';
import { extra } from '../../engine/def-factory/extra';

/** Effective definition tables, ownership, and indexes for one Registry installation. */
export function createRegistryTables() {
  return {
    // 主存储
    _inits: new Map<string, InitDef>(),
    _areas: new Map<string, AreaDef>(),
    _spots: new Map<string, SpotDef>(),
    _maps: new Map<string, GameplayMapDef>(),
    _areaMaps: new Map<string, AreaMapDef>(),
    _areaMapSourceModNames: new Map<string, string>(),
    _suspendedSpots: new Map<string, { spot: SpotDef; ownerModName: string }>(),
    _initSourceModNames: new Map<string, string>(),
    _areaSourceModNames: new Map<string, string>(),
    _spotSourceModNames: new Map<string, string>(),
    _spotTagModNames: new Map<string, string>(),
    _tagOwnerModNames: new Map<string, string>(),
    _enhancements: new Map<string, EnhancementDef>(),
    _stories: new Map<string, StoryDef>(),
    _storyDirectories: new Map<string, RegisteredStoryDirectory>(),
    _storyDirectoryContentMods: new Map<string, string>(),
    _storyDirectoryEntryMods: new Map<string, string>(),
    _storyDirectoryCharacterMods: new Map<string, string>(),
    /**
     * 剧情入口注册表：id 为对外故事 id；演出经 entry.storyId 重定向到 _stories。
     * 含主线 / 支线 / 羁绊剧情入口（原 KizunaStoryEntry 已并入）。
     */
    _activeStories: new Map<string, ActiveStoryEntry>(),
    /** 随机闲聊入口注册表：id 为对外故事 id；演出经 entry.storyId 重定向到 _stories。 */
    _passiveStories: new Map<string, PassiveStoryEntry>(),
    _passivePools: new Map<string, PassivePoolDef>(),
    _items: new Map<string, ItemDef>(),
    _dropTables: new Map<string, DropTableDef>(),
    _milestones: new Map<string, MilestoneDef>(),
    _milestoneListeners: new Map<string, MilestoneListenerDef>(),
    _achievements: new Map<string, AchievementDef>(),
    _funcletDefs: new Map<string, FuncletDef>(),
    _characters: new Map<Character, CharacterData>(),
    /** Character 重构表（docs-818/12-character-rework.md §2）。 */
    _characterVariants: new Map<string, CharacterVariantDef>(),
    _characterVariantSourceModNames: new Map<string, string>(),
    _cultivateCurves: new Map<string, CultivateCurveDef>(),
    /** 角色养成声明表（A 段只声明，无消费）。 */
    _favoriteItems: new Map<string, FavoriteItemDef>(),
    _uniqueWeapons: new Map<string, UniqueWeaponDef>(),
    _traits: new Map<string, TraitDef>(),
    /** 装备类型线表（GearId → Def）。 */
    _gears: new Map<string, GearDef>(),
    /** 装备成长全局配置（多包覆盖合并）。 */
    _gearConfig: undefined as GearConfigDef | undefined,
    _gachaPools: new Map<string, GachaPoolDef>(),
    _shops: new Map<string, ShopDef>(),
    _colorGroups: new Map<string, ColorGroupDef>(),
    _colorEquipments: new Map<string, ColorEquipmentDef>(),
    _themeDesigns: new Map<string, ThemeDesignDef>(),
    _operationEvents: new Map<string, OperationEventContentDef>(),
    _operationLocations: new Map<string, OperationLocationDef>(),
    _operationActions: new Map<string, OperationActionDef>(),
    _studentOperationProfiles: new Map<string, StudentOperationProfileDef>(),
    _operationStrategyProfiles: new Map<string, OperationStrategyProfileDef>(),
    _operationCardPools: new Map<string, OperationCardPoolDef>(),
    /** 三层归属声明；缺省值见 characterScopeOf。 */
    _characterPersistConfig: undefined as CharacterPersistConfig | undefined,
    /** 好感数值配置（部分覆盖合并；缺省字段用引擎内置阶梯，见 system/affection-system.ts）。 */
    _affectionConfig: undefined as AffectionConfigDef | undefined,
    /** 资源条显示条目：resourceId → 显示配置（标签、可选策略、排序）。 */
    _resourceDefinitions: new Map<string, EffectiveResourceDefinition>(),
    _resourceDefinitionSourceModNames: new Map<string, string>(),
    /** 标签表现定义：路径串（如 'office' / 'office/defense'）→ 名称、简介。 */
    _tagDefs: new Map<string, ResolvedTagDef>(),
    _tagDefSources: new Map<string, string>(),
    _loadedModNames: new Set<string>(['base']),
    /** 图片资产表：完整索引（`mod:type(pic):id`）→ Def。 */
    _pics: new Map<string, PicDef>(),
    /** 图片类别索引：typeName → 完整索引集合（由 id 中段推导）。 */
    _picsByKind: new Map<string, Set<string>>(),
    /** Chara 资料表：原型 id → 声明。 */
    _charaProfiles: new Map<Character, CharaProfileDef>(),
    /** Extra 全局常量树：多个数据包 extras 常量表深合并结果（见 docs/13 §5.3）。 */
    _extras: extra.dict({}),

    // 关系索引
    _areasByInit: new Map<string, string[]>(),
    _spotsByArea: new Map<string, string[]>(),
    /** 层级标签 → 拥有该标签（或其前缀匹配）的 Spot。key 为路径串（含所有前缀展开）。 */
    _spotsByTag: new Map<string, Set<string>>(),
    currentPackModName: 'base',
    _themeDeclarationSources: new Map<string,{modName:string;version:string}>(),
    _spotMutationRevision: 0,
  };
}

export type RegistryTables = ReturnType<typeof createRegistryTables>;
