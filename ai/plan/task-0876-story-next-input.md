# Task 0876 · 剧情卡片、确认与演出输入

状态：待验收

## 1. 任务目标与范围

让剧情内可操作内容在 Next 中完整可用，每次输入只推进正确的一次。

## 2. 当前实现

components/story/story.ts 同时渲染卡片和输入，story-gate.ts 展示确认。controller/controller-actions-story.ts 区分 sourceToken、sourceReplayId、来源运行与普通 data-kizuna，发送按钮还有加速、继续及提交分支。

## 3. 目标设计

保留卡面标题、插图与动作含义。点击打开当前演出的确认层，取消后原位返回。开幕、逐字、下一句、选项、按压及现有自动推进能力遵守原时序。明确重读与正式进入，不能叠出第二套发送按钮。

## 4. 施工方案

沿现有绑定核对 submitStoryInput、submitReplayStoryInput、startCardStory、startReplayEntry 及主动启动的优先级。确认时重查来源运行、令牌与目标。处理取消、重复点击、横幅阻断、旧 DOM 点击和过渡期间输入。提交失败时按原命令结果恢复或提示，清理失效门禁。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。接续 0875。共享现有命令与奖励交付路径。没有通道时不可误调隔离命令，有通道也不能假定是真重读。既有按压恢复规则参照 tests/engineering-modularization/story-press-resume.test.ts。

## 6. 验收标准

分别从旧式流内卡、令牌卡和重读内卡确认与取消。快速双击、换景后旧确认、旧选项、加速后继续、选项提交均校验命令次数和目标。拒绝不推进，正常选择只消费一次。

## 7. 工作项

- [x] 让剧情内可操作内容在 Next 中完整可用，每次输入只推进正确的一次。
- [x] 分别从旧式流内卡、令牌卡和重读内卡确认与取消。快速双击、换景后旧确认、旧选项、加速后继续、选项提交均校验命令次数和目标。拒绝不推进，正常选择只消费一次。

## 8. 施工记录

复用现有卡片、确认和 Click/choice 入口；同元素重复绑定撤掉旧 handler，提交时二次核对真实元素、世界、通道、运行、阶段、token，确认/取消核对当时打开的 gate；嵌套卡片不重复冒泡。失效隔离通道不准普通发送，保留真实失败重试和加速。首轮独立输入回归3/4（旧确认/取消、脱离页面卡片、消费后的选择）；第4项测试起始实际状态无发送按钮，改为真实可提交动作复验。目录保留节点的返回及取消最新2/2（.test-artifacts/story-next-0877-final.log）。最终证据由0878汇总。

最终独立 Base 输入套件 next-story-input-ownership.test.ts 4/4：现有卡片、过期确认/取消、真实正式隔离 choice 移除 DOM 通道后普通/隔离提交均零、真实重复选项仅提交一次；长按和相关定向3套6/6（.test-artifacts/story-next-related-final.log）。实际 Chrome .test-artifacts/game-story-final.json 36次真实动作、1192帧观察无 Legacy 或重复页，父子各一次结算，重读未添加正式记录。
