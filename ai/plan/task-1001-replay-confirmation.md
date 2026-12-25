# Task 1001 · 按实际会话与挂载结果验收角色回放

状态：待验收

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

- [x] 复现并记录基准，核查实际消费者。
- [x] 按实际会话与挂载结果验收角色回放，清理失效路径。
- [x] 完成第六节验收与相邻路径回归。

## 8. 施工记录

在 `87745db9` 修正了回归观察点，没有为测试新增产品转发。旧断言观察已退出实际链路的 `openContactsWorkspace`，旧测试实际失败（应为 1、实为 0）。现在从回放确认按钮走到真正的 `contactsPage.open`，要求恰好一次，参数为 Hoshino 且不激活正式会话；再核对已提交通讯录路由、选中角色、独立回放 ID / 引擎 run ID 与聊天 DOM。已有拒绝、取消、结束返回与 Next 回放用例保留。

在两份独立临时副本里，仅在实际角色分派点分别制造缺陷：重复分派后断言收到 2 次；参数改成 Shiroko 后次数仍为 1，但角色断言真实失败。撤掉注入，原样重新运行 1/1 通过。可复查：`npm test -- tests/ui/workspace/story-replay-confirmation.test.ts -t "routes an accepted character replay once"`。末次定向 8 套 88/88 包含剧情、通讯录相关入口及相邻页。
