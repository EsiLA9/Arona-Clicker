# ai/plan — 当前计划入口

历史 Task 与阶段 Prompt 已归档至 `ai/archive/history.zip`。按 [[ai/archive/README]] 列目录或读取所需条目；归档中未完成 Task 保留归档时的原状态，不代表验收通过。

## 当前活动 Task

作者侧施工与产品验收统一使用 `/game` 内的高级编辑器。旧 `/editor` 已弃用。后续即使编辑会话可以脱离运行中的游戏，作者入口仍在 `/game` 内。

0450–0454 和后续 M04 按 [文件内容所有权与迁移验收](../../docs/prototype-blueprints/engineering-modularization/07-file-content-ownership.md) 施工。现有 Runtime 热改、临时编辑包覆盖和运行回写仅保留旧入口兼容。统一路线从 M04 文件缓冲开始，通过 0454 显式全量应用，按包退出旧写路径。先开工 0457 并接续 0461 Step 1 的健康分片读写证明，公共解析与 0480 Step 1 同批协调。0464 和 0479 可分别推进。领取顺序和资源操作归属见 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456 交付索引]]，进度按 [[ai/plan/m04-b-authoring-delivery-ledger|消费者台账]] 跟踪。

| Task | 状态 | 下一步 |
| --- | --- | --- |
| [[ai/plan/task-0482-author-game-browser-acceptance]] | 待处理 | M3 · 验收高级编辑器的真实浏览器全链路 |
| [[ai/plan/task-0481-author-legacy-writer-exit]] | 待处理 | M2b · 删除失去消费者的旧作者写路径 |
| [[ai/plan/task-0480-author-current-format-only]] | 待处理 | M1 · 移除旧作者格式解析与自动迁移 |
| [[ai/plan/task-0479-author-legacy-write-guard]] | 待处理 | M2a · 封住已接管包的草稿、包库和热改写口 |
| [[ai/plan/task-0478-author-directory-commands]] | 待处理 | E5 · 完成 Directory 资料与可恢复结构命令 |
| [[ai/plan/task-0477-author-spot-functions]] | 待处理 | E4d · 迁移 Spot 的功能、揭示和卡池 |
| [[ai/plan/task-0476-author-spot-payment-upgrades]] | 待处理 | E4c · 迁移 Spot 的支付和等级升级 |
| [[ai/plan/task-0475-author-area-topology-access]] | 待处理 | E4b · 迁移 Area 的拓扑、进入条件与揭示 |
| [[ai/plan/task-0474-author-init-business-fields]] | 待处理 | E4a · 迁移 Init 的费用、起始剧情与揭示 |
| [[ai/plan/task-0473-author-ias-shared-controls]] | 待处理 | E3 · 复用作者引用、条件、效果与资源量控件 |
| [[ai/plan/task-0472-author-entry-passive-pools]] | 待处理 | E2c · 迁移 Entry 抽取池成员管理 |
| [[ai/plan/task-0471-author-entry-outcomes]] | 待处理 | E2b · 迁移 Entry 奖励、限制与后续动作 |
| [[ai/plan/task-0470-author-entry-activation]] | 待处理 | E2a · 迁移 Entry 接取、重读与触发条件 |
| [[ai/plan/task-0469-author-story-inspector-presentation]] | 待处理 | E1d · 迁移 Story Inspector 的表现与演出 |
| [[ai/plan/task-0468-author-story-click-options]] | 待处理 | E1c · 迁移 Story Click 的选项及入口交互 |
| [[ai/plan/task-0467-author-story-travel-nodes]] | 待处理 | E1b · 迁移 Story Transfer 与移动节点 |
| [[ai/plan/task-0466-author-story-operations]] | 待处理 | E1a · 迁移 Story Operation 节点及动作列表 |
| [[ai/plan/task-0465-author-click-validation]] | 待处理 | R2 · 统一普通 Click 文案的作者诊断和应用校验 |
| [[ai/plan/task-0464-author-apply-finish]] | 待处理 | R1 · 收口返回游戏的修订展示与失败处理 |
| [[ai/plan/task-0463-author-multi-file-commit]] | 待处理 | P2c · 验收同包跨文件的复合提交与撤销 |
| [[ai/plan/task-0462-author-structured-field-conflicts]] | 待处理 | P2b · 统一集合编辑、待修正输入与跨标签撤销 |
| [[ai/plan/task-0461-author-field-autosave]] | 待处理 | P2a · 统一普通字段与 JSON 文件的自动保存 |
| [[ai/plan/task-0460-author-search-reference-diagnostics]] | 待处理 | P1c · 让作者搜索、引用及诊断定位到源文件 |
| [[ai/plan/task-0459-author-story-directory-resource-open]] | 待处理 | P1b-S · 从作者文件打开 Story、Entry 和 Directory |
| [[ai/plan/task-0458-author-world-resource-open]] | 待处理 | P1b-W · 从作者文件打开未启用的 IAS 资源 |
| [[ai/plan/task-0457-author-working-project-read]] | 待处理 | P1a · 用工作文件读取物理声明与分片诊断 |
| [[ai/plan/task-0450-workbench-host-world-first-document]] | 已完成 | R01-B1 · scanner 与包管理事务已验收，0451 可接续 World 来源和恢复 |
| [[ai/plan/task-0451-workbench-world-document-recovery]] | 已完成 | R01-B2 · World 来源身份、标签与恢复切换已验收 |
| [[ai/plan/task-0452-workbench-story-directory-lifecycle]] | 已完成 | R01-C · Story／Entry／Directory 的工作台切换、独立标签和失败恢复已验收 |
| [[ai/plan/task-0453-workbench-explorer-columns-bindings]] | 已完成 | R01-D · 注册导航、组件组合、临时栏位及实例监听已验收 |
| [[ai/plan/task-0454-editor-game-test-roundtrip]] | 已完成 | R04-B · 固定修订往返、兼容失败时开始新测试和分段计时已验收 |
| [[ai/plan/task-0455-authoring-working-copy-autosave]] | 已完成 | M04-A · 编辑态定义文件的自动保存、恢复与固定快照已验收 |
| [[ai/plan/task-0456-authoring-form-save-apply-restart]] | 进行中 | M04-B · 交付索引。0457–0482 独立施工，只支持当前数据格式 |

