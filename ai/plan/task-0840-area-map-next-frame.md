# Task 0840 · 地图三栏与当前区域服务

状态：待验收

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

- [x] 从当前 Area 进入地图，同时让左栏保留当前区域的服务。
- [x] 从当前区域、经典来源与可用收藏入口进入，检查左栏身份、设施操作、禁止重复开图、返回位置。远端预览不会把本地服务换走。

## 8. 施工记录

新增独立 Next area-map 页（next-area-map-page.ts，game-page-renderers.ts 的真实 sessionId 支持判断），使用统一 HUD 与三个等高容器，不需要第二套地图会话。左栏从 buildNextAreaModel 的当前实际 Area 投影 AreaHero、可达地点和正式设施；远端目标不可改写左侧。左设施卡只提供详情入口，退出地图后进入原 Area 的真实 Spot，沿原详情提供对应升级、招募、商店等服务，不并列创建嵌套工作区。地图已有区域导航与移动仍由 AreaMapController 消费，收藏入口仍使用 openCollectedAreaMap，并禁止已有有效会话时重复开启。

真实 Chrome 本机 /game 由 Base 夏莱办公室进入，右侧资料室/天台切换、当前不可移动状态均保持左主厅与同一地图，关闭保留原信用生产机焦点；自动化另覆盖设施详情返回与收藏入口重复打开拒绝。参考 .test-artifacts/game-area-map-after.json（01/03/04/04b/07截图）和 next-area-map-integration.log。
