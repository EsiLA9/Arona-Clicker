# 编辑管理与文件操作收束

承接 [[ai/initiatives/author-source-correctness/delivery|1348 交付]] 与 [[ai/initiatives/editor-layer-audit/layer-audit|分层审查]]，起点 cb78ddd9。让作者在不同页面能判断修改是否被接受、是否已保存、失败属于谁以及如何恢复。让开发者新增普通成员时尽量只接触数据合同和字段描述。

## 行为裁定

- 输入尚未合法时由原文档保留。受理前检查当前来源、目标、历史和修订。受理后由原操作结算，页面离开只解除观察。
- 同一文件可以共享保存事实。未提交输入、选择和焦点属于各自实例。旧错误不得覆盖新状态，关闭错误提示不代表放弃修改。
- 工作修订、已保存版本和正式采用互相区分。保存与试播不自动采用。历史无同版依据不得借用当前索引。
- 优先复用现行文件服务、回执和 UI。只在反例成立时整改。领域命令可保留不同受理时机，不新增队列、通用表单或视觉语言。

## 顺序与交付

1349 先行。反馈线 1350 → 1351 → 1352。成员线 1353 与 1354 可并行，汇合至 1355。两线完成后 1356 → 1357。共用调查表与验证样本，重叠文件分步提交，不混入 Afterclass。

- [[ai/plan/task-1349-author-command-consistency|1349 调查编辑命令与实际受理路径]]
- [[ai/plan/task-1350-author-command-consistency|1350 验证跨实例异步保存反馈]]
- [[ai/plan/task-1351-author-command-consistency|1351 收束保存回执与错误归属]]
- [[ai/plan/task-1352-author-command-consistency|1352 按差异接入 Story、World、Entity 与 Markdown]]
- [[ai/plan/task-1353-author-command-consistency|1353 核对普通成员修改语义]]
- [[ai/plan/task-1354-author-command-consistency|1354 调查特殊实体与文件定位]]
- [[ai/plan/task-1355-author-command-consistency|1355 收束重复的字段提交与冲突处理]]
- [[ai/plan/task-1356-author-command-consistency|1356 沉淀编辑命令与文件服务开发约定]]
- [[ai/plan/task-1357-author-command-consistency|1357 新增成员实验与综合复验]]

使用隔离资料，优先定向测试与静态检查。提交调用链对照、行为反例及处理、常驻开发约定和隔离实验结果。1357 后停止。[[ai/initiatives/neo-component-composition/README|组件组合]] 和 [[ai/initiatives/editor-structure-health/README|工程治理]] 保持暂缓，不自动开工、签收或归档。

交付：[[ai/initiatives/author-command-consistency/delivery|九项验收报告与隔离实验]]；全部待负责人验收，不自动签收。
