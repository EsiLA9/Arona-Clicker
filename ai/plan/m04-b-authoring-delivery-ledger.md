# M04-B 作者内容交付台账

基线 Git `e0ccc89`，上一提交 `6e6788a` 为最近的 0456 应用施工。本页记录真实消费者、当前读写和验收证据。施工者仅更新自己接管的行，增加实际控件或测试入口。状态「已交付」表示已有源码与回归，「部分」表示样板或部分行为已经接线，「待施工」表示目标接线仍缺。自动化指仓库中的回归，真实浏览器证据单列。拆分时未重跑源码测试。

每个 Step 可单独提交。证据写进所属 Task 的施工记录，再在本页对应行链接。每条记录写实际操作、源 `recordId/path/字段` 及修改前后值、已接手的控件或命令、退掉的调用、测试或浏览器步骤、剩余具体控件。失败样本还要记录文件修订、已保存修订和运行结果。单独的接口、测试支架或通用 JSON 能力不改变专用控件的迁移状态。0482 汇总跨模块证据，前置缺陷仍回所属 Task 修复。

## 公共读写与运行

| 消费者或动作 | 目前从哪里读、写到哪里 | 基线状态与证据 | 接续 | 浏览器 |
| --- | --- | --- | --- | --- |
| DATAPACK-FILES 编辑 JSON | `pack-working-files.ts` 读基线和 changes，调用 `edit/flush` | 已交付，0455 与 `r1-regressions.test.ts` 有保存、非法文本、恢复样本 | [[ai/plan/task-0461-author-field-autosave|0461]] 收敛保存；[[ai/plan/task-0462-author-structured-field-conflicts|0462]] 处理与字段原文冲突 | 待验 |
| 定义编辑弹窗定位分片 | `pack-working-definitions.ts` → `readWorkingProject` / `readProject` → 原始 `DefinitionRecord` 地址；字段写入沿用 `changeWorkingDefinitions` | 自动化已交付：双分片坏 JSON 隔离、健康 Spot 地址、同包重复 ID 阻断、布局改变列表顺序但不改物理指针、迟到 r1 不覆盖 r2，见 [[ai/plan/task-0457-author-working-project-read|0457]] 与 `r1-regressions.test.ts`；同址写入回读待 0461 Step 1 | [[ai/plan/task-0461-author-field-autosave|0461]]、[[ai/plan/task-0463-author-multi-file-commit|0463]] | 待验 |
| 作者搜索、引用和打开 | `readProject`、`DefinitionCatalog`、`ReferenceIndex` 已存在；World 与 Story 尚有运行来源接线 | 部分，Workbench 注册和打开已验，未应用文件全链路待接 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]] | 待验 |
| 待修正输入和撤销 | `WorkingFieldInput` 同包修订落盘；`PackWorkingCopies.undo` 生成新修订 | 部分，`r1-regressions.test.ts` 有无效输入、恢复和修订守卫；跨视图与 JSON 冲突待验收 | [[ai/plan/task-0462-author-structured-field-conflicts|0462]] | 待验 |
| 保存并返回、重启 | UI → `applyWorkspaceConfiguration` → 固定输入 → `publishConfiguration` → `restoreAppliedWorkspace` | 已交付主路径。双包并发、落盘失败回退、禁用包部分继续、重启见 `r1-regressions.test.ts` | [[ai/plan/task-0464-author-apply-finish|0464]] 收口结果与缺端口 | 待验 |
| 普通 Click 合法性 | 作者投影有严格检查，编辑文件视图允许空文本，候选验证口径待合并 | 部分，代码 `projectStoryDefinition/allowEmptyButtonText` 与 0456 记录 | [[ai/plan/task-0465-author-click-validation|0465]] | 待验 |

## 领域实际控件

