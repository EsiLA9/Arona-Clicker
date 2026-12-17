# Task 0622 · 让星图关系与装饰使用统一绘制规则

状态：待处理

## 1. 任务目标与范围

玩家能区分真实条件、装饰连线及当前选中路径。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

星图同时呈现 Init 与全局强化，排序相邻的连线未必有真实依赖，UI 内含特定门户和子图约定。

- [src/ui/components/navigation/selector-graph.ts](../../src/ui/components/navigation/selector-graph.ts)
- [src/ui/navigation/selector-page.ts](../../src/ui/navigation/selector-page.ts)
- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)

## 3. 目标设计

建立有限节点与边的显示规则，真实关系来自正式内容和解锁查询，纯装饰不提供解锁提示或可达性。无法从复合条件推出的关系不伪造。

真实关系有可追溯的内容依据；装饰边可以没有业务目标。相同类型统一绘制，选择顺序不改变边的含义。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

清理按专属 ID 决定操作的分支，保留节点样式差异和显式来源。分别验证可见、可选、可进入与已完成状态。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0621-atlas-layout|0621 让统一星图在大规模下仍可选中]]。直接供 [[ai/plan/task-0623-atlas-motion|0623 为世界选择和进入制作可中断转场]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

调换声明顺序不改可进入关系；缺前提和隐藏目标不泄露；两主题下悬停、焦点、选中一致。新增世界不改渲染器。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/ui/theme/selector-theme.test.ts tests/engineering-modularization/formal-init-transaction.test.ts
```

## 7. 工作项

- [ ] 分清关系来源。
- [ ] 统一样式与权限读取。
- [ ] 记录「让星图关系与装饰使用统一绘制规则」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
