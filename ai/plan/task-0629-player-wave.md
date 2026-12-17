# Task 0629 · 按实际玩家变化刷新界面

状态：待处理

## 1. 任务目标与范围

普通生产不重建无关页面，达到解锁阈值时又能马上看见新内容。

归属 [玩家刷新、异构样包与玩法验收](../initiatives/gameplay-proof/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

现有刷新调度能合并部分事件，refreshLight 仍涉及地图、聊天等多个消费者。离线结算将集中产生变化。

- [src/ui/controller/controller-events.ts](../../src/ui/controller/controller-events.ts)
- [src/ui/controller/controller.ts](../../src/ui/controller/controller.ts)
- [src/ui/columns/area-navigation.ts](../../src/ui/columns/area-navigation.ts)
- [src/ui/components/tooltip/tooltip-detail-resource.ts](../../src/ui/components/tooltip/tooltip-detail-resource.ts)

## 3. 目标设计

对余额、产率、揭示资格、收藏和地点分别声明读取依赖。视图按最新提交投影，独立交易回执保持独立，离线一笔不生成 N 次 UI 通知。

记录消费主体、操作号、读取次数、节点写入及耗时。新优化若吞掉一次正式结果，先撤回该部分再判断性能收益。

## 4. 施工方案

量化当前读取和 DOM 写入次数，再按实际失效局部更新。离页撤销订阅和排队工作，不另造调度器。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0614-offline-settle|0614 原子提交离线进账与结算截止]]、[[ai/plan/task-0617-growth-view|0617 从玩家界面解释产能与下一个目标]]、[[ai/plan/task-0620-collection-view|0620 在现有收藏和角色详情中读全局统计]]、[[ai/plan/task-0628-area-chat|0628 让附近闲聊使用正式被动抽取]]。直接供 [[ai/plan/task-0632-loop-review|0632 汇总玩法、恢复与作者效率证据]] 使用。

沿用 0598 的测量方法和 0600 的正式采用边界。新验收负责玩法与范围语义，旧任务的性能和平台缺口独立跟踪。原探针、纸上数值或自动化截图不能代替玩家行为证据。

## 6. 验收标准

暂停空闲、同帧三通知、三次真实购买、跨阈值和 A 交易后切 B。连续进出 20 轮核对订阅、节点与堆趋势，和 0598 目录成本分开报告。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/records-update-wave.test.ts tests/engineering-modularization/runtime-ui-ports.test.ts
```

## 7. 工作项

- [ ] 测量失效范围。
- [ ] 合并高频更新并保留回执。
- [ ] 记录「按实际玩家变化刷新界面」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
