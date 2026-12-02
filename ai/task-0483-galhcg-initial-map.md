# Task 0483 · 建设 AronaClicker 首轮 GALHCG 工程图

状态：已完成

## 1. 任务目标与范围

按仓库根目录的 `ACProgram-GALHCG-initial-map.md` 建设能用于真实工程调查的语义图。让人从项目概览看懂各部分分工，让 Agent 从业务用语找到相关概念、实际消费者和源码入口。原稿的八个一级模块作为 G01 起点，189 个候选节点作为扩展地图，67 个优先节点作为先调查的范围。合并、推迟或排除候选时记录依据。

原稿各节保留完整候选树、知识草案和验收问题。日常写作要求见 [[ai/guide/galhcg-writing-guide]]，接入和查询见 [[ai/guide/galhcg-project-map]]。本 Task 保存施工顺序、完成状态、实际结果和续接位置。

## 2. 当前实现

2026-12-01 从 ACProgram 工作目录调用 `graph_project`，回执为 `aronaclicker`、AronaClicker、修订 `0`、一级模块为空，已有登记摘要。原稿调查基线 `e0ccc89a` 是当时本地 HEAD `f3b4584` 的祖先。已定位 `src/app/runtime-bootstrap.ts` 的 `createAppRuntime` 和 `src/arona-clicker/runtime/runtime-wiring.ts` 的 `wireGameInstance`，可作为 G01 第一组核对入口。

活动计划已将 `/game` 内的高级编辑器定为作者入口，将旧 `/editor` 标为弃用。原稿的旧编辑器和兼容路线候选需要按这一边界及当前消费者逐项裁定。

## 3. 目标设计

沿 Application、Engine、Content、Authoring、Game Runtime、UI Infrastructure、Game UI、Authoring UI 八个职责区域组织。项目简介保存在登记摘要，各批次按核实后的职责补齐 Module 和 Concept。概念写明真实行为、数据变化和边界，横向关系说明实际依赖理由，映射给出项目相对路径、符号和阅读目的。

从三条实际路径检验归属。作者查询从来源读取追到单次声明、目录和引用索引。作者修改从工作文件追到保存修订、候选构建、运行应用与 Registry。玩家操作从 UI 命令追到领域校验、状态写入和结果展示。布局偏好、编辑实例和作者文件分别查清实际持有者。引用原稿第 4 节作为调查线索，逐边以当前实现验证。

## 4. 施工方案

| 批次 | 从哪里查、建设什么 | 交付时能回答 |
| --- | --- | --- |
| AC-G01 | 原稿第 1–3 节。复核登记摘要、系统组成及真实入口。核实后建设八个一级 Module，再纳入职责清楚的重点二级 Module。 | 概览能解释游戏和创作工具怎样协作，每个已登记模块有明确分工。 |
| AC-G02 | 第 4、5.3–5.6、7 节。从 PackSource 读取进入 ProjectRead 和 DefinitionRecord，再核对 DefinitionCatalog、ReferenceIndex 和 Registry 各自的输入与用途。 | 同一个 Story ID 有两处声明时怎么定位，怎样解释缺失依赖、范围不全及运行有效定义。 |
| AC-G03 | 第 4、5.7、7 节。追踪 PackWorkingCopy、WorkingFieldInput、定义写入、保存及候选包构建。 | 不完整字段输入留在哪、何时拒绝构建、修正后如何写回，以及工作修订和保存修订何时改变。 |
| AC-G04 | 第 5.1–5.4、7 节。追踪 StoredPack、启用组合、应用采用的修订、运行装配、检查点及回退。 | 保存后为什么游戏仍读取旧定义，应用失败在哪一步发生，具备什么条件才能恢复或回退。 |
| AC-G05 | 第 5.8–5.9、6–7 节。核对只读上下文、命令、Workspace、EditorWorkbench、布局、浏览实例及 Explorer。 | 切换 Story 与 World 时哪些是全局布局偏好，哪些属于活动实例，中右栏投影从何而来，作者文件在哪里。 |
| AC-G06 | 第 6–7 节。从 `/game` 中实际可达的 Story、World 和共用作者服务入手。核对仍被现行入口消费的 Runtime 路径。 | 具体操作从工作台经过哪个业务入口修改何处，能指认当前仍存在的兼容边界。 |
| AC-G07 | 第 5.10–5.11、6–7 节。沿 Engine 求值、事件、Effect、Trigger 到 PlayerState、Mutation 及游戏领域。按实际调查继续展开生产、世界与 Spot、角色、剧情、MapRun 和 Operation。 | 能解释计算何时落到账面、触发条件何时导致执行、Spot 升级怎样支付和更新，以及关键 Run 状态由谁持有。 |
| AC-G08 | 第 8–9 节。从真实用词通过搜索、观察、关系和文件映射回答业务问题，再用当前源码核实。凭实际结果纠正空洞摘要、遗漏关系或失效定位。 | 哪些问题图已能回答，哪些只能指出源码入口，哪些仍有知识缺口，以及问题如何复现。 |

