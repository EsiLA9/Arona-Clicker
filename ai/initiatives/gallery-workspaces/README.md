# Gallery 多工作区与跨资源实例实验

从 [现有样册](../authoring-components/gallery/index.html) 的「毕业前的试玩会」出发。作者正在改桃井的台词，想确认投影仪零件能从哪里拿、天台到底在哪个世界、是谁在发出消息。希望他能沿内容关系找到答案，再回到刚才那一句，途中不必关掉任何文稿。

## 实验路线

| 顺序 | 可交付的体验 | 判定问题 |
| --- | --- | --- |
| [0716](../../plan/task-0716-gallery-rail.md) | 八个工作区、统一实例、样例装载与往返 | 切左栏时能否继续看手里的文稿？ |
| [0717](../../plan/task-0717-gallery-world.md) | 包配置、世界、区域导航和入口 | 能否分清属于哪里、默认开放什么、从哪里开始？ |
| [0718](../../plan/task-0718-gallery-resources.md) | 角色、物资、规则、行动、表现 | 同一对象多处被使用时，改一处能否查清影响？ |
| [0719](../../plan/task-0719-gallery-story.md) | Story 与 Talklet 两级编辑查看 | 能否从一句话追到人物再返回，且不误以为能制作完整演出？ |

0716 先建立可运行底座，后面三份可各自验收。公开 Focus 保持原选择。沿用 [样册](../authoring-components/README.md) 的本地原型边界。界面只在 Gallery 内改，所有编辑仅限本次页面会话。每份交付附一条正常路径、一次取消或失败恢复和浏览器实测记录。

## 入口与样本

只从 src/ui/workspace/editor-workbench.ts 的 editorExplorerTypes 和 entity-routes.ts 的 entityRoutes 取入口及表分组。前者的静态列表只有数据包、剧情、IAS，以下八组按完整路由清单做实验。界面沿用 Gallery，不照搬产品编辑器。关系依据 src/data-services/contracts/datapack.ts 和各 Task 指出的定义。

| 入口 | [样例字段](fixtures.json) | 首次可试 |
| --- | --- | --- |
| 数据包 | gearConfig、characterPersistConfig、affectionConfig、extras | 装备经验材料 → 投影仪零件 |
| 剧情 | storyDirectories、activeStories、passiveStories、passivePools、stories | 零预算筹备 → 桃井的清单 |
| IAS | inits、areas、spots、areaMaps | 千禧 → 第一仓库 → 仓库补给 |
| 角色 | characters、characterVariants、charaProfiles、cultivateCurves、gears、favoriteItems、uniqueWeapons、traits | 桃井 → 夏日变体 → 海盐蓝 |
| 物资 | items、dropTables、shops、gachaPools | 零件 ← 维修包、掉落表与装备配置 |
| 规则 | enhancements、triggerDefs、affectorPacks、funcletDefs、milestones、milestoneListeners、achievements | 首映在即 → 监听 → 里程碑与区域 |
| 行动 | operationEvents、operationLocations、operationActions、studentOperationProfiles、operationStrategyProfiles、operationCardPools | 布置试玩会 → 会场 → 试机 |
| 表现 | pics、resourceDefinitions、tags、colorGroups、colorEquipments、themeDesigns | 桃井头像 ← 演出档案 |

[fixtures.json](fixtures.json) 是可供装载的字段片段，省略必填数据与复杂逻辑，不能导入产品。剧情按原样册身份补充，people、fix、spare 等沿用 catalog-sample.js 中的成员，保留原包与别名。其余记录用本地样例包。标签用短名，缺显示名时用样册文案或 ID。AreaMap 只展示导航引用。排除 maps、mapEntry、MapRun 以及相关玩法、存档和调试工具。Operation 独立保留为静态内容。

## 整体验收

从 IAS 的社团教室查到行动和招募池，从池定位夏日桃井，与普通桃井并排保留实例。改后者的台词，沿人物档案查看图片，再返回原节点。切到千禧 IF，两个天台不会混在一起。重置后全部恢复。首次使用者应能指出当前浏览的工作区、正在编辑的资源、以及哪些内容只是示意。负责人据此决定继续打磨的组件。
