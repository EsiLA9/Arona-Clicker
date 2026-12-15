# Task 0591 · 从诊断定位到修复预览

状态：待处理

## 1. 任务目标与范围

能从错误定位到原声明，并知道修改会影响谁。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

检查栏、恢复树和资源请求都要处理坏文件、未生效定义与只读来源。

- `src/ui/workspace/editor-review.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`
- `src/ui/workspace/editor-recovery-tree.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-resource-request.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

按编译报告展示阶段、规则、影响范围和来源链。选择错误优先定位具体字段，语法错误打开可修复原文，缺依赖提供来源解释而非制造空对象。

显示有效绑定与其他候选，重命名前列出将改字段、只读阻碍与未确认的文本命中。用户确认后按一个变更集提交，换版强制重新预览。

## 4. 施工方案

复用 0561 与 0587，接通引用选择、恢复和重命名，删除按中文错误猜目标、按路径写第一项和本地重建引用图。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0589-ui-history|0589]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0597-ui-inspect|0597]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

坏稿可打开，覆盖来源可切换，取消零写入。修复后新报告清除旧错误，旧回调不会回填，批量修改能一次撤销。

定向回归从 `npm test -- tests/ui/runtime-editor/runtime-editor-definition-diagnostics.test.ts tests/engineering-modularization/current-project-layout.test.ts` 开始。

## 7. 工作项

- [ ] 按报告定位到字段或原文。
- [ ] 交付带权限与版本检查的修复预览。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
