# Task 0842 · 目标区域概述与前往

状态：待验收

## 1. 任务目标与范围

点击地图目标后在右栏预览并按原规则前往。

## 2. 当前实现

area-map-workspace.ts 的 renderAreaMapDetail、areaMapReason、areaMapTravelLabel 已表达目标与通行条件，AreaMapController 持有会话。

## 3. 目标设计

右栏使用目标图、名称、简述与可见设施摘要，底部呈现实际前往动作、条件或不可用原因。当前、未选、未知、锁定及非区域节点按真实类型呈现。

## 4. 施工方案

复用现有选中和前往调用，将详情组织为 Next 组件。切换预览仅更新必要标记和右栏。前往时复核当前选择和权限，失败留在现场，成功按原流程刷新所在地。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-area-map/README]]。接续 0841。不通过直接查定义泄露未知区域。区分浏览另一张图和角色实际移动。

## 6. 验收标准

连续选择 A、B，核对右栏动作仅指向 B。验证被拒、成功、未揭示目标和已有跨图节点，左栏只在实际移动成功后改变。

## 7. 工作项

- [x] 点击地图目标后在右栏预览并按原规则前往。
- [x] 连续选择 A、B，核对右栏动作仅指向 B。验证被拒、成功、未揭示目标和已有跨图节点，左栏只在实际移动成功后改变。

## 8. 施工记录

next-area-map-detail.ts 使用当前 session.view 的公开节点作为目标依据。公开 action.kind 为 attemptAreaTravel 且 node 与目标 getAreaInfo 同时揭示名称/效用后才能取区域声明和可见设施名。使用统一 areaArt、真实作者图层选择和 NextVisualRuntime 资源生命周期；没有图片时复用现有几何图，不伪造区域照片。非区域节点、锁定、未知目标仍使用现有信息/条件/原因，前往动作沿真实 AreaMapController 校验 mapId、revision、selectedNodeId、命令准入和回执。失败留现场并显示真实拒绝，成功才变位置。右区域局部补丁保持原 viewport 与可见左侧。

Chrome 实测连续选择 Library/Rooftop/当前节点，动作仅指向真正选中项，当前节点禁止前往；正式 travel library 返回游戏且所在地变化。最终短程实际 Chrome 复核缺图的几何图可见（game-area-map-target-art-only-03-library-target-art.png/.json）。自动化锁定/非区域/真实拒绝见 next-area-map-integration.log。地图 Demo 的 B 显式收藏前虽显示 C 门可用但正式 openFromNode 拒绝，保持原域规则，不擅改为可进入，也不借 raw ID 取得隐藏内容。
