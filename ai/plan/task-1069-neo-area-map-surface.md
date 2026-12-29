# Task 1069 · 提取游戏与 NEO 共用的 AreaMap 画布

状态：待验收

[[ai/initiatives/neo-area-map/README|NEO AreaMap 首期裁定]]

## 1. 目标与范围

让 NEXT 与 NEO 使用同一套地图首绘、交互基础和增量更新。

## 2. 当前实现

src/ui/components/map/next-area-map-page.ts 调用 area-map-workspace.ts 的 renderAreaMapSurface，连同 SVG 生成收藏、工具栏、详情与移动操作。src/ui/workspace/area-map-dom.ts 的 reconcileAreaMapDOM 也依赖这些区域。节点图片从 ctx.game.pics 读取。

## 3. 目标设计

共享画布只消费绘制所需的节点、边、资源解析、镜头与选择。沿用现有类型的必要子集。游戏会话仍持有历史、提交和移动。共享层仅报告节点命中与镜头变化，宿主决定行为。

## 4. 施工与迁移

先以 tests/ui/workspace/next-area-page-integration.test.ts 固定基线，再从原函数抽出 SVG 和局部协调逻辑，原游戏入口组合使用。复用 area-map-camera.ts 的坐标转换、拖动抑制点击和解绑。拆出必要的作用域样式，避免依赖 NEXT 祖先。

## 5. 依赖与边界

无前置。保留游戏节点样式、方向、条件及命令路径，不复制 SVG 模板或用隐藏游戏 DOM 适配编辑器。

## 6. 验收标准

验证夏莱办公室首绘、刷新、切图、返回与移动。无工具栏的独立容器同样可更新节点和边。两个画布同时挂载时 SVG 标记引用互不串用，卸载重挂后一次滚轮只触发一次缩放。

## 7. 工作项

- [x] 提取共享首绘与资源入口
- [x] 迁移画布局部更新、样式与镜头绑定
- [x] 验证原游戏调用方与独立容器

## 8. 施工记录

2026-12-29，基线 99af1a50。提取 renderAreaMapCanvas 与 reconcileAreaMapCanvas，保留 NEXT 宿主的工具栏、详情与命令。共享镜头和命中处理。NEXT 区域集成基线 35 项通过，独立容器测试覆盖双实例箭头、局部更新及解绑重挂。

联合回归 `npm test -- neo-area-map neo-entry next-area-page-integration other-pictures pic-gallery neo-controls`，6 个文件 56 项通过。全仓 tsc 仍受工程测试引用缺失历史基线影响。
