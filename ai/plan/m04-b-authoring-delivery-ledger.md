# M04-B 作者内容交付台账

基线 Git `e0ccc89`，上一提交 `6e6788a` 为最近的 0456 应用施工。本页记录真实消费者、当前读写和验收证据。施工者仅更新自己接管的行，增加实际控件或测试入口。状态「已交付」表示已有源码与回归，「部分」表示样板或部分行为已经接线，「待施工」表示目标接线仍缺。自动化指仓库中的回归，真实浏览器证据单列。拆分时未重跑源码测试。

每个 Step 可单独提交。证据写进所属 Task 的施工记录，再在本页对应行链接。每条记录写实际操作、源 `recordId/path/字段` 及修改前后值、已接手的控件或命令、退掉的调用、测试或浏览器步骤、剩余具体控件。失败样本还要记录文件修订、已保存修订和运行结果。单独的接口、测试支架或通用 JSON 能力不改变专用控件的迁移状态。0482 汇总跨模块证据，前置缺陷仍回所属 Task 修复。

## 公共读写与运行

| 消费者或动作 | 目前从哪里读、写到哪里 | 基线状态与证据 | 接续 | 浏览器 |
| --- | --- | --- | --- | --- |
| DATAPACK-FILES 编辑 JSON | `pack-working-files.ts` 读基线和 changes；`edit()` 共用工作副本防抖存盘 | 自动保存与字段原文冲突选择已交付；`r1-regressions.test.ts` 覆盖未失焦存盘、外部修订同步、保存失败重试及 JSON/表单冲突双路径；复合操作写入沿用同一批提交 | 领域复合命令复用已验合同 | 待验 |
| 定义编辑弹窗定位分片 | `pack-working-definitions.ts` → `readWorkingProject` / `readProject` → 原始 `DefinitionRecord` 地址；字段写入沿用 `changeWorkingDefinitions` | 自动化已交付：坏分片隔离、健康 Spot 同址写回、旧指针拒绝、重复 ID 阻断、迟到修订保护、文件跳转，以及新增/改 ID/删除；26 项回归并包含跨文件失败无部分写入 | 领域复合命令复用已验合同 | 待验 |
| 作者搜索、引用和打开 | `authoring-project-index.ts` 组合 `readProject()` 的编辑包声明、引用和物理地址；World provider 与 Story/Entry/Directory 投影按工作修订消费 | 已交付自动化：`r1-regressions.test.ts`（23/23）覆盖未启用包来源搜索/打开、双包同 ID 来源区分、改名刷新、删除失效、Story/Entry 打开及 Registry 不变、坏分片与迟到修订；`tests/engineering-modularization/authoring-project-index.test.ts`（1/1）覆盖名称/文件搜索、指针、歧义引用及依赖覆盖。真实浏览器未验，统一由 0482 执行 | 0463（已完成） 已验跨分片地址批量写入 | 待验 |
| 待修正输入和撤销 | `WorkingFieldInput` 同包修订落盘；JSON 冲突可采用文件值或重试；World 集合与多文件命令均走工作副本修订 | 已交付自动化：`r1-regressions.test.ts`（26/26）覆盖无效值保存/应用阻断、冲突双路径解决、Directory 双分片同修订与单次撤销、保存失败重试及 Registry 隔离；跨重启撤销历史仍未覆盖 | 领域复合命令复用已验合同 | 待验 |
| 保存并返回、重启 | UI → `applyWorkspaceConfiguration` → 固定输入 → `publishConfiguration` → `restoreAppliedWorkspace` | 自动化已交付：`r1-regressions.test.ts`（28/28）覆盖工作/已保存/已应用三修订、保存/构建/校验/安装/续接/应用记录/回滚失败阶段、缺应用端口时保留编辑会话、成功重启及运行 Registry 回退。真实 `/game` 浏览器端到端仍由 0482 验收 | 0464（已完成） | 待验 |
| 普通 Click 合法性 | `story-definition-projection.ts` 的严格作者投影、工作文件 Inspector、固定候选与当前格式快照恢复共用普通按钮非空规则；画布仍允许原样查看空文案 | 自动化已交付：`r1-regressions.test.ts` 覆盖现有/新增按钮清空、重排后节点诊断、空字符串文件留存、精确 `recordId/path#pointer/storyId/nodeId/interaction.text` 拒绝、旧 Registry 不变、修正后应用及成功重启；`entryCard` 等交互类型未纳入普通按钮限制。真实浏览器待 0482 | 0465（已完成） | 待验 |

## 领域实际控件

