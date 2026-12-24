# Task 0810 · 将右栏强化接入常驻 Play 三栏

状态：待验收

## 1. 任务目标与范围

点击右栏强化后仍停留在 Next，同一局、同一聊天或区域详情继续存在。

## 2. 当前实现

next-area-page.ts 的 renderRight 使用 data-next-legacy-tool=enh；game-page-renderers.ts 的 areaPage.supports 限制 game 的 rightTab，核查 controller.ts、next-play-scene.ts、next-area-refresh.ts 的分流、更新与返回。

## 3. 目标设计

把设施和强化作为同一右栏两种内容。保留容器与资源组，选中态、按压和禁用沿用统一控件；设施、强化分别记忆滚动。复用 visibleEnhancementCardIds 的产品语义，按真实范围区分可用和已获。

## 4. 施工方案

先覆盖 game、area、聚焦设施下标签切换，再更新真实渲染与局部刷新。旅行后重新核对可见目标；处理空列表和选中项失效。不要仅放宽 supports 却仍渲染设施。

## 5. 依赖与施工边界

依赖 0809。未开放的管理动作在 0811 完成前保留可达路径。

## 6. 验收标准

切换不触发整页回退、聊天重播或整场涟漪。空态可切回，滚动恢复，区域变更无旧强化；Legacy 偏好仍走原版。

## 7. 工作项

- [x] 点击右栏强化后仍停留在 Next，同一局、同一聊天或区域详情继续存在。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

Next Play 支持 spot/enh 两个右栏标签，保持独立滚动键、条目展开与中栏 Spot focus；右栏 DOM 的 header/resource strip/scroll 持续存在，普通余额 Tick 只更新实际条目，标签和展开使用现有局部动效，不构成场景切换。真实浏览器 final 01/02/11：聊天根/HUD/三栏留存，强化在 Area 详情旁正常展示，native hover 保持正确选中色；正式集成测试 5/5 含标签滚动恢复、Legacy 日志和地图回退。
