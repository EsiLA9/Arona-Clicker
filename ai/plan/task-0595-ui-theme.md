# Task 0595 · 公共主题、图标边界与独立加载

状态：待处理

## 1. 任务目标与范围

World 与实体工具在未打开 Story 时同样完整可用。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

已有颜色 CSS 回归涉及 World 独立加载，工具图标与容器约束散落。

- `src/ui/presentation/presentation-service.ts`，直接引用见 `src/ui/components/character/contacts.ts`
- `src/ui/components/shared/editor-entity-icon.ts`，直接引用见 `src/ui/components/story/story-identity.ts`
- `src/ui/controller/controller-actions-theme.ts`，直接引用见 `src/ui/controller/controller-panels.ts`

## 3. 目标设计

将外壳、目录、文字和通用图标纳入共享样式入口，工具只拥有领域装饰。统一正常、选中、命中、禁用和错误的组合优先级，不能只靠颜色表达错误。

容器限定 SVG 与缺图占位尺寸，长文本可收缩。主题切换以现有语义变量更新，不重新创建编辑会话或重置滚动。

## 4. 施工方案

从冷启动单独打开 World 开始，删除依赖 Story 选择器、重复色值与工具私有图标尺寸。保留有业务用途的局部样式。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0580-ui-layout|0580]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

两主题交换打开次序，复查命中与选中叠加、长标题、极端比例及缺图。实际计算样式与截图均能证明独立加载，无残留类。

定向回归从 `npm test -- tests/ui/theme/presentation-text-color-css.test.ts tests/ui/theme/selector-label-contrast.test.ts tests/ui/story/story-editor-theme.test.ts` 开始。

## 7. 工作项

- [ ] 收回公共样式与图标所有权。
- [ ] 验证独立加载和双主题交叉状态。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