G01–G05 是第一轮可用里程碑。完成后即可用图支持真实调查，并将发现带入 G08。G06–G07 继续按职责扩展，G08 汇总已完成范围。长期目标是使几乎全部非测试业务代码可通过概念定位。

每批次从当前工作树、既有图和原稿相关章节开始。形成可读的摘要、关系理由与映射后，以实际修订分批提交，先建父级和关系端点，每次工具提交最多 32 项。用已提交回执、卡片、实际搜索和源码试读核对结果，记录可供下一会话复现的入口。遇到修订冲突时重新读已有内容，再决定剩余改动。

## 5. 依赖与施工边界

- 采集从现行入口和当前源码开始。普通 Editor、旧 `/editor`、无限画板及其他已弃用或仅处于原型设计阶段的内容，跳过资料获取、供人和 Agent 阅读的文件聚合、图节点、映射及覆盖统计。即使仓库还留有旧实现，也按当前使用边界判断。现行高级编辑器在对应批次继续建设。
- 原稿中的示例、候选节点和关系均需核对当前工作树及直接消费者。测试可提供行为依据或 `test` 映射。源码、业务实现和生成产物维持本 Task 的图建设范围之外。
- 健康检查、显式复核基线及后续维护流程等待新版指引。每批图提交后的内容回读与认知验收按本 Task 执行。
- 根目录原稿受 Git 忽略规则覆盖。本机按原路径取用，换工作树或接手环境时先确认已拿到这份原稿。

## 6. 验收标准

- 各批达到第 4 节问答目标。有条件时由未参与该批建设的读者试查；自行试查时记录为自测。
- G01–G05 里程碑至少试查三条线：作者查询重复声明，保存与应用的区别，以及高级编辑器实例切换时布局与文件各归谁。按图的实际返回回答，再核实对应源码。
- 问题记录包含批次、代码基线与图修订、工具参数或搜索词、预期和实际结果、证据、处理与下一步。标明是缺少图知识、表达偏差、映射失效、工具呈现或服务行为。只按实际覆盖范围结项。

## 7. 工作项

- [x] AC-G01 · 项目引言与总体骨架
- [x] AC-G02 · 内容来源、声明及定义和引用查询
- [x] AC-G03 · 工作副本、字段输入、保存与构建
- [x] AC-G04 · 包库、运行应用、检查点及回退
- [x] AC-G05 · 公共 UI 与高级编辑器工作台，达到可用里程碑
- [x] AC-G06 · Story、World 与现行创作工具
- [x] AC-G07 · Engine、玩家状态及游戏领域
- [x] AC-G08 · 真实调查、阅读验收与知识修订

## 8. 施工记录

- 2026-12-01 · 已核对原稿、当前仓库基线及 GALHCG 登记，建立 AC-G01–AC-G08 施工序列。图修订 `0`，尚未提交图内容。
- 2026-12-02 · 在 `aronaclicker` 上从修订 `0` 开始提交。工作树 HEAD 为 `f3b4584`。通过 MCP 取得每批提交回执并回读；源码与测试提供业务证据。项目登记摘要移除了已弃用的独立编辑器入口。

| 批次 | 已交付范围 | 修订 |
| --- | --- | --- |
| AC-G01 | 项目摘要、八个一级模块及承担明确职责的分组。 | `1–2` |
| AC-G02 | 包来源、项目读取、单次声明、目录、引用与 Registry。补入高级工作台实际使用的作者项目索引。 | `3–4` |
| AC-G03 | 工作副本、未完成输入、定义修改、保存和构建。补入现行工作文件文本入口及其保存状态。 | `4, 10–11` |
| AC-G04 | 启动、运行装配、包库配置、候选校验、采用的组合、检查点和回退。 | `5, 11–12` |
| AC-G05 | 命令、只读模型、路由、刷新调度及现行高级工作台的布局、实例和 Explorer。 | `6, 9, 11–12` |
| AC-G06 | Story 工作文件编辑、World 资源导航与作者栏位投影。 | `6, 10` |
| AC-G07 | Engine 与玩家状态，世界线、设施、支付、商店、招募、角色成长、剧情、地图与 Operation，及对应的玩家界面。 | `7–10, 12` |
| AC-G08 | 八个认知探针自测、全量源码符号定位检查及问题修正。 | `10–13` |

