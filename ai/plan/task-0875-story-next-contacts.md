# Task 0875 · 羁绊剧情与跨学生、跨区域演出

状态：待验收

## 1. 任务目标与范围

让羁绊剧情在学生、区域和另一名学生之间连续播放。

## 2. 当前实现

controller/controller.ts 的 openContactsWorkspace 区分所选学生与会话学生。controller-events.ts 在触发和换景时更新 owner、context 并激活演出空间。目前 contacts 只接受无通道或同学生正式通道。

## 3. 目标设计

进入目标学生会话时左侧标记会话对象，中央展示当前通道，右侧查看资料遵守既有选择语义。跨场景继续同一演出，不重启剧情。切换回原学生后恢复正确的历史和位置。

## 4. 施工方案

整合事件中上下文、导航和通道激活的时序。允许有效重读使用 Next。保留对隐藏、过期学生的校验，区分临时不同步与目标确实失效。更新 next-contacts-page-integration.test.ts 中过时的真重读断言，保留错配保护，补 next-contacts-targeted-refresh.test.ts。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。接续 0874。不得把资料选中直接写成演出 owner。遵守引擎已有切换或阻断规则，不允许借自由切换绕过等待中的选择。

## 6. 验收标准

覆盖 A → 区域 → B → A、同学生换通道、同一通道换运行。核对中栏、头像、背景、滚动和输入归属。不可见目标不泄露，旧视图事件不影响当前场景。

## 7. 工作项

- [x] 让羁绊剧情在学生、区域和另一名学生之间连续播放。
- [x] 覆盖 A → 区域 → B → A、同学生换通道、同一通道换运行。核对中栏、头像、背景、滚动和输入归属。不可见目标不泄露，旧视图事件不影响当前场景。

## 8. 施工记录

通讯录继续按实际已拥有学生组织名单和右栏资料；中栏依据当前会话人物与有效通道显示消息和推进，选中查看资料的学生不覆盖演出人物。非拥有者演出身份不增加伪造学生或公开未授权成长数据；失效通道留在 Next 不可推进。真实学生重读及 Base 羁绊卡片首次3/3（.test-artifacts/story-next-0873-75-first.log）；next-contacts-page-integration.test.ts 最新通过，旧合成重读退回断言改为 Next。通道错人物、运行代次由0873矩阵覆盖，连续跨人物/区域往返由0878联合确认。

真实 Chrome 最终证据 .test-artifacts/game-story-final.json：白子正式子演出结束，依剧情文本提示手动回通讯录选白子，恢复同一父 runId 与后续台词；父子各一次实际结算，无全程 Legacy 回退。真实角色名单定点刷新、场景和剧情长按相关3套6/6（.test-artifacts/story-next-related-final.log）。

合法作者测试声明补证（正式 GameInstance + 实际 UIController，不修改发行内容）：先完成正式故事获得重读资格，回到物理主厅，真实目录确认及点击推进 Hoshino → 夏莱天台 → Shiroko → Hoshino。全过程播放同一 replayId/runId、对应人物与唯一对话流均正确、始终 Next、物理主厅位置不变；自然完成回原目录且不新增正式结算。专项1/1，通过日志 .test-artifacts/next-story-cross-owner-proof.log。视觉/输入/滚动分别由已有 Base 浏览器、真实控制器定向和 0873、0876、0877 证据支撑；跨学生合法测试不是发行 Base 的天然剧情样本。
