# Task 0507 · IAS

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 复用 0484 并接两类地图。复用 0503 的分区描述和 0504 的文档生命周期。

IAS / 世界线 → 区域 → 地点；区域导航图、玩法地图。负责 `inits`、`areas`、`spots`、`areaMaps`、`maps`。

## 建设路径

world-browser-provider.ts 当前只接受 init、area、spot。保留 worldEntityKey 和 0484 原位查改；两个地图组走独立表目标。树按 initId 和 areaId 建主路径，defaultAreas、defaultSpots、相邻关系作标记或捷径，缺父项放待归属。

从 Area.navigationMapId 打开 areaMaps，在中栏列 nodes、edges，右栏编辑所选节点或边及端点。maps 单列玩法地图，按自身结构编辑节点、边和遭遇。内嵌项只在所属地图写回，右栏给关联区域或引用缺口。不在此轮增加拖拽画布。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

从 schale_main 核对实际导航引用，另开 schale_office 区域图，切节点后切回 IAS，原位输入保留。用构造的同键两类地图证明互不覆盖，断边定位到行，环形邻接不递归；重跑 runtime-editor-world-browser。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
