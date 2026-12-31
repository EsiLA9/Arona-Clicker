# 压缩归档

退役正文统一存入 `history.zip`；此处只保留本说明和压缩包，避免 Obsidian 索引大量历史 Markdown。旧归档正文已于 2026-10-30 删除，本压缩包不会补回已删除内容，首次投入时创建。

在项目根目录运行：

```powershell
npm run task -- archive task-编号
npm run task -- archive task-编号 --from initiative-id
npm run archive:docs -- add ai/archive/inbox/批次
npm run archive:docs -- list
npm run archive:docs -- read ai/plan/task-编号-主题.md
```

活动 Task 用 `npm run task -- archive task-编号`。将状态登记为已完成或已取消，核对各 SubTask 已结束，先切换或清除指向它的 Focus，再从所属 Initiative 明确移除该成员。命令归档 Task 并同步移出导航索引。其他资料先放入 `ai/archive/inbox/<批次>/`，再用 `archive:docs -- add`。底层 `add` 保留项目相对路径、校验压缩字节后移除原文件。同名条目拒绝覆盖，已有包损坏或并发锁占用时保留源文件。异常退出可能留下 `history.zip.lock` 或 `history.zip.tmp`，确认没有归档进程后才清理并重试。

`list` 可附包内路径前缀；`read` 接收完整包内路径并输出原文，两者均不解压。需要导出时写到 Vault 之外，不把历史正文重新展开到此处。归档后同步移除活动索引，并修正指向原文件的链接；包内条目不是 WikiLink 目标。历史仅用于追溯，当前机制仍以源码、测试与 `docs/docs-830/` 为准。

归档前确认原归属，移除组成员后用 `--from` 将它写进和正文同一个 ZIP 的 `task-membership.json`。独立 Task 或归属不明时省略该参数。命令按 Task ID 拒绝新的同号归档，即便文件已改名。查正式 Task 用 Work Monitor 的归档视图；旧包里若有同号条目，用本地 `list` 和精确包内路径 `read` 分别查看。详见 [[ai/guide/galhcg-work-monitor]]。

2026-12-09 从根目录移出的早期 GALHCG 建图稿、旧界面快照 `demo-initial.yaml` 和无限画板原型，可用 `npm run archive:docs -- list ai/archive/inbox/root-cleanup-2026-12-09/` 查询。

## 2026-12-18 阶段归档

基线 d63479d3。85 项中原已完成 33 项，原待验收 52 项按本阶段施工结束归档，未代签验收。原状态、所属专题、未勾选项与文件路径见批次清单。52 份待验收原文另按批次目录下的 pending/ 加原路径逐字保留。0485 配套资料随原路径入包。module-health、authoring-package 整组退役，另存四个继续推进专题的原始说明与成员表。

0484 仍待施工，0520–0528 接续导航复验，0576 保留 Windows junction，0598 保留筛选扩展与同步布局复核，0600 承接联合验收。0577 的 103 项归属记录不代表旧套件全部通过。

history.zip 已由 Git 跟踪，跨机器交接随提交传递。按编号查清单，再用原路径读取正文。

```powershell
npm run archive:docs -- read ai/archive/inbox/2026-12-18/inventory.json
npm run archive:docs -- read ai/archive/inbox/2026-12-18/ai/initiatives/module-health/README.md
npm run archive:docs -- read ai/plan/task-0577-ui-fixtures.md
```

## 2026-12-24 重构前全量封存

基线 `6f8884d9`。本批按负责人授权一次性封存 33 个专题、205 个 Task 及配套资料，共 452 个文件。原有 31 个有效专题、2 个暂缓专题，Task 中 68 个待处理、16 个进行中、2 个暂缓、119 个待验收。202 个 Task 保留所属专题，3 个未归组。待审材料仍属待审，未代签验收或取消任务。此前各批遗留计划停止沿用，后续按新授权立项。

正式 Task 沿用包内原路径。其他文件在批次目录下保留原目录结构，包括原始索引、Focus、专题清单和 temp。批次清单按原路径记录包内位置、字节数与 SHA-256。0746 展厅的可用副本见 [独立样例](../../tools/examples/0746-gallery/README.md)。

```powershell
npm run archive:docs -- read ai/archive/inbox/2026-12-24-refactor/inventory.json
npm run archive:docs -- read ai/archive/inbox/2026-12-24-refactor/ai/initiatives/README.md
npm run archive:docs -- read ai/plan/task-0776-demo-art-review.md
```

## 工作台历史记录

旧索引提及的 0502 和 0517 正文未收录在现存 ZIP 中。可从移除这两个文件之前的 Git 版本读取。

```powershell
git show ed64c401:ai/plan/task-0502-workbench-blank-instance.md
git show ed64c401:ai/plan/task-0517-workbench-interaction-reflection.md
```

## 2026-12-25 UI 与控制器阶段封存

基准 22f08fc0。0777～0997 共 221 项按原待验收状态保存，不代签验收。正式正文沿用 ai/plan 原路径，task-membership.json 保留所属专题。33 组退役，留存原位的设计说明、测试基准及脚本依赖继续可读。0998、0999 保持活动，先执行 1000～1002。批次含旧索引、34 组原始说明及清单、导航总纲与逐文件 SHA-256。

运行 `npm run archive:docs -- read ai/archive/inbox/2026-12-25-ui/inventory.json` 查询包内位置。


## 2026-12-29 早期基础工作封存

基准 63483559。控制器收尾 1000～1002、NEO 包管理 1036～1038、旧内联效果 1063～1068 共 12 项按原待验收状态封存，不代签体验。0998、0999 仍活动。任务保留 ai/plan 原路径及 task-membership.json，专题原文位于 ai/archive/inbox/2026-12-29-foundations/ai/initiatives/ 下的 controller-closeout、neo-pack-manager、inline-affectors。