| 控件或命令 | 当前读写边界 | 基线与自动化证据 | 归属 | 浏览器 |
| --- | --- | --- | --- | --- |
| Story 名称、简介 | 专用表单读写工作文件，普通标量由工作副本统一防抖存盘 | 已交付，`r1-regressions.test.ts` 覆盖失焦前存盘及失败后返回重试；旧来源仍可独立进入其旧路径 | — | 待验 |
| Story Talklet 正文、普通 Click、排序、Stage | 基础 Canvas 读取并批量修改同一个文件修订 | 已交付代表样本，`r1-regressions.test.ts`；Story ID 改名与已有 Entry 引用可跨分片同修订提交 | 0463（已完成） | 待验 |
| Story Operation 动作 | Canvas 与 Inspector 从唯一 Story 工作文件声明读取并写入 `nodes`；状态效果复用有序同址写回 | 自动化已交付：`r1-regressions.test.ts`（30/30）经「编辑定义字段」入口插入 Operation、切换局部标记与状态动作、增删排序效果、撤销并应用；Stage 与应用前 Registry 不变。Overlay `show` → `clearId` 保留目标 ID。真实浏览器待 0482 | 0466（已完成、已归档） | 待验 |
| Story Transfer、移动节点 | Canvas 和 Inspector 按唯一工作文件声明读写 `nodes`。目标卡片与选择使用作者引用 | 已交付自动化：`r1-regressions.test.ts` 验证三类节点、未启用目标、切换、断链定位、撤销和运行 Registry 隔离 | [[ai/plan/task-0467-author-story-travel-nodes|0467]] | 待验 |
| Story Choice、入口交互 | Click Inspector 按 Story 声明提交 `nodes`，选择作者文件中的主动 Entry 和 Area | 已交付自动化：`r1-regressions.test.ts` 验证次数及无效输入、Choice 编辑和条件恢复、标记解绑、入口卡及地点切换、丢失引用与撤销 | 0468（已归档） | 待验 |
| Story 起点、表现和演出 | 对照 `property-fields.ts`、`scene-view.ts` 与现用 Story 绑定 | 待施工 | [[ai/plan/task-0469-author-story-inspector-presentation|0469]] | 待验 |
| Entry 标题、简介 | 文件表单读写原 Entry；普通标量共用工作副本存盘 | 已交付自动保存基础能力，`r1-regressions.test.ts` | — | 待验 |
| Entry 接取、重读、触发 | `changeEntryActivation` 当前写 Story 草稿，工作文件迁接待办 | 待施工 | [[ai/plan/task-0470-author-entry-activation|0470]] | 待验 |
| Entry 奖励、限制、后续 | 既有 Entry 作者控件按现用分支接管 | 待施工 | [[ai/plan/task-0471-author-entry-outcomes|0471]] | 待验 |
| Entry 抽取池成员 | 正式数据归 `PassivePoolDef.children`；现有 Entry 作者路径待切 | 待施工 | [[ai/plan/task-0472-author-entry-passive-pools|0472]] | 待验 |
| IAS 已迁标量、标签、默认对象 | `world-browser.ts` 的标量与集合共同写入工作文件；集合冲突由定义弹窗统一处理 | 已交付自动化，`r1-regressions.test.ts` 覆盖标量/TagPath 原文保存、默认项移除再添加、撤销合同及 Registry 隔离 | 0462（已完成） | 待验 |
| IAS 条件、效果与引用 | Entry `triggerCondition` 与 Area `enterCondition` 共用条件树和作者引用，各自提交工作文件字段 | Step 1 自动化通过。Step 2 待接效果与资源数量 | [[ai/plan/task-0473-author-ias-shared-controls|0473]] | 待验 |
| Init 费用、起始剧情与揭示 | `InitDef` 的实际声明。现用入场效果由原文件保留 | 待施工 | [[ai/plan/task-0474-author-init-business-fields|0474]] | 待验 |
| Area 拓扑、条件与访问揭示 | `AreaDef` 的实际声明；默认设施已有文件样板 | 部分 | [[ai/plan/task-0475-author-area-topology-access|0475]] | 待验 |
| Spot 支付与升级 | 现有 Runtime `collections.ts` 读写控件负责旧入口；文件权威待接 | 待施工，旧业务行为参看 `runtime-editor-payment-actions.test.ts` | [[ai/plan/task-0476-author-spot-payment-upgrades|0476]] | 待验 |
| Spot 功能、揭示和池 | `SpotDef` 的原集合；旧 Runtime 编辑器持状态 | 待施工 | [[ai/plan/task-0477-author-spot-functions|0477]] | 待验 |
| Directory 已有资料、移动、归档 | 标题/简介与同级手动目录排序写工作文件；排序按声明路径批量提交 | 已交付自动化代表样本：`r1-regressions.test.ts` 覆盖两个源 JSON 中 A/B 目录重排、单修订、单次撤销和运行 Registry 不变。移动、归档、层级预览仍待迁 | [[ai/plan/task-0478-author-directory-commands|0478]] | 待验 |

## 写入职责与退出

| 现有数据或路径 | 当前事实 | 交付处理 |
| --- | --- | --- |
| 工作文件与原始包 | `PackWorkingCopy.baseline/changes/revision/fieldInputs`，`pack-storage.ts` 存当前工作副本。原始导入 / 生成基线与差量各有职责 | 继续使用当前格式；浏览器验证原始基线、作者修订与应用快照 |
| Story／IAS 的旧写法 | 接管后 Story 的旧保存保留既存行，IAS 防抖回调在落盘前复查，旧 IAS 面板跳转工作文件 | [[ai/plan/task-0479-author-legacy-write-guard|0479]] 行为回归通过。领域 Task 按控件退出，[[ai/plan/task-0481-author-legacy-writer-exit|0481]] 移除无消费者的入口 |
| 包库及热写 | Story 与 Directory 的直接写包及热改按记录阻断，IAS 热改检查目标记录和现有覆盖层归属 | [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口拒绝后包库、Registry 和工作修订不变，仍可正式应用。[[ai/plan/task-0481-author-legacy-writer-exit|0481]] 清理已迁消费者的旧入口 |
| 旧版数据读取 | 分片、引用和旧存储读取使用当前 Entry 合同。旧内容报具体位置，原始文件或信封保留 | [[ai/plan/task-0480-author-current-format-only|0480]] 已交付。JSON 与 IndexedDB 包库拒绝旧 Entry，Story 与 IAS 原始草稿保留，当前格式快照和待修正输入回归通过 |
| 最终操作验证 | 当前主要证据为自动化记录 | [[ai/plan/task-0482-author-game-browser-acceptance|0482]] 补实际浏览器过程和产物，拆分后每项仍有独立验收 |
