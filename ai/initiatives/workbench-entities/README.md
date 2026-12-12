# 高级编辑器实体分区与逐类编辑

作者从「想改商店卖的饮料」出发，打开物资，搜索饮料，看见物品和来源，修改堆叠，再从右栏回到使用它的商店。左树保留搜索现场，中栏始终是活动文档，右栏回答当前所选条目是什么、关联谁、哪里有错。验收的最小单位是一次能保存、重开且没有改错来源的编辑。

## 类型归属与交付顺序

沿用 /game 的 Editor Workspace Frame 和 EditorWorkbench。Rail 保留原前三席，再增加五席。按作者要做的事分区，表名只供实现定位。一个声明有一处主入口，关系、意群、收藏和搜索可以提供多处捷径。分区不改变磁盘目录、包归属或运行时注册方式。

| 交付 | Rail | 左树主路径 | 数据字段 |
| --- | --- | --- | --- |
| [task-0503](../../plan/task-0503-entity-routes.md) | 公共 | 既有三入口 → 角色、物资、规则、行动、表现 | — |
| [task-0504](../../plan/task-0504-entity-document.md) | 物资 | 物品 → 能量饮料 | items |
| [task-0505](../../plan/task-0505-entity-economy.md) | 物资 | 掉落表、商店、招募池 | dropTables、shops、gachaPools |
| [task-0506](../../plan/task-0506-entity-story.md) | 剧情 | 剧情目录 → 故事与入口；被动池 | stories、activeStories、passiveStories、passivePools、storyDirectories |
| [task-0507](../../plan/task-0507-entity-world.md) | IAS | 世界线 → 区域 → 地点；区域导航图、玩法地图 | inits、areas、spots、areaMaps、maps |
| [task-0508](../../plan/task-0508-entity-characters.md) | 角色 | 角色 → 变体；演出档案 | characters、characterVariants、charaProfiles |
| [task-0509](../../plan/task-0509-entity-growth.md) | 角色 | 养成 → 曲线、装备、爱用品、专属武器、特质 | cultivateCurves、gears、favoriteItems、uniqueWeapons、traits |
| [task-0510](../../plan/task-0510-entity-rules.md) | 规则 | 强化、触发器、效果包、函数定义 | enhancements、triggerDefs、affectorPacks、funcletDefs |
| [task-0511](../../plan/task-0511-entity-goals.md) | 规则 | 目标 → 成就、监听、里程碑 | milestones、milestoneListeners、achievements |
| [task-0512](../../plan/task-0512-entity-operations.md) | 行动 | 事件与地点；动作与卡池；学生与策略 | operationEvents、operationLocations、operationActions、studentOperationProfiles、operationStrategyProfiles、operationCardPools |
| [task-0513](../../plan/task-0513-entity-presentation.md) | 表现 | 图片、资源显示、标签 | pics、resourceDisplays、tags |
| [task-0514](../../plan/task-0514-entity-colors.md) | 表现 | 配色 → 配色组、配色装备、主题 | colorGroups、colorEquipments、themeDesigns |
| [task-0515](../../plan/task-0515-entity-config.md) | 数据包 | 选定包 → 包级设置 | gearConfig、characterPersistConfig、affectionConfig、extras |
| [task-0516](../../plan/task-0516-entity-journeys.md) | 联验 | 搜索、收藏、意群 → 实体 → 回到树 | — |

商店和招募都是资源交换，池成员可跳角色。培养装备属于角色，配色装备属于表现。演出档案在角色下独立出现，图片可跨档案共享。标签是可复用的展示与分类资料。行动有独立事件、地点、动作与配置关系，避免与 IAS 的世界地点混用。数据包继续持有工程、文件、Markdown、意群及包级设置。嵌套节点、条件、效果与商店条目随父声明保存。

## 取样与缺口

以 src/data-services/datapack/fragment-parser.ts 的 DATAPACK_LIST_FIELDS（41）及 DATAPACK_SINGLETON_FIELDS（3）为全集，再按 entity-file-layout.ts 加 extras。扫描 datapack/base@1.0.3、datapack-dev/addition_test 和 area-achievement-demo 解包目录的 JSON 顶层非空声明数组，不重复统计 ZIP。基础包覆盖 24 表，另有 gearConfig 和 extras。开发包补 themeDesigns、tags 和三张目标表。其余 12 表为 maps、六张行动表、storyDirectories、funcletDefs、favoriteItems、uniqueWeapons、traits，另补 characterPersistConfig、affectionConfig。用测试夹具覆盖，不能据空包删入口，也不能把测试内容写进基础包。

基础包 74 个物品适合先验证搜索与滚动。15 个区域、26 个地点和 6 张区域图适合检验层级与交叉引用。资源显示的取键例外在 definition-catalog.ts 已处理，working-definitions.ts 仍检查 value.id。单例与 extras 使用固定配置路径。三类写入各走自己的适配，不能给配置或资源显示补假 ID。

## 作者操作约定

- Rail 只选择左栏。保留各分区的包筛选、查询、展开和滚动。树头给搜索、范围和按类型新建，普通包可查阅。多个可写来源时显式选择，当前筛选唯一可写包时预选并显示。无内容时保留新建与清除筛选，区分未装载、尚无声明和没有匹配。
- 树行以名称为主，无名回退原键，同名加来源和种类。单击叶子打开或复用标签，单击组只展开。右侧引用区分打开、替换与定位；定位才将树带到目标。空白首页由显式命令进入，首页行只预览。切换实例保持左栏，切换中栏子项局部更新右栏。
- 右栏折叠时，中栏保留错误摘要与打开详情的动作，专注模式仍能完成必填编辑。下钻返回原标签恢复子项和滚动。新增类型没有独立的布局存储。遵循 ui-style/visual-languages/authoring/patterns/workbench.md，两主题共用图标、滚动和拖宽规则。
- 保存使用工作副本和现有冲突处理。编辑、硬保存、运行版本分别显示。过期、歧义、来源移除时保留输入并给重新定位或回源动作。反查不完整时标明已索引范围，不能用空结果承诺可安全删除。

## 与在途工作的交界

1. 先做 0503、0504。0493 的成功装载范围、0494 工作状态、0502 空白首页已到待验收，按当前接口接入并复测。0492 暂缓部分由 0506 先核对，原任务保留状态与证据；0484 原位编辑由 0507 延续。0456 的保存、应用、重启仍归原链。
2. 首件通过后可按分区并行，0508 接 0509，0510 接 0511。0505 与 0514 在各自已有树上增组；先交付的引用可回源，目标接入后改为同一解析器打开。公共注册改动集中到 0503，领域只提供描述和编辑投影。
3. 0496–0498 负责文件、地址与意群，0499 和 0500 负责收藏与 Navi。建议在 0500 首个 Story 选择器就传入允许类型、来源范围、打开或回填意图，让后续表复用。新域可先做树和编辑，选择器接通前保留现有引用输入与校验。0495、0501 持有构建和工程往返，0516 增加跨域 UI 证据。

全部类型可按表复核、跨域打开不串包、失败保留原现场、编辑后从文件重读一致，才交负责人体验。此次只建立计划，未改 Focus 或授权产品施工。
