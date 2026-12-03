# 游戏数据编辑工厂单位调研

2026-12-03，源码基线 `e0414b3`。供 `/game` 高级编辑器交互设计审查。沿用[实际数据成员核对](game-data-member-inventory.md)的范围，包含 41 张声明表、3 项全包配置、`extras`、包清单，以及它们触达的 292 个项目内嵌套类型和分支。内置包未采用的合法分支也纳入。逐类型归属见[数据契约覆盖表](game-data-editor-factory-coverage.md)。

**暂缓为色彩系统提供高级编辑器编辑服务。** 色彩组、色彩装备、主题定义、嵌套 `ThemeDef`、主题覆盖和色彩效果值仍是有效数据。一般表单可以显示原值、选择既有引用和检查失效引用。修改同一声明的普通字段时应保全这些数据。包清单颜色与剧情卡片渐变也列入暂缓的专用色彩输入。Story 的正文模板、对齐、发出方、演出定位和节奏仍属内容编辑。

## 单项与组合

| 单位 | 可共用的行为 | 场景提供的规则 |
| --- | --- | --- |
| 文本、数值、开关、枚举 | 输入、默认值、可选状态、原文与字段诊断。 | 必填、范围、单位、整数和 `0`、空串、`false`、缺省的差别。 |
| 引用及标签 | 查找、选取、定位、来源标识、缺引用原值、列表与层级路径。 | 全局实体、包依赖、宿主局部 ID、标签及词法作用域。资源候选来源和派生项由领域明确给出。 |
| 行列表、键值及分支对象 | 添加、移除、排序、可选子对象、按判别值展开、行级诊断。 | 顺序语义、持久 ID、允许的键、重复规则和分支切换时的保留方式。无显式 ID 的行可在会话内有稳定身份。 |
| 条件树 | 组／叶、选择、嵌套、排序、折叠、条件摘要。 | 文法、叶选项、缺省、空组、作用域和嵌套限制。 |
| 值表达式及结构值 | 字面值、引用参数、表达式节点、列表和对象。 | 允许的算符、数值边界、查找对象、求值时点与不完整原文规则。 |
| 价值项及组合 | 资产、数量、可选条件、份数、列表与备选外壳。 | 支付或获得、同时或择一、按件乘算、掉落权重、概率和保底。 |
| 命令、效果、触发 | 按操作显示目标与参数、有序行、触发与动作结构。 | 事务边界、执行时点、允许目标、生命周期和试播行为。 |
| 节点、边、目录 | 图或列表定位、节点详情、连线、缺引用反馈。 | 播放顺序、拓扑或局部图规则、归档投影和多文件命令。 |
| 声明与文件操作 | 地址、可写资格、原文、修订、恢复、冲突提示。 | 文件归属、批次范围和是否需要确认。 |

一个单位在当前声明地址及字段路径上接收已知值或待修正原文，返回编辑意图。领域组合确定作用域、验证和批次，文件服务核对 `recordId`、路径与修订。同一套引用查询可返回 ID、名称、来源、状态和地址，实际调用声明所需类型与作用域。几千个 Story 的规模下可按查询分批给出候选，同时保留当前值及其缺失／重名状态。 [作者索引](../../src/data-services/authoring/authoring-project-index.ts) · [文件字段提交](../../src/data-services/datapack/working-definitions.ts) · [现有引用候选](../../src/ui/story-editor/property-options.ts)

## 需要分开校验的相同结构

| 组合 | 源码中的差异和设计边界 |
| --- | --- |
| 条件树 | 进入 Area、Choice 出现、奖励与功能等共用 `Condition`／`ConditionGroup` 形状，叶候选按场景给出。Operation 的 `all`／`any` 只包叶，Gameplay Map 另有本地状态和循环范围。共用树交互，分别解析、校验。Choice 的 `requiresFlag` 是局部键存在性输入。 |
| 价值堆 | 此处用来讨论「价值项及组合」。`ResourceAmount` 是资源数量，`CostItem` 为资源或物品加表达式。`PaymentOptionDef.costs` 的项同时支付，方案之间择一。`ShopPrice.unitCosts` 按购买数量乘算。成长成本、掉落、池权重和战斗资源可复用行交互，分别保留单位、账户、分布与结算语义。 |
| 值表达式 | 通用 `ValueExpression` 依 `type` 和 `ValueSource`，Gameplay Map 依 `kind`、安全整数和局部作用域，Operation 轨道有 `initial/min/max`。复用树和参数外壳，算符和范围由每个适配入口给出。旧运行控件的深度限制只描述该控件。 |
| 效果与触发 | 世界 `Effect[]`、Story State／Overlay／Presentation、Affector、Operation 与 Gameplay Map 各有合同。商店结算限制在 transaction-safe 子集。Map 程序区分 prepare／resolve／triggers。行和目标控件可共用，执行与校验规则留在领域内。 |
| 图与关系 | Area 邻接保存 `adjacentAreaIds`。AreaMap 的边不能授予旅行，Gameplay Map 边属于局内图。Story 转移指向另一个声明，正文顺序来自 `nodes`。Directory 可从路径投影，主动发起的双向边或归档批次有明确写入范围。 |

