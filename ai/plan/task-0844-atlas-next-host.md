# Task 0844 · 星图入口与原图宿主

状态：待处理

## 1. 任务目标与范围

为星图接入 Next 外壳，保留现役选择图与导航。

## 2. 当前实现

navigation/selector-page.ts 的 SelectorPage 管理 graphId、graphHistory、camera、selection 和 overviewInitId。components/navigation/selector-page.ts 提供图面与工作区。

## 3. 目标设计

尊重选择页独立生命周期和玩家的 Next/Legacy 偏好。Next 只接管背景容器、HUD、图外围与详情区域，沿用原图、相机、子图历史及选中行为。

## 4. 施工方案

从 controller/controller.ts 跟进入、刷新和离开，找出与普通 Workspace 不同的挂载点。复用既有页面选择规则，保持单个图实例，给 HUD 与右卡稳定位置。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-atlas/README]]。不硬造运行中的世界线上下文，不重做节点、边、布局、缩放、命中或子图算法。

## 6. 验收标准

从启动和游玩两个来源打开，验证拖动、选中、进出子图和关闭。Legacy 保持可用，无第二张图或重复导航。

## 7. 工作项

- [ ] 为星图接入 Next 外壳，保留现役选择图与导航。
- [ ] 从启动和游玩两个来源打开，验证拖动、选中、进出子图和关闭。Legacy 保持可用，无第二张图或重复导航。

## 8. 施工记录

待施工。
