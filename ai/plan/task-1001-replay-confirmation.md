# Task 1001 · 按实际会话与挂载结果验收角色回放

状态：待处理

## 1. 任务目标与范围

解除测试对旧控制器转发方法的依赖，保持对重复路由、错误角色及会话串线的检出能力。

## 2. 当前实现

tests/ui/workspace/story-replay-confirmation.test.ts 第 114 行期望 ctrl.openContactsWorkspace 调用一次，实际为零。src/ui/controller/controller.ts 的故事端口已经调用 contactsPage.open。临时改到 ctrl.contactsPage.open 后该文件 10 项通过，尚未写回。

## 3. 目标设计

优先观察一次有效的对话定位、Hoshino 归属、replayId 和挂载结果。如需监听，选择真实业务边界。即使重复执行后最终 DOM 相同，测试也要能检出。

## 4. 施工方案

1. 先用 npm test -- tests/ui/workspace/story-replay-confirmation.test.ts 复现旧断言。追踪 src/ui/pages/story.ts、contacts.ts 的确认、接受、定位、输入与完成返回。
2. 迁移观察点，保留原单次调用、目标角色、隔离回放不误激活正式对话，以及 data-chat-owner 与 data-story-replay-id 联合断言。复用已有拒绝和完成返回用例。
3. 在隔离测试中模拟重复路由或错误角色，确认断言会失败，恢复后重跑。核查相邻测试，仅改有证据的失效断言。

## 5. 依赖与施工边界

遵循 [[ai/initiatives/controller-closeout/README|本组设计与施工顺序]]。接续 1000。不得让产品重新调用旧门面来迁就测试，不删次数断言、不跳过。发现真实业务回归时修复对应页面并记录证据。

## 6. 验收标准

回放确认、通讯录集成、剧情输入归属、导航拒绝同时通过。说明单次、角色、会话与完成分别由哪些断言保证，区分测试修订与业务变化。

## 7. 工作项

- [ ] 复现并记录基准，核查实际消费者。
- [ ] 按实际会话与挂载结果验收角色回放，清理失效路径。
- [ ] 完成第六节验收与相邻路径回归。

## 8. 施工记录

待施工。
