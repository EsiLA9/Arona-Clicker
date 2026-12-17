# Task 0625 · 打通底图热点、子地图和返回

状态：待处理

## 1. 任务目标与范围

让地图可用于导览和移动，图片变化不改变世界事实。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

相机、会话、DOM 与正式地图动作已经分层，Area 和导航节点没有一对一约束。

- [src/ui/workspace/area-map-controller.ts](../../src/ui/workspace/area-map-controller.ts)
- [src/ui/workspace/area-map-dom.ts](../../src/ui/workspace/area-map-dom.ts)
- [src/ui/workspace/area-map-session.ts](../../src/ui/workspace/area-map-session.ts)
- [src/arona-clicker/services/world/area-map-commands.ts](../../src/arona-clicker/services/world/area-map-commands.ts)
- [src/arona-clicker/services/world/area-map-query.ts](../../src/arona-clicker/services/world/area-map-query.ts)

## 3. 目标设计

底图与热点共享变换，支持浏览、地标、进入子图、返回上级和真实移动。保留上级视口与焦点；实际开放与通行由服务再次验证。

视觉相邻不能推断交通相邻。回退指向上级地图和视口，不撤销实际移动。旧加载回调只能释放自己的资源。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

处理慢图、切图、同位置多入口和循环子图。关闭后释放资源，拒绝时保留原图并说明可公开原因。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0624-area-art|0624 定义外部底图与逻辑坐标的最小合同]]。直接供 [[ai/plan/task-0626-area-author|0626 在现有作者入口校准 AreaMap 素材]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

用 5 点孤岛与 30 点校园实测缩放、留白、单双向、不可达、缺图、旧图迟到。更换素材不改变可达性，真实移动只提交一次。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/area-travel-commit.test.ts tests/data/area-map/area-map-pack.test.ts
```

## 7. 工作项

- [ ] 接通热点和命令。
- [ ] 实现返回、焦点与迟到处理。
- [ ] 记录「打通底图热点、子地图和返回」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
