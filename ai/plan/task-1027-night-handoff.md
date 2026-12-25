# Task 1027 · 单链回归与退役交接

状态：待验收

## 1. 任务目标与范围

有序播放实际结果，清退旧执行链并验证唯一正式入口。 本项交付「单链回归与退役交接」，属于 [[ai/initiatives/afterclass-playback/README|1023–1027]]。

## 2. 当前实现

tests/engineering-modularization 下 operation-boundary、operation-step、map-step 与 map-restore-receipt-golden 可核对旧行为去向。 原型对照 prototypes/afterclass/trip-opening.test.ts、trip-motion.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

正式入口复玩短线，检查退出、恢复和原有日常玩法。对照 1003 逐条说明删除、保留、未移除原因。

## 4. 施工方案

执行全量检查，核对生产导入、默认包、作者入口、存档、命令和 UI 只有一条玩法主链。交付复玩步骤、版本、截图与下一动作。

## 5. 依赖与施工边界

默认接 1026。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

无需旧运行时即可完成正式旅程。自动检查、浏览器与负责人验收分列。残留可执行旧链不得标记为已完成。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 执行全量检查，核对生产导入、默认包、作者入口、存档、命令和 UI 只有一条玩法主链。交付复玩步骤、版本、截图与下一动作。
- [ ] 无需旧运行时即可完成正式旅程。自动检查、浏览器与负责人验收分列。残留可执行旧链不得标记为已完成。

## 8. 施工记录

已建立从真实正式入口复玩的集成验证、可供原生浏览器重跑的脚本与退役台账。仓库交付与仍待实机的部分分列于 [[ai/initiatives/afterclass-playback/verification|交付与手工验收]]；负责人验收不由自动化代签。
