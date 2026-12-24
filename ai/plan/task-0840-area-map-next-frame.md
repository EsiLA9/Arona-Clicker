# Task 0840 · 地图三栏与当前区域服务

状态：待处理

## 1. 任务目标与范围

从当前 Area 进入地图，同时让左栏保留当前区域的服务。

## 2. 当前实现

workspace/area-map-controller.ts 的 AreaMapController.open 区分 game 和 Next Area 来源，openCollected 还有收藏入口。components/map/area-map-workspace.ts 提供 createAreaMapWorkspaceFrame。

## 3. 目标设计

按 area-map 会话接管三栏，左侧复用当前区域 AreaHero、设施与可用服务，保留真实限制和返回语义。右侧选中变化不改写左侧所在地。

## 4. 施工方案

沿原 controller 的 open、close、release 接 Next 宿主，梳理左侧动作如何返回或转入既有详情，避免同一工作区嵌套。收藏地图仍按原访问条件处理。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-area-map/README]]。不放宽已存在的访问限制，不涉及 Gameplay B 的地图。

## 6. 验收标准

从当前区域、经典来源与可用收藏入口进入，检查左栏身份、设施操作、禁止重复开图、返回位置。远端预览不会把本地服务换走。

## 7. 工作项

- [ ] 从当前 Area 进入地图，同时让左栏保留当前区域的服务。
- [ ] 从当前区域、经典来源与可用收藏入口进入，检查左栏身份、设施操作、禁止重复开图、返回位置。远端预览不会把本地服务换走。

## 8. 施工记录

待施工。
