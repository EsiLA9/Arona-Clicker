# Task 1021 · 随行物品与简短终局

状态：待处理

## 1. 任务目标与范围

用一条精简 MapRun 管线跑完正式短线，去掉通用条件工具与并行玩法。 本项交付「随行物品与简短终局」，属于 [[ai/initiatives/afterclass-encounter/README|1018–1022]]。

## 2. 当前实现

src/arona-clicker/contracts/operation/operation-view.ts 有 heldItemIds，旧 MapRun 另有结局回执。 原型对照 prototypes/afterclass/trip-items.ts、trip-items.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

只读物品托盘、发现提示、简短成功或失败、撤离返回。物品本次旅程有效，不接经济、钥匙条件、商店或领奖系统。

## 4. 施工方案

按场景实例与来源对象记录一次，按物品 ID 合并数量。退出清理局内物品，账户背包不变。

## 5. 依赖与施工边界

默认接 1020。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

重复显示、托盘开关、冷恢复均不重复获得。撤离和失败不发奖，返回原 Spot。

## 7. 工作项

- [ ] 核对第二节的真实消费者与影响范围。
- [ ] 按场景实例与来源对象记录一次，按物品 ID 合并数量。退出清理局内物品，账户背包不变。
- [ ] 重复显示、托盘开关、冷恢复均不重复获得。撤离和失败不发奖，返回原 Spot。

## 8. 施工记录

待施工
