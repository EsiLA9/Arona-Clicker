# Task 0984 · 让 Area 管理设施、聊天和区域地图

状态：待验收

## 1. 任务目标与范围

移走 AreaHero、Spot 及区域地图在总控制器中的专用协调。

## 2. 当前实现

controller/controller.ts 的 createSpotActions、createAreaMapHost、chatSurfaceCoordinator 与 controller/controller-actions-next-area.ts 共享展示入口。

## 3. 目标设计

Area 拥有当前展示模式和设施焦点，区域地图拥有目标预览，正式移动仍由游戏命令决定。聊天展示资源跟随有效宿主。

## 4. 施工方案

从 next-area-page-integration 追踪选择设施、进入服务、返回、预览锁定地点与移动成功。封装局部投影与刷新，解除页面对 app-shell 的反向依赖。

核对 Spot→商店→返回时 Spot 已消失、Area 已变化的情况。让来源页验证焦点，商店只交回语义来源。不得在导航器中增加针对设施卡片的恢复算法。

## 5. 依赖与施工边界

顺序接续 0983，以实际消费的成果为前置。遵循 [[ai/initiatives/game-page-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先做背包和商店两种不同复杂度的切片，再决定真正共用的部分。每完成一页，删除 Controller 对其字段、控件、绑定器和刷新细节的了解。小页面可以单文件。不得引入可索取任意服务的上下文。

## 6. 验收标准

详情开关不增加历史。拒绝移动不改当前位置，成功移动清理旧焦点。保留层位置、缩放、主题和原生过渡，无旧值环回归。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 移走 AreaHero、Spot 及区域地图在总控制器中的专用协调，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

AreaPageOwner 持有模式、焦点验真、区域地图控制器和来源释放、设施/强化/区域局部更新；迁移实际 Area、Spot 与 Next Area 绑定器及剧情移动门控观察。仍由游戏的正式移动命令决定实际结果。6 套件 60/60，通过架构检查；浏览器对照安排组末。