### 验收结果

- 首轮图为修订 `13`。29 个模块（含 8 个一级模块）、75 个概念、82 条横向关系、105 项映射，覆盖 81 个 TypeScript 或 TSX 源文件。181 个不同的路径与字面符号组合均能唯一定位，每个概念均有源码映射及直接横向关系。按文件去重后，应用启动 1、Engine 10、Data Services 13、产品领域与运行装配 29、UI 28。
- 使用 `graph_search(match="names")` 搜索「保存」，三种语境分别命中作者工作文件、玩家进度和本地存档介质。「重复声明」「期望栏宽」「演练场」命中实际概念。对「普通 Editor」「无限画板」和 `Standalone Datapack Editor` 的名称查询均为空。全量映射核对确认本轮收录范围为 `src/` 中的实际源码。
- 用 `graph_inspect(view="observation")` 自测原稿第 9 节的八个问题。图能给出保存与应用差异、重复声明和覆盖、无效字段、候选不兼容及回退、工作台状态归属、设施升级、触发与产出、会话归属的关键概念和实际源码入口。复杂 Run 的细粒度存档与结算规则仍从源码继续查。未安排独立读者验收。
- `npm test -- tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/r1-regressions.test.ts tests/engineering-modularization/workbench-registration.test.ts` 通过，3 个文件、32 项测试。未运行全量产品测试。

### 发现与处理

| 问题 | 复现与证据 | 处理结果 |
| --- | --- | --- |
| 字面符号只部分匹配时返回多个候选，读者需自己选行。 | 在修订 `10` 以 `graph_read(path="src/data-services/datapack/pack-manager.ts", symbol="export class PackManager")` 读到错误类型与管理器类两处。其余同类定位涉及工作文件、可见性、产出、支付、路由和玩法界面。 | 修订 `11` 用更具体的实际字面串修正十处映射。修订 `12` 重新试读，所有映射符号均唯一命中。 |
| 演练的旧测试面板与玩家正式进入路径曾被混淆。 | 比较 `mountVariantTrainingPanel` 的实际调用方和 `GameInstance.enterVariantTraining`。前者由开发测试入口使用，后者由设施按钮与游戏命令进入。 | 修订 `12` 移除测试面板及对应测试服务映射，改为追踪设施准入、实际构筑和正式 MapRun。 |
| 聊天演出端口曾被描述成推进角色对话。 | 对照 `ChatFlowService.showText` 和 UI 的 `chatTextShown` 订阅。端口将显示和清理命令转成事件。 | 修订 `12` 修正摘要和别名，补入 UI 消费者及事件总线关系。修订 `13` 补正实现映射的阅读说明并回读。 |

首轮可以用于实际工程调查。本次按业务链覆盖了八个一级区域，81 个源码文件是直接入口数。后续仍可按实际调查扩展各 Effect 与 GameNum 分支、角色装备与道具、MapRun／Operation 细粒度结算和更多 UI 路径。全仓逐文件覆盖未验收，图健康流程仍等待新版指引。

### 用待施工 Task 试用工程图

2026-12-02，代码基线 `f3b4584`。按活动索引选取编号最新、状态为「待处理」的 0482、0481、0480。先从 Task 用语在修订 `13` 搜索和观察，再核实当前源码，最后用相同查询试读修订 `15`。这次验证图能否支持接手，没有执行三个 Task 的产品改动或真实浏览器验收。

