# Task 0582 · 以现有 Provider 驱动打开、命令与 Ribbon

状态：待处理

## 1. 任务目标与范围

新增工具无需修改多套路由和顶部菜单分派。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

EditorWorkbench 已有 tools 与 explorers 注册、restoreDescriptions 和工具会话，Manager 展示仍有 Story 回退测试失败。

- `src/ui/workspace/editor-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-routes.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`
- `src/ui/workspace/workspace-router.ts`，直接引用见 `src/ui/components/shared/app-shell.ts`

## 3. 目标设计

扩展现有注册项，声明匹配对象、打开方式、复用策略、标题图标、可用命令与释放动作。冲突必须报告双方，未知类型只读或提示，禁止推为 Story。

左栏工作类型只控制浏览范围。活动实例决定中右栏与 Ribbon；执行命令时重新校验活动实例和权限。恢复标签只接受当前格式的描述，不保存控制器或 DOM。

## 4. 施工方案

按物品、Story、World、Entry 迁移。合并相同的路由判断，删除独立菜单表、工具名特判和旧描述恢复分支。现有实体注册继续拥有字段定义。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0580-ui-layout|0580]]、[[ai/plan/task-0581-ui-document|0581]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

目录管理中切工具不关闭编辑实例；切标签菜单实时改变。旧菜单点击不写另一实例，Provider 移除后无幽灵命令。

定向回归从 `npm test -- tests/engineering-modularization/workbench-registration.test.ts tests/engineering-modularization/entity-routes.test.ts` 开始。

## 7. 工作项

- [ ] 以同一注册驱动打开、展示与命令。
- [ ] 移除 Story 默认回退和重复路由。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
