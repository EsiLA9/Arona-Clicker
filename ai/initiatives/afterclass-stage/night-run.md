# Gameplay-B 夜跑总控 · 1003–1027

## 给接手者的入口

在 AronaClicker 正式 Next 页面执行本批，优先让真实游戏出现可玩的三栏首屏。按下表从首个未完成项连续推进。只做本批；完成每项后写工作记录、改状态、更新活动索引和验证证据。独立完成的项目继续推进，依赖缺失的写清阻塞，不靠假数据交差。每组交接一次，额度紧张时先保留最近可运行版本和下一动作。无需每项等待负责人反馈。

- 1003–1007 [[ai/initiatives/afterclass-stage/README|Gameplay-B · 正式入口与三栏主画面]]。从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。
- 1008–1012 [[ai/initiatives/afterclass-hand/README|Gameplay-B · 实体、手牌与培养视觉]]。双方从同一套角色行和牌面读出状态与意图。培养与实战使用相同图形语义。
- 1013–1017 [[ai/initiatives/afterclass-command/README|Gameplay-B · 指向、换牌与单次提交]]。玩家可以看、改指和换牌，一次 Click 执行本轮。
- 1018–1022 [[ai/initiatives/afterclass-encounter/README|Gameplay-B · 正式场景与回合管线]]。用一条精简 MapRun 管线跑完正式短线，去掉通用条件工具与并行玩法。
- 1023–1027 [[ai/initiatives/afterclass-playback/README|Gameplay-B · 有序演出与整体验收]]。有序播放实际结果，清退旧执行链并验证唯一正式入口。

## 起跑

1. 读 AGENTS.md、[[ai/initiatives/afterclass-stage/design|共同设计]] 和当前 Task。记录 HEAD、git status、npm run task -- check。0998–1002 有独立收尾工作，先核对最新交接，保留未提交内容、Focus 和既有状态。若同一文件仍有其他写入者，先做不重叠部分，不替其提交或恢复文件。
2. 优先本机 D:/dev/AronaClicker。原型目录 prototypes/afterclass 的 trip.ts、trip-route.ts、aiming.ts、attributes.css、training.ts、trip-motion.ts 和测试在立项现场存在，但并未全部由 Git 跟踪。不可仅凭远端分支声称对照了新版。只读使用，禁止清理、批量暂存、覆盖或将离线 HTML 嵌入生产。缺失时沿共同设计与正式测试先做独立工作，列出待对照项。
3. 从正式 /game 的 Next 入口开工。先读共同设计的退役表。旧测试仅作迁移前基线，可用 npm test -- tests/engineering-modularization/map-step.test.ts tests/engineering-modularization/operation-boundary.test.ts 。原型用 npm test -- --config prototypes/afterclass/vitest.config.ts 单独验证。旧功能退役后按保留语义迁测，不为旧测试恢复双链，也不得跳过仍有效的回归。
4. 依仓库交接约定在当前主工作目录按任务或小组精确暂存本人改动。保持可构建，不推送、不切换工作树。实际提交失败则保留工作区和差异清单。

## 依赖与检查点

- 1003 盘点，1004 在 MapRun 内做最小可提交一轮。1005–1007 首先让 Spot 真实可玩。UI 为重点，避免先造完整框架。
- 1008–1012 做双方与手牌，1012 不阻塞指挥。1013–1016 接同一份手牌，1017 锁定单次提交结果。没有共享旧链投影的任务。
- 1018–1021 补简单轮序、效果与正式短线。1022 处理旧档。1023–1024 只依赖 1017 的真实结果，可在内容受阻时先做。
- 1025 按引用确认后删旧执行、专用 UI 与作者工具，待存档隔离和新入口接通才能移除仍被引用的实现。1026 随组收集视觉证据，1027 验证唯一执行路径与无关系统回归。无需为下次可能的功能保留旧实现。

## 交接证据

每项记录修改文件与旧消费者去向、实际命令及结果、版本、失败路径和下一步。截图与临时日志在 .test-artifacts/afterclass-b/ 按 Task 分目录，摘要留在各组 verification.md，注明本地路径及复现步骤。组末按影响补相邻测试，最后执行 npm test、npm run build、npm run task -- check 及仓库现行类型检查。浏览器优先真实鼠标操作，截图需含完整三栏，动效附前中后帧。环境失败同样保留原因与可重试命令，勿阻断无关任务。自测完成转待验收，负责人体验单列。
