# 声明成员与工具接入底表

基线 d54a5c97。依据 src/data-services/authoring/schema/current.gen.json 的 roots 和 nodes，列出 36 个数组根与 3 个配置根，共 365 个按根去重的顶层成员。另有 modName、name、version、extras 归包级管理，不作为普通实体。清单是当前契约快照，不是产品运行时注册表。施工时对照类型、Schema 与真实声明复查。

问号表示可选，方括号表示数组，花括号表示对象，波浪号表示联合（含枚举）。passiveStories 合并分支名称，必填性和形状必须再按具体 activation 核对。下表最后一列是目标组合，不能据此认定已实现。extra 与未知扩展不自动生成输入。

## 已核到的修改边界

- src/ui/workspace/entity-document.ts 的 documentFields 是排序提示。entity-workbench.ts 的 renderEntityFields 还枚举当前对象已有键。普通输入经 setEntityInput、saveEntity，字符串原文或 parseAuthorJsonForRewrite，随后提交工作副本。能替换整个对象不代表能新增缺省成员、编辑数组子项或安全切换联合分支。
- 通用渲染只给部分缺省图片、主题、内联效果留入口。saveEntity 还接受部分专页例外。普通字段缺失时会被拒绝。是否可删除也要逐分支核实，空字符串、false、0、空数组与未声明不可互换。下方缺口表逐项对照此限制。
- 通用 ID 与 resourceId 锁定。data-services/authoring/content-change-plan.ts 的 ContentChangeIntent 明确提供 rename-story、rename-pic、repair-entry-story、move-declaration。修复引用、文件移动、显示名称、实例复制都不能当作通用改 ID 或复制声明。本期不扩通用改 ID／复制，不显示无效按钮。
- IAS 另走 world-edit-model.ts、create-world-common-edits.ts 的 editTags、editDefaults、editEnterCondition、editWorkingList、editReveal、editField 与 Area、Spot 专用命令，create-world-definition-edits.ts 负责声明操作。Story、Pic、Map、强化也有专用路径，不能用通用保存限制推断全部页面。逐支追查到实际写入及重新载入。
- world-browser.ts 在工作副本判断前检查 runtimePackAvailable，worldConditionContext 仍有 registry 回退。须验证未采用包、同 ID 玩家包和依赖包，作者数据与运行预览分开，不能简单绕过所有权限判断。
- data-services/datapack/working-copy.ts 的 writeFrom、WorkingDeclarationWitness 与 AuthorWorkingPort.save 是写入及持久化基础。保持修订、定位、冲突和回执归属，不能把文件可写当作成员级编辑 API。

## 成员与目标组合

