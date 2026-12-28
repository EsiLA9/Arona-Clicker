# Task 1065 · 让定时效果随行为声明和恢复

状态：待验收

专题：[[ai/initiatives/inline-affectors/README]]。前置：Task 1064 的接口与对照结果。

## 当前设计

applyAffector 用 effect.target 寻找独立规则。提交、进入下一帧和同版读档都要确认规则与发放条件一致；存档中的剩余时间不等于新发放。

## 预期设计

效果本身声明 rule，时钟和叠加组与可选作者标签分离。沿用现成授予/事务/恢复入口，由同一采用版本的来源核对；拒绝无效恢复前不得修改正式状态。

## 迁移内容表单

触发器、Init 内触发与 StoryEntry 反应 → 内联定时声明；存档 → 只恢复合法的当前声明；旧引用 → 不兼容、不推断；编辑原件不清除。

## 检查

refresh、replace、independent；过期、持有者丢失、同版恢复、不合法宿主/发放来源；失败不扣资源、不推进时间、不产生新奖励。

实施：applyAffector 在自己的 value.rule 中声明效果，不再查询全局规则。显式叠加组与标签无关。触发来源来自采用的 Trigger / Init 反应 / 剧情入口；同版恢复复查该来源及声明的宿主、时长与规则，而不是相信存档里的规则。覆盖延至下一帧、过期、不重复结算、三种叠加策略及拒绝伪造恢复，见 timed-affectors、timed-grant-binding、spot-timed-command 与 engine-witness。