[条件树](../../src/ui/story-editor/condition-tree-dialog.ts) · [费用](../../src/data-services/contracts/cost.ts) · [商店](../../src/data-services/contracts/shop.ts) · [通用表达式](../../src/engine/contracts/expression.ts) · [Operation](../../src/data-services/contracts/operation.ts) · [Gameplay Map 效果](../../src/data-services/contracts/gameplay-map-effects.ts)

## 现有实现中可提取的起点

| 已有能力 | 调研结论 |
| --- | --- |
| `openConditionTreeDialog` 与条件字段 | 已经挂到 Story 与 World。可以提取节点操作和布局，向调用方取得合法的叶、引用范围与提交策略。预览的条件结果由调用方提供。 |
| `openWorkingListDialog` | 已有 `resource-amount`、`payment-cost`、`effect` 三种现用模式。行操作、原值及错误反馈是价值项和效果单元的现成样本。支付方案整体、池成员和商店库存仍分别组成上层单元。 |
| `renderStructuredValue` 与 JSON 编辑器 | 已能显示树形对象和值，并提供完整 JSON 文件入口。适合开放扩展和未接入分支的原文保全。结构化树只能说明形状，字段的引用和数值语义由领域声明。 |
| `storyReferenceOptions`、IAS 专用候选和作者索引 | 同类引用入口目前仍存在多种枚举路径。提取时先统一候选协议和来源，保留 Story 自身、当前 Init、包或图的局部约束。 |
| `changeWorkingDefinitions` 与作者文件保存 | 专用表单可以沿现有字段提交服务保存。领域命令负责批次范围，工具单元在同一文件中保留未编辑的成员，包括暂缓编辑的表现数据。 |

[条件输入合同](../../src/ui/story-editor/condition-fields.ts) · [通用列表](../../src/ui/workspace/working-list-controls.ts) · [结构值](../../src/ui/story-editor/structured-value.ts) · [IAS 候选](../../src/ui/runtime-editor/working-area.ts) · [文件编辑器](../../src/ui/workspace/pack-working-files.ts)

## 全部表及包配置的组合登记

表内列各自的组合与领域差异。实际的每个字段和分支直接对照[一级成员与内置数据](game-data-member-inventory.md)和[嵌套合同](game-data-member-contracts.md)。通用的 ID、名称、描述、标签和扩展仍归各自声明。