| 声明 | 顶层成员 | 应有工具及领域检查 |
| --- | --- | --- |
| stories | cardGradient?{} · cast?{} · directoryId? · extra?{} · hierarchyString? · id · initId? · name · nodes[] · publicDescription? · startContext~ | 故事流、演出角色、起始上下文、目录引用；节点增删排序与局部目标校验 |
| activeStories | activation{} · availableInits[] · block? · blocksInteraction? · branchGuards?[] · cardGradient?{} · catalog?{} · completionReward?{} · completionStrategy?~ · conditionalRewards?[] · directoryPlacements?[] · extra?{} · followUps?[] · id · interruptible? · kizuna?{} · leaveArea? · openingTitle? · owner? · publicDescription? · reactions?[] · replayable?~ · revealTriggers?[] · storyId · tags?[] · travelToStartContext?~ · triggerCondition{} | Entry 四页；主动激活、故事引用、可用世界线、门控与奖励分支 |
| passiveStories | activation{} · availableInits[] · block?{} · blocksInteraction?~ · branchGuards?[] · cardGradient?{} · catalog?{} · completionReward?{} · completionStrategy?~ · conditionalRewards?[] · directoryPlacements?[] · extra?{} · followUps?[] · id · interruptible?~ · kizuna?{} · leaveArea?~ · openingTitle? · owner · publicDescription? · reactions?[] · replayable?~ · revealTriggers?[] · storyId · tags?[] · travelToStartContext?~ · triggerCondition{} | Entry 四页；按 activation 区分随机与角色阶段，变更分支不得留下不适用成员 |
| passivePools | children[] · condition?{} · cooldownFrames?~ · id · name? · owner? · tags?[] | 入口与子池引用、权重或顺序依契约、冷却与归属；检测循环 |
| storyDirectories | acceptExternalEntries?~ · characterId? · coverPicId? · description? · hierarchyString? · id · initId · order?~ · parentId? · primary?~ · public?~ · themeDesignId? · title? | 标题、封面、上级、排序、归属与接纳范围；只改声明，不建设目录浏览模式 |
| inits | defaultAreas[] · description · enterEffects?[] · extra?{} · id · name · presentation?{} · purchaseCost?[] · revealTriggers?[] · startStoryId? · tags?[] · theme?{} · themeId? · triggers?[] · worldTilt? · worldTiltAlias? | 基本信息、开局、默认区域、触发与揭示；补查 worldTilt 与别名、进入效果分组 |
| areas | adjacentAreaIds?[] · coverPicId? · defaultSpots[] · description · enterCondition?{} · enterEffects?[] · extra?{} · id · initId · name · navigationMapId? · onVisitReveal?[] · presentation?{} · quickPassage?~ · reveal?{} · tags?[] · theme?{} · themeId? | 基本信息、默认地点、导航与相邻、进入与揭示；核查 quickPassage 和单向关系 |
| spots | areaId · colorGroupId? · conditionText? · description · extra?{} · functionalities?[] · gachaPools?[] · global?~ · iconPicId? · id · levelUpgrades?[] · maxLevel?~ · metadata?{} · name · presentation?{} · purchaseOptions[] · revealTriggers?[] · tags[] · theme?{} · themeId? | 基本信息、购买升级、功能、揭示；方案与等级分层，功能按联合类型编辑，卡池引用独立 |
| areaMaps | atlasRoot?~ · background?{} · collection?~ · description? · edges[] · firstEntryDiscovery?~ · id · initId? · name · nodeGroups?[] · nodes[] · openCondition?{} · reveal?{} · themeId? · type?~ | 共用画布、主题与节点检查器；局部 ID、节点组、首次发现和边引用联动 |
| maps | entryInfo?{} · fieldTrip{} · id · name · resumeVersion | 玩法入口信息、版本、fieldTrip 专属结构；不可套 AreaMap 节点命令 |
| characters | bond?{} · description · displayName · extra?{} · id · name · rarity · school · tags?[] | 基础档案、学校与稀有度、羁绊和标签；右侧反查变体 |
| characterVariants | affectionLevelCapByStar?[] · avatar? · colorGroupId? · curve? · description · displayName · extra?{} · id · isDefault?~ · name · presentation?{} · progression?{} · proto · rarity · school · theme?{} · themeId? | 原型与默认变体、头像、曲线、好感上限、成长与表现；引用按包解析 |
| npcs | avatar? · id · name | 名称和头像；核对头像声明的实际类型与预览 |
| charaProfiles | activeAvatar? · activeName? · avatars[] · id · names[] | 名称组、头像组与活动项；移除被选项时校验索引或键 |
| cultivateCurves | expTable?[] · id · levelBonusPerLevel?~ · maxLevel · starCost?[] · starMax?~ | 等级经验、星级费用和加成表；校验边界与表长 |
| gears | description? · extra?{} · iconPicId? · id · name · slot~ · tiers[] | 槽位、图标、分阶属性和消耗；保留每阶独立修改 |
| favoriteItems | description? · extra?{} · id · name · owner · stages[] | 所属角色、说明和阶段表；校验目标及阶段 |
| uniqueWeapons | description? · extra?{} · id · name · owner · stars[] | 所属角色、说明和星级表；不与通用装备混写 |
| traits | abandonCondition?~ · description? · effects?[] · extra?{} · id · learnCondition?~ · name | 学习、放弃条件、效果集合；独立清空可选条件 |
| items | affectorBundles?[] · affectors?[] · description · extra?{} · icon? · iconPicId? · id · maxStack · name · pickupEffects?[] · rarity~ · revealTriggers?[] · sellPrice?~ · type~ · useCondition?{} · useEffects?[] | 基础、堆叠、价格、获得与使用效果、持续提供、揭示；补 sellPrice、useCondition 缺省写入 |
| dropTables | condition?{} · entries[] · extra?{} · guaranteed?[] · id · maxRolls | 抽取配置、保底、条目、条件；逐项校验数量和目标 |
| shops | condition?{} · description? · entries[] · extra?{} · id · name · sections?[] · theme?{} · themeId? | 分区、商品、门槛和主题；分区调整检查商品归属 |
| gachaPools | closeWhen?~ · costPerPull · currency · description? · dupRewards?{} · featured?[] · id · members[] · mode · name · pity?{} · rates[] | 抽取模式、货币、费用、概率、成员、精选、保底和重复奖励；校验分支与概率 |
| enhancements | addsFunctionalities?[] · affectorBundles?[] · affectors?[] · attachment~ · autoApply · description · effects[] · extra?{} · iconPicId? · id · irreversible?~ · maxStacks?~ · name · presentation?{} · price?[] · revealTriggers?[] · tags?[] · theme?{} · themeId? | 价格、挂载联合、叠加、效果、提供和追加功能；直接挂载与运行影响分开 |
| triggerDefs | condition?~ · effects[] · extra?{} · id · on~ · once?~ | 事件、条件、效果、单次标记；按已有事件类型约束参数 |
| funcletDefs | calc~ · description · extra?{} · id · params[] | 参数、说明和计算表达式；复用既有解析诊断，不另造 DSL |
| milestones | condition~ · id | 条件编辑；右侧展示监听反查 |
| milestoneListeners | areaId · id · milestoneId · then[] | 目标里程碑、区域限定和 then 动作；按真实引用选择 |
| achievements | clue · id · listenerId · rewardDescription · title | 标题、线索、奖励说明和监听引用；说明文本不得创建奖励 |
| pics | alt? · defaultFit?~ · focalPoint?{} · id · label? · preload?~ · role?~ · src · tintable?~ | 资源预览、来源与元数据、焦点和字节替换；区分改声明和写文件 |
| resourceDefinitions | detailLabel? · label · order?~ · resourceId · showWhen?~ · wallet?~ | resourceId 为身份，钱包、名称、排序、详细名称与显示条件分开 |
| tags | description? · id · name · parent? | 名称、说明和父级；阻止自指和循环 |
| colorGroups | compositionType~ · description? · id · name · paletteV2?{} · roleColors?{} · slots[] · systemColorLayerIgnored?~ · theme?{} · unlock?~ | 组合方式、槽位、色板、角色色、主题和解锁；按实际结构预览 |
| colorEquipments | category?~ · colorGroupId · description? · id · name · theme?{} · themeId? · unlock?~ · whileEquipped?[] | 色组引用、类别、穿戴效果与解锁条件；提供来源与主题分离 |
| themeDesigns | description? · entityKey? · id · name · theme{} · unlock?~ | 实体目标、主题内容与解锁；目标类型决定候选 |
| themes | id · theme{} | 主题结构、颜色和预览；局部预览不改全局偏好 |
| affectionConfig | defaultLevelCapByStar?[] · expBeyond?~ · expCurve?[] · maxLevel?~ | 星级上限、经验曲线、溢出及最大等级；配置级校验 |
| characterPersistConfig | chatRead?~ · equips?~ · gacha?~ · roster?~ | 聊天已读、装备、招募与角色保留策略；不直接改玩家存档 |
| gearConfig | expItems[] · levelCost?{} | 经验物品与等级费用；校验物品引用、费用和索引 |

