# Task 0584 · 位置结构、可见投影与节点复用

状态：待处理

## 1. 任务目标与范围

连续筛选不重复建结构、不破坏保留行。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

projectEditorExplorerTree 会建索引，查询样本没有重读包，空命中仍检查全部位置。

- `src/ui/workspace/editor-directory.ts`，直接引用见 `src/ui/workspace/editor-explorer-service.ts`
- `src/ui/workspace/editor-dom.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-explorer-service.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`

## 3. 目标设计

结构代次由位置集合、父关系和顺序决定。文字、展开、选中与临时定位只改变投影；标签内容改变更新检索文本。保留同一资源多个展示位置，不能只按业务 ID 合并。

结构索引随位置代次释放。投影输出可见行、命中计数和必要祖先，DOM 按位置键更新。分别测结构建立、扫描、模板和实际写入。

## 4. 施工方案

将 0524–0525 的有效实现接到统一路径，删除重复建索引及同代整树替换。数据未变时不重读包；内容变化后不能复用过期文本。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]、[[ai/plan/task-0583-ui-tree|0583]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0585-ui-search|0585]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0598-ui-profile|0598]]。

## 6. 验收标准

100 与 1000 位置连续输入，结构只建一次；增删、移动和换包触发正确失效。保留命中按钮、滚动与焦点，报告仍需全扫的查询。

定向回归从 `npm test -- tests/ui/workspace/editor-explorer-service.test.ts tests/engineering-modularization/entity-panel.test.ts` 开始。

## 7. 工作项

- [ ] 分离结构与视图失效。
- [ ] 对照 DOM 身份及真实扫描成本。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
