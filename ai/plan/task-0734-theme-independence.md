# Task 0734 · 验证 Next 在旧视觉服务禁用时独立运行

状态：待验收

## 1. 任务目标与范围

证明 Next 从冷启动到退出均可脱离旧视觉决策，阻止未授权的跨管线依赖回流。

归属 [[ai/initiatives/theme-proof/README|Theme V · 现有主题转写与手动验收]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

scripts/check-browser-adoption.mjs 的 --next-theme 和 scripts/browser/editor-theme-proof.mjs 先启动旧版再切换。源码分支存在不能证明冷启动独立性。

## 3. 目标设计

增加仅测试可用的启动注入，创建 UI 前直接选择 Next。记录被调符号、栈、场景、实例和阶段，在旧决策入口调用前计数并抛错。捕获异常后仍检查累计次数。生产默认和用户偏好不变。

在测试构建的模块装配边界安装阻断，覆盖静态别名、转导出、动态导入与提前缓存的引用。对照组保留一次通过真实组件触发的旧调用，断言报告能定位消费者。每个正例同时记录 Next.prepare、commit、目标计划数和命中的实例，不能通过未渲染或缺资源跳过。对照进程允许 Legacy，独立进程从入口至销毁不得解除阻断。

## 4. 施工方案

同时检查静态传递导入和运行时调用。覆盖 RuntimeThemeManager.resolve、ColorSystem.runtimeTheme/selectorBaseTheme、deriveThemeTokens、resolveTheme、buildThemeTree、buildThemeVars、resolveThemeNodes、旧级联、backgroundInkService、buildBackgroundView、buildPresentationView、renderBackground、renderPresentationHostBackground 及编辑器旁路。共享文件按符号拆分，禁止整文件豁免。测试跑真实 UI 和内容，禁止替换被验收的 Next 实现或预造结果。

## 5. 依赖与施工边界

先于业务改接建立红测，记录 31bdf0fa 的失败样例。最终以 0724、0728～0731、0733 的真实消费者为准。切换对照与 Next 冷启动分进程，切回 Legacy 后明确解除阻断。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

负对照主动触发旧函数和经转导出的间接调用，各自必须被捕获。正例包括冷启动、选择页、三栏、浮层、两张卡、角色与剧情重播、编辑预览、配方调节、恢复和销毁。每个场景断言可见内容、事件及完整颜色，旧调用为零。报告列未执行分支，漏跑或吞错均失败。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 旧调用清单、阻断器与负对照
- [x] 独立启动与全场景零调用报告
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录


本轮验收线索（待人工查看，不代表同意退役 Legacy）：保留起点 31bdf0fa 的真实失败，第一条是选择页调用 ColorSystem.selectorBaseTheme。新冷启动从 UI 建立前武装到销毁；独立 Legacy 对照捕获直接、缓存/转导出、动态导入和真实组件 4 种故意调用。两进程分别走到销毁；跨世界线重播未移动玩家，销毁后图层、提交凭据和管线标志消失，迟到绘制被拒。具体静态路径、栈、逐实例凭据与高清截图随包。

2026-12-23 · [[ai/plan/task-0735-theme-acceptance-repairs|0735 整改]] 复测候选 4bdd9b0b。测试用历史源插件同时处理解析和加载，--theme-baseline 须在 31bdf0fa 命中 ColorSystem.selectorBaseTheme 才返回成功，报告的 expectedBlock 留下首个阻断栈。冷启动与对照各完成 11 个场景，冷启动旧调用 0，静态路径 0，对照捕获 4 个故意调用。--theme-adoption 单独从 41b776de 切至候选，原采用记录连续重载两次通过。
