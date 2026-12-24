# Task 0779 · 隔离 Next 色彩输出与 Legacy 页面生命周期

状态：待验收

## 1. 任务目标与范围

保证页面结构与实际配色属于同一管线，保留 Next 色彩能力并停止向旧游戏页面输出兼容样式。

## 2. 当前实现

src/ui/controller/controller.ts 的 requestThemePipeline 直接调用 themeSession.refresh 或 handToLegacy。next-theme-session.ts 管理监听与 Portal。presentation/next-theme-vars.ts 同时输出语义变量与历史别名，next-render-plan.ts 可写圆角与边缘。检查 css/next-surfaces.css 对全局标记的依赖。

## 3. 目标设计

将用户选择和页面生效状态分开。新页复用 src/engine/theme-next 的 Scheme 与前景推导，以页面作用域提供必要颜色及可选背景素材。组件 CSS 决定造型和哪些部位绘制，透明布局不生成装饰。旧页不启动 Next 扫描、不注入 Next 别名或规则。新页不依赖 Legacy 变量与装饰补画。

## 4. 施工方案

追踪 nextTheme 的读取者，选择控件读偏好，刷新和浮层读实际归属。覆盖相同旧页切换偏好、跨页切换和失败恢复。清理旧监听、动态规则、根标记与延迟任务，阻止过期回调污染新页。核查独立主题实验入口，按真实消费者保留隔离代码，删除已无消费者的游戏兼容分支。

## 5. 依赖与施工边界

依赖 0778。核对 tests/ui/theme 下 theme-lab、theme-independence、theme-portal-transaction-0746、next-ownership-lifetime-0751。保持原有切换阻塞条件。不要重写配色算法或删除用户主题。

## 6. 验收标准

对比计算样式与运行时标记。旧页即使偏好 Next 也无 Next 绘制，新页改色不改变圆角和布局。跨页后旧回调和 Portal 无残留，失败后模式与可见页面一致。

## 7. 工作项

- [x] 收窄颜色输出并隔离样式
- [x] 验证切换、清理与失败恢复

## 8. 施工记录

普通游戏的偏好改为独立 `gamePagePreference`；`nextTheme` 仅继续服务独立编辑器实验，旧游戏页不再触发全局扫描或输出历史别名。`game-page-theme.ts` 由 Next Scheme 和 `chooseInk` 计算，合成可读的纯色语义表面；页面 CSS 自己决定造型，只有 Next 记录页及从该页打开的图鉴浮层收到 `--record-*`。切回旧页释放局部配方、缓存和已打开的所属浮层，旧页独立取色。保留主题实验室及编辑器原有 scanner 的测试，而把 `theme-portal-transaction-0746.test.ts` 的旧「正式游戏开启全局换肤」假设改成显式隔离旧 scanner 的测试入口，以保留真实事务回退保障，不把该入口开放给玩家。Chrome 证据中 html/#app 无任何 `--record-*`、无 `data-theme-next`；真实点击黄色配方后局部主色由蓝变黄、背景变化且卡片位置尺寸及圆角完全相同，关闭后还原。主题实验的配方只作当前页预览，未改变正式游戏主题或保存数据。
