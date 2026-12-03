# `/game` 高级编辑器内容与控件调查

调查日期 2026-12-03，源码基线 `dc4b001`。用途是供作者后续设计交互和工厂套件。按用户能打开的内容盘点，记录控件、可做的动作、写入归属及出现条件。Story、Entry、Pool 和 Directory 逐项见 [剧情侧成员清单](advanced-editor-story-inventory.md)。链接指向核对的实现入口。实现与绑定为本轮证据，视觉状态、交互顺畅度和真实浏览器行为仍待实测。

与控件对应的真实声明成员、默认文件位置及内置包字段见[游戏实际数据成员核对](game-data-member-inventory.md)。

## 工作台入口与共用内容

| 用户打开的内容 | 提供的操作与状态 | 归属 |
| --- | --- | --- |
| 左栏 Explorer | `Datapacks`、`Storys`、`IAS` 三类入口。树节点可展开、选择和定位，有来源区分、搜索和各目录提供的筛选。打开链接时保留资源及其来源。 | Explorer 自己的选择、搜索、展开状态。内容来源由各 provider 解释。 |
| 中栏内容及右栏属性 | 工具或资源实例投影自己的两栏。Story 打开正文、节点、Entry、Directory，World 打开 Init、Area、Spot。包管理有独立工具实例。 | 同一资源可能存在 Registry 和编辑态包两种来源。实例身份携带来源，不能只拿实体 ID 当编辑目标。 |
| 实例与工具条 | 打开、切换、关闭实例。当前实例决定标题、命令和状态。布局还有栏目宽度、滚动和选中恢复。Story 试播期间部分栏目切换为试播投影。 | 工作台会话状态、视图布局及反馈。 |
| 返回游戏 | 检查并保存当前输入，走正式应用流程，失败时展示阻断信息。包管理另有启用草案与正式配置状态。 | 作者文件提交、正式启用组合、候选 Runtime 与玩家状态各有独立职责。 |

三个内容目录以实际载入的包记录及版本为范围。Datapacks 列 Story／Entry／Init／Area／Spot，可按类型筛选。Storys 提供来源选择、目录入口、世界线及 Story／Entry 筛选和发出方选择。IAS 列 Init／Area／Spot。Storys 与 IAS 可显示已载入编辑态包中待应用的工作文件修订，搜索、引用候选和诊断也只读取已载入包。包库内其他版本仍可在数据包管理中选择和应用。 [Datapacks 目录](../../src/ui/workspace/datapack-explorer.ts) · [Storys 目录](../../src/ui/story-editor/view.ts) · [IAS 目录](../../src/ui/runtime-editor/world-browser.ts)

[工作台注册与两栏投影](../../src/ui/workspace/editor-workbench.ts) · [产品实际注册与 provider](../../src/ui/controller/controller.ts) · [浏览实例管理](../../src/ui/workspace/browse-instance-manager.ts)

当前 Controller 注册的独立工具是包管理。Scanner/Codex、旧 Runtime 编辑器、独立 `/editor` 及玩家侧 AreaMap 没有列入当前工作台专用表单。`/game` 启动时调用 `retireLegacyAuthoring()`。源码仍保留旧草稿及直接写 Runtime 的渲染和处理分支，做界面审查时需要分别核对是否出现、是否可执行以及写入去向。 [工作台注册](../../src/ui/controller/controller.ts) · [游戏启动](../../src/ui/main.ts) · [旧入口门控](../../src/ui/runtime-editor/actions.ts) · [Story 会话及写权限](../../src/ui/story-editor/controller.ts)

## 包管理和通用文件入口

| 内容 | 确认的字段和动作 | 数据落点及边界 |
| --- | --- | --- |
| 包列表 | 全部数据包／开发目录；导入 ZIP、新建编辑态；启用中／未启用双列表；点击选择、拖放改启用或顺序；图标、名称、Mod ID、版本、来源、记录模式及顺序。 | 启用与排序先进入配置草案。有固定或不可移除记录与能力限制。 |
| 包记录详情 | 名称、Mod ID、版本、记录模式、作者、来源、来源路径、图标路径、导入时间、正式和草案状态；依赖及正式／草案诊断；同名版本与启用槽冲突。特定编辑态记录允许改显示名称和作者。 | 以 `recordId` 区分同名版本和副本。元信息写包目录与编辑态记录。 |
| 内容与副本 | 打开编辑器；编辑文件；编辑定义字段；复制为普通态／新编辑态；导出可编辑归档／运行 ZIP。启用入口还提供加入、移出、移除包记录，按能力和正式启用状态出现。 | 复制、删除、导入、导出是包生命周期动作。移出启用集只改配置草案，单独删除包记录才处理其持久内容。 |
| 草案和正式应用 | 放弃草案、核对冲突、应用到 Runtime；保存和应用结果、校验详情、来源失败以及配置保存状态。 | 草案的放弃范围是启用配置。执行应用前还需验证实际参与运行的包及修订。 |
| 文件编辑器 | 选文件、完整 JSON 文本、保存状态、撤销／重做、新建 Init（ID 名称、显示名称）、按基线或历史修订恢复、处理保存冲突。 | JSON 文本和专用表单使用同一作者包。资产等非可编辑文件只读；存在待修正表单原文的文件可被锁定，避免原文被覆盖。原始 ZIP／生成兼容基线是打开旧来源的回退分支。 |
| 定义字段弹窗 | 文件定位、选表、选记录、按字段输入 JSON、待修正反馈、冲突处理和打开源文件。表单列表限定 `stories`、`activeStories`、`passiveStories`、`storyDirectories`、`inits`、`areas`、`spots`。 | 通用字段操作仍指向同一包文件。可从完整 JSON 访问的内容范围比这七张表更广，例如 AreaMap、Enhancement 的声明内容。 |

