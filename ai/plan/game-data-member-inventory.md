# 游戏实际数据成员核对

日期 2026-12-03，源码基线 `33c9cbc`。本册补充[高级编辑器控件调查](advanced-editor-content-inventory.md)。范围为 `/game` 产品包库存取的作者声明及清单。玩家存档、Registry 派生索引与运行会话状态另有运行契约。

从当前 Datapack 类型、分片解析和分片路径核对全部 41 张表、3 项单例配置与 `extras`。样本读取实际内置 Base JSON，并加载 Gameplay B 的 TypeScript 导出。数字为每包的原始声明数。零表示该内置样本未声明此表，用户导入的包与机器上的 IndexedDB 内容在此次样本之外。

[产品包库](../../src/arona-clicker/content/package-library.ts) · [Base JSON](../../src/arona-clicker/content/base-pack/content.json) · [Gameplay B 导出](../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts) · [Registry 校验](../../src/data-services/registry/registry-validate.ts)

## 包头和数据表

`datapack.json` 的当前成员为 `formatVersion?`、`modName`、`name`、`version`、`author?`、`dependencies`、`icon?`、`color?`。`formatVersion: 1` 采用单声明文件布局，由表名和实体身份决定相对路径。颜色有 RGB 与 HSL 两种结构。装载后的 Datapack 还有汇总 `modName`、`name`、`version`。图片二进制按资产文件存储，`pics` 保存引用声明。

[清单解析](../../src/data-services/datapack/manifest.ts) · [项目读取](../../src/data-services/datapack/project-source.ts) · [分片字段](../../src/data-services/datapack/fragment-parser.ts) · [分片路径](../../src/data-services/datapack/entity-file-layout.ts)

