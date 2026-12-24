# Task 0844 · 星图入口与原图宿主

状态：待验收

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

- [x] 为星图接入 Next 外壳，保留现役选择图与导航。
- [ ] 从启动和游玩两个来源打开，验证拖动、选中、进出子图和关闭。Legacy 保持可用，无第二张图或重复导航。

## 8. 施工记录

正式选择页仍由 SelectorPage 独立挂载，Next 偏好时 renderSelectorPage 输出单一 data-next-selector-page；保留原 graph SVG、camera、graphHistory、选择与工作台，Legacy 路径不变。宿主退出释放 HUD、图层读取与异步资源回执；不创建另一个游戏或地图。

专项类型与回归：TypeScript 通过，四组共 16/16 通过。真实浏览器联合验收由 0849 统一补证。

联合真实 Chrome 全程已从新启动与正式游戏进入真实星图；实际 SVG 一份，真实轮滚、拖动、点选、查看概览与返回保持原图和镜头。Legacy 原选择器实际往返正常。子图功能沿用原有 SelectorPage 图栈和门控，未在普通 Base Chrome 中遍历所有子图（保持人工验收范围）。见 0849。
