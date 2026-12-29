# Task 1071 · 接入 NEO AreaMap 中栏与通用顶部栏

状态：待验收

[[ai/initiatives/neo-area-map/README|NEO AreaMap 首期裁定]]

## 1. 目标与范围

从原有目录直接打开 NEO 地图，保留完整画布空间。

## 2. 当前实现

src/ui/workspace/entity-routes.ts 已区分 areaMaps 和 maps。entity-workbench.ts 的 supportsNeo 尚未包含 areaMaps，pic-preview.ts 已示范专用预览的挂载。

## 3. 目标设计

沿用三栏、实例、主题与通用标题区，显示类型、名称和已有状态。下方画布填满可用空间，首次有有效尺寸时适配全图。加载、空图和版本不可用分别在原位说明。

## 4. 施工与迁移

接入 supportsNeo 与实际列构建、挂载、更新、销毁路径。复用通用顶部栏结构，移除该 NEO 分支的通用字段表单。容器调整只更新可视尺寸；离开时释放观察器、镜头绑定和资源。

## 5. 依赖与边界

依赖 1069、1070。保留其他实体及原有非 NEO 编辑路径。禁止额外地图工具栏、悬浮工具组和游戏事件接管。

## 6. 验收标准

从目录打开 areaMaps，核实只有一条顶部栏。收放左右栏无溢出或遮挡，滚轮以鼠标位置缩放，拖动结束不误选。切换实例再返回无重复绑定。确认玩法地图和 Pic 原行为不变。

## 7. 工作项

- [x] 接通实体路由与中栏
- [x] 处理尺寸、加载和销毁
- [x] 验证宽屏三栏与相邻实体

## 8. 施工记录

2026-12-29，基线 99af1a50。NEO 中栏沿用工作台标题和实例生命周期。SVG viewBox 随容器自动适配。浏览器从高级编辑器 → NEO → IAS → 区域导航图进入夏莱办公室，修复首次直接进入时缺少地图样式的问题。复测四节点三条连线、缩放、平移、选中、左右栏宽度调整及阿比多斯往返。Pic 走自动化回归，玩法地图未单独实机复测。右栏留待 1072。

联合回归 `npm test -- neo-area-map neo-entry next-area-page-integration other-pictures pic-gallery neo-controls`，6 个文件 56 项通过。全仓 tsc 仍受工程测试引用缺失历史基线影响。
