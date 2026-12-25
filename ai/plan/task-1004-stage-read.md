# Task 1004 · 把 MapRun 收为单一旅程实例

状态：待验收

## 1. 任务目标与范围

从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。 本项交付「把 MapRun 收为单一旅程实例」，属于 [[ai/initiatives/afterclass-stage/README|1003–1007]]。

## 2. 当前实现

src/arona-clicker/contracts/map/map-run.ts 有 activeActivity 与 activeEncounter，services/map/map-run-service.ts 持有 Run。旧 Operation 另有 EventRun。 原型对照 prototypes/afterclass/trip.ts 的 actor、stack、status。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

复用 MapRun 的归属、runId、提交与随机数基础，缩小为一份队伍、地点和场景游标、轮次、实体、手牌、物品与结果。一个地点顺序执行 scenes，首版按地点列表前进。

## 4. 施工方案

直接在现有 MapRun 边界改造，提供出发、准备本轮、改指、换牌、确认、前进与结束的小接口。先接可执行的一轮，后续 1017–1019 补齐行为。新增内容仅走这一路，旧消费者在 1022、1025 拆除。

## 5. 依赖与施工边界

默认接 1003。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

最小正式定义可开局、提交一次并进入下一场景。页面只读同一 Run，重复读取不重抽。无第三种运行实例、双写或统一旧模型的适配框架。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 直接在现有 MapRun 边界改造，提供出发、准备本轮、改指、换牌、确认、前进与结束的小接口。先接可执行的一轮，后续 1017–1019 补齐行为。新增内容仅走这一路，旧消费者在 1022、1025 拆除。
- [x] 最小正式定义可开局、提交一次并进入下一场景。页面只读同一 Run，重复读取不重抽。无第三种运行实例、双写或统一旧模型的适配框架。

## 8. 施工记录

正式运行时与实际页面已接线；实现、已跑与未跑的验证见本组 verification.md。真实宽屏浏览器证据不能用自动化结果替代。
