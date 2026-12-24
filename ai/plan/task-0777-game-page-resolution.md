# Task 0777 · 区分界面偏好与实际页面渲染器

状态：待验收

## 1. 任务目标与范围

让导航目标与界面选择彼此独立，任何按钮都无需知道目标页的迁移进度。

## 2. 当前实现

src/ui/workspace/workspace-router.ts 的 WorkspaceRoute 将多个页面放在 service.page 下。components/shared/app-shell.ts 的 renderAppShell 先解析路由。controller/controller.ts 的 requestThemePipeline 和 nextTheme 目前描述全局配色状态，单一布尔量无法表达偏好 Next 却正在看旧页。

## 3. 目标设计

增加一个无副作用的页面选择函数，输入偏好与已解析路由。按 kind 和必要的子页判别，直接选中唯一实现。用同一份登记表示可用性与实现，避免清单漂移。sessionId、runId、variantId 等是实例参数，不参与能力登记。偏好仅由显式选择改变，实际模式由当前成功挂载的页面确定。

## 4. 施工方案

先为 game、service.records、service.saves、带参数的 shop/map 写表驱动测试。用测试内实现验证登记命中，不提前开放未完成页面。查清选择器、工作台和 Portal 是否经过同一入口，记录处理归属。

## 5. 依赖与施工边界

首项。核对 tests/ui/workspace/content-columns.test.ts 与 tests/ui/theme/theme-independence.test.ts。保留现有路由判定和非法目标行为，不增加新的游戏状态字段。

## 6. 验收标准

相同目的地在 Legacy 下始终走旧实现。Next 下只命中已登记子页，连续解析记录、存档、记录得到新旧新。路由参数、历史和偏好无副作用。

## 7. 工作项

- [x] 完成选择函数和边界清单
- [x] 覆盖子页判别、默认行为和参数保留

## 8. 施工记录

已实现 `src/ui/workspace/game-page-renderers.ts`：`selectGamePage(preference, route, registry)` 以已解析的 `WorkspaceRoute` 和单一登记表决定实际实现，`service:records` 是本阶段唯一 Next 项。Game、选择器、Story/World 工作区、商店/地图及其会话参数仍走原路由；编辑器自己的调色设置独立，图鉴 Portal 归当前宿主。偏好不写入存档，本阶段不新增跨启动记忆。`tests/ui/workspace/game-page-renderers.test.ts` 覆盖子页、原对象参数、新旧新；实际 Controller 往返及失败测试见 `tests/engineering-modularization/records-update-wave.test.ts`。两组均通过。