| 控件或命令 | 当前读写边界 | 基线与自动化证据 | 归属 | 浏览器 |
| --- | --- | --- | --- | --- |
| Story 名称、简介 | 专用表单读写工作文件，旧来源仍可独立进入其旧路径 | 已交付文件样板，`r1-regressions.test.ts` | [[ai/plan/task-0461-author-field-autosave|0461]] 收敛保存 | 待验 |
| Story Talklet 正文、普通 Click、排序、Stage | 基础 Canvas 读取并批量修改同一个文件修订 | 已交付代表样本，`r1-regressions.test.ts` | [[ai/plan/task-0463-author-multi-file-commit|0463]] 验跨文件合同 | 待验 |
| Story Operation 动作 | 现用 Inspector 与旧 Story 写路径，工作文件接管待完成 | 待施工 | [[ai/plan/task-0466-author-story-operations|0466]] | 待验 |
| Story Transfer、移动节点 | 场景卡片使用运行查询。复合节点创建和编辑待接文件 | 待施工 | [[ai/plan/task-0467-author-story-travel-nodes|0467]] | 待验 |
| Story Choice、入口交互 | 当前工作文件仅覆盖基础 Click，复合控件待接 | 部分，已有普通节点基线 | [[ai/plan/task-0468-author-story-click-options|0468]] | 待验 |
| Story 起点、表现和演出 | 对照 `property-fields.ts`、`scene-view.ts` 与现用 Story 绑定 | 待施工 | [[ai/plan/task-0469-author-story-inspector-presentation|0469]] | 待验 |
| Entry 标题、简介 | 文件表单读写原 Entry | 已交付样板，`r1-regressions.test.ts` | [[ai/plan/task-0461-author-field-autosave|0461]] 收敛保存 | 待验 |
| Entry 接取、重读、触发 | `changeEntryActivation` 当前写 Story 草稿，工作文件迁接待办 | 待施工 | [[ai/plan/task-0470-author-entry-activation|0470]] | 待验 |
| Entry 奖励、限制、后续 | 既有 Entry 作者控件按现用分支接管 | 待施工 | [[ai/plan/task-0471-author-entry-outcomes|0471]] | 待验 |
| Entry 抽取池成员 | 正式数据归 `PassivePoolDef.children`；现有 Entry 作者路径待切 | 待施工 | [[ai/plan/task-0472-author-entry-passive-pools|0472]] | 待验 |
| IAS 已迁标量、标签、默认对象 | `world-browser.ts` 直接读写原文件，非法标签原文随修订保存 | 已交付样板，`r1-regressions.test.ts` | [[ai/plan/task-0461-author-field-autosave|0461]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]] | 待验 |
| IAS 条件、效果与引用 | Runtime 集合组件存在，现有文件路径仍主要覆盖标量和默认列表 | 部分 | [[ai/plan/task-0473-author-ias-shared-controls|0473]] | 待验 |
| Init 费用、起始剧情与揭示 | `InitDef` 的实际声明。现用入场效果由原文件保留 | 待施工 | [[ai/plan/task-0474-author-init-business-fields|0474]] | 待验 |
| Area 拓扑、条件与访问揭示 | `AreaDef` 的实际声明；默认设施已有文件样板 | 部分 | [[ai/plan/task-0475-author-area-topology-access|0475]] | 待验 |
| Spot 支付与升级 | 现有 Runtime `collections.ts` 读写控件负责旧入口；文件权威待接 | 待施工，旧业务行为参看 `runtime-editor-payment-actions.test.ts` | [[ai/plan/task-0476-author-spot-payment-upgrades|0476]] | 待验 |
| Spot 功能、揭示和池 | `SpotDef` 的原集合；旧 Runtime 编辑器持状态 | 待施工 | [[ai/plan/task-0477-author-spot-functions|0477]] | 待验 |
| Directory 已有资料、移动、归档 | 标题/简介等有文件路径；结构参数随实例，正式改变已部分接文件 | 部分，`r1-regressions.test.ts` 有目录字段/背景实例样本 | [[ai/plan/task-0463-author-multi-file-commit|0463]]、[[ai/plan/task-0478-author-directory-commands|0478]] | 待验 |

## 写入职责与退出

| 现有数据或路径 | 当前事实 | 交付处理 |
| --- | --- | --- |
| 工作文件与原始包 | `PackWorkingCopy.baseline/changes/revision/fieldInputs`，`pack-storage.ts` 存当前工作副本。原始导入 / 生成基线与差量各有职责 | 继续使用当前格式；浏览器验证原始基线、作者修订与应用快照 |
| Story／IAS 的旧写法 | `StoryDraftPersistence`、`RuntimeEditorDraftPersistence` 仍有存储与当前入口；部分 Runtime 命令已有 `workingCopies.owns` 阻断 | [[ai/plan/task-0479-author-legacy-write-guard|0479]] 给已接管包补齐阻断；领域 Task 按控件退出；[[ai/plan/task-0481-author-legacy-writer-exit|0481]] 移除无消费者的入口 |
| 包库及热写 | `saveStoryAuthoringToPack`、`saveStoryDirectoryToPack`、`applyRuntimeWorldDraft`、`applyRuntimeSpotMutation` 等还存在 | [[ai/plan/task-0479-author-legacy-write-guard|0479]] 从真实菜单与调用验证；[[ai/plan/task-0481-author-legacy-writer-exit|0481]] 清已迁作者直写。正式配置、快照及独立试播正常工作 |
| 旧版数据读取 | `migrateLegacyStoryEntries` 在解析、引用和持久化均有调用 | [[ai/plan/task-0480-author-current-format-only|0480]] 删除旧格式适配并改仓库样本；无历史草稿导入施工 |
| 最终操作验证 | 当前主要证据为自动化记录 | [[ai/plan/task-0482-author-game-browser-acceptance|0482]] 补实际浏览器过程和产物，拆分后每项仍有独立验收 |
