# Task 0965 · 让普通工作区与服务页共用挂载确认

状态：待验收

## 1. 任务目标与范围

消除导航与实际挂载各自成功的窗口。

## 2. 当前实现

workspace/next-page-host.ts、workspace/page-mount-transaction.ts 已有准备及恢复，workspace/workspace-router.ts 的 NextServiceTrail 另有 stageOpen 与 commit。

## 3. 目标设计

同一转换携带来源所有者、目标身份和待提交变更。宿主确认匹配后一次发布，Legacy 与选择器也返回明确结果。

## 4. 施工方案

串起普通页面、服务页与 selector 的准备、验证、挂载和收尾。复用已有检查点，目标构造需要的字段先放候选中。区分不适用、已拒绝与可回退，防止拒绝触发旧路径重试。

用 navigateFromTopbar 验证 openNextSystemService 和 returnFromNextSystemService。保留“未接管才可继续旧分支”的含义，明确已接管但同页无动作、阻塞、拒绝、挂载中、失败和成功的结果。检查回退时 setRightTab、render 以及旧工作区清理是否仍能越过拒绝。禁止把所有 false 都解释成失败或所有 true 都解释成成功。

## 5. 依赖与施工边界

顺序接续 0964，以实际消费的成果为前置。遵循 [[ai/initiatives/navigation-commit/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先用最小修复堵住已复现的拒绝漏洞，再推广到整个转换。避免让一个长事务占住游戏时钟或等待动画结束。游戏结算和存档写入由各自正式入口负责。

## 6. 验收标准

在构造、绑定和确认处分别注入失败。核对可交互根、HUD、当前页与返回深度一致。既有单帧 Legacy 恢复不改偏好，提交后通知失败不重复挂载或交易。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 消除导航与实际挂载各自成功的窗口，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

普通工作区、NextServiceTrail 和选择器复用同一候选确认。实际根及普通绑定成功后再确认，Next/Legacy 都有失败恢复入口；选择器跨页拒绝候选绑定不偷偷重试目标 Legacy，同页渲染失败仍保留单帧恢复策略。来源快照同时由现有宿主恢复机制使用。原位构造失败恢复精确 UI surface token；绑定失败重挂载源。已提交后通知出错提示，不重做交易。 本组测试及验证入口见 [[ai/initiatives/navigation-commit/verification]]。