[包管理界面](../../src/ui/workspace/editor-datapack-management.ts) · [能力与状态](../../src/ui/workspace/datapack-management-view.ts) · [绑定、导入、应用及导出](../../src/ui/workspace/datapack-actions.ts) · [文件编辑器](../../src/ui/workspace/pack-working-files.ts) · [定义字段弹窗](../../src/ui/workspace/pack-working-definitions.ts)

## IAS 成员清单

三类详情共用摘要、关联对象跳转、作者诊断、文件读取状态及「完整声明」。工作字段需要可定位的编辑态来源，同一 ID 的其他来源可独立打开。名称等字段自动保存，结构化列表和条件有各自提交步骤。新建对话框使用短名和显示名，支持新建同类，在默认分片的 Init／Area 上还能新增子实体。删除和「更多 → 恢复到原版」以选中声明为操作对象。消失的引用以诊断呈现。双向边是用户主动选择的多声明命令。

| 界面对象 | 专用字段与操作 | 需要保留的行为差异 |
| --- | --- | --- |
| Init 基础 | `name`、`description`、`startStoryId`、`worldTilt`、`worldTiltAlias`；`defaultAreas` 逐个增删；`tags` 为标签路径；`purchaseCost` 资源与数量列表；`revealTriggers` 规则列表。 | 起始剧情的候选区分正文和主动 Entry。默认区域是引用集合；修改它与新建 Area 是两个动作。`enterEffects`、`triggers`、`theme`、`extra` 没有专用控件。 |
| Area 基础 | `name`、`description`、`initId`、`navigationMapId`、`quickPassage`；`defaultSpots` 增删；`tags`；`enterCondition` 编辑、清除。 | 导航图是一个 AreaMap 引用。`enterEffects`、`theme`、`extra` 没有专用控件。 |
| Area 拓扑 | `adjacentAreaIds` 相邻区域，添加／移除出边、补成双向、移除双向；候选按当前 Init 筛选，已有缺引用单独显示。 | 单向命令只改当前声明。双向命令明确涉及两个，需校验同包的目标和提交批次。 |
| Area 信息规则 | `reveal` 分存在、名称、条件、用途四面，逐项选择模式或编辑条件；`onVisitReveal` 各项勾选及恢复默认。 | 单项缺省、规则条件和访问揭示选择对应独立语义。 |
| Spot 基础 | `name`、`description`、`areaId`、`maxLevel`、`conditionText`、`global`、`tags`。 | 条件文本是给玩家看的内容。`global` 等可选布尔会区分默认、是和否。 |
| Spot 支付／等级 | `purchaseOptions` 和每条 `levelUpgrades[].paymentOptions` 的方案 ID、显示名、条件、费用与排序；费用行可选资源／物品、具体对象和数值或表达式。升级行的 `level`、条件、效果、增删和排序。 | 支付方案可复用相同的编辑语义，升级有独立的等级验证与效果列表。 |
| Spot 功能 | `functionalities` 的行 ID（展示）、类型、持有要求、条件、排序和移除；固定产出的资源与数量／表达式，线性产出的资源、每级数量与起算级，商店和行动入口的对象引用；招募、重启与重置世界线。已有玩法地图／角色培养分支受限，地图 ID 显示及 JSON 提示。 | 类型决定字段和可选动作。类型切换涉及特定字段的清理和初始值。 |
| Spot 关联卡池及揭示 | `gachaPools` 增加引用、排序、移除和缺失标记；与 Init 共用 `revealTriggers` 的增删、排序、条件及五种揭示目标（存在、名称、条件、用途、解锁）。 | 关联卡池编辑的是 Spot 的引用列表。卡池内容与 Story 里出现的被动 Entry 抽取池是不同对象。 |

