# Task 0883 · 星图与全局强化采用明确的宿主身份

状态：待验收

## 1. 任务目标与范围

让星图、世界线概览和全局强化选择的实际挂载身份与主题、导航、资源管理一致。

## 2. 当前实现

controller/controller-panels.ts 的 renderSelectorPage 无论偏好均构造 legacy/game。controller/controller.ts 的 gamePageRenderer 通过查询 data-next-selector-page 纠正，另有 selectorRecipe、selectorPalette 与 selectorColorCache。navigation/selector-page.ts 和 next-selector-paint.ts 已负责原图与本地绘制。

## 3. 目标设计

在现有挂载记录中明确表达选择页宿主、实际渲染器、当前选择种类与来源。允许启动时没有正式游戏路由。星图、子图和进入前概览是同一宿主的合法状态。让工具栏、主题工具、回退提示、背景接管及销毁读取同一事实。

## 4. 施工方案

从启动、游戏返回星图、全局强化与概览重绘四处接入。核对初始 kind 与选中 id 同源，检查 global-enh 使用强化目标。将选择页特有绘制、缓存与释放留在选择页实现，纳入统一交接。删除伪造 legacy/game 描述及通过 DOM 覆盖 getter 的补丁。处理进入前旧背景、图层和菜单清理。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0882。沿用现有选择页相机、图形、导航历史、默认背景和 HUD 锚点。无需伪造完整运行中 Workspace。保留 Legacy 选择页及无返回来源的启动页行为。

## 6. 验收标准

跑 0879、lobby-selector-mount 与 next-selector-paint。核对初始挂载、子图、概览取消、正式进入、强化选择返回、切主题、显式 Legacy。记录的身份与实际画面一致，无旧色、双重背景、重复 HUD 或过渡时短暂回退。

## 7. 工作项

- [x] 统一身份来源
- [x] 迁移主题缓存与退出交接
- [x] 删除伪造状态并回归双向路径

## 8. 施工记录

选择页以同一个挂载宿主的 selector 记录与普通 Workspace 互斥，记录实际 renderer、偏好、入口来源和当前选择/概览；不再伪造 legacy/game，也不借 DOM 检测覆盖 renderer。准备阶段共同解析真实节点 kind/id 后才取颜色输入并生成独立根元素，全局强化不再使用 Init id。选择页自身拥有配色缓存、临时配方、背景与画布绑定的生命周期，退出时释放真实对象；切换页面/管线时同步清退诊断预览及残留弹层，回退由真实来源限制。视图转换与地图算法保持原有实现。注入 Native 绑定故障时释放部分装配并恢复可操作 Legacy，保留 Next 玩家偏好。

验收：首轮七套 36/36，覆盖 Init、全局强化、通讯录及设置往返、显式 Legacy、画布及其绘制；补充绑定故障后针对三套 20/20。新增断言验证真实宿主独立于表现标记、全局强化首帧 focusId、旧图节点失效、HUD/背景唯一、故障后的有效 Legacy 和 Next 重试。浏览器证据在 0887 联验。