| 待施工 Task | 查图与源码核实结果 | 复测和余项 |
| --- | --- | --- |
| [0482 浏览器全链路](plan/other-work/task-0482-author-game-browser-acceptance.md) | 原有图能找到工作文件保存和应用。任务用语「跨标签撤销」「重启」「未启用包保存失败」最初没有命中。实际游戏页分别从 IndexedDB 恢复包库及工作副本，再安装已应用组合。副本撤销会产生新修订；仅未启用包保存失败时存在继续确认分支。 | 回读可从任务词找到副本管理、浏览器存储、应用与回退的源码入口。观察图即可拟定前后修订检查点。真实浏览器的输入法、页面刷新、独立重启和故障注入仍待 0481 交付后验收。 |
| [0481 旧作者写路径退出](plan/task-0481-author-legacy-writer-exit.md) | 「独立试播」起初无命中。现有试播入口解析作者来源，在独立 GameInstance 中应用本次编辑，释放后不影响主游戏；工作文件写回核对编辑记录、修订、路径和可选指针。源码仍有若干以 `workingCopies.owns` 判定写入归属的调用点。 | 「独立试播」「同址写回」「写入归属」已直接命中。仍需逐条核对当前消费者和 0479 写入矩阵，再判断哪些兼容入口可删除。用源码搜索查具名旧入口，图继续承载现行职责。 |
| [0480 当前格式解析](plan/task-0480-author-current-format-only.md) | 初图只有包级解析和引用索引，搜 `parseFragmentValue` 和 `validateStoryEntryActivation` 均无命中。现有 `readProject` 先保留原始声明，再把克隆交给公共解析器。Registry 和作者表单使用 Entry 校验。IndexedDB 包库读取仍可能在做兼容转换时保存原始备份。 | 两个符号可直接找到分片解码和 Entry 校验。Step 1 可从公共解析、原始声明与引用定位开始。Step 2 的存储兼容退出仍按 Task 等待 0479 的证据。 |

修订 `14–15` 新增分片解码、Entry 激活校验、独立试播和浏览器包存储四个概念，补强工作副本、发布恢复、文件物理位置和引用定位。复查选中的 15 项源码映射，26 个不同的路径与符号组合均唯一命中。对「普通 Editor」「无限画板」的搜索仍无图命中。

通过 `npm test` 执行作者索引、工程模块化回归、Datapack 分片解析、整包解析、包存储和 Story Entry 激活六组测试，结果为 6 个文件、68 项通过。模拟 DOM 和存储用例只作当前行为证据。

### 深化现行 Story 作者模块

2026-12-02，在代码 `f3b4584`、图修订 `15` 的基础上，深入游戏内高级工作台的 Story 作者链路。按当前实现建成四个子模块，移入原有的工作文件编辑和试播概念，新增十二个概念。图最终修订为 `18`。

| 子模块 | 可从图查到的现行行为 |
| --- | --- |
| Story Authoring Resources | 按包和当前工作修订读取来源、拒绝迟到结果、保留最近可用投影、用物理路径搜索，以及同 ID 跨包浏览实例的区分。 |
| Story Structured Editing | 定位唯一工作文件声明。覆盖标题和简介、新建 Story、Talklet 与普通 Click 的插入及节点排序、Operation 的有序动作、Story 改 ID 与跨分片引用。 |
| Story Directory Authoring | 区分目录资源、实例状态和文件定义。追踪已接工作文件的同级手动目录排序、分片写入及一次撤销。 |
| Story Authoring Validation | 严格重建 StoryDef，定位普通 Click 空文案对候选应用的阻断。追踪现行的独立试播实例、创建及释放。 |

按真实问题验证「双包同 ID」「跨分片改引用」「Operation 节点编辑」「目录同级排序」「空按钮文案」「独立试播」，六条查询均命中对应概念并提供业务源码入口。观察到空文案节点原先缺少诊断字段名，修订 `18` 补出 `interaction.text`。同修订补上工作台改 ID 的计划入口，并为 `Operation` 的 Story 节点与玩家作战会话分别填写语境。

本子树有 14 个概念、30 项源码映射，涉及 15 个源码文件。回读了 52 个不同的文件和字面符号组合，均唯一定位。通过 `npm test` 执行工程模块化回归、作者索引与 Story 定义投影三组测试，53 项通过。真实浏览器验收仍由 0482 承担。Transfer 与复合 Choice、Entry 触发与奖励等尚未迁入工作文件的能力，沿现有各 Task 继续施工。

## 9. 续作交付与范围裁定

2026-12-02 以工作树 `df2f532` 和项目 `aronaclicker` 修订 `18` 开始续作，交付修订 `24`。原有勾选项和第 8 节记录首轮实际交付。修订 `24` 有 33 个模块、107 个概念、144 条横向关系及 179 项映射，涉及 105 个 `src/` 文件和 2 个测试文件。计数来自图摘要与概念卡片去重，表示直接阅读入口数。首轮记录里的旧格式迁移、Transfer 未接工作文件等结论以本节的现状为准。

