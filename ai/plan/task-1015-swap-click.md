# Task 1015 · 把普通牌拖到 Click 换牌

状态：待验收

## 1. 任务目标与范围

玩家可以看、改指和换牌，一次 Click 执行本轮。 本项交付「把普通牌拖到 Click 换牌」，属于 [[ai/initiatives/afterclass-command/README|1013–1017]]。

## 2. 当前实现

MapRunService.previewActionReplacement 和 swapPreparedAction 是旧换牌入口。 原型对照 prototypes/afterclass/trip.ts 的 replacements、swapTray 与 play.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

本人普通牌即使仅有一个目标也可拖入。显示当前与候选、技力和目标。按拥有、主题、装备及可指向对象筛选，可浪费但需提示。

## 4. 施工方案

拖到 Click 后铺开牌面。用本轮槽位改牌，原目标合法则保留，否则给合法默认值。无老师费用、次数或组合预览。

## 5. 依赖与施工边界

默认接 1014。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

松手不提交，取消不写，成功只变一槽。技能、敌牌、待命和过期轮不可换。无目标时走保底。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [ ] 拖到 Click 后铺开牌面。用本轮槽位改牌，原目标合法则保留，否则给合法默认值。无老师费用、次数或组合预览。
- [ ] 松手不提交，取消不写，成功只变一槽。技能、敌牌、待命和过期轮不可换。无目标时走保底。

## 8. 施工记录

普通牌可拖入 Click 打开候选，松手不结算；同槽选牌后才更新。 实现和针对性自测见 [[ai/initiatives/afterclass-command/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
