# Task 1003 · 盘点旧链引用与可删范围

状态：待处理

## 1. 任务目标与范围

从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。 本项交付「盘点旧链引用与可删范围」，属于 [[ai/initiatives/afterclass-stage/README|1003–1007]]。

## 2. 当前实现

src/ui/pages/gameplay-b.ts 现接 map-entry、map、operation 三个宿主，需沿 Spot 追至真实命令。 原型对照 prototypes/afterclass/trip-route.ts、play.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

定位 Spot 到 gameplay-b.ts、MapRunService、OperationRuntimeService 的实际调用。查运行包、源包、归档包、测试夹具、工作台、存档与公开命令。按继续使用、转换、退役三栏登记消费者。

## 4. 施工方案

记录正式 Next 入口和原型同屏基线。分清 AreaMap、日常商店、剧情条件等共享依赖。为新短线选一处已有 Spot，旧包缺入口时直接以 1005 为首次实机基线。

## 5. 依赖与施工边界

从现场基线开始。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

交付本组 baseline.md，逐项写路径、现存引用和退出任务。区分真实数据与仅测试可达，禁止为取证新增旧入口。

## 7. 工作项

- [ ] 核对第二节的真实消费者与影响范围。
- [ ] 记录正式 Next 入口和原型同屏基线。分清 AreaMap、日常商店、剧情条件等共享依赖。为新短线选一处已有 Spot，旧包缺入口时直接以 1005 为首次实机基线。
- [ ] 交付本组 baseline.md，逐项写路径、现存引用和退出任务。区分真实数据与仅测试可达，禁止为取证新增旧入口。

## 8. 施工记录

待施工
