# Task 1005 · 从一个 Spot 直接出发与返回

状态：待验收

## 1. 任务目标与范围

从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。 本项交付「从一个 Spot 直接出发与返回」，属于 [[ai/initiatives/afterclass-stage/README|1003–1007]]。

## 2. 当前实现

src/ui/pages/gameplay-b-action-port.ts 同时暴露 startMap 和 operation，现有 map-entry 已有来源上下文。 原型对照 prototypes/afterclass/spots.ts、main.ts 的 depart。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

只保留一处正常 Spot 入口、已拥有学生选择、出发、继续本次与退出。短线允许 1–3 人，沿用正式世界线身份。

## 4. 施工方案

直接接 1004，移除本入口的事件列表与多级地图选择。启动失败保留队伍，重复点击只建一局，返回恢复原 Spot。

## 5. 依赖与施工边界

默认接 1004。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

从 /game 进入并返回两次。非法队伍无 Run，双击无重复，返回被拒不改路由。无需快速测试台或旧事件内容。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 直接接 1004，移除本入口的事件列表与多级地图选择。启动失败保留队伍，重复点击只建一局，返回恢复原 Spot。
- [ ] 从 /game 进入并返回两次。非法队伍无 Run，双击无重复，返回被拒不改路由。无需快速测试台或旧事件内容。

## 8. 施工记录

正式运行时与实际页面已接线；实现、已跑与未跑的验证见本组 verification.md。真实宽屏浏览器证据不能用自动化结果替代。
