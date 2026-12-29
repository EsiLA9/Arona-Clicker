# Task 1098 · 接入动作、引用、条件与节点外观编辑

状态：待验收

[[ai/initiatives/neo-map-inspector/README|NEO 地图右栏规整与节点 CRUD 规划]]

## 1. 目标与前置

1097 后按已有字段逐批开放动作、目标、条件与外观。

## 2. 当前实现

area-map-validation.ts 校验动作和引用；neo-navi.ts、neo-reference.ts 及作者条件组件提供既有交互。

## 3. 目标设计

area 支持 inspect、attemptAreaTravel、openMap，atlas 支持 inspect、selectInit、selectEnhancement。按动作提供区域、普通地图、世界线或全局强化候选。复用条件编辑、图片 Navi、契约枚举与标准数值字段。

## 4. 施工与迁移

动作切换以合法完整分支提交，取消保留原值。处理 travelMode、图片与符号、高程、阴影和环。入口星座与回望分别处理 enabled、offset、scale、motion、depth 等已声明字段，保留 false、0、缺省差别。目标图和局部落点联合校验。

## 5. 边界

不改地图类型，不随选中执行游戏动作。无既有交互先例的复杂项留在只读并记录。禁止裸 JSON 编辑和手写目标选择器。

## 6. 验收标准

正反例覆盖非法类型、非全局强化、失效图片、跨版本引用、取消选取和切换动作。配置往返无丢失，修改外观不改变落点与授权。

## 7. 工作项

- [x] 接入动作与 Navi
- [x] 接入条件及装饰
- [ ] 验证所有字段切换和往返组合（等待人工补验）

## 8. 施工记录

标准 Navi、条件和外观工具接入，目标图与局部落点选取需一起确认。未逐一做全部字段组合真实浏览器操作。 证据及遗留验证项见 [[ai/initiatives/neo-map-inspector/acceptance|本轮验收记录]]。
