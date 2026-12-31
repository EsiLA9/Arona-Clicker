# 作者来源与版本正确性

承接 [[ai/initiatives/editor-layer-audit/layer-audit|598496fd 分层审查]]。作者应能信任正在查看的版本、操作所作用的文件以及保存结果的归属。只处理已有证据指向的三类问题，复用现有文件事务与工作台。

## 本期任务与依赖

- [[ai/plan/task-1341-author-source-correctness|1341 复现异步恢复与正式采用切换竞态]]
- [[ai/plan/task-1342-author-source-correctness|1342 在恢复草稿最终受理前复核授权]]
- [[ai/plan/task-1343-author-source-correctness|1343 核查组织、冲突处理与基线恢复的异步写入]]
- [[ai/plan/task-1344-author-source-correctness|1344 明确当前与历史文档的读取上下文]]
- [[ai/plan/task-1345-author-source-correctness|1345 修正普通及专业实体页的历史引用]]
- [[ai/plan/task-1346-author-source-correctness|1346 核验历史图片、Navi、目录与跨声明跳转]]
- [[ai/plan/task-1347-author-source-correctness|1347 稳定只读依赖的项目缓存身份]]
- [[ai/plan/task-1348-author-source-correctness|1348 综合复验来源隔离、历史准确性与缓存收益]]

- 授权线按 1341 → 1342 → 1343 推进。切换前已受理的操作仍由原票据结算，未受理的旧请求不能新增修改。
- 历史线从 1344 分到 1345 和 1346。当前只读包与历史版本分别判断，缺证时保留原文。
- 缓存线 1347 独立进行。测量克隆和编译次数，同一修订共享可信结果。
- 三线在 1348 汇合。使用隔离样本，保留真实资料和 Afterclass 并行改动。不创建新权限系统、保存队列或全局缓存。

## 施工交付

[[ai/initiatives/author-source-correctness/delivery|三条路径的综合验证与剩余风险]]：1341–1348 已提交，待负责人验收。

## 后续路线候选

1. [[ai/initiatives/author-command-consistency/README|编辑管理与文件操作收束]]。以本期发现的真实命令和反馈差异决定范围。
2. [[ai/initiatives/neo-component-composition/README|NEO 组件与专业工具组合]]。在管理语义稳定的部分先试点组合。
3. [[ai/initiatives/editor-structure-health/README|工程结构与长期维护]]。按变更成本决定目录、测试与开发指引调整。

后三项暂缓，无任务编号、排期或施工授权。1348 只提供取舍依据，后续可合并、缩减或取消。
