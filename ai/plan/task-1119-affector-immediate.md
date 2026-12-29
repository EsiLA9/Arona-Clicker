# Task 1119 · 分离获得、交互与消费成功后的即时结算

状态：待处理

专题见 [[ai/initiatives/affector-foundation/README|Affector 基础统一与即时获得]]。以 4bd9bc9a 为调查基线，开工时复核工作树。

## 1. 任务目标与范围

作者选择「立即获得」时，由真实成功操作结算一次。持续规则变化不能发奖。

## 2. 当前实现

src/arona-clicker/services/economy/item-service.ts 的 prepareGrant 在库存实际增加后执行 pickupEffects，useItem 成功移除后执行 useEffects。services/progression/enhancement-service.ts 的 purchaseEnhancement 在付款并加入强化后受 autoApply 控制执行 effects。引擎 enterEffects 属于旧组激活语义。

## 3. 目标设计

编辑联合按时机区分持续、获得后、交互成功后、消费后。即时分支只映射宿主已有合法奖励 Effect。获得按一次实际成功授予结算一次，非每件或终身首次。交互必须绑定已有具体命令；强化购买保留 autoApply。缺少合法成功出口的宿主不提供此选项，不把查看、选中、尝试或消耗任意支付材料当作成功使用。

## 4. 施工方案

列出宿主、操作、目标字段和提交边界对照表，追踪实际调用，复用原命令事务与 EffectEngine。消耗最后一件时仍按本次使用声明结算。保留同一列表原顺序及非奖励操作；同一次操作只有一个执行者，禁止事件监听二次发奖。失败整体回滚，提交回执刷新不能重放。

## 5. 依赖与施工边界

依赖 1115，与 1117 交叉验证。维持 Trigger 与 TriggerDef 分层，不新增通用回调、永久首次标志或新交互系统。旧进入和周期行为交 1120。

## 6. 验收标准

测试满栈零入库、部分入库、多件单次及两次领取、消费最后一件、条件拒绝、重复购买、autoApply 关闭、结算异常回滚。条件开关、存档恢复、重新采用、仅切换节点均零额外奖励。

## 7. 施工记录

待施工。
