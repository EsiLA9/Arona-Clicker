# Task 0587 · 领域字段与声明变更适配

状态：待处理

## 1. 任务目标与范围

编辑器只解释输入并提交有前提的变更。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

saveEntity 已检查旧值、键和路径；World、Entry 及 Story 即时输入各有专属语义。

- `src/ui/workspace/entity-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/runtime-editor/world-authoring-source.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/story-editor/working-entry-fields.ts`，直接引用见 `src/ui/story-editor/authoring-view.ts`

## 3. 目标设计

字段绑定包含声明、字段指针、原值、修订和可写性。工具负责解析输入及保留未完成值，领域分析决定合法性，引用选择查询 0561，提交走 0562。

先接物品与 resourceDisplays 特殊键，再接 World、Entry 与说话人。展示别名、主体身份和独立头像分别存取。切换前结束即时输入，失败回到原字段。

## 4. 施工方案

沿用 0503–0516 的领域控件，删除私有写原文、重复引用合法性判定和错误文本反推路径。禁止另造通用表格取代剧情专用操作。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0561-engine-semantics|0561]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0591-ui-diagnostics|0591]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

非法值不吞输入，修正只改目标字段。双入口别名同步，取消或读档不改身份头像。只读对象不能提交，未知字段往返保留。

定向回归从 `npm test -- tests/engineering-modularization/entity-document.test.ts tests/ui/runtime-editor/runtime-editor-definition.test.ts tests/ui/story/story-editor-properties.test.ts tests/ui/story/story-speaker.test.ts` 开始。

## 7. 工作项

- [ ] 建立统一字段变更边界。
- [ ] 迁移五类差异样本。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