| 修订 | 现行行为与源码入口 |
| --- | --- |
| `19` | 0480 已使包库通过 `decodeSnapshot` 校验当前快照及其中的 Entry，旧格式加载报错时原件保留在原键。0479 已在 `legacyRuntimeWriteBlocked` 等入口按工作副本归属阻断旧写入。Story 通过 `insertWorkingAction`、`editWorkingTravelInput` 和 `storyReferenceOptions` 编辑移动节点及未应用目标，复合 Choice 则由 `editChoiceCondition` 以选项 ID 和原值定位提交。World 详情栏通过 `worldWorkingFields` 定位文件，按工作修订写基础字段、标签、默认子项和 Area 进入条件。 |
| `20` | `validatePackDatapacks` 逐包检查 Story 并建立候选 Registry，装载后检查区域地图引用。`installPinnedPacks` 采用固定包组合，Registry 的 Spot 加载与暂停入口分别解释有效定义覆盖和活动索引变化。`onResourceChanged`、`invalidateProduction`、`TriggerSystem.processType`、`EffectEngine.applyEffectsWithReceipts` 和 `TickSystem` 贯通缓存失效、触发、状态写入和到账。 |
| `21` | `MapRunService.restoreSaveSnapshot` 核验地图内容版本；`GameInstance.commitMapEncounterRound` 同时处理版本化地图结算和需要扣除的玩家库存。作战先准备 `PreparedBeat`，再由 `planOperationResolution` 规划，`commitBeat` 校验指令后提交。奖励由 `claimOutcomeReward` 显式请求写入玩家资源。单独补出作战续局、道具使用、色彩装备及强化的实际入口。 |
| `22–24` | 「重读」可定位 `StoryService` 的实玩与重读频道，`saveCursors` 可核对哪些游标入档。World 和 Entry 在现行工作文件表单中调用共享条件树，提交回调分别写 `enterCondition`、`triggerCondition`。MapRun 常规成功出口产生供界面查询的结果。修复了后续源代码重命名导致失效的两个 Story Operation 映射。 |

### 原稿候选裁定

原稿第 3 节有 189 项候选，包括 67 个优先项。按原稿文字与现图正式名逐项比较，71 项保留原名，优先项中有 58 项保留原名。以下九项优先候选由现行图承接。合并按实际职责裁定，图可以继续围绕某条独立业务规则细分。

| 优先候选 | 对应概念或模块，以及裁定理由 |
| --- | --- |
| Expressions、Conditions | `Expressions and Production` 下的 `ValueSystem` 与 `ConditionSystem` 分别定位值求值和条件判断，依赖失效可沿 `Production Invalidation` 追查。Extra、Funclet、条件反向依赖仍值得后续按具体读写路径深化。 |
| Datapack | `Datapack Sources` 下的 `PackSource`、`Datapack Parsing` 和 `Datapack Fragment Decoding` 已按输入、解析与分片解码分工。 |
| Player State | `Game State` 下的 `PlayerState`、`StateMutationService`、`InitSnapshot` 和 `Game Save` 对应状态、写入、世界线切换与存档。 |
| World | `World and Spots` 承接世界线、区域地图与设施购买升级。区域旅行、揭示和里程碑仍需各自的真实命令链。 |
| Read and Command Boundary | `GameReadModel`、`GameCommands`、`UIContext` 和 `UIController` 直接位于 `UI Infrastructure`，各自已有独立摘要和映射。 |
| Expected and Actual Width | `EditorLayoutService` 同时映射偏好服务和 `actualEditorWidths`，同一条概念即可说明偏好与计算结果的关系。 |
| Story Editor | `Story Authoring` 下用资源、目录、结构化编辑、验证组织现行工具，入口和工作文件规则可继续逐个检查。 |
| World Editor | `World Authoring` 下的资源导航、投影和工作文件字段可连读。支付、设施功能等字段依实际开发进度扩展。 |

