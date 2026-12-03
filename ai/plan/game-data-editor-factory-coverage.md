# 工厂单位 · 数据契约逐项覆盖表

依据[游戏数据契约嵌套成员附录](game-data-member-contracts.md)，逐项标注 292 个结构的主要工厂归属。字段、可选项与联合分支沿用原附录，避免维护两份合同。每项可组合多个单位，本表按影响其主要编辑行为的单位归类。根表的组合及特殊规则见[工厂单位调研](game-data-editor-factory-study.md)。

“成员按声明形状归类”标出每个直接成员或对象分支的输入形状，`?` 保留可选性。名称像 `id` 的字段具体是身份还是引用，要回到表的领域规则及源码。对象内部的下一层合同、完整枚举及分支判别值沿用原附录。

## 声明页

各表的组合见主册，每个声明采用自己的文件地址。配置和全包身份用包级地址。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `AffectionConfigDef` | 4 | 列表 `expCurve?`、`defaultLevelCapByStar?`；数值 `expBeyond?`、`maxLevel?` | [源码](../../src/data-services/contracts/affection-config.ts#L5) |
| `AreaMapDef` | 8 | 标识／引用 `id`；文本／键 `name`、`description?`；类型组合 `reveal?`；条件 `openCondition?`；枚举 `collection?`；列表 `nodes`、`edges` | [源码](../../src/data-services/contracts/area-map.ts#L10) |
| `CharaProfileDef` | 5 | 类型组合 `id`；列表 `names`、`avatars`；文本／键 `activeName?`、`activeAvatar?` | [源码](../../src/data-services/contracts/chara-profile.ts#L14) |
| `CharacterData` | 9 | 类型组合 `id`、`school`、`rarity`、`bond?`；文本／键 `name`、`displayName`、`description`；列表 `tags?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-data.ts#L10) |
| `CharacterPersistConfig` | 4 | 类型组合 `roster?`、`gacha?`、`equips?`、`chatRead?` | [源码](../../src/data-services/contracts/character-persist.ts#L3) |
| `GearDef` | 6 | 标识／引用 `id`；文本／键 `name`、`description?`；类型组合 `slot`；列表 `tiers`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L77) |
| `GearConfigDef` | 2 | 列表 `expItems`；类型组合 `levelCost?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L100) |
| `FavoriteItemDef` | 6 | 标识／引用 `id`、`owner`；文本／键 `name`、`description?`；列表 `stages`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L120) |
| `UniqueWeaponDef` | 6 | 标识／引用 `id`、`owner`；文本／键 `name`、`description?`；列表 `stars`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L145) |
| `TraitDef` | 7 | 标识／引用 `id`；文本／键 `name`、`description?`；列表 `effects?`；分支 `learnCondition?`、`abandonCondition?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L160) |
| `CharacterVariantDef` | 16 | 标识／引用 `id`、`curve?`；类型组合 `proto`、`school`、`rarity`、`presentation?`、`progression?`；文本／键 `name`、`displayName`、`description`、`avatar?`；主题／色彩 `colorGroupId?`、`theme?`；开关 `isDefault?`；列表 `affectionLevelCapByStar?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-variant.ts#L12) |
| `CultivateCurveDef` | 6 | 标识／引用 `id`；数值 `maxLevel`、`starMax?`；列表 `expTable?`、`starCost?`；表达式／开放值 `levelBonusPerLevel?` | [源码](../../src/data-services/contracts/cultivate-curve.ts#L8) |
| `MilestoneDef` | 2 | 文本／键 `id`；分支 `condition` | [源码](../../src/data-services/contracts/datapack.ts#L56) |
| `MilestoneListenerDef` | 4 | 文本／键 `id`、`milestoneId`、`areaId`；列表 `then` | [源码](../../src/data-services/contracts/datapack.ts#L64) |
| `AchievementDef` | 5 | 文本／键 `id`、`listenerId`、`title`、`clue`、`rewardDescription` | [源码](../../src/data-services/contracts/datapack.ts#L72) |
| `DropTableDef` | 6 | 文本／键 `id`；列表 `entries`、`guaranteed?`；数值 `maxRolls`；条件 `condition?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/drop-table.ts#L13) |
| `EnhancementDef` | 16 | 标识／引用 `id`；文本／键 `name`、`description`；列表 `effects`、`price?`、`tags?`、`addsFunctionalities?`、`affectorPackIds?`、`revealTriggers?`；开关 `autoApply`、`irreversible?`；数值 `maxStacks?`；类型组合 `attachment?`、`presentation?`；主题／色彩 `theme?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/enhancement.ts#L17) |
| `GachaPoolDef` | 12 | 标识／引用 `id`；文本／键 `name`、`description?`、`currency`；类型组合 `mode`、`pity?`、`dupRewards?`；数值 `costPerPull`；列表 `rates`、`featured?`、`members`；分支 `closeWhen?` | [源码](../../src/data-services/contracts/gacha-pool.ts#L24) |
| `GameplayMapDef` | 19 | 文本／键 `id`、`name`、`startNodeId`；记录 `entryInfo?`；数值 `resumeVersion`、`initialPlayerCost`；标识／引用 `executionContractId?`；列表 `exitNodeIds`、`partyCharacterIds`、`initialPartyHp`、`partyAgility?`、`actions?`、`candidatePools?`、`statuses?`、`initialActorResources?`、`initialTeamResources?`、`nodes`、`edges`；类型组合 `mapRunFacts?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L6) |
| `ItemDef` | 14 | 标识／引用 `id`；文本／键 `name`、`description`、`icon?`；数值 `maxStack`；枚举 `rarity`、`type`；列表 `revealTriggers?`、`useEffects?`、`pickupEffects?`、`affectorPackIds?`；条件 `useCondition?`；类型组合 `sellPrice?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/item.ts#L8) |
| `OperationActionDef` | 12 | 文本／键 `id`、`title`、`description?`；列表 `allowedParticipantKinds`、`requiredCapabilityIds`、`reasonIds`、`tagIds`、`strategyTagIds?`、`effects`；类型组合 `cardCondition?`、`cost?`、`target` | [源码](../../src/data-services/contracts/operation.ts#L136) |
| `OperationLocationDef` | 21 | 文本／键 `id`、`interactionSceneId?`、`activityId?`；枚举 `stage`；列表 `cardPoolIds?`、`enabledActionIds`、`combinationRules`、`scenes?`、`sceneActions?`、`purchaseOffers?`、`objectives?`、`partialOutcomes?`、`failureConditions?`、`routeEdges`；类型组合 `actionMode?`、`sceneActionChoice?`；数值 `sceneActionBatches?`、`costGain?`、`maxCarryCost?`、`maxBeats?`、`maxVisits?` | [源码](../../src/data-services/contracts/operation.ts#L238) |
| `StudentOperationProfileDef` | 9 | 文本／键 `id`、`characterId`、`strategyProfileId?`、`randomSkillRuleId?`；列表 `candidateActionIds`、`actionPriorityIds`、`capabilityIds`、`reasonIds`、`cardPoolIds?` | [源码](../../src/data-services/contracts/operation.ts#L279) |
| `OperationStrategyProfileDef` | 2 | 文本／键 `id`；列表 `biases` | [源码](../../src/data-services/contracts/operation.ts#L307) |
| `OperationCardPoolDef` | 3 | 文本／键 `id`；类型组合 `selector?`；列表 `entries` | [源码](../../src/data-services/contracts/operation.ts#L313) |
| `OperationEventContentDef` | 26 | 文本／键 `id`、`title?`、`description?`、`initId`、`initialLocationId`；数值 `resumeVersion`、`maxLocationVisits`、`characterHandSize?`、`randomSeed?`；列表 `locationIds`、`tracks`、`factIds`、`knownFactIds`、`itemIds`、`cardPoolIds?`、`heldItemIds`、`objectives?`、`partialOutcomes?`、`hardFailureConditions?`、`actors`、`teams?`、`participants`、`studentSkillRules?`；类型组合 `rewards?`、`playerRouteState`、`playerSceneDeck?` | [源码](../../src/data-services/contracts/operation.ts#L328) |
| `PassivePoolDef` | 7 | 文本／键 `id`、`name?`、`owner?`；列表 `tags?`、`children`；条件 `condition?`；数值 `cooldownFrames?` | [源码](../../src/data-services/contracts/passive-pool.ts#L5) |
| `PicDef` | 9 | 标识／引用 `id`；文本／键 `src`、`label?`、`alt?`；枚举 `role?`、`defaultFit?`；记录 `focalPoint?`；开关 `tintable?`、`preload?` | [源码](../../src/data-services/contracts/pic.ts#L4) |
| `ShopDef` | 8 | 标识／引用 `id`；文本／键 `name`、`description?`；条件 `condition?`；主题／色彩 `theme?`；列表 `sections?`、`entries`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/shop.ts#L10) |
| `StoryDirectoryDef` | 13 | 文本／键 `id`、`themeDesignId?`、`characterId?`、`parentId?`、`title?`、`description?`；标识／引用 `initId`、`coverPicId?`；类型组合 `hierarchyString?`；枚举 `primary?`；开关 `public?`、`acceptExternalEntries?`；数值 `order?` | [源码](../../src/data-services/contracts/story-directory.ts#L15) |
| `StoryEntryBase` | 22 | 标识／引用 `id`、`storyId`；列表 `availableInits`、`tags?`、`directoryPlacements?`、`revealTriggers?`、`conditionalRewards?`、`branchGuards?`、`reactions?`、`followUps?`；条件 `triggerCondition`；类型组合 `catalog?`；文本／键 `publicDescription?`、`owner?`、`openingTitle?`；主题／色彩 `cardGradient?`；记录 `completionReward?`、`kizuna?`；开关 `replayable?`、`travelToStartContext?`；枚举 `completionStrategy?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/story-entry.ts#L28) |
| `ActiveStoryEntry` | 5 | 类型组合 `activation`；禁止 `block?`、`interruptible?`、`leaveArea?`、`blocksInteraction?`；继承 `extends StoryEntryBase` | [源码](../../src/data-services/contracts/story-entry.ts#L47) |
| `RandomStoryEntry` | 1 | 类型组合 `activation`；继承 `extends StoryEntryBase, PassiveStoryBehavior` | [源码](../../src/data-services/contracts/story-entry.ts#L74) |
| `AffectionStoryEntry` | 2 | 文本／键 `owner`；类型组合 `activation`；继承 `extends StoryEntryBase, PassiveStoryBehavior` | [源码](../../src/data-services/contracts/story-entry.ts#L75) |
| `PassiveStoryEntry` | 2 | 分支（2 支） | [源码](../../src/data-services/contracts/story-entry.ts#L76) |
| `StoryNodeDocument` | 11 | 标识／引用 `id`、`initId?`；文本／键 `name`、`publicDescription?`、`directoryId?`；主题／色彩 `cardGradient?`；类型组合 `hierarchyString?`、`startContext`；列表 `nodes`；键值 `stages`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/story-node.ts#L32) |
| `StoryDef` | 别名／继承 | 继承 `extends StoryNodeDocument` | [源码](../../src/data-services/contracts/story.ts#L33) |
| `InitDef` | 15 | 标识／引用 `id`、`startStoryId?`；文本／键 `name`、`description`、`worldTilt?`、`worldTiltAlias?`；列表 `enterEffects?`、`defaultAreas`、`triggers?`、`revealTriggers?`、`purchaseCost?`、`tags?`；主题／色彩 `theme?`；类型组合 `presentation?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/world.ts#L26) |
| `AreaDef` | 16 | 文本／键 `navigationMapId?`、`name`、`description`；标识／引用 `id`、`initId`；列表 `defaultSpots`、`enterEffects?`、`adjacentAreaIds?`、`onVisitReveal?`、`tags?`；开关 `quickPassage?`；类型组合 `reveal?`、`presentation?`；条件 `enterCondition?`；主题／色彩 `theme?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/world.ts#L61) |
| `SpotDef` | 18 | 标识／引用 `id`、`areaId`；类型组合 `metadata?`、`presentation?`；文本／键 `name`、`description`、`conditionText?`；列表 `purchaseOptions`、`levelUpgrades?`、`tags`、`revealTriggers?`、`functionalities?`、`gachaPools?`；数值 `maxLevel?`；开关 `global?`；主题／色彩 `theme?`、`colorGroupId?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/world.ts#L92) |
| `PackManifest` | 8 | 定值 `formatVersion?`；文本／键 `modName`、`name`、`version`、`author?`、`icon?`；列表 `dependencies`；主题／色彩 `color?` | [源码](../../src/data-services/datapack/manifest.ts#L5) |
| `AffectorPackDef` | 4 | 文本／键 `id`；列表 `entries`、`capabilities?`；表达式／开放值 `extra?` | [源码](../../src/engine/contracts/affector.ts#L54) |
| `FuncletDef` | 5 | 标识／引用 `id`；文本／键 `description`；列表 `params`；表达式／开放值 `calc`、`extra?` | [源码](../../src/engine/types/expression.ts#L210) |
| `TriggerDef` | 6 | 文本／键 `id?`；效果／事件 `on`；分支 `condition?`；列表 `effects`；开关 `once?`；表达式／开放值 `extra?` | [源码](../../src/engine/types/trigger.ts#L31) |
| `ResourceDisplayDef` | 5 | 文本／键 `resourceId`、`label`、`detailLabel?`；枚举 `showWhen?`；数值 `order?` | [源码](../../src/data-services/contracts/common.ts#L32) |
| `TagDef` | 4 | 文本／键 `id`、`parent?`、`name`、`description?` | [源码](../../src/data-services/contracts/common.ts#L45) |

## 枚举与判别值

保留原始枚举及缺省。允许项、条件目标和效果操作由所属场景限制，选择本身无写入副作用。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `CharacterPersistScope` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/character-persist.ts#L1) |
| `GearSlotKind` | 3 | 枚举（3 支） | [源码](../../src/data-services/contracts/character-progression-def.ts#L44) |
| `GachaMode` | 别名／继承 | `BaClassic` | [源码](../../src/data-services/contracts/gacha-pool.ts#L5) |
| `GameplayMapExecutionContractId` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/gameplay-map.ts#L90) |
| `GameplayMapStatusCategory` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L24) |
| `OperationActorKind` | 3 | 枚举（3 支） | [源码](../../src/data-services/contracts/operation.ts#L6) |
| `OperationPredicateOperator` | 6 | 枚举（6 支） | [源码](../../src/data-services/contracts/operation.ts#L22) |
| `OperationActionTargetRelation` | 4 | 枚举（4 支） | [源码](../../src/data-services/contracts/operation.ts#L102) |
| `OperationActionTargetSelectionMode` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/operation.ts#L104) |
| `OperationCombinationTargetMatch` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/operation.ts#L154) |
| `OperationSceneActionMode` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/operation.ts#L177) |
| `StoryStageAdvance` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/story-node.ts#L18) |
| `StoryOverlayTextTemplate` | 别名／继承 | 类型组合 `Exclude<ChatTextKind, 'kizuna'>` | [源码](../../src/data-services/contracts/story-node-actions.ts#L144) |
| `ChatTextKind` | 5 | 枚举（5 支） | [源码](../../src/engine/contracts/chat-presentation.ts#L4) |
| `StoryNodeTemplate` | 5 | 枚举（5 支） | [源码](../../src/engine/contracts/chat-presentation.ts#L30) |
| `Comparator` | 6 | 枚举（6 支） | [源码](../../src/engine/types/expression.ts#L18) |
| `ConditionTarget` | 18 | 枚举（18 支） | [源码](../../src/engine/types/expression.ts#L19) |
| `ValueSource` | 7 | 枚举（7 支） | [源码](../../src/engine/contracts/expression.ts#L1) |
| `EffectOp` | 29 | 枚举（29 支） | [源码](../../src/engine/types/expression.ts#L70) |
| `RevealTarget` | 5 | 枚举（5 支） | [源码](../../src/engine/contracts/reveal.ts#L12) |
| `WorldInformationTarget` | 4 | 枚举（4 支） | [源码](../../src/engine/contracts/world-information.ts#L2) |
| `EntityPresentationEntityType` | 5 | 枚举（5 支） | [源码](../../src/data-services/contracts/entity-presentation.ts#L44) |

## 类型化引用与标签

区分全局实体、宿主局部标识、标签路径与词法上下文。任何失索引值仍保留原文。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `AffectorPackRef` | 2 | 分支（2 支） | [源码](../../src/engine/contracts/affector.ts#L63) |
| `ServiceCapabilityId` | 2 | 分支（2 支） | [源码](../../src/engine/contracts/affector.ts#L7) |
| `WorldInformationTargetRef` | 3 | 定值 `entityKind`；文本／键 `entityId`；类型组合 `target`；定值 `entityKind`；文本／键 `mapId`、`nodeId`；类型组合 `target` | [源码](../../src/engine/contracts/world-information.ts#L3) |
| `TagPath` | 别名／继承 | 列表 | [源码](../../src/engine/core/tag.ts#L10) |
| `TagRef` | 别名／继承 | 类型组合 | [源码](../../src/engine/core/tag.ts#L15) |
| `EntityPresentationKey` | 别名／继承 | 类型组合 | [源码](../../src/data-services/contracts/entity-presentation.ts#L45) |
| `GameplayMapEffectUnit` | 2 | 枚举（2 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L22) |
| `GameplayMapEffectLoopUnit` | 2 | 分支（2 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L25) |
| `GameplayMapEffectValueUnit` | 2 | 分支（2 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L26) |
| `GameplayMapEffectAccount` | 3 | 枚举（3 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L28) |
| `GameplayMapEffectBalanceAccount` | 3 | 分支（3 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L29) |
| `GameplayMapEffectWriteAccount` | 3 | 分支（3 支） | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L31) |

## 内嵌记录与有序列表

按字段语义配标量、局部引用、顺序、键或默认角色。显式 ID 用于持久化，缺 ID 的编辑行仅在会话内有稳定身份。嵌套主题值保持原样。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `CharaNameEntry` | 2 | 文本／键 `id`、`text` | [源码](../../src/data-services/contracts/chara-profile.ts#L4) |
| `CharaAvatarEntry` | 2 | 文本／键 `id`；标识／引用 `pic` | [源码](../../src/data-services/contracts/chara-profile.ts#L9) |
| `SkillDef` | 7 | 标识／引用 `id`；文本／键 `name`、`description?`；数值 `maxLevel`；列表 `levelCosts?`、`levelEffects?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L27) |
| `GearTierDef` | 8 | 数值 `tier`、`levelCap`、`baseLevel?`、`expPerLevel`；列表 `upgradeCost?`、`baseEffects?`、`perLevelEffects?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L58) |
| `GearSlotDef` | 2 | 类型组合 `slot`；标识／引用 `gear` | [源码](../../src/data-services/contracts/character-progression-def.ts#L92) |
| `FavoriteStageDef` | 4 | 数值 `tier`；分支 `unlock?`；类型组合 `cost?`；列表 `effects` | [源码](../../src/data-services/contracts/character-progression-def.ts#L108) |
| `UniqueWeaponStarDef` | 3 | 数值 `star`；类型组合 `cost?`；列表 `effects` | [源码](../../src/data-services/contracts/character-progression-def.ts#L135) |
| `VariantProgressionDef` | 5 | 列表 `skills?`、`gearSlots?`、`initialTraits?`；标识／引用 `favoriteItem?`、`uniqueWeapon?` | [源码](../../src/data-services/contracts/character-progression-def.ts#L177) |
| `CharacterBondMilestoneDef` | 2 | 数值 `totalAffection`；列表 `effects` | [源码](../../src/data-services/contracts/character-progression-def.ts#L191) |
| `CharacterBondDef` | 1 | 列表 `milestones` | [源码](../../src/data-services/contracts/character-progression-def.ts#L199) |
| `DefMetadata` | 2 | 数值 `createdAt`、`updatedAt` | [源码](../../src/data-services/contracts/common.ts#L10) |
| `DropTableEntry` | 5 | 标识／引用 `itemId`；数值 `min`、`max`、`weight`；条件 `condition?` | [源码](../../src/data-services/contracts/drop-table.ts#L5) |
| `DupRewards` | 2 | 数值 `shards`；键值 `bonusResources?` | [源码](../../src/data-services/contracts/gacha-pool.ts#L9) |
| `GachaPityDef` | 2 | 数值 `guaranteedAt`；开关 `keepOnHit?` | [源码](../../src/data-services/contracts/gacha-pool.ts#L14) |
| `GachaRateEntry` | 2 | 类型组合 `rarity`；数值 `weight` | [源码](../../src/data-services/contracts/gacha-pool.ts#L19) |
| `GameplayMapRunFactsDef` | 2 | 列表 `counters?`、`flags?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L62) |
| `GameplayMapRunCounterDef` | 4 | 文本／键 `id`；数值 `initial`、`min`、`max` | [源码](../../src/data-services/contracts/gameplay-map.ts#L70) |
| `GameplayMapRunFlagDef` | 2 | 文本／键 `id`；开关 `initial` | [源码](../../src/data-services/contracts/gameplay-map.ts#L82) |
| `GameplayMapPartyAgilityDef` | 2 | 类型组合 `characterId`；数值 `agility` | [源码](../../src/data-services/contracts/gameplay-map.ts#L93) |
| `GameplayMapActionAgilityDef` | 2 | 数值 `base`、`max` | [源码](../../src/data-services/contracts/gameplay-map.ts#L204) |
| `GameplayEncounterInitialEnemyResourceDef` | 2 | 文本／键 `resourceId`；数值 `value` | [源码](../../src/data-services/contracts/gameplay-map.ts#L278) |
| `GameplayMapInitialPartyHpDef` | 3 | 类型组合 `characterId`；数值 `initialHp`、`maxHp` | [源码](../../src/data-services/contracts/gameplay-map.ts#L286) |
| `GameplayMapInitialActorResourceDef` | 3 | 类型组合 `characterId`；文本／键 `resourceId`；数值 `value` | [源码](../../src/data-services/contracts/gameplay-map.ts#L296) |
| `GameplayMapInitialTeamResourceDef` | 2 | 文本／键 `resourceId`；数值 `value` | [源码](../../src/data-services/contracts/gameplay-map.ts#L306) |
| `GameplayMapPartySetupDef` | 5 | 列表 `initialPartyHp`、`partyAgility`、`initialActorResources?`、`initialTeamResources?`；数值 `initialPlayerCost` | [源码](../../src/data-services/contracts/gameplay-map.ts#L320) |
| `GameplayMapStatusDef` | 4 | `burn／regen` 文本／键 `id`、`name`、`description?`；枚举 `lifetime?`、`category?`；记录 `onExpire?`、`onDamageTaken?`；定值 `kind`；数值 `hpPerStack`、`maxStacks`；`damageReduction` 文本／键 `id`、`name`、`description?`；枚举 `lifetime?`；记录 `onExpire?`、`onDamageTaken?`；定值 `category`、`kind`；数值 `damageReductionPerStack`、`maxStacks`；`damageProtection` 文本／键 `id`、`name`、`description?`；枚举 `lifetime?`；记录 `onExpire?`、`onDamageTaken?`；定值 `category`、`kind`；数值 `maxStacks` | [源码](../../src/data-services/contracts/gameplay-map.ts#L101) |
| `GameplayEncounterDef` | 10 | 文本／键 `title`、`description?`；类型组合 `completion?`、`locals?`；数值 `rounds?`；列表 `enemies?`、`initialEnemyTeamResources?`、`abilityActionIds?`、`itemActions?`、`participants?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L465) |
| `GameplayEncounterParticipantDef` | 3 | 类型组合 `characterId`；列表 `actions`、`candidatePoolIds?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L498) |
| `GameplayEncounterActionCandidateDef` | 2 | 文本／键 `actionId`；数值 `tendencyWeight` | [源码](../../src/data-services/contracts/gameplay-map.ts#L511) |
| `GameplayEncounterCompletionDef` | 2 | `manual` 定值 `kind`；文本／键 `label`；`condition` 定值 `kind`；文本／键 `label`；类型组合 `condition` | [源码](../../src/data-services/contracts/gameplay-map.ts#L519) |
| `GameplayEncounterEnemyDef` | 7 | 文本／键 `id`；数值 `initialHp`、`maxHp`、`agility?`；列表 `actions?`、`candidatePoolIds?`、`initialResources?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L534) |
| `GameplayEncounterItemActionDef` | 2 | 文本／键 `itemId`、`actionId` | [源码](../../src/data-services/contracts/gameplay-map.ts#L552) |
| `GameplayMapEffectPrepareDef` | 2 | 定值 `op`；数值 `amount` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L94) |
| `GameplayMapEncounterLocalsDef` | 2 | 列表 `counters?`、`flags?` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L332) |
| `GameplayMapEncounterCounterDef` | 4 | 文本／键 `id`；数值 `initial`、`min`、`max` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L339) |
| `GameplayMapEncounterFlagDef` | 2 | 文本／键 `id`；开关 `initial` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L350) |
| `OperationObjectiveDef` | 4 | 文本／键 `id`、`description`；枚举 `kind`；条件 `predicate` | [源码](../../src/data-services/contracts/operation.ts#L30) |
| `OperationOutcomeConditionDef` | 3 | 文本／键 `id`、`description`；条件 `predicate` | [源码](../../src/data-services/contracts/operation.ts#L38) |
| `OperationTrackDef` | 1 | 文本／键 `id`；继承 `extends OperationBoundedValueDef` | [源码](../../src/data-services/contracts/operation.ts#L50) |
| `OperationActorDef` | 11 | 文本／键 `id`、`type`、`displayName?`、`avatarRef?`、`description?`、`positionId?`、`weaponId?`、`teamId?`；类型组合 `hp`；键值 `resources?`；列表 `targetPriorityActorIds?` | [源码](../../src/data-services/contracts/operation.ts#L54) |
| `OperationTeamDef` | 2 | 文本／键 `id`；键值 `resources?` | [源码](../../src/data-services/contracts/operation.ts#L71) |
| `OperationPlayerRouteStateDef` | 1 | 数值 `playerCost` | [源码](../../src/data-services/contracts/operation.ts#L76) |
| `OperationPlayerSceneCardDef` | 9 | 文本／键 `id`、`actionId`、`title?`、`description?`；数值 `playerCost`、`copies`；定值 `timing`；枚举 `selectionPolicy?`、`performerPolicy?` | [源码](../../src/data-services/contracts/operation.ts#L80) |
| `OperationPlayerSceneDeckDef` | 4 | 列表 `cards`；数值 `initialDraw`、`locationEntryDraw`、`maxHandSize` | [源码](../../src/data-services/contracts/operation.ts#L95) |
| `OperationCombinationRuleDef` | 5 | 文本／键 `id`；数值 `priority`；列表 `inputTagIds`、`effects`；类型组合 `targetMatch` | [源码](../../src/data-services/contracts/operation.ts#L157) |
| `OperationSceneActionDef` | 8 | 文本／键 `id`、`actionId`、`title?`、`description?`；类型组合 `scope`；数值 `playerCost`；枚举 `performerPolicy?`、`selectionPolicy?` | [源码](../../src/data-services/contracts/operation.ts#L180) |
| `OperationSceneActionChoiceDef` | 2 | 列表 `candidateSceneActionIds`；数值 `chooseExactly` | [源码](../../src/data-services/contracts/operation.ts#L194) |
| `OperationSceneDef` | 11 | 文本／键 `id`、`title`、`description?`；列表 `enabledActionIds?`、`sceneActions?`、`purchaseOffers?`；开关 `autoCharacterActions?`；类型组合 `actionMode?`、`sceneActionChoice?`；数值 `sceneActionBatches?`；条件 `completion?` | [源码](../../src/data-services/contracts/operation.ts#L215) |
| `OperationParticipantSpec` | 2 | `student` 文本／键 `actorId`、`profileId?`；定值 `kind`；`opponent ／ environment` 文本／键 `actorId`、`factionId?`；枚举 `kind`；列表 `candidateActionIds` | [源码](../../src/data-services/contracts/operation.ts#L269) |
| `OperationCardConditionDef` | 6 | 列表 `sceneIds?`、`activityIds?`、`positionIds?`、`weaponIds?`、`requiredFactIds?`、`forbiddenFactIds?` | [源码](../../src/data-services/contracts/operation.ts#L297) |
| `OperationStudentSkillRuleDef` | 4 | 文本／键 `id`；列表 `triggerActionIds`、`effects`；数值 `chanceBps` | [源码](../../src/data-services/contracts/operation.ts#L320) |
| `PassivePoolChild` | 3 | 文本／键 `id`；数值 `weight?`、`cooldownFrames?` | [源码](../../src/data-services/contracts/passive-pool.ts#L4) |
| `ShopSectionDef` | 4 | 文本／键 `id`、`name`、`description?`；条件 `condition?` | [源码](../../src/data-services/contracts/shop.ts#L28) |
| `ShopEntryDef` | 13 | 文本／键 `id`、`name`、`description?`、`sectionId?`；类型组合 `offer`、`price`、`stock?`、`purchase?`；条件 `condition?`；列表 `revealTriggers?`、`onPurchase?`；枚举 `visibility?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/shop.ts#L35) |
| `ShopPurchasePolicy` | 4 | 数值 `min?`、`maxPerCheckout?`；枚举 `quantity?`；类型组合 `scope?` | [源码](../../src/data-services/contracts/shop.ts#L71) |
| `ShopPurchaseScope` | 2 | 枚举 `lifetime`、`owner` | [源码](../../src/data-services/contracts/shop.ts#L78) |
| `StoryEntryCatalog` | 4 | 文本／键 `category`、`part`、`chapter?`；数值 `order?` | [源码](../../src/data-services/contracts/story-entry.ts#L51) |
| `StoryEntryDirectoryPlacement` | 4 | 标识／引用 `initId`；类型组合 `hierarchyString?`；文本／键 `directoryId?`；数值 `order?` | [源码](../../src/data-services/contracts/story-directory.ts#L45) |
| `PassiveStoryBehavior` | 4 | 条件 `block?`；开关 `interruptible?`、`leaveArea?`、`blocksInteraction?` | [源码](../../src/data-services/contracts/story-entry.ts#L69) |
| `StoryCardGradient` | 2 | 文本／键 `start`、`end` | [源码](../../src/data-services/contracts/story-card-gradient.ts#L2) |
| `StoryStageDeclaration` | 1 | 类型组合 `advance` | [源码](../../src/data-services/contracts/story-node.ts#L21) |
| `StoryNodeBase` | 2 | 标识／引用 `id`；文本／键 `requiresFlag?` | [源码](../../src/data-services/contracts/story-node.ts#L71) |
| `StoryPresentation` | 4 | 枚举 `side?`、`align?`、`avatarMode?`；文本／键 `avatar?` | [源码](../../src/data-services/contracts/story-node.ts#L171) |
| `StoryPacing` | 2 | 数值 `typing?`、`thinking?` | [源码](../../src/data-services/contracts/story-node.ts#L179) |
| `StoryClickPress` | 2 | 数值 `base`、`rand?` | [源码](../../src/data-services/contracts/story-node.ts#L208) |
| `StoryChoiceOption` | 5 | 文本／键 `id`、`text`、`requiresFlag?`；条件 `showWhen?`；列表 `marks?` | [源码](../../src/data-services/contracts/story-node.ts#L220) |
| `StoryTransfer` | 2 | 枚举 `mode`；标识／引用 `storyId` | [源码](../../src/data-services/contracts/story-node-actions.ts#L227) |
| `EngineTalklet` | 7 | 类型组合 `[key]`；文本／键 `text`、`speaker?`、`characterId?`、`displayName?`、`avatar?`、`image?` | [源码](../../src/engine/contracts/talklet.ts#L2) |
| `EntityPresentationValue` | 3 | 文本／键 `name`、`description`；主题／色彩 `theme?` | [源码](../../src/data-services/contracts/entity-presentation.ts#L5) |
| `EntityPresentationOverride` | 3 | 文本／键 `name?`、`description?`；主题／色彩 `theme?` | [源码](../../src/data-services/contracts/entity-presentation.ts#L15) |
| `EntityPresentationOption` | 4 | 文本／键 `id`、`label`；类型组合 `override`；分支 `availableWhen?` | [源码](../../src/data-services/contracts/entity-presentation.ts#L25) |
| `EntityPresentationDef` | 2 | 类型组合 `default`；列表 `additions?` | [源码](../../src/data-services/contracts/entity-presentation.ts#L37) |

## 图与结构命令

图节点和边具各自身份与合法性，按宿主维护局部图。Area 拓扑的双向命令由领域显式声明写入范围。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `AreaMapNodeDef` | 8 | 标识／引用 `id`；文本／键 `name?`、`description?`；记录 `position`、`appearance?`；类型组合 `reveal?`、`action?`；条件 `actionCondition?` | [源码](../../src/data-services/contracts/area-map.ts#L23) |
| `AreaMapEdgeDef` | 2 | 标识／引用 `fromNodeId`、`toNodeId` | [源码](../../src/data-services/contracts/area-map.ts#L48) |
| `GameplayMapNodeDef` | 6 | 文本／键 `id`、`title`、`description?`；类型组合 `partySetup?`、`encounter?`；列表 `activities?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L334) |
| `GameplayMapEdgeDef` | 3 | 文本／键 `fromNodeId`、`toNodeId`；类型组合 `condition?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L428) |
| `OperationRouteEdgeDef` | 7 | 文本／键 `id`、`targetLocationId`、`label`、`description`、`requiredHeldItemId?`；列表 `anyOfHeldItemIds?`；开关 `consumeRequiredHeldItem?` | [源码](../../src/data-services/contracts/operation.ts#L166) |
| `AreaConnectionDef` | 3 | 标识／引用 `fromAreaId`、`toAreaId`；枚举 `direction?` | [源码](../../src/engine/contracts/affector.ts#L33) |
| `AreaTransitNetworkDef` | 2 | 文本／键 `name`；列表 `areaIds` | [源码](../../src/engine/contracts/affector.ts#L39) |

## 条件和可见性

复用选择、折叠、排序和诊断交互。叶字段、支持的嵌套、阶段和默认规则各由 DSL 或宿主决定。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `Condition` | 4 | 类型组合 `target`、`comparator`；文本／键 `key`；数值 `value` | [源码](../../src/engine/types/expression.ts#L59) |
| `ConditionGroup` | 别名／继承 | 枚举 `type`；列表 `conditions` | [源码](../../src/engine/types/expression.ts#L66) |
| `OperationPredicateLeafDef` | 2 | `track` 定值 `kind`；文本／键 `trackId`；条件 `operator`；数值 `value`；`knownFact` 定值 `kind`；文本／键 `factId`；开关 `present` | [源码](../../src/data-services/contracts/operation.ts#L23) |
| `OperationPredicateDef` | 2 | `all ／ any` 枚举 `kind`；列表 `terms`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/operation.ts#L26) |
| `GameplayMapCandidatePoolGateDef` | 2 | `counter` 定值 `kind`；文本／键 `counterId`；枚举 `comparison`；数值 `value`；`flag` 定值 `kind`；文本／键 `flagId`；开关 `value` | [源码](../../src/data-services/contracts/gameplay-map.ts#L222) |
| `GameplayMapEdgeConditionDef` | 3 | `teamResourceAtLeast` 定值 `kind`；文本／键 `resourceId`；数值 `amount`；`counter` 定值 `kind`；文本／键 `counterId`；枚举 `comparison`；数值 `value`；`flag` 定值 `kind`；文本／键 `flagId`；开关 `value` | [源码](../../src/data-services/contracts/gameplay-map.ts#L441) |
| `GameplayMapEffectConditionDef` | 10 | `all ／ any` 枚举 `kind`；列表 `conditions`；`not` 定值 `kind`；类型组合 `condition`；`hpAtLeast ／ hpAtMost` 枚举 `kind`；类型组合 `target`；数值 `value`；`hpRatioAtLeast ／ hpRatioAtMost` 枚举 `kind`；类型组合 `target`；数值 `numerator`、`denominator`；`preparedTagCount` 定值 `kind`、`side`；标识／引用 `tag`；枚举 `comparison`；数值 `value`；`counter／mapRunCounter` 定值 `kind`；文本／键 `counterId`；枚举 `comparison`；数值 `value`；`flag／mapRunFlag` 定值 `kind`；文本／键 `flagId`；开关 `value`；`resourceAtLeast` 定值 `kind`；类型组合 `account`；文本／键 `resourceId`；数值 `value` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L232) |
| `GameplayMapEffectLoopConditionDef` | 5 | `hpAtLeast ／ hpAtMost` 枚举 `kind`；类型组合 `target`；数值 `value`；`hpRatioAtLeast ／ hpRatioAtMost` 枚举 `kind`；类型组合 `target`；数值 `numerator`、`denominator`；`all ／ any` 枚举 `kind`；列表 `conditions`；`not` 定值 `kind`；类型组合 `condition`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L315) |
| `WorldInformationRule` | 2 | 定值 `mode`；分支 `condition`；定值 `mode` | [源码](../../src/data-services/contracts/world-reveal.ts#L6) |
| `WorldInformationDef` | 别名／继承 | 类型组合 `Partial<Record<WorldInformationTarget, WorldInformationRule>>` | [源码](../../src/data-services/contracts/world-reveal.ts#L9) |
| `RevealTrigger` | 2 | 类型组合 `reveal`；分支 `condition?` | [源码](../../src/engine/contracts/reveal.ts#L14) |

## 数值、表达式与开放数据

可复用输入、树结构和字典。数字范围、词法作用域、表达式节点和对象值保持原引擎规则。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `Value` | 3 | 定值 `type`；类型组合 `source`；键值 `params` | [源码](../../src/engine/contracts/expression.ts#L10) |
| `ValueExpression` | 5 | `const` 定值 `type`；数值 `value`；`value` 定值 `type`；类型组合 `value`；`add ／ sub ／ mul ／ div ／ min ／ max ／ pow` 枚举 `type`；表达式／开放值 `left`、`right`；`floor ／ ceil ／ round` 枚举 `type`；表达式／开放值 `expr`；`clamp` 定值 `type`；表达式／开放值 `expr`、`min`、`max` | [源码](../../src/engine/contracts/expression.ts#L16) |
| `StoryNumericValue` | 2 | 分支（2 支） | [源码](../../src/data-services/contracts/story-node-actions.ts#L30) |
| `OperationBoundedValueDef` | 3 | 数值 `initial`、`min`、`max` | [源码](../../src/data-services/contracts/operation.ts#L44) |
| `GameplayMapEffectValueDef` | 9 | `literal` 定值 `kind`；数值 `value`；`hp ／ hpCap ／ missingHp` 枚举 `kind`；类型组合 `unit`；`counter／mapRunCounter` 定值 `kind`；文本／键 `counterId`；`resourceBalance` 定值 `kind`；类型组合 `account`；文本／键 `resourceId`；`round ／ targetCount` 枚举 `kind`；`add ／ sub ／ mul ／ divFloor ／ min ／ max` 枚举 `kind`；类型组合 `left`、`right`；`clamp` 定值 `kind`；类型组合 `value`、`min`、`max`；`abs` 定值 `kind`；类型组合 `value` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L34) |
| `GameplayMapEffectLoopValueDef` | 5 | `hp ／ hpCap ／ missingHp` 枚举 `kind`；分支 `unit`；`add ／ sub ／ mul ／ divFloor ／ min ／ max` 枚举 `kind`；类型组合 `left`、`right`；`clamp` 定值 `kind`；类型组合 `value`、`min`、`max`；`abs` 定值 `kind`；类型组合 `value`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L307) |
| `ExtraValue` | 6 | 定值 `t`；数值 `v`；定值 `t`；文本／键 `v`；定值 `t`；开关 `v`；定值 `t`；列表 `v`；定值 `t`；键值 `v` | [源码](../../src/engine/contracts/extra.ts#L5) |
| `ExtraCompound` | 别名／继承 | 定值 `t`；键值 `v` | [源码](../../src/engine/contracts/extra.ts#L13) |
| `StoryFlagValue` | 6 | 表达式／开放值 `[key]`；另有 5 个引用或字面分支 | [源码](../../src/engine/contracts/story-run-flags.ts#L2) |

## 价格、份量与奖励

复用资产引用、量、可选条件和列表编辑。购买方案逻辑、算量阶段、库存、发奖及升级验证由消费端保留。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `ResourceAmount` | 2 | 文本／键 `resourceId`；数值 `amount` | [源码](../../src/engine/contracts/resource.ts#L2) |
| `CostItem` | 2 | `resource` 定值 `type`；文本／键 `resourceId`；表达式／开放值 `amount`；`item` 定值 `type`；标识／引用 `itemId`；表达式／开放值 `amount` | [源码](../../src/data-services/contracts/cost.ts#L5) |
| `PaymentOptionDef` | 4 | 文本／键 `id`、`label?`；条件 `condition?`；列表 `costs` | [源码](../../src/data-services/contracts/cost.ts#L10) |
| `ProgressionCostDef` | 3 | 文本／键 `resource?`；标识／引用 `item?`；表达式／开放值 `amount` | [源码](../../src/data-services/contracts/character-progression-def.ts#L17) |
| `GearCostDef` | 2 | 标识／引用 `itemId`；数值 `amount` | [源码](../../src/data-services/contracts/character-progression-def.ts#L47) |
| `ShopOffer` | 2 | `item` 定值 `type`；标识／引用 `itemId`；数值 `amount`；`resource` 定值 `type`；文本／键 `resourceId`；表达式／开放值 `amount` | [源码](../../src/data-services/contracts/shop.ts#L54) |
| `ShopPrice` | 1 | 列表 `unitCosts` | [源码](../../src/data-services/contracts/shop.ts#L58) |
| `ShopCost` | 别名／继承 | 类型组合 `CostItem` | [源码](../../src/data-services/contracts/shop.ts#L63) |
| `ShopStock` | 3 | `unlimited／once` 定值 `type`；`limited` 定值 `type`；数值 `max` | [源码](../../src/data-services/contracts/shop.ts#L65) |
| `GameplayShopOfferCostDef` | 2 | 文本／键 `resourceId`；数值 `amount` | [源码](../../src/data-services/contracts/gameplay-map.ts#L404) |
| `GameplayShopOfferEffectDef` | 2 | 文本／键 `resourceId`；数值 `amount` | [源码](../../src/data-services/contracts/gameplay-map.ts#L412) |
| `GameplayShopOfferHealDef` | 2 | 类型组合 `characterId`；数值 `amount` | [源码](../../src/data-services/contracts/gameplay-map.ts#L420) |
| `OperationActionCostDef` | 3 | 枚举 `scope`；文本／键 `resourceId`；数值 `amount` | [源码](../../src/data-services/contracts/operation.ts#L120) |
| `OperationRewardDef` | 3 | 定值 `kind`；文本／键 `resourceId`；数值 `amount` | [源码](../../src/data-services/contracts/operation.ts#L11) |
| `OperationEventRewardsDef` | 2 | 类型组合 `success?`、`partialSuccess?` | [源码](../../src/data-services/contracts/operation.ts#L17) |
| `ConditionalReward` | 2 | 条件 `condition`；列表 `effects` | [源码](../../src/data-services/contracts/story-entry.ts#L10) |
| `LevelUpgradeDef` | 4 | 数值 `level`；列表 `paymentOptions`、`effects`；条件 `condition?` | [源码](../../src/data-services/contracts/world.ts#L153) |
| `GameplayMapActionResourceCostDef` | 3 | 枚举 `scope`；文本／键 `resourceId`；数值 `amount` | [源码](../../src/data-services/contracts/gameplay-map.ts#L268) |

## 目标选择及业务分支

复用分支选择和各分支字段组合。候选、作用域、作用对象和切换时的数据保留由具体合同指定。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `AreaMapNodeAction` | 3 | `inspect` 定值 `kind`；`attemptAreaTravel` 定值 `kind`；文本／键 `areaId`；枚举 `travelMode?`；`openMap` 定值 `kind`；标识／引用 `mapId` | [源码](../../src/data-services/contracts/area-map.ts#L42) |
| `EnhancementAttachment` | 3 | `area` 定值 `kind`；标识／引用 `areaId`；`init` 定值 `kind`；标识／引用 `initId`；`global` 定值 `kind` | [源码](../../src/data-services/contracts/enhancement.ts#L12) |
| `GameplayMapEffectTargetSetDef` | 4 | 枚举 `side`、`filter?`、`order?`；数值 `limit?` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L45) |
| `GameplayMapEffectDamageTargetDef` | 2 | 类型组合 `set`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L53) |
| `GameplayMapActionTargetDef` | 5 | `none／self` 定值 `kind`；`partyCharacter` 定值 `kind`；开关 `includeDefeated?`；枚举 `preference?`；`enemy` 定值 `kind`；枚举 `preference?`；`card` 定值 `kind`、`preference?`；枚举 `side` | [源码](../../src/data-services/contracts/gameplay-map.ts#L244) |
| `GameplayMapActivityDef` | 4 | 文本／键 `id`、`title?`；类型组合 `encounter?`、`shop?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L366) |
| `GameplayMapActionDef` | 11 | 文本／键 `id`、`name`、`description?`；类型组合 `agility?`、`target`、`effectProgram?`；列表 `tags?`、`eligibleCharacterIds`、`costs?`；枚举 `additionalTarget?`、`tendencyRole?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L174) |
| `GameplayMapCandidatePoolDef` | 3 | 文本／键 `id`；列表 `entries`；类型组合 `gate?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L212) |
| `GameplayMapCandidatePoolEntryDef` | 3 | `action` 定值 `kind`；文本／键 `actionId`；数值 `weight`；`tag` 定值 `kind`；标识／引用 `tag`；数值 `weight`；`pool` 定值 `kind`；文本／键 `poolId`；数值 `weight` | [源码](../../src/data-services/contracts/gameplay-map.ts#L238) |
| `GameplayShopDef` | 3 | 文本／键 `title?`、`description?`；列表 `offers` | [源码](../../src/data-services/contracts/gameplay-map.ts#L378) |
| `GameplayShopOfferDef` | 6 | 文本／键 `id`、`name`、`description?`；列表 `costs?`、`effects?`；类型组合 `heal?` | [源码](../../src/data-services/contracts/gameplay-map.ts#L388) |
| `OperationActionTargetDef` | 2 | `none` 定值 `kind`；`actor` 定值 `kind`；类型组合 `relation`、`selectionMode?`；列表 `allowedActorIds?`、`allowedActorTypes?`、`allowedPositionIds?` | [源码](../../src/data-services/contracts/operation.ts#L105) |
| `OperationScenePurchaseOfferDef` | 6 | 文本／键 `id`、`actionId`、`purchaseFactId`、`title?`、`description?`；数值 `playerCost` | [源码](../../src/data-services/contracts/operation.ts#L202) |
| `ActiveStoryActivation` | 2 | 定值 `kind`；分支 `fallback?` | [源码](../../src/data-services/contracts/story-entry.ts#L55) |
| `RandomStoryActivation` | 4 | 定值 `kind`；数值 `weight`、`cooldownFrames?`；开关 `repeatable` | [源码](../../src/data-services/contracts/story-entry.ts#L60) |
| `AffectionStoryActivation` | 3 | 定值 `kind`；分支 `when`；数值 `cooldownFrames?` | [源码](../../src/data-services/contracts/story-entry.ts#L64) |
| `StoryStartContext` | 2 | `area` 定值 `type`；标识／引用 `areaId`；`chara` 定值 `type`；标识／引用 `characterId` | [源码](../../src/data-services/contracts/story-node.ts#L57) |
| `StoryNode` | 6 | 分支（6 支） | [源码](../../src/data-services/contracts/story-node.ts#L62) |
| `StoryTalkletNode` | 7 | 定值 `type`；标识／引用 `stageId`；类型组合 `content`、`presentation?`、`pacing?`、`appearance?`、`performance?`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L99) |
| `StoryClickNode` | 5 | 定值 `type`；标识／引用 `stageId`；类型组合 `interaction`、`performance?`；记录 `appearance?`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L115) |
| `StoryOperationNode` | 2 | 定值 `type`；类型组合 `action`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L126) |
| `StoryTransferNode` | 2 | 定值 `type`；类型组合 `transfer`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L133) |
| `StoryMoveToAreaNode` | 2 | 定值 `type`；标识／引用 `areaId`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L140) |
| `StoryMoveToCharaspaceNode` | 2 | 定值 `type`；标识／引用 `characterId`；继承 `extends StoryNodeBase` | [源码](../../src/data-services/contracts/story-node.ts#L146) |
| `StoryContent` | 2 | 分支（2 支） | [源码](../../src/data-services/contracts/story-node.ts#L152) |
| `StoryTalkContent` | 6 | 定值 `kind`；文本／键 `text`、`characterId?`、`speaker?`、`displayName?`、`image?` | [源码](../../src/data-services/contracts/story-node.ts#L155) |
| `StoryNarrationContent` | 2 | 定值 `kind`；文本／键 `text` | [源码](../../src/data-services/contracts/story-node.ts#L165) |
| `StoryClickInteraction` | 5 | `kizunaCard` 定值 `kind`；文本／键 `buttonText?`；`areaContinue` 定值 `kind`；标识／引用 `areaId`；文本／键 `buttonText?`；另有 3 个引用或字面分支 | [源码](../../src/data-services/contracts/story-node.ts#L187) |
| `StoryButtonInteraction` | 3 | 定值 `kind`；文本／键 `text`；类型组合 `press?` | [源码](../../src/data-services/contracts/story-node.ts#L201) |
| `StoryChoiceInteraction` | 2 | 定值 `kind`；列表 `options` | [源码](../../src/data-services/contracts/story-node.ts#L214) |
| `StoryEntryCardInteraction` | 2 | 定值 `kind`；类型组合 `card` | [源码](../../src/data-services/contracts/story-node.ts#L229) |
| `StoryEntryRequest` | 3 | 标识／引用 `entryId`；定值 `entryType`；分支 `owner`；枚举 `intent`；标识／引用 `entryId`；定值 `entryType`、`intent`；分支 `owner` | [源码](../../src/data-services/contracts/story-node-actions.ts#L109) |
| `StoryEntryCard` | 5 | 类型组合 `request`；记录 `continuation?`；文本／键 `title?`、`buttonText?`；枚举 `align?` | [源码](../../src/data-services/contracts/story-node-actions.ts#L134) |
| `StoryOverlayContent` | 3 | `text` 定值 `kind`；文本／键 `text`；类型组合 `template?`、`style?`；`message` 定值 `kind`；类型组合 `content`、`presentation?`、`style?`；`entryCard` 定值 `kind`；类型组合 `card` | [源码](../../src/data-services/contracts/story-node-actions.ts#L147) |
| `SpotFunctionalityDef` | 13 | 文本／键 `id`、`operationEventId?`、`mapId?`、`mapEntryLabel?`、`resource?`；开关 `requiresOwned?`；条件 `condition?`；枚举 `kind`；标识／引用 `shopId?`；分支 `amount?`；数值 `amountPerLevel?`、`startLevel?`；表达式／开放值 `extra?` | [源码](../../src/data-services/contracts/world.ts#L126) |
| `TriggerEventDef` | 10 | `tick` 定值 `kind`；数值 `every?`；`resource` 定值 `kind`；文本／键 `resource?`；`spotLevel` 定值 `kind`；文本／键 `spotId?`；`item` 定值 `kind`；文本／键 `itemId?`；`story` 定值 `kind`；文本／键 `storyId?`；`init` 定值 `kind`；文本／键 `initId?`；`area` 定值 `kind`；文本／键 `areaId?`；`shop` 定值 `kind`；文本／键 `shopId?`、`entryId?`；`character` 定值 `kind`；文本／键 `variantId?`；`cultivated` 定值 `kind`；文本／键 `variantId?`；枚举 `cultivation?` | [源码](../../src/engine/types/trigger.ts#L14) |

## 效果程序与事件

共用有序动作和对象输入。触发时点、事务、命名空间、生命周期及试播能力由领域提供。内嵌主题值保留。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `Effect` | 5 | 效果／事件 `op`；文本／键 `target`、`owner?`；分支 `value`；开关 `notice?` | [源码](../../src/engine/types/expression.ts#L191) |
| `AffectorCapabilityGrant` | 3 | 定值 `kind`、`mode`；标识／引用 `id` | [源码](../../src/engine/contracts/affector.ts#L8) |
| `AffectorGraphGrant` | 4 | 定值 `kind`、`mode`；文本／键 `graphId`、`nodeId` | [源码](../../src/engine/contracts/affector.ts#L13) |
| `AffectorFlow` | 3 | 文本／键 `resource`；分支 `value`；开关 `applySpotMultiplier?` | [源码](../../src/engine/contracts/affector.ts#L24) |
| `AffectorEffect` | 8 | 文本／键 `id`；条件 `condition?`；列表 `effects`、`perTickEffects?`、`flows?`、`zoneModifiers?`、`areaConnections?`、`areaTransitNetworks?` | [源码](../../src/engine/contracts/affector.ts#L53) |
| `GameplayMapEffectProgramDef` | 3 | 列表 `prepare?`、`resolve?`、`triggers?` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L55) |
| `GameplayMapEffectTriggerDef` | 2 | `healApplied ／ damageApplied` 文本／键 `id`；枚举 `event`；数值 `minimumActualAmount?`；记录 `effect`；`enemyDefeated` 文本／键 `id`；定值 `event`；记录 `effect` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L65) |
| `GameplayMapEffectStatementDef` | 17 | `damage／heal` 定值 `op`；类型组合 `target`；分支 `amount`、`repeat?`；`revive` 定值 `op`、`target`；数值 `amount`；`hpChange` 定值 `op`；类型组合 `target`；数值 `delta`；`resourceChange` 定值 `op`；类型组合 `account`；文本／键 `resourceId`；数值 `delta`；`counterAdd／mapRunCounterAdd` 定值 `op`；文本／键 `counterId`；数值 `delta`；`flagSet／mapRunFlagSet` 定值 `op`；文本／键 `flagId`；开关 `value`；`statusApply` 定值 `op`；类型组合 `target`；文本／键 `statusId`；数值 `stacks`、`durationRounds`；`statusRemove` 定值 `op`；类型组合 `target`；文本／键 `statusId`；`statusConsume` 定值 `op`；类型组合 `target`；文本／键 `statusId`；数值 `stacks`；`statusRemoveCategory` 定值 `op`；类型组合 `target`、`category`；`shieldAdd` 定值 `op`；类型组合 `target`；分支 `amount`；`when` 定值 `op`；类型组合 `condition`；列表 `then`、`else?`；`forTargets` 定值 `op`；类型组合 `targetSet`；列表 `body`；`cardEffectModifier` 定值 `op`、`path`、`operation`；数值 `delta` | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L101) |
| `GameplayMapEffectLoopStatementDef` | 7 | `damage ／ heal` 枚举 `op`；类型组合 `target`；分支 `amount`、`repeat?`；`hpChange` 定值 `op`；类型组合 `target`；数值 `delta`；`shieldAdd` 定值 `op`；类型组合 `target`；分支 `amount`；`statusApply` 定值 `op`；类型组合 `target`；文本／键 `statusId`；数值 `stacks`、`durationRounds`；`when` 定值 `op`；类型组合 `condition`；列表 `then`、`else?`；`forTargets` 定值 `op`；类型组合 `targetSet`；列表 `body`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/gameplay-map-effects.ts#L323) |
| `OperationActionEffectDef` | 7 | `actorHpDelta` 定值 `kind`；枚举 `recipient`；数值 `amount`；`actorResourceDelta／teamResourceDelta` 定值 `kind`；枚举 `recipient`；文本／键 `resourceId`；数值 `amount`；`actorPosition` 定值 `kind`；枚举 `recipient`；文本／键 `positionId`；`eventTrackDelta` 定值 `kind`；文本／键 `trackId`；数值 `amount`；`eventFact` 定值 `kind`；文本／键 `factId`；枚举 `op`；`heldItem` 定值 `kind`；文本／键 `itemId`；枚举 `op` | [源码](../../src/data-services/contracts/operation.ts#L126) |
| `EntryEffectDef` | 3 | 开关 `first?`；条件 `condition?`；列表 `effects` | [源码](../../src/data-services/contracts/world.ts#L20) |
| `StoryLocalFlagAction` | 2 | `localFlag` 定值 `kind`、`op`；文本／键 `name`；表达式／开放值 `value`；`localFlag` 定值 `kind`、`op`；文本／键 `name` | [源码](../../src/data-services/contracts/story-node-actions.ts#L25) |
| `StoryStateAction` | 16 | `setResource／addResource` 定值 `op`；文本／键 `resourceId`；表达式／开放值 `amount`；`setSpotLevel／addSpotLevel` 定值 `op`；标识／引用 `spotId`；表达式／开放值 `amount`；`setManager` 定值 `op`；标识／引用 `spotId`；类型组合 `managerId`；`addEnhancement` 定值 `op`；标识／引用 `enhancementId`；`addItem` 定值 `op`；标识／引用 `itemId`；表达式／开放值 `amount`；`unlockInit` 定值 `op`；标识／引用 `initId`；`acquireAreaMap` 定值 `op`；文本／键 `mapId`；`revealInformation` 定值 `op`；类型组合 `target`；`setFlag` 定值 `op`；文本／键 `flagId`；分支 `value`；`setExtra` 定值 `op`；类型组合 `path`；分支 `value`；`addExtra` 定值 `op`；类型组合 `path`；表达式／开放值 `amount`；`removeExtra` 定值 `op`；类型组合 `path`；`grantCharacter` 定值 `op`；标识／引用 `variantId`；`addAffectionExp` 定值 `op`；标识／引用 `variantId`；表达式／开放值 `amount` | [源码](../../src/data-services/contracts/story-node-actions.ts#L43) |
| `StoryOverlayCommand` | 4 | 定值 `command`；文本／键 `id`；数值 `x?`、`y?`；枚举 `align?`；类型组合 `content`；定值 `command`；文本／键 `id`；定值 `command` | [源码](../../src/data-services/contracts/story-node-actions.ts#L163) |
| `StoryPresentationCommand` | 4 | 定值 `command`；类型组合 `value`；定值 `command`；类型组合 `target`、`lifetime?`；文本／键 `optionId`、`owner`；定值 `command`；类型组合 `target`；文本／键 `owner`；定值 `command`；文本／键 `title?` | [源码](../../src/data-services/contracts/story-node-actions.ts#L188) |
| `StoryAction` | 7 | `clearNode` 定值 `kind`；标识／引用 `storyId`；文本／键 `nodeId`；`state` 定值 `kind`；列表 `effects`；`travel` 定值 `kind`；标识／引用 `areaId`；开关 `notice?`；`overlay／presentation` 定值 `kind`；类型组合 `command`；`entryRequest` 定值 `kind`；类型组合 `request`；另有 1 个引用或字面分支 | [源码](../../src/data-services/contracts/story-node-actions.ts#L216) |
| `StoryEntryReaction` | 7 | 文本／键 `id`；定值 `activation?`；枚举 `lifetime?`；效果／事件 `on`；分支 `condition?`；列表 `effects`；开关 `once?` | [源码](../../src/data-services/contracts/story-entry.ts#L13) |
| `StoryFollowUp` | 3 | 文本／键 `id`；记录 `waitFor`、`outcome` | [源码](../../src/data-services/contracts/story-entry.ts#L23) |
| `BranchGuard` | 3 | 标识／引用 `storyId`；列表 `prerequisites`；文本／键 `denialMessage` | [源码](../../src/data-services/contracts/story-entry.ts#L11) |
| `EntityPresentationOverrideLifetime` | 4 | 枚举（4 支） | [源码](../../src/engine/types/expression.ts#L183) |
| `EntityPresentationEffectValue` | 3 | 文本／键 `optionId?`、`owner?`；类型组合 `lifetime?` | [源码](../../src/engine/types/expression.ts#L185) |

## 表现数据及暂缓色彩编辑

主题、色彩系统定义及其覆盖保留数据和引用，暂缓高级编辑器专用编辑。Story 排版、字型、演出位置与可见性属内容表现，仍可讨论通用单位。混合结构逐值区分。

| 实际类型 | 直接成员／分支数 | 成员按声明形状归类 | 源码 |
| --- | --- | --- | --- |
| `ThemeDesignDef` | 6 | 文本／键 `id`、`name`、`description?`、`entityKey?`；主题／色彩 `theme`；分支 `unlock?` | [源码](../../src/data-services/contracts/color.ts#L5) |
| `CompositionType` | 5 | 枚举（5 支） | [源码](../../src/data-services/contracts/color.ts#L14) |
| `ColorGroupRole` | 6 | 枚举（6 支） | [源码](../../src/data-services/contracts/color.ts#L15) |
| `ColorGroupSlot` | 2 | 主题／色彩 `role`、`color` | [源码](../../src/data-services/contracts/color.ts#L17) |
| `ColorGroupDef` | 8 | 标识／引用 `id`；文本／键 `name`、`description?`；类型组合 `compositionType`；列表 `slots`；开关 `systemColorLayerIgnored?`；主题／色彩 `theme?`；分支 `unlock?` | [源码](../../src/data-services/contracts/color.ts#L22) |
| `ColorEquipmentDef` | 8 | 标识／引用 `id`；文本／键 `name`、`description?`；主题／色彩 `colorGroupId`、`theme?`；列表 `effects`；分支 `unlock?`；枚举 `category?` | [源码](../../src/data-services/contracts/color.ts#L34) |
| `PackManifestColor` | 2 | 数值 `r`、`g`、`b`；数值 `h`、`s`、`l` | [源码](../../src/data-services/datapack/manifest.ts#L1) |
| `StoryThemeValue` | 别名／继承 | 类型组合 | [源码](../../src/data-services/contracts/story-node-actions.ts#L33) |
| `ThemeEffectValue` | 7 | 主题／色彩 `colorGroupId?`、`palette?`、`tokens?`；类型组合 `nodes?`；列表 `background?`；枚举 `scope?`；文本／键 `entityKey?` | [源码](../../src/engine/types/expression.ts#L161) |
| `ThemeNodeName` | 17 | 枚举（17 支） | [源码](../../src/engine/types/theme.ts#L15) |
| `BackgroundLayerKind` | 4 | 枚举（4 支） | [源码](../../src/engine/types/theme.ts#L20) |
| `PresentationTextColorMode` | 3 | 枚举（3 支） | [源码](../../src/engine/types/theme.ts#L21) |
| `PresentationShape` | 2 | 枚举（2 支） | [源码](../../src/engine/types/theme.ts#L22) |
| `PresentationDecorationStyle` | 3 | 枚举（3 支） | [源码](../../src/engine/types/theme.ts#L23) |
| `PresentationDecorationDef` | 5 | 主题／色彩 `color?`；数值 `width?`、`inset?`、`opacity?`；类型组合 `style?` | [源码](../../src/engine/types/theme.ts#L25) |
| `PresentationRegion` | 8 | 枚举（8 支） | [源码](../../src/engine/types/theme.ts#L38) |
| `PlacementAnchor` | 5 | 枚举（5 支） | [源码](../../src/engine/types/theme.ts#L48) |
| `MotionPreset` | 6 | 枚举（6 支） | [源码](../../src/engine/types/theme.ts#L49) |
| `MotionDef` | 4 | 类型组合 `enter?`、`exit?`、`hover?`；枚举 `duration?` | [源码](../../src/engine/types/theme.ts#L51) |
| `StateAppearanceDef` | 5 | 枚举 `state`、`emphasis?`；文本／键 `label?`、`icon?`、`colorToken?` | [源码](../../src/engine/types/theme.ts#L58) |
| `PanelPresentationDef` | 5 | 类型组合 `region`；数值 `opacity?`；列表 `layers?`；记录 `header?`、`emptyState?` | [源码](../../src/engine/types/theme.ts#L66) |
| `InfoItemPresentationDef` | 7 | 文本／键 `id`、`label`、`valueSource`、`icon?`、`colorToken?`；条件 `visibleWhen?`；数值 `priority?` | [源码](../../src/engine/types/theme.ts#L75) |
| `BackgroundLayerDef` | 12 | 文本／键 `id?`、`value`、`position?`、`size?`、`repeat?`、`blendMode?`；类型组合 `kind`；数值 `opacity?`、`scale?`、`rotation?`；枚举 `attachment?`；开关 `enabled?` | [源码](../../src/engine/types/theme.ts#L85) |
| `ThemeBackgroundVariant` | 2 | 文本／键 `id`；列表 `layers` | [源码](../../src/engine/types/theme.ts#L112) |
| `PresentationLayerDef` | 1 | 类型组合 `region`；继承 `extends BackgroundLayerDef` | [源码](../../src/engine/types/theme.ts#L119) |
| `ComponentPlacementDef` | 9 | 文本／键 `id`、`parent`、`asset?`；类型组合 `anchor`；记录 `offset?`、`size?`、`responsive?`；枚举 `fit?`；条件 `visibleWhen?` | [源码](../../src/engine/types/theme.ts#L124) |
| `PresentationHostDef` | 11 | 文本／键 `id`、`parent?`；列表 `layers?`、`layerOrder?`；数值 `opacity?`、`cornerRadius?`、`skewXDeg?`；类型组合 `shape?`、`decoration?`、`textColorMode?`、`states?` | [源码](../../src/engine/types/theme.ts#L147) |
| `PresentationHostState` | 4 | 枚举（4 支） | [源码](../../src/engine/types/theme.ts#L172) |
| `PresentationHostStateDef` | 4 | 列表 `layers?`、`layerOrder?`；类型组合 `decoration?`、`textColorMode?` | [源码](../../src/engine/types/theme.ts#L174) |
| `PresentationDef` | 7 | 列表 `layers?`、`components?`、`panels?`、`infoItems?`、`states?`、`hosts?`；键值 `motions?` | [源码](../../src/engine/types/theme.ts#L185) |
| `ThemeDef` | 8 | 主题／色彩 `colorGroupId?`、`palette?`、`tokens?`；开关 `systemColorLayerIgnored?`；类型组合 `nodes?`、`presentation?`；列表 `background?`、`backgroundVariants?` | [源码](../../src/engine/types/theme.ts#L202) |
| `StoryNodeAppearance` | 3 | 类型组合 `template?`、`style?`、`presentation?` | [源码](../../src/data-services/contracts/story-node.ts#L79) |
| `StoryClickDirection` | 2 | 类型组合 `layout?`、`style?` | [源码](../../src/data-services/contracts/story-node.ts#L86) |
| `StoryNodeDirection` | 2 | 类型组合 `template?`、`pacing?`；继承 `extends StoryClickDirection` | [源码](../../src/data-services/contracts/story-node.ts#L92) |
| `ChatTextFont` | 5 | 枚举（5 支） | [源码](../../src/engine/contracts/chat-presentation.ts#L7) |
| `ChatTextStyle` | 5 | 类型组合 `font?`；文本／键 `fontSize?`；主题／色彩 `color?`、`backgroundColor?`；开关 `background?` | [源码](../../src/engine/contracts/chat-presentation.ts#L10) |
| `StoryNodeLayout` | 2 | 定值 `mode`；定值 `mode`；数值 `x`、`y`；枚举 `unit?`、`align?`；记录 `anchor?` | [源码](../../src/engine/contracts/chat-presentation.ts#L19) |
| `ChatTextEffectValue` | 10 | 文本／键 `text?`、`title?`、`buttonText?`、`targetStoryId?`；类型组合 `talklet?`、`kind?`、`style?`；数值 `x?`、`y?`；枚举 `align?` | [源码](../../src/engine/contracts/chat-presentation.ts#L47) |
