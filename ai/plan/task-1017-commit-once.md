# Task 1017 · 单次提交与有序结果

状态：待验收

## 1. 任务目标与范围

玩家可以看、改指和换牌，一次 Click 执行本轮。 本项交付「单次提交与有序结果」，属于 [[ai/initiatives/afterclass-command/README|1013–1017]]。

## 2. 当前实现

src/arona-clicker/services/map/map-run-service.ts 现有 prepareEncounterRoundCommit 和 installPreparedEncounterCommit。 原型对照 prototypes/afterclass/resolve.ts、trip-motion-ui.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

以 runId、场景、轮次和现有版本识别一次提交。按锁定计划生成有序结果，记录对象、实际变化、完成与发现。

## 4. 施工方案

沿 MapRun 既有正式写入口一次安装，失败不变。界面提交后只读结果，移除旧双预览和按阶段重复执行。

## 5. 依赖与施工边界

默认接 1016。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

双击、过期轮、拒绝、发布异常和离页均不重复扣费或发物。下轮不会重播旧命令。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 沿 MapRun 既有正式写入口一次安装，失败不变。界面提交后只读结果，移除旧双预览和按阶段重复执行。
- [ ] 双击、过期轮、拒绝、发布异常和离页均不重复扣费或发物。下轮不会重播旧命令。

## 8. 施工记录

一次确认安装本轮结果；重复请求和冷恢复后重发均不多走一步。 实现和针对性自测见 [[ai/initiatives/afterclass-command/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
