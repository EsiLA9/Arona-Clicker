# Task 0593 · 角色事实与来源上下文投影

状态：待处理

## 1. 任务目标与范围

同一角色在联系人、区域和详情中身份一致，显示权限各自正确。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

character-workspace 组合聊天和详情，routeToStoryContext 又按来源选择返回目标。

- `src/ui/components/character/character-workspace.ts`，直接引用见 `src/ui/workspace/workspace-renderer.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/presentation/presentation-service.ts`，直接引用见 `src/ui/components/character/contacts.ts`

## 3. 目标设计

以世界、内容版本、角色和观看上下文读取已获准的只读事实。身份、基础头像与别名来源可共用，聊天记录、区域可见性和专属动作由对应投影决定。

先过滤不可见事实再交模板；主题变更仅重算展示，切世界清理旧投影。跳转携带原宿主和来源，命令仍由领域重新判定。

## 4. 施工方案

合并重复基础字段读取，不合并不同上下文的可见性政策。移除模板直接写状态、按展示名找角色与隐式全局返回目标。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

双宿主显示同角色，切主题、撤销别名、世界变化和卸载一路后另一处正确。隐藏事实不进入 DOM 或提示，返回原聊天位置。

定向回归从 `npm test -- tests/ui/story/contacts-story-workspace.test.ts tests/ui/theme/presentation-service.test.ts` 开始。

## 7. 工作项

- [ ] 接通共享角色事实和受限视图。
- [ ] 验证跨宿主隔离与来源返回。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