用 `npm run archive:docs -- read ai/archive/inbox/2026-12-29-foundations/inventory.json` 查路径及逐文件 SHA-256。

## 2026-12-30 旧专题集中封存

按负责人要求从活动清单移出 19 个专题、116 项任务。原状态为 待验收 98 项、进行中 2 项、暂缓 8 项、待处理 8 项。封存不代表通过验收、已实施或取消。历史读取器可能提示非终态，保留原始事实。

任务保留 ai/plan 路径，task-membership.json 保存原归属。专题全文、清单、证据和原索引在 ai/archive/inbox/2026-12-30-backlog/ 下。用 `npm run archive:docs -- read ai/archive/inbox/2026-12-30-backlog/inventory.json` 查询位置及 SHA-256。恢复前核对当前实现和编号。现行文档引用的 [[ai/guide/afterclass-evidence/afterclass-playback/verification|Afterclass 操作与验收资料]] 保留在线。

| 专题 | 标识 | 任务数 |
| --- | --- | ---: |
| Affector 基础统一与即时获得 | affector-foundation | 8 |
| Gameplay-B · 指向、换牌与单次提交 | afterclass-command | 5 |
| Gameplay-B · 正式场景与回合管线 | afterclass-encounter | 5 |
| Gameplay-B · 实体、手牌与培养视觉 | afterclass-hand | 5 |
| Gameplay-B · 有序演出与整体验收 | afterclass-playback | 5 |
| Gameplay-B · 正式入口与三栏主画面 | afterclass-stage | 5 |
| AreaMap 渲染增强与世界星图合流 | area-map-atlas | 11 |
| 星座表现与节点切换动效 | atlas-motion | 6 |
| 控制器重构的独立验收与交接 | controller-acceptance | 2 |
| Datapack 实体文件与视觉资源统一 | datapack-entity-organization | 5 |
| 高级编辑器 · 数据实例更改 ID 与删除 | entity-change | 0 |
| 地图节点主图、固定装饰与高程模式 | map-node-art | 5 |
| 地图节点独立存在与功能列表迁移 | map-node-functions | 7 |
| NEO AreaMap 首期 · 共享地图画布与只读浏览 | neo-area-map | 6 |
| NEO 条件编辑器 · 统一管线、参数化与样册复刻 | neo-conditions | 6 |
| NEO 地图右栏规整与节点 CRUD 规划 | neo-map-inspector | 11 |
| NEO 剧情编辑 · 样册组件、主流与互索引 | neo-story | 7 |
| NEO 故事三视图与目录编排 | neo-story-directory | 6 |
| 剧情结构重构 · Entry 归属、Story 编排与演出会话 | story-structure | 11 |

## 2026-12-31 编辑器 R01–R03 正式结项

负责人及 Planner 已正式验收通过全部 3 个 Initiative、17 个 Task，并授权结项归档。与此前仅封存待审内容不同，本批 Task 正式为「已完成」，Initiative 状态为 completed；包内正文保留施工记录、原历史工作项、完整交付报告、既有验收范围及原有序成员。未将未覆盖项虚写成通过，R01 的原施工清单不额外补勾。

| Initiative（包内 `ai/initiatives/<ID>/`） | Task 范围 | 任务数 | 主要交付证据文件 |
| --- | --- | ---: | --- |
| editor-interaction-closure | 1375–1380 | 6 | r01-delivery.md |
| editor-structure-closure | 1381–1387 | 7 | r02-first-audit.md、r02-delivery.md |
| editor-final-baseline | 1388–1391 | 4 | delivery.md |

包内 Task 沿用原 `ai/plan/task-编号-专题.md`，根 `task-membership.json` 保留各原归属。使用归档 list/read 读取原文，不必恢复到活动目录。例：

    npm run archive:docs -- list ai/initiatives/editor-final-baseline/
    npm run archive:docs -- read ai/initiatives/editor-final-baseline/delivery.md
    npm run archive:docs -- read ai/plan/task-1391-editor-final-baseline.md

实际干净检出验证修订为 `434294fe4cc44e6e67508f5919bf765131708f09`，交付报告修订为 `c8ecc242217168c6c136e360ba66849ab25c1157`；正式产品一致。本批结项不重跑测试：原 R03 静态检查、正式构建通过，默认 334 文件、1637 用例（1607 通过、0 失败、30 条件跳过、0 未归类及 worker 错误），原生 Edge 26/26 全是默认 skipped 的不同用例，合计 1633 个不同用例实际通过。其余 4 个条件未在当次运行，已接受不阻塞。原 R03 本机证据目录 `.test-artifacts/r03-final-434294fe/` 原样保留；该目录不是构建依赖。R03 报告保留两套隔离维护实验及风险说明。现行机制长期入口 [[runtime-editor-and-project-checks|NEO 作者工作台与工程检查]]，无需读取历史正文。

以下七项负责人明确接受为不阻塞结项的范围，不另立 Task：

- 两个 opt-in 性能探针。
- POSIX 大小写与 Windows 实文件符号链接权限验证。
- Story 特殊分支旧专用选择器的保守保留。
- Map/Pic 全面原生操作和长期压力测试未穷尽。
- 既有架构 review-only 警示。
- 键盘、鼠标与前端交互体验的进一步完善。
- Gallery 与组件样册继续搁置。

集中编辑器架构治理到此结束，Afterclass 独立规划与施工状态不变。本批 27 个包内文件（17 Task、3 专题的 10 个资料/清单）由正式归档事务生成；既有历史字节和归属保持，未将并行 Afterclass 的未提交封存、计划或索引纳入本次提交。后续仅按明确的新产品要求推进。