## 缺省写入静态筛查

仅列通用字段路径。按 d54a5c97 的 saveEntity 特例排除已有白名单。列出的可选成员在原声明不存在时不能经该通用通道补入。专用命令是否另有入口由对应任务验证。扩展袋不计入应补字段。配置单例单独走配置文件来源与修订，禁止伪造实体 ID。

| 表 | 通用通道缺省新增受限的成员 |
| --- | --- |
| passivePools | condition · cooldownFrames · name · owner · tags |
| storyDirectories | acceptExternalEntries · characterId · coverPicId · description · hierarchyString · order · parentId · primary · public · themeDesignId · title |
| maps | entryInfo |
| characters | bond · tags |
| characterVariants | affectionLevelCapByStar · colorGroupId · curve · isDefault · presentation · progression · theme |
| npcs | avatar |
| charaProfiles | activeAvatar · activeName |
| cultivateCurves | expTable · levelBonusPerLevel · starCost · starMax |
| gears | description |
| favoriteItems | description |
| uniqueWeapons | description |
| traits | abandonCondition · description · effects · learnCondition |
| items | icon · revealTriggers · sellPrice · useCondition |
| dropTables | condition · guaranteed |
| shops | condition · description · sections · theme |
| gachaPools | closeWhen · description · dupRewards · featured · pity |
| triggerDefs | condition · once |
| resourceDefinitions | detailLabel · order · showWhen · wallet |
| tags | description · parent |
| colorGroups | description · paletteV2 · roleColors · systemColorLayerIgnored · theme · unlock |
| colorEquipments | category · description · theme · unlock |
| themeDesigns | description · entityKey · unlock |

## 接管时逐成员补证

1205、1206 按上述表建立事实清单，1217–1222 负责各自消费者。除顶层外沿数组元素、对象、联合分支递归登记有业务意义的路径，例如 spots.levelUpgrades[].paymentOptions[]、spots.functionalities[].kind、enhancements.attachment、areaMaps.nodes[]。同类能力可合并记录，但异常成员必须单列。

每条记录至少列来源与键、成员路径、类型与缺省语义、读／设值／首次添加／清除、集合增删改序、切分支、候选与校验、提交符号、NEO 工具、样本和结果。按已验证、只支持整体替换、缺领域命令、缺 UI、明确只读、待裁定区分。实体级另核新建、删除、改名、复制、移动，禁止从字段可写推断实体 CRUD。未在此轮提供的能力明确留白，不要求重做旧 UI。