| 原稿区域 | 同名项 / 候选项 | 原名之外的承接与余项 |
| --- | --- | --- |
| Application | 11 / 13 | `Application Startup` 承接启动入口。阶段诊断、重试与计时可在需要定位启动故障时独立深化。 |
| Engine | 11 / 24 | Affector 的装卸和贡献入口在 `AffectorEngine`，统计在 `StatsService`。需要完整解释贡献记录、TagStats、Extra 和 Funclet 规则时再沿真实读写者拆分。 |
| Content | 11 / 28 | 已补定义来源与跨包校验。清单字段、世界和 Story 定义合同、共用支付合同、人物与玩法定义、资源资产仍有跨度，优先补有实际消费者和约束的问题。 |
| Authoring | 14 / 24 | 声明位置由 `DefinitionRecord` 和作者索引承接。文件组织、诊断政策和 Schema 工具等需分别证明独立于当前作者目录的实际行为。仅被排除编辑器消费的组织或表单能力随其排除，独立在用的工程命令仍可按使用证据补。 |
| Game Runtime | 10 / 37 | 招募进 `GachaService`，商店进 `Shop Settlement`，角色归 `Roster Progression` 和 `Affection Progression`，Story 和两个 Run 已按真实持有者组织。世界揭示、里程碑、播放协调、会话时钟及更细的局内规则仍可追。 |
| UI Infrastructure | 7 / 22 | `UIUpdateDispatcher` 已给出刷新入口；栏位生命周期、keyed DOM、焦点滚动、弹窗与主题仍需从实际消费者确认所有权。 |
| Game UI | 1 / 11 | 七类现行工作区由 `Game Interaction` 统一导航。Lobby、游戏设置、区域地图浏览与旅行的界面边界可继续独立深化。 |
| Authoring UI | 6 / 29 | Story 与 World 的现行工作路径已补。支付、完整 Entry 规则及现行内容查看入口仍按产品施工进度核对。独立 Datapack Editor 及专属候选按原工作边界排除，普通 Editor、旧 `/editor` 和无限画板同样排除。 |

### 原稿八问复验

对每行先调用 `graph_search(project_id="aronaclicker", revision=24, match="names", query=...)`，再按正式名调用 `graph_inspect(view="observation", names=[...], limit=30)`。之后用对应字面符号回读当前实现。这是建设者自测。

| 原稿问题 | 搜索词与观察焦点 | 回读结论及源码入口 |
| --- | --- | --- |
| 1. 保存后游戏为何仍是旧定义 | 「保存」→ `Working Copy Persistence`、`Applied Content Snapshot`、`Registry` | 保存推进的是工作文件的保存状态。返回游戏采用固定组合后才更新有效定义。查 `working-copy.ts` 的副本持久化和 `runtime.ts` 的 `applyWorkspaceConfiguration`。 |
| 2. 同 ID 声明如何同时定位 | 「重复声明」→ `DefinitionRecord`、`DefinitionCatalog`、`ReferenceIndex`、`Definition Source Layers` | 作者目录按包和 occurrenceId 保留声明位置及覆盖范围，引用解析受输入覆盖影响。运行有效定义由装载组合选出。查 `createDefinitionCatalog`、`createReferenceIndex` 与 `Registry.load`。 |
| 3. 未完成数字怎么保存与修正 | 「未完成字段」→ `WorkingFieldInput`、`Definition Editing`、`Working Pack Build` | 暂存输入保留文件、声明和字段，候选构建遇到未解决项拒绝。有效值以当前修订写回。查 `changeWorkingDefinitions`、`buildWorkingPack` 与 World 表单的数字输入。 |
| 4. 新包无法续接时发生什么 | 「检查点」→ `Authoring Checkpoint`、`Cross-pack Validation`、`Runtime Rollback` | 原活动 Init 或 Area 缺失可在安装前阻断。安装开始后严格恢复失败会走旧组合恢复，恢复失败单独报告。查 `applyWorkspaceConfiguration` 的候选校验和回退分支。 |
| 5. Story / World 切换影响什么 | 「期望栏宽」→ `EditorLayoutService`、`Editor Browse Instances`、`EditorWorkbench`、`Working File Text Editor` | 布局偏好全局保存，页签选中及工具投影由浏览实例持有，业务文件由工作副本持有。窗口缩小时 `actualEditorWidths` 只计算实际展宽。 |
| 6. 设施支付和升级怎样落账 | 「设施升级」→ `Spot Purchase and Upgrade`、`PaymentService`、`World and Spot UI` | 玩家命令由 `SpotService.upgradeSpot` 决定支付与准入，再由 `commitSpotTransaction` 写资源和等级、发事件供界面刷新。作者支付编辑处理定义，扣费由玩家事务入口提交。 |
| 7. 条件、触发、产出与显示怎样协作 | 「触发规则」→ `TriggerSystem`、`EffectEngine`、`Production Invalidation`、`TickSystem`、`VisibilityEngine` | `processType` 先匹配事件与注册身份再查条件，`fire` 为普通 once 先登记。产量求值在 GameNum，Tick 调 `changeResource` 落账。显示缓存和即时查询入口可在 `VisibilityEngine` 对照。 |
| 8. 普通播放、重读和两个 Run 谁持有 | 「重读」→ `Story Sessions`、`PlayerState`、`MapRun Checkpoint`、`Operation Run Recovery` | 普通游标由 StoryService 持有且可入档，重读在独立频道。MapRun 和 Operation 各有持有者和可选存档快照，普通恢复失败可重开玩法，严格续接失败会阻断内容应用。查 `saveCursors` 与 `GameInstance` 中两条恢复入口。 |

