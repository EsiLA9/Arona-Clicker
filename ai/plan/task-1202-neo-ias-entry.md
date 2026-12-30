# Task 1202 · 统一只读、历史、失败稿与返回路径

状态：待验收

## 1. 任务目标与范围

可写副本、历史、运行只读在有数据时共享同一新页面结构。不可用字段说明原因，不为补齐外观跨版本取值。无目标与恢复流程保留正式宿主行为。

## 2. 当前实现与调查入口

world-browser-provider.ts、world-authoring-source.ts、world-browser-bindings.ts、author-view-save.ts 与 543fd7da 的失败稿保护。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

分别从树、恢复实例、关系跳转打开三类实体。切页时保护未提交编辑，旧回执只更新原稿。验证返回时恢复实例、页签与有效选择，旧 inspector.page 不再控制新版。

## 4. 依赖与施工边界

前置任务为1199、1201。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

模拟无效输入、迟到响应、保存失败重试、历史断链与快速布局切换。不得丢稿、错误写入、回退到旧 NEO 表单或把历史显示成当前稿。仅验当前文档与历史只读。

## 6. 工作项

- [x] 统一只读、历史、失败稿与返回路径，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

当前作者、历史和运行来源分离，Edge 验证 IAS 历史态不写，并在隔离副本保存后导出；失败重试及快速布局切换仍需联合验证。

第二检查点（2026-12-30）：真实 IndexedDB 故障→切 Area→原 Init→重试，原件与游戏状态保持；无效 maxLevel→合法修正确认 persistedRevision=3、db head=2（合并计数）且实际磁盘值10、fieldInputs=[]。键盘/中文/窄栏/快速布局通过。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
