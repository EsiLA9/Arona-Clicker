# Task 0624 · 定义外部底图与逻辑坐标的最小合同

状态：待处理

## 1. 任务目标与范围

作者可用普通美术文件对齐热点，不必修改 TypeScript。

归属 [统一星图、AreaMap 美术与区域剧情](../initiatives/places-atlas/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

AreaMapDef 已有 nodes、edges、position、appearance 和 action。节点图标与整图参照系承担不同职责。

- [src/data-services/contracts/area-map.ts](../../src/data-services/contracts/area-map.ts)
- [src/data-services/registry/area-map-validation.ts](../../src/data-services/registry/area-map-validation.ts)
- [src/ui/workspace/area-map-camera.ts](../../src/ui/workspace/area-map-camera.ts)
- [src/ui/components/map/area-map-workspace.ts](../../src/ui/components/map/area-map-workspace.ts)

## 3. 目标设计

先比较至少两种宽高比。建议可选底图引用、逻辑范围、适配与锚点；沿用资产 ID 和读图路径，无图继续使用普通布局。地图美术不承载业务权限。

图片仅为可换的外部资源。作者坐标保存为逻辑位置，客户端窗口像素只作渲染结果；缺图仍可按正式可见性使用地点。

遵循宽屏鼠标交互和项目视觉约定。保留原型、真实界面及负责人审美判断的区别。

## 4. 施工方案

先出输入样例与映射原型，确定坐标原点、方向、留白、变换逆算后同步类型、Schema、验证和引用解析；不添加脚本。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可从当前基线独立启动。直接供 [[ai/plan/task-0625-area-use|0625 打通底图热点、子地图和返回]]、[[ai/plan/task-0626-area-author|0626 在现有作者入口校准 AreaMap 素材]] 使用。

J 后续批。星图延续轴测空间，只用一套节点和关系绘制。AreaMap 优先底图及地点使用，绘制不授予移动资格。沿用现有 PassiveStoryEntry、主动投送和普通聊天，允许无角色场景。不建设寻路战斗、日程或每图专用代码。

## 6. 验收标准

矩形、竖长、无图、缺图、重复点、非法尺寸均有结果。导入导出保持资产引用，缩放后坐标正逆映射可复算。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/data/area-map/area-map-pack.test.ts tests/engineering-modularization/content-link.test.ts
```

## 7. 工作项

- [ ] 建立素材及坐标约定。
- [ ] 同步解析与可逆变换。
- [ ] 记录「定义外部底图与逻辑坐标的最小合同」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
