# Task 1141 · 增加地图局部节点名单

状态：待验收

所属专题 [[ai/initiatives/map-discovery/README|地图分批探索与节点组]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

核对 area-map.ts 的 nodes、edges 和 world-reveal-validation.ts，沿用地图局部引用习惯。

入口参考 src/data-services/contracts/area-map.ts、src/arona-clicker/services/world/area-map-query.ts、src/ui/workspace/neo-area-map.ts。依赖 1129、1136、1140。先跑通小地图再接编辑器；不等待节点购买或全面导航重构。

## 实施与边界

可选 nodeGroups，每组含局部 id、可选名称及非空 nodeIds。允许节点参加多个组。跨声明引用用地图加组 ID。检查重复组、组内重复、缺失成员、错误地图；节点改 ID、删除及复制地图时同步处理本图引用。

只加局部节点组、首次进入发现名单、同图调查操作。复用显式揭示操作与已有授权。普通地图可借 openMap 承担地图目录；不设管理地图、探索类型、强制玩家棋子、自动寻路、通用首次事件脚本或新的地图层级。

## 验收

公开节点加入组仍公开，空白旧图原样读取。两图同名组隔离，重复成员和误填组名有精确诊断，导入导出顺序稳定。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

普通图与星图现在都可声明本图名单 `nodeGroups`；成员仍然是节点原本的局部 ID。组不会改变节点显示、连接或移动。节点改名会更新本图组和名单中可追踪的引用；存在不安全的外部引用时拒绝，不静默删掉。

已跑 `map-node-discovery`、`area-map-pack`、`information-target`、`current-schema`、`authoring-current-format`，共 5 文件 26 项通过。包括不同图的同名组、重复/缺失成员、真实 ZIP 导入导出顺序。NEO 的实际操作验收放在 1145–1146，本项不代替负责人人工验收。