| 表／配置 | 类型 | 默认目录或文件 | Base／Gameplay B | 高级编辑器中已核对的入口 |
| --- | --- | --- | --- | --- |
| `inits` | `InitDef[]` | `world/inits/` | 6／0 | IAS |
| `areas` | `AreaDef[]` | `world/areas/` | 15／0 | IAS |
| `spots` | `SpotDef[]` | `world/spots/` | 26／1 | IAS |
| `maps` | `GameplayMapDef[]` | `world/maps/` | 0／24 | Spot 已有功能摘要 |
| `areaMaps` | `AreaMapDef[]` | `world/area-maps/` | 6／0 | Area 与条件引用 |
| `operationEvents` | `OperationEventContentDef[]` | `operationEvents/` | 0／0 | Spot 行动入口引用 |
| `operationLocations` | `OperationLocationDef[]` | `operationLocations/` | 0／0 | 通用 JSON |
| `operationActions` | `OperationActionDef[]` | `operationActions/` | 0／0 | 通用 JSON |
| `studentOperationProfiles` | `StudentOperationProfileDef[]` | `studentOperationProfiles/` | 0／0 | 通用 JSON |
| `operationStrategyProfiles` | `OperationStrategyProfileDef[]` | `operationStrategyProfiles/` | 0／0 | 通用 JSON |
| `operationCardPools` | `OperationCardPoolDef[]` | `operationCardPools/` | 0／0 | 通用 JSON |
| `enhancements` | `EnhancementDef[]` | `enhancements/` | 27／0 | 条件及效果引用 |
| `activeStories` | `ActiveStoryEntry[]` | `story/entries/` | 15／0 | Entry |
| `passiveStories` | `PassiveStoryEntry[]` | `story/entries/` | 27／0 | Entry |
| `stories` | `StoryDef[]` | `story/stories/` | 46／0 | 剧情正文 |
| `storyDirectories` | `StoryDirectoryDef[]` | `story/directories/` | 0／0 | 目录设计与放置 |
| `items` | `ItemDef[]` | `items/` | 74／0 | 支付及效果引用 |
| `dropTables` | `DropTableDef[]` | `dropTables/` | 5／0 | 通用 JSON |
| `affectorPacks` | `AffectorPackDef[]` | `affectorPacks/` | 17／0 | 通用 JSON |
| `triggerDefs` | `TriggerDef[]` | `triggerDefs/` | 10／0 | 通用 JSON |
| `milestones` | `MilestoneDef[]` | `milestones/` | 0／0 | 通用 JSON |
| `milestoneListeners` | `MilestoneListenerDef[]` | `milestoneListeners/` | 0／0 | 通用 JSON |
| `achievements` | `AchievementDef[]` | `achievements/` | 0／0 | 通用 JSON |
| `funcletDefs` | `FuncletDef[]` | `funcletDefs/` | 0／0 | 通用 JSON |
| `characters` | `CharacterData[]` | `characters/` | 9／0 | 剧情发出方及引用 |
| `resourceDisplays` | `ResourceDisplayDef[]` | `resourceDisplays/` | 2／0 | 通用 JSON |
| `pics` | `PicDef[]` | `pics/` | 5／0 | 目录封面与剧情图片引用 |
| `charaProfiles` | `CharaProfileDef[]` | `charaProfiles/` | 1／0 | 通用 JSON |
| `passivePools` | `PassivePoolDef[]` | `story/pools/` | 6／0 | Entry 关联池 |
| `characterVariants` | `CharacterVariantDef[]` | `characterVariants/` | 10／0 | 角色空间与 Entry 等引用 |
| `cultivateCurves` | `CultivateCurveDef[]` | `cultivateCurves/` | 1／0 | 通用 JSON |
| `colorGroups` | `ColorGroupDef[]` | `colorGroups/` | 26／0 | Story 表现命令的引用内容编辑 |
| `colorEquipments` | `ColorEquipmentDef[]` | `colorEquipments/` | 5／0 | 通用 JSON |
| `themeDesigns` | `ThemeDesignDef[]` | `themeDesigns/` | 0／0 | 目录主题引用。Story 可打开已定位的嵌套 `ThemeDef`，主题声明表仍经通用 JSON |
| `favoriteItems` | `FavoriteItemDef[]` | `favoriteItems/` | 0／0 | 通用 JSON |
| `uniqueWeapons` | `UniqueWeaponDef[]` | `uniqueWeapons/` | 0／0 | 通用 JSON |
| `traits` | `TraitDef[]` | `traits/` | 0／0 | 通用 JSON |
| `gears` | `GearDef[]` | `gears/` | 6／0 | 通用 JSON |
| `gachaPools` | `GachaPoolDef[]` | `gachaPools/` | 2／0 | Spot 卡池引用 |
| `shops` | `ShopDef[]` | `shops/` | 1／0 | Spot 功能引用 |
| `tags` | `TagDef[]` | `tags/` | 0／0 | 通用 JSON |
| `gearConfig` | `GearConfigDef` | `config/gear.json` | 1／0 | 通用 JSON |
| `characterPersistConfig` | `CharacterPersistConfig` | `config/character-persist.json` | 0／0 | 通用 JSON |
| `affectionConfig` | `AffectionConfigDef` | `config/affection.json` | 0／0 | 通用 JSON |
| `extras` | `Record<string, ExtraValue>` | `config/extras.json` | 1／0 | 通用 JSON |

表中区分专用控件、引用和通用 JSON 入口。引用选择器写宿主声明里的字段。所引用的实体仍有自身的文件。颜色组和嵌套的 `ThemeDef` 另有按权限进入的会话。通用 JSON 适用于可打开的作者文件，不能由此推断每张表都有新建按钮或专用入口。字段绑定和只读条件详见[控件总览](advanced-editor-content-inventory.md)与[剧情分册](advanced-editor-story-inventory.md)。 [主题会话目标](../../src/arona-clicker/services/presentation/theme-content-editor-service.ts) · [通用文件入口](../../src/ui/workspace/pack-working-files.ts)

## 每张表的一级成员与实际出现字段

运行样本列为两包原始声明的键并集。类型字段同样取各分支的并集。字段是否适用、是否可选、枚举和嵌套对象见[嵌套成员附录](game-data-member-contracts.md)。样本额外键表示实际原始包和类型并集之间的差异。字段接受范围还受 Registry 的运行期校验约束。

