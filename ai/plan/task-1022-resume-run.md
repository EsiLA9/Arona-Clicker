# Task 1022 · 新局恢复与旧进度隔离

状态：待验收

## 1. 任务目标与范围

用一条精简 MapRun 管线跑完正式短线，去掉通用条件工具与并行玩法。 本项交付「新局恢复与旧进度隔离」，属于 [[ai/initiatives/afterclass-encounter/README|1018–1022]]。

## 2. 当前实现

src/arona-clicker/runtime/runtime-save-codec.ts 的 buildSaveData 分别写 mapRun、operationRun，类型在 contracts/runtime/save-data.ts。 原型对照 prototypes/afterclass/trip-semantics.test.ts、trip-route.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

正式存档只写新版 MapRun。恢复地点、场景、手牌、资源、随机游标与发现记录。停止写 operationRun 和旧地图结构。

## 4. 施工方案

在加载边界识别版本，旧局能无损映射才转换，否则明确提示该局无法续玩，保留原档并允许确认后仅结束旧旅程。拒绝时不得覆盖原数据。撤销旧恢复执行依赖。

## 5. 依赖与施工边界

默认接 1021。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

新局重开不重抽。无局、旧地图、旧事件、损坏引用各测一次。其他世界线资产、养成和剧情不变。无旧引擎常驻或静默清档。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [ ] 在加载边界识别版本，旧局能无损映射才转换，否则明确提示该局无法续玩，保留原档并允许确认后仅结束旧旅程。拒绝时不得覆盖原数据。撤销旧恢复执行依赖。
- [ ] 新局重开不重抽。无局、旧地图、旧事件、损坏引用各测一次。其他世界线资产、养成和剧情不变。无旧引擎常驻或静默清档。

## 8. 施工记录

确认旧会话前保存原件；新局恢复原手、游标与物品，不再执行旧引擎。 实现和针对性自测见 [[ai/initiatives/afterclass-encounter/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
