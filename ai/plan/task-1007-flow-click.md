# Task 1007 · 复用剧情流与唯一 Click

状态：待验收

## 1. 任务目标与范围

从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。 本项交付「复用剧情流与唯一 Click」，属于 [[ai/initiatives/afterclass-stage/README|1003–1007]]。

## 2. 当前实现

src/ui/flow/map-flow-model.ts 与页面 FlowScroll 管理地图流，旧 Operation 另有 timelineSequence。 原型对照 prototypes/afterclass/conversation-ui.ts、conversation-ui.css。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

保留日常气泡和交互习惯。开场、台词、行动、发现和结果按旅程顺序进入独立流。主按钮只执行本轮、继续或返回。

## 4. 施工方案

沿 FlowScroll 增量追加，历史固定提交措辞。轮内一次提交，非终局自动准备下一手，场景结束才等待继续。

## 5. 依赖与施工边界

默认接 1006。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

连续三轮保留流根和旧行。上翻不跳，历史不重复、不污染日常聊天。一次 Click 不越过两轮。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 沿 FlowScroll 增量追加，历史固定提交措辞。轮内一次提交，非终局自动准备下一手，场景结束才等待继续。
- [x] 连续三轮保留流根和旧行。上翻不跳，历史不重复、不污染日常聊天。一次 Click 不越过两轮。

## 8. 施工记录

正式运行时与实际页面已接线；实现、已跑与未跑的验证见本组 verification.md。真实宽屏浏览器证据不能用自动化结果替代。
