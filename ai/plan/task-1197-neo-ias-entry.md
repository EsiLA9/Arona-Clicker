# Task 1197 · 重建右栏身份、引用和相关服务

状态：待验收

## 1. 任务目标与范围

常驻基本身份，随后排列与当前对象有关的关系和服务。采用 Entry 的 neoValue、关系行、引用卡和跳转动作。来源、版本和实际包归属由当前文档给出。

## 2. 当前实现与调查入口

createNeoEntryColumns 的 details、renderNeoRelations、renderNeoFlagCatalog 与 workspace/neo-author-relations.ts、author-semantic-reference.ts。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

Init 反查所属区域，Area 反查所属地点及挂载，Spot 反查挂载强化和明确引用。对同一来源路径去重。仅在真实存在对应语义时接入标记或条件关联。提供合法跳转、缺失诊断和原处返回。

## 4. 依赖与施工边界

前置任务为1195。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

切主栏页不切走右栏或抢焦点。只凭右栏能确认身份和出处并沿引用往返。历史不串当前，外包不越权，无硬编码玩家状态、无第二套字段编辑、无虚构关系。

## 6. 工作项

- [x] 重建右栏身份、引用和相关服务，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

右栏常驻真实身份与 renderNeoAuthorRelations，切主栏无须另一个右栏页签；引用跳转有实时 owner/revision 验证。双向跳转与失败保护的全部实机排列未逐项覆盖。

第二检查点（2026-12-30）：真实 Edge 保存失败后通过 Init→Area→原 Init 的真实关系跳转恢复原实例，原失败稿和身份保留；历史与作者范围校验、右栏常驻已有证据。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
