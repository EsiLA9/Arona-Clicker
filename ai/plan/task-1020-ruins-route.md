# Task 1020 · 用小型正式定义交付废墟短线

状态：待验收

## 1. 任务目标与范围

用一条精简 MapRun 管线跑完正式短线，去掉通用条件工具与并行玩法。 本项交付「用小型正式定义交付废墟短线」，属于 [[ai/initiatives/afterclass-encounter/README|1018–1022]]。

## 2. 当前实现

src/data-services/contracts/gameplay-map.ts 现有 Node.activities，operation.ts 的 Location.scenes 仅供对照。 原型对照 prototypes/afterclass/trip-route.ts、trip-opening.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

地点顺序排列，每处内部是有序 Scene。废墟入口必开门和可选箱，之后无人机、休整、交谈、结束。只用 targets、rest、end。

## 4. 施工方案

沿正式包加载、链接与验证落地，替换旧地图和事件专用声明入口。无图编辑、路线成本、任务树和自由谓词。内容只填 ID、枚举、数值和列表。

## 5. 依赖与施工边界

默认接 1019。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

真实 Spot 可走不开箱、开箱、同轮开门后开箱、门超时和撤退。重载正式包可玩，新增一场无需改 UI 或执行器。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 沿正式包加载、链接与验证落地，替换旧地图和事件专用声明入口。无图编辑、路线成本、任务树和自由谓词。内容只填 ID、枚举、数值和列表。
- [ ] 真实 Spot 可走不开箱、开箱、同轮开门后开箱、门超时和撤退。重载正式包可玩，新增一场无需改 UI 或执行器。

## 8. 施工记录

正式地图按地点/场景声明有序短线，铁门和可选箱独立，完成可继续七场。 实现和针对性自测见 [[ai/initiatives/afterclass-encounter/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
