# Task 0828 · 背包入口与三栏归属

状态：待验收

## 1. 任务目标与范围

让玩家从 HUD 打开 Next 背包并原路返回。

## 2. 当前实现

workspace/game-page-renderers.ts 解析 service:inventory。components/inventory/inventory-workspace.ts 的 createInventoryWorkspaceFrame 使用 PanelState 与旧三栏。

## 3. 目标设计

在正式页面选择链注册背包，沿用当前 HUD、三栏主体与背景层。筛选、选中和滚动归当前背包页面所有，物品数据从现有查询取得。

## 4. 施工方案

跟踪 HUD 点击到工作区返回栈，复用已有 Next 页挂载和销毁方式。提取已有数据投影，先接通三栏内容再替换细节，避免把旧外壳套进新容器。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-inventory/README]]。以 0821–0827 已落地管理方式为参照。保持其他 service 路由独立。

## 6. 验收标准

从 Area 与另一可达页打开背包，标题正确，返回恢复来源。反复切换无重复 HUD、空栏闪回或残留监听。

## 7. 工作项

- [x] 让玩家从 HUD 打开 Next 背包并原路返回。
- [x] 从 Area 与另一可达页打开背包，标题正确，返回恢复来源。反复切换无重复 HUD、空栏闪回或残留监听。

## 8. 施工记录

2026-12-24：注册 service:inventory 为实际 Next Page。页面直接使用现有 HUD、三栏外壳与主题色，未嵌套 Legacy 工作台。当前已迁移且合法的原来源 game/area/contacts/records 由 UIController 的临时返回位置保留真实 route、工作区、角色 owner、设施聚焦和强化选择，旧页面仍沿原入口。Next preference 不改变。未迁移的未来 Shop/Map 工作区不会冒充可完整复原的来源；后续迁移将分别明确它们的会话生命周期。

真实 Controller 回归：Area 设施聚焦 + 强化栏 87px → 背包 → 返回完全一致；背包选择、网格和右栏位置恢复，再从 Records 打开并返回 Records，单一 HUD；Legacy 背包正常。跨独立画面 mock 原生回调测试：实际 HUD 打开请求提交后保持旧 DOM，待更新回调一次真实挂载，再入刷新不抢写。专项、旧渲染器和交接共 8/8。真实浏览器与视觉待本组联合提交。