### 补充探针、问题处理与验证

| 查询或检查 | 实际结果 |
| --- | --- |
| 旧格式包库 | 命中 `Browser Pack Storage`。`IndexedDbPackSnapshotStore.load` 在只读事务取原键，再调用 `decodeSnapshot`。快照里的旧 Entry 被拒绝。JSON 存储适配器的回归测试断言原值保留且无额外写入。 |
| 未应用目标 | 命中 `Story Travel Editing` 和 `Authoring Project Index` 的关联入口。`storyReferenceOptions` 合并文件声明，工作文件里的新目标可选；重复声明项禁选，原目标失效时保留值供修正。Story 移动节点回归覆盖未应用目标。 |
| 过期 Operation 指令 | 命中 `Operation Action Planning`。`commitBeat` 允许最近同拍结果重取，其他旧版本在 `assertCommandMatchesRun` 拒绝。本项按源码核对。 |
| Area 进入条件、作战奖励 | 分别命中 `World Working File Fields` 和 `Operation Outcome Reward`。目标声明身份或原条件值变化时条件提交被拒；作战奖励显式领取后经资源写端口到账，重复领取返回状态。 |
| 重读与失效映射 | 「重读」在修订 `21` 无命中，修订 `22` 补上别名。修订 `23` 全量回读发现 `insertWorkingOperation`、`applyWorkingOperationValueAction` 已失效，修订 `24` 改用 `insertWorkingAction`、`applyWorkingNodeValueAction`。 |
| 最终回读 | 13 个问题的搜索和观察均成功完成。107 个概念卡片里的 305 个去重路径与字面符号组合全部唯一命中。普通 Editor、无限画板、独立 Datapack Editor 的正式名称查询为空。 |
| 自动化行为证据 | `npm test` 通过 8 个文件、63 项。运行作者当前格式、旧写入阻断、模块化回归、作者索引、色彩装备、Operation 工作区、地图纵切及 Story 节点集成测试。日志在 `.test-artifacts/latest.log`。 |

独立读者试查待安排。真实浏览器覆盖仍由 [0482](plan/other-work/task-0482-author-game-browser-acceptance.md) 跟踪，旧写入口退出走 [0481](plan/task-0481-author-legacy-writer-exit.md)。后续扩大覆盖时，可先从 World 的实际支付与功能控件以及 Engine 的表达式、贡献和统计切入，分别确认现行消费者后续建。维护流程仍按项目指南等待正式复核基线与处理规则。

## 10. 按原稿术语检索现行实现

2026-12-02，以代码 `df2f532`、图修订 `24` 为基线，交付 `25–32`。从原稿第 3 节逐行提取 189 个候选名，移除 `PaymentOptionDef` 后的编辑备注，分别执行名称检索。修订前有 81 项返回候选，修订 `32` 有 182 项，67 个优先项全部可查。原稿词可以定位到现行正式概念或模块。图新增 44 个概念，现有 33 个模块、151 个概念、188 条横向关系和 262 项映射。去重后覆盖 160 个源码文件、2 个工程脚本和 2 个测试文件。

| 原稿区域 | 修订 24 → 32 | 从这些词开始查 |
| --- | --- | --- |
| Application | 11 → 13 / 13 | 「启动诊断」看阶段和计时。「启动失败」可区分包库恢复告警与首屏引导失败。 |
| Engine | 15 → 24 / 24 | 「条件反向索引」找谁受事件影响，再由 ConditionSystem 读最新状态。「标签收录」看标签前缀和收录数量。「Extra 路径」「Funclet 调用」「挂载贡献」各有实现入口。 |
| Content | 12 → 28 / 28 | 「数据包清单」「定义分片」分别进入清单合同和分片解析。「IAS 定义」「剧情入口」「支付方案定义」定位不同合同；「包内图片」可追到注册和 URL 查询。 |
| Authoring | 15 → 23 / 24 | 「物理声明位置」「项目诊断」查来源与覆盖缺口。「分片拆合」查独立 CLI 的预览和导出。「生成 Schema」找实际生成器。 |
| Game Runtime | 14 → 37 / 37 | 「区域移动」「地图观察」「里程碑」从准入追到世界线状态与事件。「资源余额」「离线收益」定位各自写读入口。「剧情输入令牌」和「作战准入」可分别查实际会话。 |
| UI Infrastructure | 7 → 22 / 22 | 「栏位生命周期」「界面令牌」能查已卸载目标为何拒绝更新。「按键复用 DOM」「焦点和滚动」看内容替换时谁保留操作状态。「主题级联」「按需样式」查呈现入口。 |
| Game UI | 1 → 11 / 11 | 「世界线选择」查大厅的预览和确认入口。「游戏三栏」「地图相机」「游戏设置」分别追到对应工作区。 |
| Authoring UI | 6 → 24 / 30 | 「数据包管理」查启用集和加载顺序。「剧情入口编辑」查已经接到工作文件的字段。「超级图鉴」「运行时热改」「设施支付方案编辑」可按读取、热提交和表单分别定位。 |

