# Task 0507 · IAS

状态：进行中

## 1. 目标与范围

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 复用 0484 并接两类地图。复用 0503 的分区描述和 0504 的文档生命周期。

IAS / 世界线 → 区域 → 地点；区域导航图、玩法地图。负责 `inits`、`areas`、`spots`、`areaMaps`、`maps`。

## 2. 当前实现

world-browser.ts 的 Area 已提供 navigationMapId 下拉。world-browser-provider 只定位 IAS 三类。area-map 和 gameplay-map 都以 fromNodeId、toNodeId 引用本图节点，后者还有 startNodeId。

## 3. 目标设计

world-browser-provider.ts 当前只接受 init、area、spot。保留 worldEntityKey 和 0484 原位查改；两个地图组走独立表目标。树按 initId 和 areaId 建主路径，defaultAreas、defaultSpots、相邻关系作标记或捷径，缺父项放待归属。

从 Area.navigationMapId 打开 areaMaps，在中栏列 nodes、edges，右栏编辑所选节点或边及端点。maps 单列玩法地图，按自身结构编辑节点、边和遭遇。内嵌项只在所属地图写回，右栏给关联区域或引用缺口。不在此轮增加拖拽画布。

### 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 4. 施工方案

给世界 Explorer 附加地图组，保存前逐边验证两端。实体表作为身份的一部分，回读基础包区域图并验证悬空边错误定位。

## 5. 依赖边界

保留原位 IAS 入口与 0484，不把地图节点投影成包顶层声明，不写运行地图存档。

## 6. 验收

从 schale_main 核对实际导航引用，另开 schale_office 区域图，切节点后切回 IAS，原位输入保留。用构造的同键两类地图证明互不覆盖，断边定位到行，环形邻接不递归；重跑 runtime-editor-world-browser。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。

## 7. 工作项

- [ ] 给世界 Explorer 附加地图组，保存前逐边验证两端
- [ ] 接入现有工作台并覆盖失败分支。
- [ ] 对照上述验收记录自动化与体验差异。

## 8. 施工记录

IAS 增加地图分组与地图内端点检查。真实区域图及断边回归在内共 7 项通过。待补 Area 直接跳图、IAS 孤儿组与玩法地图完整夹具。 浏览器集中到 0516，负责人待体验。
