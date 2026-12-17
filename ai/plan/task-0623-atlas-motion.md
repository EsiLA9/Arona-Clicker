# Task 0623 · 为世界选择和进入制作可中断转场

状态：待处理

## 1. 任务目标与范围

增强原星图的镜头方向感，保留快速操作。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

选择页相机与真实 Init 受理分属不同入口，视觉完成不能替代运行结果。

- [src/ui/navigation/selector-page.ts](../../src/ui/navigation/selector-page.ts)
- [src/ui/components/navigation/selector-graph.ts](../../src/ui/components/navigation/selector-graph.ts)
- [src/ui/controller/controller.ts](../../src/ui/controller/controller.ts)

## 3. 目标设计

在原投影上实现焦点平移、轻度缩放与关系强调，进入效果按正式成功收束。提供普通与减弱动效，允许立即打断。

同一组数据可切换动效强度。旧镜头结束后不得复位新镜头，进入命令应独立于播放速度和是否有动画。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

先交可比较的短录像和实机切换原型。新目标取代旧视觉请求，离页清理帧与监听。业务拒绝恢复选择，动画结束不再次发起命令。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0622-atlas-relations|0622 让星图关系与装饰使用统一绘制规则]]。直接供 [[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

连续点击三点、缩放中改选、加载失败、切页、关闭动效逐项验证。命令次数和最后位置与无动画路径一致，负责人确认视觉后定稿。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/ui/theme/selector-theme.test.ts tests/engineering-modularization/formal-init-transaction.test.ts
```

## 7. 工作项

- [ ] 制作原型与镜头控制。
- [ ] 验证打断、释放及实际进入。
- [ ] 记录「为世界选择和进入制作可中断转场」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
