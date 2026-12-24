# Task 0841 · 原地图视口接入中栏

状态：待验收

## 1. 任务目标与范围

让原地图在 Next 中栏得到完整且稳定的可交互视口。

## 2. 当前实现

components/map/area-map-workspace.ts 已有 renderAreaMapNode、renderAreaMapEdges。workspace/area-map-dom.ts、area-map-camera.ts、area-map-session.ts 管理画布与状态。

## 3. 目标设计

中栏只加匹配 Next 的边界、底色和既有工具外观。地图本体使用现有坐标、节点、连线、图层、镜头和命中机制。

## 4. 施工方案

把现有视口单独接入，核对容器可用尺寸、裁切及指针换算。布局变化沿用现有尺寸同步，避免外框缩放叠加相机变换。装饰不拦截输入。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-area-map/README]]。接续 0840。禁止新渲染器、新节点、边缘提示、重排地图或改拖动算法。

## 6. 验收标准

同一张图对照原页检查拖动、缩放、点击及已有跨图操作。改变窗口宽度和选中详情后无坐标偏差、重置或双重滚轮响应。

## 7. 工作项

- [x] 让原地图在 Next 中栏得到完整且稳定的可交互视口。
- [x] 同一张图对照原页检查拖动、缩放、点击及已有跨图操作。改变窗口宽度和选中详情后无坐标偏差、重置或双重滚轮响应。

## 8. 施工记录

将旧 area-map-workspace 的工具、SVG viewport、动作区抽成同一 renderAreaMapSurface，Legacy 旧框架与 Next 消费完全相同的节点、连线、固定 viewBox、地图命中、相机和输入代码；没有新增渲染器或修改 camera/hit 算法。area-map-dom 仅适配两种宿主的局部恢复位置，按现有 map:id 维持同一 SVG；Next 地图左侧事实刷新不触碰 viewport 或 pointer capture，地图选中、拖动、工具/镜头变化不触发整页涟漪。跨页按钮采用现有 data-next-wave-navigation，可见三栏使用原生转场裁切约定。

真实 Chrome 使用 native wheel/拖动，核对一次滚轮只改变一次 scale，第一次视口和 session 在目标切换、从1418×902缩为1280×720、推进 tick、更换蓝/黄主题后保留。镜头不重置，Legacy 实测相同 Base 地图亦可拖动/缩放。参阅 game-area-map-after 的02/05/06/09/10截图。跨图使用真实地图Demo自动化，遵从既有地图收藏准入；不改节点规则。
