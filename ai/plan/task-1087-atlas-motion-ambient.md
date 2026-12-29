# Task 1087 · 为星座提供微闪、呼吸与流光三种轻动效

状态：待验收

[[ai/initiatives/atlas-motion/README|星座表现与节点切换动效]]

## 1. 目标

同一静态星座支持微闪、呼吸及可选流光及关闭。

## 2. 当前实现

src/data-services/contracts/area-map.ts 的 constellation 与 sourceBackdrop 分别配置。src/arona-clicker/content/world/atlas-maps.ts 的全能基建可同时展示两方向。

## 3. 目标设计

两处共享可选 motion 枚举 still、twinkle、breathe、glint（可选）。旧数据缺省目标微闪、回望呼吸。微闪为少数星芒错峰 4–7 秒轻亮，呼吸为主星光晕 6–9 秒透明度缓变，流光为每 9–14 秒沿一条已有星线掠过一次短光，约 0.8 秒。无边时只轻亮主星。每组只用一种，星核常见、位置不动。

## 4. 施工与迁移

从声明、校验、作者版本到展示快照贯通枚举，按 schema-sync 生成检查 Schema 并验证 ZIP 往返。Base 用入口微闪和回望呼吸，流光用同一真实地图夹具验证。用稳定局部键错峰，复用 CSS 或 WAAPI。area-map-dom.ts 的协调不可因运行时相位重建星座。

## 5. 依赖与范围

依赖 1086。无全局逐帧循环、逐星计时器、新设置页或额外授权。离页暂停，卸载和撤权清理，减少动态效果时立即静态。

## 6. 验收

验证全部已交付枚举值、缺省及非法输入。录制至少两个最长周期，检查不同步闪烁、不全灭、无移动假象。购买刷新、缩放和选择不重置未变星座，隐藏页和重挂无累积。

### 景深协作与验收

与 motion 同批为 constellation 和 sourceBackdrop 加入可选 depth 枚举 flat、near、far、distant。缺省分别 near、far。同步两端校验、投影、Schema 及 ZIP 往返。still 只关闭常驻光效，flat 只关闭景深。验证旧包缺省与非法值。1091 负责实际镜头响应。

## 7. 补充实施与回归要求

**先修协调再开动效。** workspace/area-map-dom.ts 当前对回望做 isEqualNode 和 replaceWith，对预览按子元素序号替换。改为按画布实例、当前图、方向及已有 data-preview 三元组定位，回望补来源图和入口落点身份。只比声明内容，排除运行时 transform、亮度和动画属性。增删或重排其他星座时保留未变组及星核对象和动画进度；同键局部更新几何，异键或撤权才释放对应资源。避免全层 innerHTML、每帧重建与整棵运行 DOM 比对。

回归记录实际元素引用与动画时间，连续触发无关刷新、重排、主题切换和镜头更新，确认相位不归零。两方向分别测试 still + far、twinkle + flat 与各自缺省。系统偏好运行中切换要能停用并恢复，无重复监听。若暂缓 glint，同步收窄枚举、验证与样例并明确记录，禁止对外接受无实现的值。

## 8. 施工记录

目标和回望分别投影 motion/depth，四种星辉、四种景深；生成 Schema，双方向非法值与 ZIP 往返验证。按局部键维护星座与星点；实测20次换选及刷新后对象和动画相位不变。默认微闪采样26秒、呼吸18秒；作者变体流光26秒、回望静止。

详细证据和待验内容见 [[ai/initiatives/atlas-motion/acceptance]]。