工程模块化接续从 R01-B 的 World 文档与 Workbench 公共生命周期开始，R01-C 承接 Story 与 Directory，R01-D 收口 Explorer 与公共栏位。后续切片和 Story/World 内部重整见 [接力路线](../../docs/prototype-blueprints/engineering-modularization/05-staged-roadmap.md)。

原型调查与设计从[蓝图目录](../../docs/prototype-blueprints/README.md)、[工程模块化蓝图 V2](../../docs/prototype-blueprints/engineering-modularization/README.md)和 [[ai/guide/prototype-blueprint-workflow]] 进入。

## 已归档 Task

2026-11-29 工程模块化首批 0446–0449 按 `4390430` 复审结项。0446 补齐复用工具的活动历史恢复。0447 核过 Map 工作区、纵向流程、运行集成、关系和 AG1 Restore。0448 与 0449 补齐包库快照、元信息并发回执、共享草案冲突及应用落盘状态。新增定向回归与依赖检查保留在仓库，原 Task 从本地 `ai/archive/history.zip` 按编号查询。

2026-11-29 集中归档工作区现有 13 份 Task 文档，包括 0429、0432–0434 和 0438–0445。0433 有两份不同文件，一并按原路径保留。所有正文、状态及施工记录均原样保存，后续由负责人手动恢复和重置。用 `npm run archive:docs -- list ai/plan/task-` 找到完整包内路径，再按 [[ai/archive/README]] 读取。

Tasks 0435–0437 已验收并归档。首批交付多文件来源读取、拆合和快速层级化，当时在独立编辑器与 CLI 验收，共 9 文件、40 项通过。可复用底层能力见 [包 I/O 与定义来源层](../../docs/docs-830/02-data-and-state/package-io-and-source-layers.md)。归档原文按 Task 文件名读取。

Task 0431 已统一目录位置、路径与实体操作，覆盖三个生产 Explorer 和 Story 管理中的目录树。实施与验收见归档条目 `ai/plan/task-0431-editor-explorer-placement-actions.md`。

Task 0430 已完成 Datapacks、Storys、IAS 的公共 Explorer 迁移与实例聚焦接线。实施与验收记录见归档条目 `ai/plan/task-0430-advanced-editor-explorer-unification.md`。

本次集中归档包括 Task 0369、0371、0373、0374、0383–0386、0421–0427、已先行归档的 0428，以及 `upper-chat-tasks/` 中的总体合同和施工原文。Workbench 收敛按既定顺序完成；Task 0383–0385、0369、0371、0373、0374 归档时仍含待验收/待复测事项，保持原状态冻结，之后如需恢复，应先从归档读取并复核当前源码。

## 仍保留的调查和设计资料

- 跨 Init 状态 Affector 调查与批量 Init 范围设计已随对应 Task 历史归档至 `ai/archive/history.zip`。
- [[ai/plan/report-engine-performance-2026-11-12|引擎性能报告]]。
- `report-advanced-editor-framework-roadmap-baseline.md` 已随 Workbench 历史归档。
