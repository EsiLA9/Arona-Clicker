# Task 1016 · 移除多层指挥草稿与预算

状态：待验收

## 1. 任务目标与范围

玩家可以看、改指和换牌，一次 Click 执行本轮。 本项交付「移除多层指挥草稿与预算」，属于 [[ai/initiatives/afterclass-command/README|1013–1017]]。

## 2. 当前实现

src/ui/pages/gameplay-b-action-port.ts 现有多种草稿命令，OperationView 另有 combinationPreview。 原型对照 prototypes/afterclass/trip.ts 的 mountCards 与 retarget。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

以当前手牌上的牌与目标为唯一待执行计划，玩家仅换普通牌和改指。个人 sCost 单独结算。

## 4. 施工方案

改接手势、详情与 Click，切断旧批次草稿、组合预览、玩家牌、追加目标、指挥预算和购买入口。仅保留现有运行版本校验，离页释放手势。

## 5. 依赖与施工边界

默认接 1015。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

连续换牌改指不重复计费或重抽。旧手势不影响新轮，UI 不再请求组合预览。其他游戏商店不受影响。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 改接手势、详情与 Click，切断旧批次草稿、组合预览、玩家牌、追加目标、指挥预算和购买入口。仅保留现有运行版本校验，离页释放手势。
- [x] 连续换牌改指不重复计费或重抽。旧手势不影响新轮，UI 不再请求组合预览。其他游戏商店不受影响。

## 8. 施工记录

新局没有老师预算、购买或组合草稿。真正的费用只由行动者支付。 实现和针对性自测见 [[ai/initiatives/afterclass-command/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
