# Task 0723 · 按合成背景选择前景并报告可读性

状态：待验收

## 1. 任务目标与范围

在真实背衬上为正文、次要字、图标和控件边界选择可辨识的颜色，并明确哪些结果只能估算。

归属 [[ai/initiatives/theme-derivation/README|Theme II · 自动配色与可视性辅助]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/engine/core/color.ts 的 readableOnColor 在 #bbbbbb 上选白字，约 1.92。themeSurfaceInk 在 #0000ff 上选深字，约 1.79。src/ui/presentation/background-color.ts 将渐变压成均值并跳过图片。tests/ui/theme/header-brand-color.test.ts 覆盖顶栏随背景更新。

替换 context.ts 把实际前景降为 light 或 dark 的分支。background.css 当前用 !important 改回白或 #172033。

## 3. 目标设计

按 body、muted、icon、edge 分别返回 Ink。对每个样本先合成底及前景透明度，再取最小比值。未知值返回 null，区分估计与确定结果。保留达标首选，否则依次比较深浅、纯黑白及最小调色候选。固定色只报告风险。

纯色候选满足目标时优先保留原色，固定色即使失败也不得偷偷改值。对渐变报告采样范围，禁止把样本通过标为全域已知。保护底是显式绘制项，返回颜色、透明度与覆盖区域，不能仅返回 protect 布尔值。测量真实文本、SVG currentColor 和边界，禁用动画或等过渡结束后核对。

## 4. 施工方案

自动色仍失败时生成局部保护底，再次计算并保存前后比值。未知图像只在确定不透明背板覆盖时可声明保障。DOM 输出完整颜色与 alpha，禁止再映射成二值模式。

## 5. 依赖与施工边界

0720、0722 后用样本测试，0725 提供样本，0726 落地。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

浏览器在 #777777 上核对自动正文实际为 #000000 且比值达到 4.5，避免 #172033。另测 #bbbbbb、纯蓝、透明次字、未知图片、渐变两端、手动低对比、图标 3 和背板撤销。逐个核对实际 computed color 与求值结果。

两组反例选出满足目标的前景。透明弱文字重新评估，明暗两端冲突的渐变触发保护。用未知图片和强制低对比色验证诊断，移除图片后恢复普通选择。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 前景评估与补偿
- [x] 不确定背景和固定色回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · foreground 对样本比较透明合成后的最低对比度。surfaceInk 处理渐变色标及未知层。顶栏和自动宿主可加保护底。固定文字模式仍由原宿主优先处理，尚无逐控件固定色告警面板。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-22 · 云端接力：foreground.ts chooseInk 基于真正合成的背景样本比较半透明前景，保留达到目标的首选和所有固定色；不确定图像及冲突明暗样本使用明确的局部不透明保护底，返回保护前后最小比值和原因。foreground.test.ts 三项覆盖灰、纯蓝、透明文字、图标、固定失败、未知图片、冲突渐变和恢复。实际 CSS computed style、边界、图标及保护节点属于 0725/0726/0730 集成和 0734 验证，尚未视为通过。

定向验证：`npm test -- tests/engine/theme-next/color.test.ts tests/engine/theme-next/scheme.test.ts tests/engine/theme-next/foreground.test.ts --maxWorkers=1 --reporter=verbose`，3 套件、11/11 通过。此记录是独立计算层证据，不能替代实际界面、持久化及 0734 独立性验收。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：固定色不改写；已知合成色按采样对比，未知图片或明暗冲突时给正文、次要字、图标、边缘分别选前景或局部保护底。验收依据为 foreground、next-surface-resolver 及真实图片页面，不能据此声称逐像素验证每张图。

2026-12-23 · [[ai/plan/task-0735-theme-acceptance-repairs|0735 整改]] 复测候选 4bdd9b0b。夏莱顶栏控件样例核对正文、透明次字、SVG path 的 fill、实际边框及局部保护底。#777777 上正文为黑色，4.69∶1，图标和边界均为 3.63∶1。手动 #787878 保持不变并报告风险。未知图和冲突渐变的 21∶1 是保护底上的结果，原样本仍标 unknown 和 estimated。
