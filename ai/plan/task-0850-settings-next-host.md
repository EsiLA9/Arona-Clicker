# Task 0850 · 高级设置入口与三栏导航

状态：待验收

## 1. 任务目标与范围

让玩家通过 HUD 进入高级设置并从原入口返回。

## 2. 当前实现

components/shared/next-game-hud.ts 已发出 data-service=settings。components/settings/settings-workspace.ts 提供 createSettingsWorkspaceFrame，workspace/game-page-renderers.ts 已有 service:records 样例。

## 3. 目标设计

接入正式设置路由。左栏用轻量身份图和分类，默认选首页。中右栏按分类切换。独立服务保留各自路由与来源。

## 4. 施工方案

追踪菜单、快捷入口到工作区导航，复用已有状态与页面生命周期。区分本页分类、独立服务与弹窗，给每种动作唯一的返回目标。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-settings/README]]。保留从非游玩状态能到达的入口，不为展示身份强行进入世界线。

## 6. 验收标准

从菜单打开、切分类、返回，再从原服务快捷入口进入。核对 HUD 标题、返回层数和单次绑定，Legacy 仍可使用。

## 7. 工作项

- [x] 让玩家通过 HUD 进入高级设置并从原入口返回。
- [x] 从菜单打开、切分类、返回，再从原服务快捷入口进入。核对 HUD 标题、返回层数和单次绑定，Legacy 仍可使用。

## 8. 施工记录

已接入独立 Next 设置页面和同一页面挂载生命周期；首页/外观/帮助仅切换本页内容，原有保存、记录、数据包各自为独立路由。系统服务只保存本次运行内的来源路由、会话身份与滚动，返回冷启动实际世界线概览不会开启世界。实际 Controller 冷启动星图、子页返回、Legacy/Next 模式与游戏返回 2/2 通过；真实浏览器组末 0853 补证。
