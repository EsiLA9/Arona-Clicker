# Task 0882 · 页面自行声明交互和视觉资源

状态：待验收

## 1. 任务目标与范围

让页面声明全部页面级交互、图片与刷新能力，移除宿主中的业务页面识别。

## 2. 当前实现

workspace/game-page-renderers.ts 已有 NextGamePage.bind、visualModel 和 refresh。controller/controller.ts 的 commitGamePageMount 仍在 visualModel 分支识别 data-next-shop-page、data-next-gacha-page、data-next-inventory-page 并组合 disposeAreaActions。applyMountedNextPageTheme 仍了解部分业务模型。

## 3. 目标设计

页面自己提供挂载绑定与清理。交互、视觉、局部更新彼此可独立存在。共享 HUD、Portal 和动效由宿主协调。Play 的特殊场景投影由内聚的 Play 实现承担。视觉更新与初次挂载使用同一来源，不在宿主猜测页面类型。

## 4. 施工方案

先迁商店、抽卡、背包，再核对区域地图、Play、故事和系统页面。区分根委托与替换后需重绑的局部节点。清理旧识别和重复事件入口，沿用已有通用声明即可。监测挂载中途失败的 disposer 回收。业务命令保持原归属。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0881。DOM 属性可用于局部选择、样式和验证，不能作为全局管理层分配业务行为的依据。保留地图独立控制器。背包位置数据交 0885 收尾。

## 6. 验收标准

用测试页覆盖只有 bind、只有 visualModel、两者都有、两者都没有。真实商店改量结算、抽卡一次、背包使用、地图拖动，切出重进无多次触发。清点宿主中退出的 DOM 分支与重复 disposer。

## 7. 工作项

- [x] 迁移注册与页面绑定
- [x] 解除交互和视觉能力耦合
- [x] 用合成测试页及真实动作验证唯一绑定

## 8. 施工记录

0879/0881 基础上，商店、抽卡、背包、Play 和区域地图均通过页面自己的 bind 声明挂载（区域地图全局入口仍由独立控制器委托，当前相机在挂载释放时回收）。背包阅读位置随局部绑定回收，不再进入通用 Controller 的 DOM 分支。Play 的视觉源与初次挂载均来自登记页面；宿主只协调场景和原生运动。清理三个按 DOM 标记识别的动作分支、四个挂载识别标记查询、Play 的特供初始模型分支，以及无效的旧区域标记同身份检查。另修复旧运动回调先清 pending 再验身份的问题。

验收：TypeScript 通过；官方回归六组 33/33，通过四种独立能力组合、区域/通讯录、商店、抽卡及背包操作。浏览器与后续联验由 0887 统一完成。
