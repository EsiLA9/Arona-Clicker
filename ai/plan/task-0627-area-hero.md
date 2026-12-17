# Task 0627 · 在 AreaHero 汇集地点与可公开入口

状态：待处理

## 1. 任务目标与范围

进入地点可以看清此地可做什么，空地点也有可用导航。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

renderAreaNavigationContent 取当前区域投送并限制快捷显示，区域工作区与普通聊天已存在。

- [src/ui/columns/area-navigation.ts](../../src/ui/columns/area-navigation.ts)
- [src/ui/components/world/area-workspace.ts](../../src/ui/components/world/area-workspace.ts)
- [src/arona-clicker/services/story/story-service.ts](../../src/arona-clicker/services/story/story-service.ts)
- [src/ui/controller/controller.ts](../../src/ui/controller/controller.ts)

## 3. 目标设计

使用当前轮、地点和授权观察结果投影场景、已揭示人物、无人物便笺、续读、邀约、附近闲聊及当地功能。优先续读，快捷位之外可展开。

确定邀约和随机闲聊在文案与按钮上要能区分。人物只按场景授权的事实出现。离开地点立即使旧入口失效，返回后重新读取。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

沿用现有横幅与交互区域，避免复制完整聊天页。状态变化按地点更新，失效入口不抢焦点。隐藏内容不进入计数、提示或 DOM。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0611-run-retire|0611 分开停放、返回与彻底重启]]。直接供 [[ai/plan/task-0628-area-chat|0628 让附近闲聊使用正式被动抽取]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

空地点、超过五项、未持有访客、无人物、已完成和等待投送各验一次。刷新悬停不发奖、不抽签、不写已读。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/review-area-arrival.test.ts tests/engineering-modularization/story-arrival-follow-up.test.ts
```

## 7. 工作项

- [ ] 整合地点投影。
- [ ] 接入可用操作和空态。
- [ ] 记录「在 AreaHero 汇集地点与可公开入口」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
