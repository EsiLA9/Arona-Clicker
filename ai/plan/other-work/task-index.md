# 其他 Task 与资料

历史 Task 与阶段 Prompt 已归档至 `ai/archive/history.zip`。按 [[ai/archive/README]] 列目录或读取所需条目；归档中未完成 Task 保留归档时的原状态，不代表验收通过。

## Task

作者侧施工与产品验收统一使用 `/game` 内的高级编辑器。旧 `/editor` 已弃用。后续即使编辑会话可以脱离运行中的游戏，作者入口仍在 `/game` 内。

作者文件所有权和旧写路径退出的交付记录见 [[ai/plan/task-0485-authoring-pack-owns-files|Task 0485]]。0464 的返回游戏修订展示和失败处理已交付。0479 的旧写入口阻断已通过回归，0480 已收口公共解析与存储读取。0473 已交付共享条件、效果和资源量控件。[[ai/plan/other-work/task-0456-authoring-form-save-apply-restart|0456 交付索引]] 和 [[ai/plan/other-work/m04-b-authoring-delivery-ledger|消费者台账]] 用于追溯已有交付。

| Task | 下一步 |
| --- | --- |
| [[ai/plan/other-work/task-0484-ias-inspect-and-edit-in-place]] | R02-C · 核对默认实体文件的 IAS 详情、原位保存与单对象恢复 |
| [[ai/plan/other-work/task-0482-author-game-browser-acceptance]] | M3 · 自动化证据已整理，真实浏览器验收暂缓 |
| [[ai/plan/other-work/task-0456-authoring-form-save-apply-restart]] | M04-B · 交付索引。0457–0482 独立施工，只支持当前数据格式 |

Workbench 公共生命周期、World 文档、Story／Directory 文档与公共 Explorer 的既有交付见下方归档记录。当前游戏内数据包管理与验收从[对应 Initiative](../../initiatives/game-package-pipeline/README.md)进入。

立项、后续设计与原型讨论从 [[ai/initiatives/README|Initiative 入口]] 进入。

## 已归档 Task

2026-12-12 已归档 0499 本地收藏、0502 工作台空白实例、0503 实体路由、0517 工作台交互反射和 0518 作者工作台首链收尾。用 `npm run archive:docs -- list ai/plan/task-0499` 等编号前缀查询包内路径，再按 [[ai/archive/README]] 回读正文。Navi 最终布局、作者包贯穿验收和逐域编辑继续由现行 Task 跟踪。

2026-12-03 截至 0481 的施工已归档。Directory 与迁移后的领域表单写入工作文件，旧入口的保留范围见消费者台账。0482 保留为真实浏览器验收。

2026-12-02 Task 0468 已归档。Story Click 的次数、Choice、入口卡和地点续播均由工作文件持有，工程模块化回归 40 项通过。真实浏览器验收由 0482 承接。

Task 0483 的首轮 GALHCG 工程图交付及图修订 32 的续作记录均已归档。续作全文用 `npm run archive:docs -- read ai/archive/inbox/galhcg-map-delivery/task-0483-galhcg-initial-map.md` 查看。现行地图入口见 [[ai/guide/galhcg-project-map]]。

2026-12-02 Tasks 0450–0455 已归档。已交付 Workbench 宿主与文档生命周期、Explorer 和公共栏位、显式应用与测试往返、工作文件自动保存与恢复。Tasks 0457–0466 也已逐项从归档包回读确认。M04-B 的剩余交付和真实浏览器验收继续由活动 Task 跟踪。

2026-12-01 Task 0466 已完成并归档。Story Operation 节点与行为 / 状态动作列表已接入 Story 工作文件；自动化回归 30/30、TypeScript、架构和文档检查通过。真实浏览器验收留给 0482。

2026-11-29 工程模块化首批 0446–0449 按 `4390430` 复审结项。0446 补齐复用工具的活动历史恢复。0447 核过 Map 工作区、纵向流程、运行集成、关系和 AG1 Restore。0448 与 0449 补齐包库快照、元信息并发回执、共享草案冲突及应用落盘状态。新增定向回归与依赖检查保留在仓库，原 Task 从本地 `ai/archive/history.zip` 按编号查询。

2026-11-29 集中归档工作区现有 13 份 Task 文档，包括 0429、0432–0434 和 0438–0445。0433 有两份不同文件，一并按原路径保留。所有正文、状态及施工记录均原样保存，后续由负责人手动恢复和重置。用 `npm run archive:docs -- list ai/plan/task-` 找到完整包内路径，再按 [[ai/archive/README]] 读取。

Tasks 0435–0437 已验收并归档。首批交付多文件来源读取、拆合和快速层级化，当时在独立编辑器与 CLI 验收，共 9 文件、40 项通过。可复用底层能力见 [包 I/O 与定义来源层](../../../docs/docs-830/02-data-and-state/package-io-and-source-layers.md)。归档原文按 Task 文件名读取。

Task 0431 已统一目录位置、路径与实体操作，覆盖三个生产 Explorer 和 Story 管理中的目录树。实施与验收见归档条目 `ai/plan/task-0431-editor-explorer-placement-actions.md`。

Task 0430 已完成 Datapacks、Storys、IAS 的公共 Explorer 迁移与实例聚焦接线。实施与验收记录见归档条目 `ai/plan/task-0430-advanced-editor-explorer-unification.md`。

本次集中归档包括 Task 0369、0371、0373、0374、0383–0386、0421–0427、已先行归档的 0428，以及 `upper-chat-tasks/` 中的总体合同和施工原文。Workbench 收敛按既定顺序完成；Task 0383–0385、0369、0371、0373、0374 归档时仍含待验收/待复测事项，保持原状态冻结，之后如需恢复，应先从归档读取并复核当前源码。

## 仍保留的调查和设计资料

- 跨 Init 状态 Affector 调查与批量 Init 范围设计已随对应 Task 历史归档至 `ai/archive/history.zip`。
- [[ai/plan/other-work/report-engine-performance-2026-11-12|引擎性能报告]]。
- `report-advanced-editor-framework-roadmap-baseline.md` 已随 Workbench 历史归档。
