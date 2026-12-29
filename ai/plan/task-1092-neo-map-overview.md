# Task 1092 · 清退地图统计与私有样式，统一概述身份和枚举

状态：待验收

[[ai/initiatives/neo-map-inspector/README|NEO 地图右栏规整与节点 CRUD 规划]]

## 1. 目标与前置

首期只读。撤销旧 1072 对统计的要求，保留概述和节点关系两个既有页。

## 2. 当前实现

workspace/neo-area-map-inspector.ts 的 mapInspectorPages 拼装 map-counts、actions、reveal 和网格说明，全部按 reference 呈现。css/area-map.css 包含专用统计与选中侧条。

## 3. 目标设计

对照 story-editor/view.ts 的 neo-document 身份组，沿用 neoLine、neoValue、neoSelectControl、标准条件和语义引用。名称、文档 ID、描述、类型分别呈现，atlasRoot 单列。背景图片可定位，网格和间距分字段。收录、开放、揭示按适用性展示。

## 4. 施工与迁移

删除计数计算、统计 DOM、选中行 inset 和左移。保留布局与滚动容器。对照 contracts/area-map.ts 和 area-map-validation.ts 区分缺省与未知值；复用已有选项或提取单一共享来源。普通可编辑字段暂时 locked，身份按对应权限，固定值 fixed，引用才用 reference。

## 5. 边界

不增或改契约。与 1093 分开清退 CSS，避免删掉仍在使用的共享规则。

## 6. 验收标准

对照 Story、夏莱和世界根图验证同款字段。无统计、无单侧条、不重复 ID。缺省 type 按 area 解释，非法值显示原值和诊断。查看不回填默认值。

## 7. 工作项

- [x] 建立控件来源表
- [x] 替换概述与枚举
- [x] 更新概述断言

## 8. 施工记录

已移除统计、私有展示与 CSS，复用标准字段和共享契约枚举。 证据及遗留验证项见 [[ai/initiatives/neo-map-inspector/acceptance|本轮验收记录]]。