| 表／配置 | 当前源码成员 | 内置样本实际出现 | 样本额外键 |
| --- | --- | --- | --- |
| `inits` | `id`、`name`、`description`、`enterEffects`、`defaultAreas`、`startStoryId`、`triggers`、`revealTriggers`、`purchaseCost`、`worldTilt`、`worldTiltAlias`、`theme`、`presentation`、`tags`、`extra` | `defaultAreas`、`description`、`enterEffects`、`id`、`name`、`presentation`、`purchaseCost`、`revealTriggers`、`startStoryId`、`theme`、`triggers`、`worldTilt`、`worldTiltAlias` | — |
| `areas` | `navigationMapId`、`id`、`initId`、`name`、`description`、`defaultSpots`、`enterEffects`、`adjacentAreaIds`、`quickPassage`、`reveal`、`enterCondition`、`onVisitReveal`、`tags`、`theme`、`presentation`、`extra` | `adjacentAreaIds`、`defaultSpots`、`description`、`id`、`initId`、`name`、`navigationMapId`、`onVisitReveal`、`presentation`、`reveal`、`theme` | — |
| `spots` | `id`、`metadata`、`areaId`、`name`、`description`、`purchaseOptions`、`conditionText`、`levelUpgrades`、`maxLevel`、`tags`、`global`、`revealTriggers`、`functionalities`、`gachaPools`、`theme`、`presentation`、`colorGroupId`、`extra` | `areaId`、`description`、`functionalities`、`global`、`id`、`levelUpgrades`、`maxLevel`、`name`、`presentation`、`purchaseOptions`、`revealTriggers`、`tags` | — |
| `maps` | `id`、`name`、`entryInfo`、`resumeVersion`、`executionContractId`、`startNodeId`、`exitNodeIds`、`partyCharacterIds`、`initialPartyHp`、`partyAgility`、`initialPlayerCost`、`mapRunFacts`、`actions`、`candidatePools`、`statuses`、`initialActorResources`、`initialTeamResources`、`nodes`、`edges` | `actions`、`candidatePools`、`edges`、`entryInfo`、`executionContractId`、`exitNodeIds`、`id`、`initialActorResources`、`initialPartyHp`、`initialPlayerCost`、`initialTeamResources`、`mapRunFacts`、`name`、`nodes`、`partyAgility`、`partyCharacterIds`、`resumeVersion`、`startNodeId`、`statuses` | — |
| `areaMaps` | `id`、`name`、`description`、`reveal`、`openCondition`、`collection`、`nodes`、`edges` | `edges`、`id`、`name`、`nodes` | — |
| `operationEvents` | `id`、`title`、`description`、`initId`、`resumeVersion`、`locationIds`、`initialLocationId`、`maxLocationVisits`、`tracks`、`factIds`、`knownFactIds`、`itemIds`、`cardPoolIds`、`characterHandSize`、`heldItemIds`、`objectives`、`partialOutcomes`、`hardFailureConditions`、`rewards`、`actors`、`teams`、`participants`、`studentSkillRules`、`playerRouteState`、`playerSceneDeck`、`randomSeed` | — | — |
| `operationLocations` | `id`、`stage`、`interactionSceneId`、`activityId`、`cardPoolIds`、`enabledActionIds`、`combinationRules`、`scenes`、`actionMode`、`sceneActions`、`sceneActionBatches`、`sceneActionChoice`、`purchaseOffers`、`costGain`、`maxCarryCost`、`objectives`、`partialOutcomes`、`failureConditions`、`maxBeats`、`maxVisits`、`routeEdges` | — | — |
| `operationActions` | `id`、`title`、`description`、`allowedParticipantKinds`、`requiredCapabilityIds`、`reasonIds`、`tagIds`、`strategyTagIds`、`cardCondition`、`cost`、`target`、`effects` | — | — |
| `studentOperationProfiles` | `id`、`characterId`、`candidateActionIds`、`actionPriorityIds`、`capabilityIds`、`reasonIds`、`strategyProfileId`、`cardPoolIds`、`randomSkillRuleId` | — | — |
| `operationStrategyProfiles` | `id`、`biases` | — | — |
| `operationCardPools` | `id`、`selector`、`entries` | — | — |
| `enhancements` | `id`、`name`、`description`、`effects`、`autoApply`、`maxStacks`、`price`、`tags`、`attachment`、`irreversible`、`theme`、`presentation`、`addsFunctionalities`、`affectorPackIds`、`revealTriggers`、`extra` | `addsFunctionalities`、`affectorPackIds`、`attachment`、`autoApply`、`description`、`effects`、`id`、`irreversible`、`name`、`presentation`、`price`、`revealTriggers`、`tags` | — |
| `activeStories` | `activation`、`block`、`interruptible`、`leaveArea`、`blocksInteraction`、`id`、`storyId`、`availableInits`、`tags`、`triggerCondition`、`catalog`、`directoryPlacements`、`publicDescription`、`cardGradient`、`owner`、`completionReward`、`revealTriggers`、`replayable`、`travelToStartContext`、`completionStrategy`、`conditionalRewards`、`branchGuards`、`openingTitle`、`extra`、`kizuna`、`reactions`、`followUps` | `activation`、`availableInits`、`branchGuards`、`catalog`、`completionStrategy`、`conditionalRewards`、`id`、`openingTitle`、`owner`、`replayable`、`revealTriggers`、`storyId`、`triggerCondition` | — |
| `passiveStories` | `activation`、`id`、`storyId`、`availableInits`、`tags`、`triggerCondition`、`catalog`、`directoryPlacements`、`publicDescription`、`cardGradient`、`owner`、`completionReward`、`revealTriggers`、`replayable`、`travelToStartContext`、`completionStrategy`、`conditionalRewards`、`branchGuards`、`openingTitle`、`extra`、`kizuna`、`reactions`、`followUps`、`block`、`interruptible`、`leaveArea`、`blocksInteraction` | `activation`、`availableInits`、`catalog`、`completionReward`、`id`、`interruptible`、`leaveArea`、`owner`、`replayable`、`revealTriggers`、`storyId`、`tags`、`triggerCondition` | — |
| `stories` | `id`、`name`、`publicDescription`、`cardGradient`、`initId`、`hierarchyString`、`directoryId`、`startContext`、`nodes`、`stages`、`extra` | `id`、`initId`、`name`、`nodes`、`stages`、`startContext` | — |
| `storyDirectories` | `id`、`initId`、`hierarchyString`、`primary`、`themeDesignId`、`characterId`、`parentId`、`title`、`description`、`coverPicId`、`public`、`acceptExternalEntries`、`order` | — | — |
| `items` | `id`、`name`、`description`、`icon`、`maxStack`、`rarity`、`type`、`revealTriggers`、`useCondition`、`useEffects`、`pickupEffects`、`sellPrice`、`affectorPackIds`、`extra` | `description`、`id`、`maxStack`、`name`、`rarity`、`type`、`useEffects` | — |
| `dropTables` | `id`、`entries`、`guaranteed`、`maxRolls`、`condition`、`extra` | `entries`、`guaranteed`、`id`、`maxRolls` | — |
| `affectorPacks` | `id`、`entries`、`capabilities`、`extra` | `capabilities`、`entries`、`extra`、`id` | — |
| `triggerDefs` | `id`、`on`、`condition`、`effects`、`once`、`extra` | `condition`、`effects`、`id`、`on`、`once` | — |
| `milestones` | `id`、`condition` | — | — |
| `milestoneListeners` | `id`、`milestoneId`、`areaId`、`then` | — | — |
| `achievements` | `id`、`listenerId`、`title`、`clue`、`rewardDescription` | — | — |
| `funcletDefs` | `id`、`description`、`params`、`calc`、`extra` | — | — |
| `characters` | `id`、`name`、`displayName`、`school`、`rarity`、`description`、`tags`、`bond`、`extra` | `description`、`displayName`、`id`、`name`、`rarity`、`school` | — |
| `resourceDisplays` | `resourceId`、`label`、`detailLabel`、`showWhen`、`order` | `detailLabel`、`label`、`order`、`resourceId`、`showWhen` | — |
| `pics` | `id`、`src`、`label`、`alt`、`role`、`focalPoint`、`defaultFit`、`tintable`、`preload` | `id`、`label`、`src` | — |
| `charaProfiles` | `id`、`names`、`avatars`、`activeName`、`activeAvatar` | `activeAvatar`、`avatars`、`id`、`names` | — |
| `passivePools` | `id`、`name`、`tags`、`condition`、`owner`、`cooldownFrames`、`children` | `children`、`condition`、`cooldownFrames`、`id`、`name`、`owner`、`tags` | — |
| `characterVariants` | `id`、`proto`、`name`、`displayName`、`school`、`rarity`、`description`、`avatar`、`colorGroupId`、`isDefault`、`curve`、`theme`、`presentation`、`affectionLevelCapByStar`、`progression`、`extra` | `avatar`、`colorGroupId`、`curve`、`description`、`displayName`、`id`、`isDefault`、`name`、`presentation`、`progression`、`proto`、`rarity`、`school`、`theme` | — |
| `cultivateCurves` | `id`、`maxLevel`、`expTable`、`starMax`、`starCost`、`levelBonusPerLevel` | `expTable`、`id`、`maxLevel`、`starCost`、`starMax` | — |
| `colorGroups` | `id`、`name`、`description`、`compositionType`、`slots`、`systemColorLayerIgnored`、`theme`、`unlock` | `compositionType`、`description`、`id`、`name`、`slots`、`theme`、`unlock` | — |
| `colorEquipments` | `id`、`name`、`description`、`colorGroupId`、`effects`、`theme`、`unlock`、`category` | `category`、`colorGroupId`、`description`、`effects`、`id`、`name`、`unlock` | — |
| `themeDesigns` | `id`、`name`、`description`、`entityKey`、`theme`、`unlock` | — | — |
| `favoriteItems` | `id`、`owner`、`name`、`description`、`stages`、`extra` | — | — |
| `uniqueWeapons` | `id`、`owner`、`name`、`description`、`stars`、`extra` | — | — |
| `traits` | `id`、`name`、`description`、`effects`、`learnCondition`、`abandonCondition`、`extra` | — | — |
| `gears` | `id`、`name`、`description`、`slot`、`tiers`、`extra` | `description`、`id`、`name`、`slot`、`tiers` | — |
| `gachaPools` | `id`、`name`、`description`、`mode`、`currency`、`costPerPull`、`rates`、`featured`、`pity`、`dupRewards`、`members`、`closeWhen` | `costPerPull`、`currency`、`description`、`dupRewards`、`featured`、`id`、`members`、`mode`、`name`、`pity`、`rates` | — |
| `shops` | `id`、`name`、`description`、`condition`、`theme`、`sections`、`entries`、`extra` | `description`、`entries`、`id`、`name`、`sections`、`theme` | — |
| `tags` | `id`、`parent`、`name`、`description` | — | — |
| `gearConfig` | `expItems`、`levelCost` | `expItems` | — |
| `characterPersistConfig` | `roster`、`gacha`、`equips`、`chatRead` | — | — |
| `affectionConfig` | `expCurve`、`expBeyond`、`maxLevel`、`defaultLevelCapByStar` | — | — |
| `extras` | 动态路径映射 | `balance/start-credit`、`meta/author`、`meta/version` | 动态键 |

