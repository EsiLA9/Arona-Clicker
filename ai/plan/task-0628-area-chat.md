# Task 0628 · 让附近闲聊使用正式被动抽取

状态：待处理

## 1. 任务目标与范围

玩家在当前位置发起一次合法闲聊，仍沿用现有普通剧情体验。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

getAreaStoryDeliveries 提供可续与主动投送，triggerPassiveStory 按 Init 和 owner 走池、权重与冷却。不能点名播放所有候选。

- [src/arona-clicker/services/story/story-service.ts](../../src/arona-clicker/services/story/story-service.ts)
- [src/arona-clicker/runtime/runtime-commands.ts](../../src/arona-clicker/runtime/runtime-commands.ts)
- [src/ui/controller/controller-actions-story.ts](../../src/ui/controller/controller-actions-story.ts)
- [src/ui/columns/area-navigation.ts](../../src/ui/columns/area-navigation.ts)

## 3. 目标设计

分开续读、确定邀约、随机尝试三种命令。点击才按最新地点、轮次、owner、池和条件确认资格。无人物允许普通入口，不依赖 Manager。

无候选时使用不暴露隐藏规则的空态。剧情归属遵从既有 owner、池与冷却，不因卡片重新挂载而重新建立一场对话。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

若缺地点过滤，在候选资格层统一实现并让只读提示共用。失败不推进游标，正式开始才提交。聊天结束按实际地点恢复，不能强送回旧 Area。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0627-area-hero|0627 在 AreaHero 汇集地点与可公开入口]]。直接供 [[ai/plan/task-0629-player-wave|0629 按实际玩家变化刷新界面]]、[[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]]、[[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

悬停十次游标不变，拒绝和过期点击不消耗随机资格；双击仅一次开始。冷却、换线、硬重开、剧情内移动和重放均核对奖励与位置。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/passive-story-rng.test.ts tests/engineering-modularization/r1-regressions-entry-pool.test.ts tests/engineering-modularization/story-completion.test.ts
```

## 7. 工作项

- [ ] 统一只读候选资格。
- [ ] 接通正式抽取与返回。
- [ ] 记录「让附近闲聊使用正式被动抽取」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