原稿中的七项属于排除范围，名称检索保持无命中。`Editor Schema Metadata` 指独立工具专属的手写表单描述，现行生成脚本可用「生成 Schema」定位。另六项为 `Standalone Datapack Editor`、`EditorModel`、`Schema-driven Forms`、`Definition Query UI`、`File Organization UI`、`Datapack Import and Export`。项目仍有共享定义目录与独立布局 CLI，分别用「作者定义目录」和「分片拆合」查询。普通 Editor、旧 `/editor` 与无限画板仍排除。

### 遇到同一个词时怎么选

| 搜索词 | 搜索结果里的语境 |
| --- | --- |
| 保存 | `Working Copy Persistence` 是作者文件落盘。`Game Save` 是玩家进度序列化，`Save Storage` 指存档介质。「保存并返回」可直接查 `Runtime Reconstruction` 的运行采用流程。 |
| 定义 | `DefinitionRecord` 保留实际声明位置。`Registry` 提供当前采用的有效定义。 |
| 实例、宽度 | `Editor Browse Instances` 解释作者页签与局部选择，`GameInstance` 解释游戏状态和服务边界。`EditorLayoutService` 同时可查持久化栏宽和窗口约束后的实际栏宽。 |
| 支付 | `Economy Definitions` 解释合同，`Payment Editor` 解释设施费用表单和无法无损回写时的拒绝，`Spot Purchase and Upgrade` 解释玩家资格及扣费。 |
| 地图、区域旅行 | `Area Map UI` 查地图界面和相机，`Area Map Navigation` 查地图入口及可用动作，`Area Travel` 查移动及到访写入，`MapRun` 查独立玩法。 |
| Runtime Content Editor | `Content Inspector` 查当前有效定义和引用；`Runtime Content Coordination` 查仍在使用的临时内容提交及包的归属检查。 |

### 搜索验收

1. 用 `graph_search(project_id="aronaclicker", revision=32, match="names", query="支付")` 看准确匹配的语境注记。
2. 用 `graph_inspect(project_id="aronaclicker", revision=32, view="observation", names=["Economy Definitions","Payment Editor","Spot Purchase and Upgrade"])` 连读合同、作者表单和真实扣费。用返回的文件和符号核对感兴趣的步骤。
3. 除 189 项候选名，另从「启动诊断」「条件反向索引」「标签收录」「分片拆合」「支付」「地图」「区域旅行」「离线收益」「剧情输入令牌」「作战准入」「焦点和滚动」「超级图鉴」「运行时热改」「剧情入口编辑」做 14 组中文实查。各组返回了预期语境和相关源码入口。词义相近的组以实际持有者、消费方和写入规则区分。
4. 回读 151 个概念卡片的 434 组去重路径与字面符号，均唯一定位。从图返回的概念可以继续看实现和直接消费者。图覆盖统计以当前实现的直接阅读入口计，浏览器与独立读者验收仍按第 9 节边界。
5. `npm run datapack:layout -- --help` 列出读取、查询、拆合与分组入口，`node scripts/gen-engine-schema.mjs` 输出当前合同的表与类型摘要。静态文档检查通过。
6. `npm test` 选跑 15 个相关测试文件，14 个文件、186 项通过，World 浏览器套件报告四项退出和返回断言失败，另有两次 Vitest 序列化错误。单独以 `--maxWorkers=1 -t` 重跑这四项，四项均复现，未出现进程序列化错误。失败涉及返回大厅、返回设置、Classic 关闭和退出后主题释放。测试在点击后立即断言，现行 `closeEditorWorkspace` 的文件应用和完成路由回调为异步。此处记录时序差异，等待退出完成后的产品行为留给相应浏览器验收。第一次的完整日志保存在 `.test-artifacts/galhcg-search-initial.log`，单跑结果在 `.test-artifacts/latest.log`。
