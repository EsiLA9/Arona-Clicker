# Task 0963 · 修复导航被拒后工作区仍被改写

状态：待处理

## 1. 任务目标与范围

堵住通讯录、剧情、作战和角色入口在离开失败后的后续写入。

## 2. 当前实现

controller/controller.ts 的 enterWorkspaceRoute、replaceWorkspaceRoute 返回 void。openContactsWorkspace 在调用前清理已完成回放，调用后直接写 workspace 和标签。workspace/editor-workbench.ts 的 leaveForNavigation 可以拒绝。

## 3. 目标设计

所有调用者能辨别拒绝。清理回放、激活对话、改选区和发命令仅在允许且目标生效后执行。

## 4. 施工方案

复用 next-area-page-integration 的真实挂载，令 leaveForNavigation 返回 false，调用 openContactsWorkspace(undefined,false)，先重现 game 变 contacts。查全直接调用和包装回调，迁移依赖返回 workspace 的消费者，禁止伪造成功对象。

补查 selectContactsVariant 对返回工作区的继续写入、openStoryWorkspace(options.origin) 直接创建导航的分支，以及 showMap 等在调用前就清理状态的包装器。追到用户入口，区分已获上游确认和绕开检查两种情形，不能给已确认的转换再做一次离开。此片先保证拒绝向外传播，完整挂载失败协议在 0964～0967 收口。

## 5. 依赖与施工边界

以回写版 b037535d 为验收基准。遵循 [[ai/initiatives/navigation-commit/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先用最小修复堵住已复现的拒绝漏洞，再推广到整个转换。避免让一个长事务占住游戏时钟或等待动画结束。游戏结算和存档写入由各自正式入口负责。

## 6. 验收标准

锁定原路由、原工作区、标签、回放、命令次数和 DOM。覆盖 enter、replace、允许通过的正例及真实文档校验失败。区分强制拒绝与真实可达路径。

## 7. 工作项

- [ ] 从实际消费者核对上述入口、状态归属和对应测试。
- [ ] 堵住通讯录、剧情、作战和角色入口在离开失败后的后续写入，核查实际接线及旧路径去向。
- [ ] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

待施工。
