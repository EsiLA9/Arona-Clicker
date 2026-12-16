# Task 0582 · 以现有 Provider 驱动打开、命令与 Ribbon

状态：已施工，待本阶段联合验收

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

- [x] 以同一注册驱动打开、展示与命令。
- [x] 移除 Story 默认回退和重复路由。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

工作台原注册表承接文档和工具的资源打开、目标准备、恢复、展示、复制与返回。Story 和 Entry 共用现有领域 Provider；World、故事目录、物品和工作台工具保留各自业务入口，恢复草稿只作为指向 World 的打开入口。未注册资源一律拒绝；不知道来源时不回落到 Story 或当前文档。实际浏览类型切换与编辑标签切换保持独立，不由右侧的编辑器接管树。

Ribbon 由活动文档或工具投影；实例/来源变换生成新所有权，公共外壳的事件捕获在领域监听器前统一拒绝迟到命令，失效控制不会修补成新标签的按钮。失败挂载保留原菜单及权限，候选的所有权标识不重复使用。领域写权限仍由已有工作副本/命令检查，Ribbon 授权不能代替它。

工作台注册真实挂载覆盖：新增树和工具不改 Controller 路由、只切左侧仍保留 World、旧按钮及重新插入的副本都不能触发业务处理、失败切换仍可用原按钮、不识别的 Provider 拒绝且保留原标签。另跑 Story/实体双开和宿主回滚，尚待同版本浏览器联合测试。不新增命令 bus、工具持久层或替代树。
