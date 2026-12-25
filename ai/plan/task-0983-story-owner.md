# Task 0983 · 隔离正式剧情、羁绊和回放展示

状态：待处理

## 1. 任务目标与范围

页面离开不意外终止或重复启动剧情。

## 2. 当前实现

controller/controller-actions-story.ts、controller/story-replay-delivery.ts 与 controller/controller.ts 的 createStoryActions、openStoryWorkspace 连接输入和会话。

## 3. 目标设计

正式会话和回放各自保持身份，展示只订阅当前允许的输入源。离开、挂起、完成与取消分别按原语义处理。

## 4. 施工方案

核查羁绊入口、剧情门禁、已完成回放清理、临时设置返回和正式故事抢占。迁移绑定、输入所有权与完成通知。

分别验证带 origin 的剧情跳转、当前剧情内换焦点和从系统服务返回。回放清理、activateStorySpace 与 UI 绑定分别记次数。会话继续存在不要求旧页面或 DOM 继续挂载。

## 5. 依赖与施工边界

顺序接续 0982，以实际消费的成果为前置。遵循 [[ai/initiatives/game-page-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先做背包和商店两种不同复杂度的切片，再决定真正共用的部分。每完成一页，删除 Controller 对其字段、控件、绑定器和刷新细节的了解。小页面可以单文件。不得引入可索取任意服务的上下文。

## 6. 验收标准

结合 next-story-input-ownership 验证同会话恢复、旧选项迟到、回放退出。无重复奖励，无无故切回经典页，正式剧情推进与迁移前一致。

## 7. 工作项

- [ ] 从实际消费者核对上述入口、状态归属和对应测试。
- [ ] 页面离开不意外终止或重复启动剧情，核查实际接线及旧路径去向。
- [ ] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

待施工。
