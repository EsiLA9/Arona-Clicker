# Task 1147 · 定义地图主题引用与节点外圈选项

状态：待验收

[[ai/initiatives/map-appearance/README|地图局部主题与无圈节点]]

## 当前实现与定位

src/data-services/contracts/area-map.ts 已有可选 appearance.ring；缺省仅关闭装饰。AreaMapDef 缺单图主题。

## 目标设计

为 area 与 atlas 的共同定义新增可选 themeId，引用已有注册 Theme。节点外观新增一个可选开关，建议 appearance.hideRings，true 时抑制系统环和装饰环。优先级高于已有 ring，保留被遮蔽参数，关闭后恢复。省略或 false 保留旧行为。不给每种状态增加独立字段。

## 实施边界

同步正式类型、校验、Registry、引用反查及改 ID、导入导出和 Schema。按项目 schema-sync 指南生成并检查，禁止手改生成物。引用目标无效走已有 Theme 校验并定位地图字段，旧包不回填默认值。

## 验收标准

新旧地图、同图两种节点、已有 ring 与隐藏同时存在均可往返。检测错误主题、错误布尔值，主题反查可定位，复制地图不复制 Theme 实体。

## 施工记录

新增 themeId / appearance.hideRings，结构校验、注册 Theme 引用确认与反查、Schema 生成已接入；旧包无默认回填。TypeScript 无错误。
