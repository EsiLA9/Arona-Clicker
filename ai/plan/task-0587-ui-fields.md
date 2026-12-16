# Task 0587 · 领域字段与声明变更适配

状态：待验收

## 1. 任务目标与范围

编辑器只解释输入并提交有前提的变更。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

saveEntity 已检查旧值、键和路径；World、Entry 及 Story 即时输入各有专属语义。

- `src/ui/workspace/entity-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/runtime-editor/world-authoring-source.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/story-editor/working-entry-fields.ts`，直接引用见 `src/ui/story-editor/authoring-view.ts`

## 3. 目标设计

字段绑定包含声明、字段指针、原值、修订和可写性。工具负责解析输入及保留未完成值，领域分析决定合法性，引用选择查询 0561，提交走 0562。

保留 0552 的包记录/表/业务 ID 地址与 0561 发出的确切查询计划，不把地址、指纹或 0562 持久化动作票据当作声明身份。在现有 PackWorkingCopies 发布口上附操作证据：字段写保留声明；显式替换、删除重建为新声明（即使字节一样）；只有验证过的跨文件搬迁计划能保留声明并返回新路径。原文改写、跨会话或不完整的证据报告未知，不猜测。证据随同步发布在读者前生效，只保存最多 64 步的轻量增量、不缓存整份声明、无永久新 ID。已见证连续的同地址更新可推进观察基线；撤销/重做不会复活失效输入。

## 4. 施工方案

物品和其余实体面板的本地未提交输入绑定实际渲染的不可变副本、旧字段值、声明地址和见证。提交前核对唯一声明、路径、结构证据与精确字段；先用整体验证检查领域约束，再在同一次结构化操作提交字段而非整个声明。resourceDisplays 保留资源键与专门验证器，由现有写入口证明原地修改。交错修改不同字段/同文件其他声明仍可合并。同字段竞争提示保留文本和显式重取基线；声明变更或原文无法追溯时不允许一键把旧文套在另一个对象上。

Story 归档、改 ID 的引用侧与同表 Entry 激活修改现在也提交确切领域字段的增减；变更 ID 或移到另一份语义表仍是结构事件。World 既有领域字段入口保留，异步对话以原副本/定位结果围栏；未提交 view 文本、持久化的待修正字段、采用态不是同一个对象。本次没有新增通用表格或资源套件。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0561-engine-semantics|0561]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0591-ui-diagnostics|0591]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

非法值不吞输入，修正只改目标字段。双入口别名同步，取消或读档不改身份头像。只读对象不能提交，未知字段往返保留。

定向回归从 `npm test -- tests/engineering-modularization/entity-document.test.ts tests/ui/workspace/entity-document-views.test.ts tests/engineering-modularization/author-action-receipt.test.ts tests/engineering-modularization/working-content-query.test.ts` 开始。

## 7. 工作项

- [x] 建立统一字段变更边界。
- [x] 迁移物品、特殊资源键、Story/Entry 领域字段路径；World 驱动仍走已有领域写口。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

真实工作台双标签负对照包含同路径同 ID 单批整体替换，且被编辑字段不变；另有同路径先删除后重建及不同字段合并。真实 Runtime/IndexedDB 底层复验覆盖同副本同步观察、旧字段拒绝、字节一致的显式替换、跨连接可核对叶重放、确证跨文件移动+撤销重做与未知原文改写。较久离线未有连续证据、跨会话、原文替换的输入会明确留存但拒写；不据 ID 或文字做自动修复。0588–0589 继续在最终同版本验证保存与历史的组合。
