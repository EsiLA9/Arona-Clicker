# Task 1014 · 独立拖拽、导向与落点反馈

状态：待验收

## 1. 任务目标与范围

玩家可以看、改指和换牌，一次 Click 执行本轮。 本项交付「独立拖拽、导向与落点反馈」，属于 [[ai/initiatives/afterclass-command/README|1013–1017]]。

## 2. 当前实现

src/ui/pages/gameplay-b.ts 持有 MapRelationInteraction 与 surface 生命周期。 原型对照 prototypes/afterclass/aiming.ts、aiming.test.ts、attributes.css。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

共用指针控制器，源牌约八成不透明，小牌跟手。按现场最新原型复现密集移动箭头与弱化底线，悬停指向当前对象，拖动吸附后导向真实落点。

## 4. 施工方案

沿 MapRelationInteraction 或现有宿主接管捕获、屏幕几何和清理。移动只更新视觉，释放时重新验证来源与目标，成功轻闪实际目标，不提前显示伤害。

## 5. 依赖与施工边界

默认接 1013。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

拖过滚动区、跨栏、同目标、自己、非法落点、失焦与离页无残留。一次释放至多一次改指，悬浮牌不遮挡命中。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [ ] 沿 MapRelationInteraction 或现有宿主接管捕获、屏幕几何和清理。移动只更新视觉，释放时重新验证来源与目标，成功轻闪实际目标，不提前显示伤害。
- [ ] 拖过滚动区、跨栏、同目标、自己、非法落点、失焦与离页无残留。一次释放至多一次改指，悬浮牌不遮挡命中。

## 8. 施工记录

原牌、跟手和吸附只改变展示，合法释放才确认目标。 实现和针对性自测见 [[ai/initiatives/afterclass-command/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