| 表／配置 | 工厂组合和该表自身的规则 |
| --- | --- |
| `inits` | 默认 Area 列表、正文／主动入口引用、购买资源、进入效果、触发、揭示。倾斜数值当前为字符串。 |
| `areas` | Init 和导航图、默认 Spot、单向邻接／显式双向命令、进入条件和效果、信息及访问揭示。归属改动只改本声明。 |
| `spots` | Area、等级／共享、支付与升级、效果、功能分支、招募池引用和揭示。分支覆盖固定／线性产出、重启／重置、招募、商店、行动、地图和角色培养。 |
| `maps` | 入口与执行版本、局部节点边、队伍、资源、状态、候选池和遭遇，以及分阶段效果程序。按地图自身校验局部 ID。 |
| `areaMaps` | 开放、揭示、收录、节点、边、位置和节点动作分支。显示、收录与旅行各有条件。 |
| `operationEvents` | 关卡版本、位置／池／主体、局部事实／资源／轨道、目标、分结局、失败和奖励。核对 Event 的引用闭包。 |
| `operationLocations` | 局部场景、行动、选择、费用、阶段、路由、回合与访问限制。选择动作时使用当前关卡上下文。 |
| `operationActions` | 资格、标签、条件、成本、目标策略、效果。目标关系、选择模式与候选动作按 Operation 合同。 |
| `studentOperationProfiles` | 角色、候选和优先动作、能力与理由、策略、池、随机技能规则。保留引用域和顺序。 |
| `operationStrategyProfiles` | 行动策略偏好与偏差值。偏好值保留其排序语义。 |
| `operationCardPools` | 选择器、加权来源，符合关卡、主体与候选动作范围。 |
| `enhancements` | 持有、叠层、不可逆、价格与归属、效果、附加 Spot 功能、Affector、揭示与实体表现。 |
| `activeStories` | Entry 身份、正文和目录、主动接取和兜底、触发、重读、奖励／反应／后续。不开放被动限制字段。 |
| `passiveStories` | Entry 外壳、随机的权重／重复／冷却，或好感的归属／等级或前置剧情／冷却，以及被动限制。 |
| `stories` | 正文资料、归档、起始空间及六类节点。节点顺序来自 `nodes`，`stages` 为兼容数据。 |
| `storyDirectories` | 路径或手工层级、父级、顺序、封面、角色和主题引用、公开与外部收录。区分派生节点与有文件资料。 |
| `items` | 类型、稀有度、堆叠、使用和拾取条件／效果、出售、揭示和 Affector。使用与拾取是独立事件。 |
| `dropTables` | 掉落项、数量区间、权重、单行条件、保证项、`maxRolls` 和整表条件。组合沿抽取规则。 |
| `affectorPacks` | 能力授予、图／流、效果、特定引用和扩展。挂载和卸载有运行生命周期。 |
| `triggerDefs` | 事件分支、可选条件、效果、是否一次。事件分支决定其上下文。 |
| `milestones` | 稳定身份与条件。运行时固化完成事实。 |
| `milestoneListeners` | 里程碑和 Area 引用、`then` 效果。保留首访监听语义。 |
| `achievements` | 监听器、标题、线索与奖励说明。实际效果由监听器定义。 |
| `funcletDefs` | 说明、可用参数、计算值、扩展。参数与读值入口有作用域。 |
| `characters` | 原型资料、学校／稀有度、标签和好感里程碑。其引用域与差分独立。 |
| `resourceDisplays` | `resourceId`、标签、显示条件、顺序。`resourceId` 兼作声明身份。 |
| `pics` | 路径／URL、说明、用途、焦点、适配、可着色和预读。资产字节由文件服务持有。 |
| `charaProfiles` | 角色、局部名称／头像列表、各自的默认键。 |
| `passivePools` | 随机 Entry／子池、权重、冷却、归属、标签、条件及循环检测。 |
| `characterVariants` | 原型、资料覆盖、默认差分、头像、曲线、培养、好感上限与表现。缺省触发继承。 |
| `cultivateCurves` | 经验、等级、星级、成本与加成曲线，有阶梯与边界。 |
| `colorGroups` | 色槽、组合方式、主题、解锁。保留数据及引用，暂缓专用编辑。 |
| `colorEquipments` | 色组、分类、效果、主题、解锁。暂缓色彩装备专用编辑。 |
| `themeDesigns` | 所属实体、主题、解锁、资料。可引用，暂缓专用编辑。 |
| `favoriteItems` | 归属差分、阶段、成本、解锁和效果。阶段为局部升级序列。 |
| `uniqueWeapons` | 归属差分、星级、费用、效果。星级有自己的上限。 |
| `traits` | 学习／卸除条件与效果。学习与卸除分别配置。 |
| `gears` | 装备位、层级、经验、成本与扩展，装备位和层级属于装备域。 |
| `gachaPools` | 模式、货币、成本、稀有度／权重、限定、保底、重复奖励、成员、关闭条件。与被动 Entry 池不同。 |
| `shops` | 分区、商品、单价、库存、购买策略、条件与效果。保留检验、锁定解释和结算安全边界。 |
| `tags` | 路径身份、父标签与显示资料。定义与普通标签列表分开。 |
| `gearConfig` | 包级经验材料映射、通用等级费用，有缺省回退。 |
| `characterPersistConfig` | 包级角色系统持久范围，各子项可分别配置。 |
| `affectionConfig` | 包级经验曲线、超出曲线策略、最大等级与星级上限。 |
| `extras` | 包级 ExtraPath 映射，值为开放结构。保留路径、作用域和原文。 |
| `datapack.json` | 格式、包身份、版本、作者、依赖、图标与颜色。包目录检查身份和依赖。颜色保留、暂缓编辑。 |

## 设计稿可用的对照样本

- 条件树用 Area 进入、Choice `showWhen` 与 Operation 谓词，验证共用外壳能保留合法的叶、作用范围和嵌套差异。
- 价值项选 Init 购买费用、Spot 多方案、Shop 单价和 Entry 条件奖励，再用 Gameplay Map 局部账户核对数值约束。每个样本都要能看出一行值、行的组合和领域后果。
- 结构组合选 Area 有向邻接、Story 转移和 Directory 归档，核对重名、缺失引用和修改范围。同一作者文件修改普通字段时对照暂缓编辑的主题数据。

| 组合的最小编辑对象 | 对照对象与保留规则 |
| --- | --- |
| 一条 Spot 支付项 | 资产类型 → 对应资源或物品 → 数量。上一层支付方案再组合条件、名称和多条资产。另一方案独立存在。 |
| 一条 Entry 条件奖励 | 条件树＋有序效果列表。输入由一条规则持有，可单独移动或移除。Entry 的首次和重复奖励另有各自列表。 |
| 一个 Story Choice 选项 | 稳定选项 ID＋文案＋可选出现条件＋局部标记和选择标记。选项增删及 ID 修改应显式说明对定位和游标的影响。 |
| 一条抽取成员 | 类型化对象引用＋权重或稀有度＋可选局部规则。被动池允许子池并查循环，招募卡池配置稀有度和保底，Operation 池按关卡候选过滤。 |
| 一项玩法事实或轨道 | 局部 ID＋类型＋初始值或边界。提供局部引用候选，Gameplay Map 的计数器、标记与 Operation 的事实、轨道按各自范围解释。 |
| 一条 AreaMap 边及其节点动作 | 边从本图节点选择两个端点，节点动作再按分支引用 Area 或另一张地图。两个引用动作保存各自字段。 |
| 一条实体表现附加项 | 局部 ID、标签、可用条件和覆盖。名称与描述覆盖可以归普通控件，已有 `theme` 内容原样保留。 |
