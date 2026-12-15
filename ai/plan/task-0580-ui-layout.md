# Task 0580 · 公共布局、栏位尺寸与滚动所有权

状态：待处理

## 1. 任务目标与范围

一套外壳承载 Story、World、Entry 和实体编辑。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

editorLayout 已保存模式和期望宽度，工具挂载、滚动和图标仍跨多处组合。

- `src/ui/workspace/editor-workspace-frame.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`
- `src/ui/workspace/workspace-columns.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/interaction/overlay-scrollbar.ts`，直接引用见 `src/ui/columns/column-scroll.ts`

## 3. 目标设计

布局服务持有期望宽度，框架按容器计算实际尺寸。栏内容只申明最小约束和滚动主体。Ribbon、左右栏与正文共享测量时机，不将临时压缩写回偏好。

每一滚动主体只挂一个悬浮条，鼠标进入对应区域才显现。切换前保存有意义的锚点，尺寸稳定后恢复。已卸载栏停止测量，容器变化时不得重复建树。

## 4. 施工方案

先以 Story 与 World 对照，再接 Entry 和实体。删除旧布局键双读、私有宽度算法、重复滚动宿主和工具级框架 CSS，保留内容专属排版。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0595-ui-theme|0595]]。

## 6. 验收标准

两主题、三布局和宽窄往返，栏宽能恢复，悬停不挤内容。切工具滚动不串，Story 即时编辑节点不被重建。

定向回归从 `npm test -- tests/ui/workspace/workspace-columns.test.ts tests/ui/interaction/overlay-scrollbar.test.ts` 开始。

## 7. 工作项

- [ ] 统一布局计算与滚动挂载。
- [ ] 核对多布局、双主题和卸载。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
