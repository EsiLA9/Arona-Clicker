# Task 1096 · 接通节点工作稿写入、冲突保护与保存回执

状态：待验收

[[ai/initiatives/neo-map-inspector/README|NEO 地图右栏规整与节点 CRUD 规划]]

## 1. 目标与前置

1095 通过并获写入阶段授权后，建立所有节点变更共用的工作稿入口。

## 2. 当前实现

workspace/entity-workbench.ts 的 areaMaps 分支直接返回 neoAreaMapColumns。entity-document.ts 的 setEntityInput、saveEntity 按文档字段保存并校验冲突和 validateEdges。

## 3. 目标设计

复用当前文档身份、工作副本、输入状态及工作台保存协调。按记录、路径、版本、修订、地图、局部 ID 在提交时重新定位唯一对象。只修改目标路径，其他未提交输入和未知字段原样保留。

## 4. 施工与迁移

沿用现有 writable 判定和保存命令，显式传入地图分支。先构造候选值、验证，再一次采用。核实集合级冲突与重放；不能证明安全时保留输入并报告冲突。复用 watchPending 及回执发布，过期回执不能清除后续修改。

## 5. 边界

禁止独立存储、独立保存按钮、直接修改 Registry 或每次输入立即落盘。核对 architecture-discipline 和工作文档所有权。

## 6. 验收标准

用受控变更测试历史与只读、包热替换、同图双实例、保存中切换、失败重试及并发改另一节点。失败无半写；无变化不脏；保存后重开保留数据。

## 7. 工作项

- [x] 接入文档权限与输入
- [x] 验证冲突及回执
- [x] 提供变更回归夹具

## 8. 施工记录

使用 EntityDraft 与原保存回执，完整工作稿权限、修订判断、校验、冲突与取消。 证据及遗留验证项见 [[ai/initiatives/neo-map-inspector/acceptance|本轮验收记录]]。