## 内置包中的嵌套分支

这些数量从两包原始声明合计。附录仍保留内置样本中没有出现的当前合同分支。

| 字段路径 | 实际分支与数量 |
| --- | --- |
| Story 节点 `nodes[].type` | `click` 82、`moveToArea` 1、`moveToCharaspace` 1、`operation` 80、`talklet` 196、`transfer` 7 |
| Click `interaction.kind` | `areaContinue` 1、`button` 68、`choice` 9、`entryCard` 4 |
| Talklet `content.kind` | `narration` 27、`talk` 169 |
| Operation `action.kind` | `overlay` 18、`presentation` 8、`state` 53、`travel` 1 |
| Entry `activation.kind` | `active` 15、`affection` 5、`random` 22 |
| Spot `functionalities[].kind` | `flow` 24、`gacha` 2、`hardResetInit` 1、`linearYield` 24、`mapEntry` 24、`restartInit` 7、`shop` 2、`variantTrainingEntry` 1 |
| 支付 `purchaseOptions[].costs[].type` | `resource` 26 |
| AreaMap 节点 `nodes[].action.kind` | `attemptAreaTravel` 15 |

## 旧 Schema 对照

对比独立编辑器生成物的 `defMap` 和 `defs[].fields`。生成物对联合、单例及编辑器手写表单另有表达，以下差异用于定位核对。旧生成物的表键都能在当前读取清单找到。40 项的普通字段集合与源码一级字段并集相同。