[IAS 工作文件详情与命令](../../src/ui/runtime-editor/world-browser.ts) · [基础字段策略](../../src/data-services/authoring/content-policies.ts) · [Area](../../src/ui/runtime-editor/working-area.ts) · [支付与升级](../../src/ui/runtime-editor/working-spot-payments.ts) · [功能与卡池](../../src/ui/runtime-editor/working-spot-functions.ts) · [Init 起始剧情与揭示](../../src/ui/runtime-editor/working-world-reveal.ts)

通用列表弹窗实际分资源金额、资源／物品费用、效果三种模式。效果行包括操作、目标、效果值 JSON，触发 Entry 时有接收角色，旅行时有通知选项。部分效果目标有类型化候选，其余保留文本目标入口。与 Story Operation 的专用状态动作控件一起审查时，须保留两处各自使用的数据合同。 [共用列表](../../src/ui/workspace/working-list-controls.ts) · [效果操作候选](../../src/ui/runtime-editor/dsl-editors.ts)

## 工厂套件审查用的分类

这些分类来自现有控件的行为差异，供后续交互设计选用。重点是实例、来源、字段与写入边界都能说清楚。

| 家族 | 工作台中的样本 | 设计时需核对的合同 |
| --- | --- | --- |
| 文本、标量和可选对象 | 名称与简介、Story 文案、权重、三态布尔、枚举、颜色表达式、选填子对象。 | 默认与显式值、待修正原文、即时显示与持久化反馈、输入法与焦点。 |
| 实体及资产引用 | Story、Entry、Area、Init、角色／角色差分、资源、图片、主题、地图、卡池。 | 候选来源、依赖范围、实体类型、同名记录、缺失与重复、禁止选择原因。支持按需检索是规模设计议题。 |
| 结构化行、条件树与效果 | 支付、奖励、触发、功能、Choice 选项、池成员、标签路径、背景层、条件树、效果列表。 | 稳定行身份、增删转换与排序、树节点编辑、可选条件、局部错误及取消。条件的使用场景和 DSL 约束需要保留。 |
| 内容导航与图形操作 | Explorer、关系与 Flag 表、目录放置和顺序、Story 流与画布。 | 当前选择、可写来源、定位、拖放含义、引用失效提示、跨文件命令的确认范围。 |
| 审查、预览和诊断 | 只读摘要、完整声明与 JSON、缺引用、隔离试播、主题预览、保存冲突和正式应用反馈。 | 明确正在看的数据版本，预览退出行为和失败后的可编辑状态。 |
| 文件、包和运行命令 | 首次编辑、恢复、重命名、删除、复制、导出、启用、应用。 | 将写入目标、涉及文件、修订与后果接入确认及结果反馈。跨记录的命令需要单独的事务范围。 |

规模检查的起点在引用和导航。源码中已有作者声明索引，但部分界面仍遍历投影，并把候选完整写入原生 `select` 或 `datalist`。按几千个 Story、百来个 Area 的假设，优先用最大候选的 Story／Entry 选择器和多个同时挂载的 Choice／Pool／Directory 表单测候选数量、打开耗时、输入响应与 DOM 行数。记录索引查询成本、视图装载成本、一次编辑后重绘范围三项。建议设计稿把跨来源查询、候选标签、失效显示作为同一服务面，把排序批次、内容修改和 Registry 应用保留为清晰的独立命令。 [作者声明索引](../../src/data-services/authoring/authoring-project-index.ts) · [Story 引用候选](../../src/ui/story-editor/property-options.ts) · [Area 候选](../../src/ui/runtime-editor/working-area.ts)

## 证据与待核对项

- `workbench-registration` 可佐证注册合同，`authoring-project-index` 可佐证作者索引，`authoring-current-format` 与 `authoring-legacy-writes` 可佐证格式和旧写门控，`author-pack-indexeddb` 可佐证存储。各测试的覆盖范围以断言为准。本轮静态核对没有重跑这些测试。 [工程测试](../../tests/engineering-modularization)
- 旧交付台账给出领域控件的历史施工证据。当前文件模式的证据优先看 0485 及 0486–0491，特别留意旧源文件选择、草稿按钮和旧写路径的条件差异。 [历史台账](other-work/m04-b-authoring-delivery-ledger.md) · [0485 证据](0485-p11-end-to-end-evidence.md) · [当前任务索引](00-index.md)
- 交互设计审查需在真实 `/game` 核对同名来源、未载入作者包是否从内容目录和引用中排除，以及损坏声明、缺引用、恢复和多标签冲突。记录控件状态、提示位置、焦点与原文是否保留，以及关闭和重新打开后的结果。正式浏览器验收仍按 0482。 [0482](other-work/task-0482-author-game-browser-acceptance.md)
