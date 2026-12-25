# Task 0964 · 分开离开检查与最终释放

状态：待验收

## 1. 任务目标与范围

避免目标准备失败时提前丢失编辑器和玩法会话。

## 2. 当前实现

workspace/editor-workbench.ts 的 leaveForNavigation 在 prepareActiveLeave 后调用 didLeave。controller/controller.ts 的 endEditorSession、releaseWorkspaceForRoute 也会清理来源。

## 3. 目标设计

离开检查只决定能否继续。必须保存的工作先取得明确结果，候选准备可撤销，正式释放归已提交的转换。

## 4. 施工方案

追踪文档、Map 临时流及区域地图关闭时序。把不可逆释放移到安全点，区分真实关闭与临时挂起。复用 switchView 原有恢复能力，避免重复校验和重复弹窗。

对照 controller/controller-actions-topbar.ts 的 navigateFromTopbar、topbarActionHost、story-editor/controller.ts 的 beforeLeave(commit = true) 与 controller/workbench-documents.ts 的 beforeLeave(false) 和 didLeave。逐项记录准备、commitWorkbenchLeave 和释放次数。顶部栏旧分支还可能先 disposeWorkspace 再 navigateToService。确保同一离开决定只有一处负责提交，真正退出、同页请求和被阻塞各做对照。

## 5. 依赖与施工边界

顺序接续 0963，以实际消费的成果为前置。遵循 [[ai/initiatives/navigation-commit/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先用最小修复堵住已复现的拒绝漏洞，再推广到整个转换。避免让一个长事务占住游戏时钟或等待动画结束。游戏结算和存档写入由各自正式入口负责。

## 6. 验收标准

拒绝、准备抛错、挂载失败均可继续操作原文档。成功离开只触发一次 didLeave，已成功保存的文件保持原结果。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 避免目标准备失败时提前丢失编辑器和玩法会话，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

离开检查不再调用 didLeave。候选挂载期间工作台停止参与目标投影，但保留源文档、工作稿、版本、资源；恢复失败时恢复其稳定实例 ID。AreaMap 先计算返回位置，正式观察关闭和地图临时流清理由挂载确认后执行；Shop 篮子及目标主题候选回收纳入同一时序。实际 Story 草稿保存、准备抛错、绑定抛错和 AreaMap 观察回收测试通过。源候选失败未撤销成功保存。 本组测试及验证入口见 [[ai/initiatives/navigation-commit/verification]]。
