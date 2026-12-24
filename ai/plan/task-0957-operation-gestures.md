# Task 0957 · 手势、卡片布局与作战 UI 归属

状态：待验收

## 1. 任务目标与范围

隔离拖动、布局和正式操作，完成 Gameplay B 表现层收口。

## 2. 当前实现

bindCardTargetGestures 约 237 行，layoutPreparedCardsForHost 约 150 行。map-relation、flow、operation-card 与 workspace 模块另有局部表现。

主责索引 0957 共 16 条。基准路径样本 `src/ui/cards/action-card.ts`、`src/ui/cards/card-face.ts`、`src/ui/cards/card-host.ts`。

## 3. 目标设计

手势拥有指针与释放，布局根据测量结果纯计算，展示与关系高亮只消费当前模型。领域提交通过 0956 的命令路径。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。分离拖动预览、选择、取消、目标解析和布局计算。梳理捕获丢失、页面退出、尺寸变化和弹层销毁。完成两个 Gameplay B UI 入口与玩家控制器的契约收尾。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0956，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

真实浏览器验证拖放、取消、错目标、切页、缩放和再次进入。无双提交、残留监听或旧连线，记录 Gameplay B 结构与算法对照结论。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 分离拖动预览、选择、取消、目标解析和布局计算。
- [ ] 真实浏览器验证拖放、取消、错目标、切页、缩放和再次进入。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- Operation 实际卡牌拖动和弹层指针归 `operation-card-gestures`：区分 pointer/focus hover、source、pointerId、runId、planVersion、目标/执行者候选；未超过原阈值 7px 仍是一般 click，拖放按已有领域 revise 或本地 draft 入口；旧/离开 DOM、版本变化、取消/失捕获与销毁释放捕获和视觉，MutationObserver 在源替换时清理，阻止取消后尾随 click 变成重复意图。Map 的实际 `MapRelationInteraction` 原已是独立手势 owner，保留其原 6px 阈值和关系模型，补齐 pointerId/已脱离源/异常 capture/取消尾随事件的清理，与原 gameplay controller 的正式命令连接不变。
- `operation-card-layout` 只负责测量、应用与 ResizeObserver/MutationObserver/scroll 帧生命周期，`operation-card-layout-plan` 只消费数值矩形与卡片尺寸，计算原卡内位置、外侧 fallback、替代卡片列/高、边界夹紧；保留全部既有尺寸常量、公式。两者本次切出实际 owner，不复制第二份布局/手势/点击路径。Map 的 card-face/card-host、关系属性投影、map DOM patch、flow 与 workspace 组件保持当前自洽读模型，未机械搬迁高内聚声明及渲染内容；操作页面原 hover overlay 仍在其专属组件。
- 数据与验证界限：原生 `--gameplay-b-input-proof` 使用正式 `/game?devConsole=gameplay-b` 临时内存游戏、实际试玩台输入只 provision 已有角色/地图；CDP `Input.dispatchMouseEvent`/键盘操作是待验证手势，绝非调用领域 command 代替拖动。在首轮真实浏览器能进入地图工作区，但 battle 地点卡未可 hit-test（b179 相同失败）；第二轮使用已支持试玩台 `--move-to battle` 固定遭遇，真实战斗和可选关系已进入，但首次 CDP pointer 没有激活拖拽 ghost，后续取消/错目标/切页/缩放/重入尚未测到，原始对照和定位在收敛组补记。已检查正式分发包只有地图入口，无 OperationEvent/OperationEntry 的实际可玩内容；原生 Operation 手势不可用时必须保留未验项，不得虚构玩家验证。另新增 `gameplay-b-ui-plans` 纯布局数值对照 1 文件/1 测试通过，不能等同浏览器。组边界检查与逐项高风险分支后续统一验收，等待负责人。

- 收敛组追加原生实证：为排除并行 Vite HMR 重载污染，独立解出第七组提交 9bc9a98d，真实 Chromium 使用同一内存游戏和同一 CDP 输入脚本，明确按住 left、首段移动 12px 并核对文档 realm。两次实际通过拖拽激活、Escape 取消、错误目标放开保持原 draft、正确目标只增 1 draft/0 正式 commit、resize 后选中保留且 ghost/drop 装饰清零。复跑日志明确输出 `GAMEPLAY B POINTER STAGES {cancel:true,wrong:true,drop:true,oneDraft:1,commitDelta:0}` 与 `GAMEPLAY B RESIZE STAGE {selectionRetained:true,decorationsReleased:true}`。随后持指针聚焦真实返回入口按钮并按 Enter 未成功离开：首轮 Chromium evaluate 超时，第二轮仍为地图工作区；不能算整条 proof 通过，也不能算切页/重入已验。操作域原生仍欠正式可玩 fixture，未伪造。只复跑现有产品与输入脚本，未为证明改变产品行为。
- 同脚本与相同原生输入（含明确 button/首段 12px）在独立 b179 原始快照的复跑也输出相同两个成功 checkpoint（1 draft/0 commit、无残留），并在相同第 73 行返回入口断言 `actual map back did not leave route` 失败。故核心原生手势对照等价；持指针键盘退出反例旧新一致，未能据此区分是既有产品限制或输入方案限制。

- 最终产品 24f720a5 原生复核：旧试验 rawKeyDown+keyUp 确实到达已聚焦、可见且 enabled 的返回入口按钮，但 Chromium 未生成 click；按指针捕获时 release 落在 #app，普通真实点击可离页。隔离诊断改为 CDP keyDown Enter 带 CR 字符和 keyUp 则产生真实 click，持指针离页、lostpointercapture、ghost/drop 清零，松开后保持同 run / step1 / draft1 /目标 / commit0。实际免费获取既有地图终端、正常推进开场剧情并等待门禁开放、实际进入极简战斗准备页/继续，取得同 run、同 draft/选择/commit、无残留。已同步正确输入、终端流程及断言至正式 JS proof harness；最终产品原命令复跑 exit 0，最终输出 drag/cancel/wrong/resize/leaveAndReturn 全 true、oneDraft=1、commitDelta=0、uncaught=0，见 [原始小型日志](../initiatives/architecture-convergence/evidence/gameplay-b-final-native.txt)。原版旧输入失败保留作为输入 harness 反例而非产品返回缺陷。Operation 原生仍无正式随附独立可玩 fixture。
- 同一修正后正式 harness 在独立 b179 原版再次验证，pointer/resize/active exit 均通过（同 run、commit0、draft1、ghost/drop0），实际准备页等待继续按钮失败，exit1；原版完整重入未能证实，不自动归因本批架构施工。原始日志见 [原版](../initiatives/architecture-convergence/evidence/gameplay-b-original-corrected.txt)。