| 表／配置 | 当前源码有、Schema 普通字段未列 | Schema 普通字段额外列出 |
| --- | --- | --- |
| `activeStories` | `block`、`interruptible`、`leaveArea`、`blocksInteraction` | — |
| `gearConfig` | 无直接映射 | — |
| `characterPersistConfig` | 无直接映射 | — |
| `affectionConfig` | 无直接映射 | — |
| `extras` | 该映射下无普通字段清单 | — |

`ActiveStoryEntry` 中列出的四个源码差异是 `?: never`，用来禁止给主动入口填入被动入口的限制字段。旧生成物排除这些字段与当前语义一致。三项配置仍由当前解析器读取，其合同见本页和附录。`extras` 是开放路径映射，样本里有 `balance/start-credit`、`meta/author`、`meta/version`。

[旧 Schema 生成物](../../tools/datapack-editor/schema/engine-defs.gen.json) · [旧 Schema 拼合入口](../../tools/datapack-editor/schema/datapack.schema.ts)

## 从成员形状回看交互分类

| 数据合同 | 实际字段例子 | 工厂套件审查重点 |
| --- | --- | --- |
| 声明身份、直接字段和引用 | ID、`modName`、`name`，`initId`、`areaId`、`navigationMapId`、`storyId`、`picId` | 识别同一来源里的声明与引用。引用挂在当前文件，失效可诊断。包与实体身份命令有独立范围。 |
| 单向关系、有序引用、派生树 | `adjacentAreaIds`、`defaultAreas`、`defaultSpots`、`directoryPlacements`、`parentId`、`order`、池成员 | 先确认方向、顺序和所有者。目录投影可能从路径派生。只有主动发起的双向边等命令涉及多个声明。 |
| 分支与递归结构 | `StoryNode.type`、`activation.kind`、`functionalities[].kind`、条件与效果、Map 动作和目标 | 按判别值决定可见字段和校验。条件、表达式和效果的候选沿当前场景约束，保留已知和未适配输入。 |
| 内容与表现 | Story `nodes`、`appearance`、`performance`、`cardGradient`、实体的 `theme` 和 `presentation`、ColorGroup、ThemeDef | 节点、主题及被引用资产分别有所有者。确认预览改的是临时状态、保存改的是哪一个作者文件。 |
| 包级配置与扩展 | `gearConfig`、`characterPersistConfig`、`affectionConfig`、全局 `extras`、声明 `extra` | 全包配置有固定位置，声明的 `extra` 随所属文件写入。开放键、动态值和版本要能追溯原文。 |
| 兼容字段与派生行为 | Story `stages`／`stageId`、Entry `catalog`、主动入口类型、Registry 目录视图 | 给每个成员标清作用。`nodes` 决定正文执行顺序，`stages` 仍可随正文保存。入口通道由 `activation.kind` 派生。运行投影不应反写到作者文件。 |

