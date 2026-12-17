# Task 0626 · 在现有作者入口校准 AreaMap 素材

状态：待处理

## 1. 任务目标与范围

作者导入图片后能放置点位并检查玩家最终看到的位置。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

World 与普通工作文件已有编辑、校验和历史；仅手填 position 难以验证图片留白。

- [src/ui/runtime-editor/world-browser.ts](../../src/ui/runtime-editor/world-browser.ts)
- [src/ui/workspace/area-map-camera.ts](../../src/ui/workspace/area-map-camera.ts)
- [src/data-services/contracts/area-map.ts](../../src/data-services/contracts/area-map.ts)
- [src/data-services/datapack/working-definitions.ts](../../src/data-services/datapack/working-definitions.ts)

## 3. 目标设计

在现有地图编辑入口提供选图、落点、精确数值、绑定地点或子图、缩放预览。预览复用玩家坐标换算，禁止触发移动、揭示或领取。

玩家路径上的尺寸、自适应和相机原点直接复用。作者可见的隐藏热点不能改变玩家的访问条件。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

先证明一图三点，批量拖动结束一次提交；取消还原，冲突保留输入，缺引用定位原字段。避免第二套保存和撤销。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0624-area-art|0624 定义外部底图与逻辑坐标的最小合同]]、[[ai/plan/task-0625-area-use|0625 打通底图热点、子地图和返回]]。直接供 [[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

作者制作校园图、发行、重导并从玩家界面点击。比较多视口命中一致性，撤销移动不改其他点，更换图片可重新校准。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/r1-regressions-world-forms.test.ts tests/engineering-modularization/author-roundtrip.test.ts
```

## 7. 工作项

- [ ] 实现热点标定与预览。
- [ ] 接入普通文件提交和回滚。
- [ ] 记录「在现有作者入口校准 AreaMap 素材」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
