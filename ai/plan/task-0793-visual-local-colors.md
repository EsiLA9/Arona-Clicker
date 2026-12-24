# Task 0793 · 建立页面、实体与浮层的局部配色规则

状态：待验收

## 1. 任务目标与范围

在统一页面配色下支持区域和设施局部主题。单个设施强调色能独立变化，其兄弟、其他页面和编辑器保持各自颜色。

## 2. 当前实现

src/ui/workspace/game-page-theme.ts 的 buildNextPagePaint 读取 ctx.next.root；runtime/context.ts 的 createNextUIContext 调用 makeConsumerTheme。查既有实体解析、ConsumerThemeCache、controller.ts 的 applyMountedNextPageTheme、gamePagePortalDecorator 和预览入口。核实 Area 是否已进入根方案，避免叠加两次。

## 3. 目标设计

沿现有 Scheme、Recipe 与 chooseInk 派生有限语义色。页面根提供默认值；仅有实际差异的区域主图文字层、已揭示设施卡声明局部覆盖。没有局部声明则继承，撤销后清掉之前自己写入的键。优先采用引擎已解析的来源顺序，写明显式实体色、父级与临时预览如何协作。用一个真实设施消费者证明该规则。

前景与实际承载底色成对变化。图片上方使用组件定义的稳定遮罩或可读底板，不能把未知图片按纸白计算。SVG 继承 currentColor。页面浮层跟随页面，确属实体的浮层跟随触发源的有效颜色，来源消失时关闭或转交给明确的新拥有者。

## 4. 施工方案

先核对 tests/ui/theme/next-control-scope.test.ts 与 next-game-page-handoff.test.ts。将计算和写入分开，支持 0796 先准备后提交。只写差异，不修改布局，不清理其他组件的自有变量。检查切区、预览取消、内容修订后的缓存键和失效。

## 5. 依赖与施工边界

依赖 0791～0792。保持当前无局部配置时外观，禁止全量 DOM 扫描与 Legacy 别名回流。主题工具不增加新的作者入口。

## 6. 验收标准

同屏两张设施卡局部色不同，切换其中一张时另一张和 HUD 不变。覆盖清除覆盖、预览撤回、浮层打开中换色、无图及深浅背景。检查计算样式、可读前景、节点引用和布局，返回 Legacy 后无残留。

## 7. 工作项

- [x] 核对根与实体的实际来源
- [x] 接通区域、设施及浮层颜色
- [x] 验证继承、取消与隔离

## 8. 施工记录

- game-page-theme 基于既有 ColorSystem、Scheme、ConsumerThemeCache 计算语义画笔；页面根提供默认。Area 已进入根方案时不重复叠加；有不同的实际实体/Host 颜色时只在相应图层、设施卡写差异，撤销仅清自己的键；实体浮层从其真实入口取得有效颜色。非本设施不重算其业务内容，根与兄弟不互相覆盖。
- 图片是未知真实背板，标题保留稳定成对底色/字色；无图仍使用本来几何。Spot 与 Portal 的作用域标记不改变三栏几何。未揭示不设置局部实体主题。Try/取消预览仍走原 ThemeTool。
- 真实 GameInstance 局部色 2/2（两个不同 Spot、清除、Area 根去重、对比度及不同 Host reach）；正式支付 2/2、Legacy 招募事务 8/8、实际 Next portal 2/2（支付、右栏/中栏招募，入口退役与来源不能互相替代）。真实浏览器测试专属数据两张设施颜色、全局黄/蓝撤回及动态图片均有截图。
