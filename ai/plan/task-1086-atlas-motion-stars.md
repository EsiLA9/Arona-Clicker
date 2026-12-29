# Task 1086 · 重绘目标星座与来源星座的星点和星线

状态：待验收

[[ai/initiatives/atlas-motion/README|星座表现与节点切换动效]]

## 1. 目标

让目标预览和来源回望在静止画面里也像远处的星座，前景可操作节点仍最醒目。

## 2. 当前实现

src/ui/components/map/area-map-layers.ts 的 renderConstellation 用半径 6/4 的实心圆和直线。components/navigation/selector-graph.ts 的 backdrop 也调用它。area-map.css、next-selector-page.css 和 selectors.css 的整层描边会覆盖细节。

## 3. 目标设计

共用一套 SVG 星点。锚星用锐利亮核、短四芒和一层柔光，伴星以小亮点为主，少数次亮星带短芒。中倍率参考核半径 1–2px、主星 2–3px、芒长 5–8px。细线 0.6–1px，入星辉前渐弱或留隙。跨图连接更淡，保留锚点和曲线。浅底用主题深青核心加亮芒，深底用浅冷白。

## 4. 施工与迁移

保留位置、边及可见集合，按稳定键分配明暗，禁止添加假节点、标签、圆框或随机星尘。区分星线、星核、光晕及连接标记，收窄三处 CSS。避免逐星模糊滤镜，检查缩放后线宽和重叠。

## 5. 依赖与范围

基线 efeda88d。遵循 ui-style/visual-languages/game-ui/patterns/selector-graph.md。保持 aria-hidden、无命中，不增加主题宿主。

## 6. 验收

关闭动效对照全能基建入口和子图回望。浅深主题及 0.4、1、2.2 倍均分得清主星、伴星与可点击节点。星点数量和有效边与输入一致，单星、短边、同位置无异常。

### 景深协作与验收

预留独立的星体组与跨图连接标记。内部边与星点共用 1091 的空间变换，星辉透明度与外层几何分离。

## 7. 补充实施与回归要求

**首屏空态修复列为本项交付条件。** area-map-workspace.ts 在 SVG text 写 hidden，area-map-dom.ts 在刷新时同步。隐藏规则位于 utilities/surface-styles.ts 按需加载的 area-map.css，而 game.css 直接引入 next-selector-page.css。先从全新页面直接进入星图复现，核对样式加载和计算值。将最小必要规则放在首绘即可用的共享入口，或在首绘和协调时直接同步 SVG display。不得依赖先打开区域图、延迟补救或永久隐藏空态。新星点样式也须首屏可用。

验收冷启动有节点、真空图、空→有→空、切子图和返回。检查可见前景节点数与空态一致，背景星星不计入。非空从首帧起看不到提示，真空仅显示一份；普通地图和 NEO 也要复测。为 1087 提供稳定星座组、星点键与独立连接标记。

## 8. 施工记录

将星座统一为独立 SVG 核/芒/晕、低亮星线及外部连接；修正共享画布首次绘制和刷新时的 SVG display。真实冷启 9 节点、空态 none；浏览器夹具双向切换 0/block→9/none→0/block→9/none。

详细证据和待验内容见 [[ai/initiatives/atlas-motion/acceptance]]。