先前的控件盘点遗漏了几个容易被现有界面遮住的成员。Init／Area／Spot 都有正式的 `presentation`，并且实际内置包使用它。Init 还实际声明 `enterEffects`、`triggers`、`theme`。这些成员没有 IAS 专用字段控件。Spot 的 `metadata`、`colorGroupId`、`extra` 与 `functionalities[].extra` 也应作为声明成员保留。Entry 的 `catalog`、`kizuna`、`directoryPlacements` 是三种结构，现有目录、入口卡和归档行为各自处理不同位置。`maps`、`areaMaps`、`operationEvents` 同属文件内容，但用不同的声明、校验和运行路径。 [IAS 合同](../../src/data-services/contracts/world.ts) · [Entry 合同](../../src/data-services/contracts/story-entry.ts) · [Story 节点合同](../../src/data-services/contracts/story-node.ts) · [IAS 专用字段](../../src/ui/runtime-editor/world-browser.ts)

本轮重跑了当前包格式与 Operation 工作区的两组测试，6 项通过。工作区测试包含基于内置 Base 的游戏初始化。成员统计读取的是产品包源码，浏览器中的现有包和界面行为仍需独立验证。 [当前包格式测试](../../tests/engineering-modularization/authoring-current-format.test.ts) · [Operation 工作区测试](../../tests/ui/workspace/operation-workspace.test.ts)
