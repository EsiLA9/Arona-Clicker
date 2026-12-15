# Task 0581 · 一个声明文档与多个独立视图

状态：待处理

## 1. 任务目标与范围

同一声明多开共享内容，选区和未结束输入互不覆盖。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

EditorBrowseInstances、Story workspace-session 与 entity-document 的文档种子和草稿有不同寿命。

- `src/ui/workspace/editor-browse-instances.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`
- `src/ui/story-editor/workspace-session.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-document.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

明确文件是持久化单位，声明是编辑目标，实例是一个视图。按记录与声明身份复用文档。无键坏稿按文件位置打开修复视图，多解不得自动合并。

文档引用工作副本的已受理值，视图只留局部输入、光标和滚动。另一处提交触及当前未结束字段时保留本地输入并显示冲突，不能以广播覆盖。

## 4. 施工方案

让 Story 与物品先接同一打开、分离和最后释放路径，撤销各标签复制的可写正文与旧地址猜测。保留工作稿，即使所有视图已关闭。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]、[[ai/plan/task-0562-engine-write|0562]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0588-ui-receipt|0588]]。

## 6. 验收标准

同声明双开，一处提交另一处更新且选区不跳；同名异包不串。关闭后台标签不丢前台输入，移动后旧路径不能劫持实例。

定向回归从 `npm test -- tests/ui/workspace/browse-instance-manager.test.ts tests/ui/story/story-editor-workspace-session.test.ts` 开始。

## 7. 工作项

- [ ] 统一文档复用与视图分离。
- [ ] 验证并发输入和最后一个视图退出。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
