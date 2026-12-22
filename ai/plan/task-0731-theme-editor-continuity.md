# Task 0731 · 接续玩家主题、作者预览与编辑器独立主题

状态：待验收

## 1. 任务目标与范围

确保玩家和作者在两条管线下都能完成既有编辑流程，保留独立编辑器外观。

## 2. 当前实现

src/arona-clicker/services/presentation/user-theme-service.ts 管理会话与 revision，theme-content-editor-service.ts 管理包内定义。src/ui/workspace/editor-workspace-appearance.ts 独立记忆编辑器主题。tests/engine/theme/user-theme-service.test.ts 与 tests/ui/theme/editor-theme-memory.test.ts 覆盖冲突、安全和预览恢复。

## 3. 目标设计

让既有色板、局部覆盖、背景顺序与宿主状态进入 Next 原始输入。玩家保存沿用全局独立记录和挂靠，包编辑只写目标工作包。读取既有值时不自动改写；不能无损表达的值明确提示并保留原记录。切换只重投影草稿，不自动保存。

## 4. 施工方案

接通 src/ui/components/settings/user-theme-editor.ts、user-theme-layer-manager.ts 和 controller-actions-theme.ts。依次验证预览、取消、提交、重开与编辑器离开恢复。对需要新字段的部分走 Schema 同步，保留旧版可读数据。

## 5. 依赖与施工边界

依赖 0728，包联调使用 0729。仅接续现有功能，暂缓高级创作器和任意历史数据迁移。

## 6. 验收标准

双会话冲突、危险输入及缺权限不能覆盖已存值。编辑中切换后草稿仍在，取消恢复原主题。玩家保存不写包，工作包保存不改变玩家选择，编辑器重开不记住预览。 依项目约定通过 `npm test` 运行相关回归，临时证据归入 `.test-artifacts/`。

## 7. 工作项

- [x] 玩家及作者入口接线
- [ ] 冲突、安全和恢复回归

## 8. 施工记录

523de452 · 沿用现有玩家与工作包的编辑、校验和保存服务，编辑器保留原始输入供 Next 解析。真实浏览器完成编辑器换色、退出、重进及刷新恢复。编辑中切换未保存草稿与工作包冲突场景尚未逐项在浏览器验证。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。
