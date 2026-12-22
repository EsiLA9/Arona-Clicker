# Task 0726 · 共享表面求值结果并按需绘制 DOM

状态：进行中

## 1. 任务目标与范围

让简单控件直接使用现有元素，复杂装饰按需增加节点。刷新主题时保留业务交互。

归属 [[ai/initiatives/theme-surfaces/README|Theme III · 表面、图层与 DOM 输出]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/presentation/background-service.ts 的 renderBackground 逐层生成 div。outer-background.ts 在 body 下维护画布。src/ui/controller/controller-theme.ts 的 refreshPresentationHostElementsIn 替换背景，src/ui/css/background.css 管理装饰和内容关系。

替换 background-service.ts 的单层特判、controller-theme.ts 的 outerHTML 比对及 localSurfaceVars 向上扫描。

## 3. 目标设计

compilePlan(surface) 生成带身份与指纹的 RenderPlan。纯色和单渐变直接写宿主，多背景按 CSS 顶到底反序，仅在等价时合并。独立透明度、旋转、遮罩或装饰需要分层时写明原因。applyPlan 只变更计划拥有的属性与装饰，业务子节点和事件保持。

DecorationPlan 以 layerId 和 kind 为键，kind 限定 background、plate、stroke、asset，含样式、资源句柄和层序。文字和可点击内容不得进入装饰子树。上次计划由挂载点持有，比较旧新键集删除消失项。指纹仅作快速判断，复用前核对修订和实例。严禁用 DOM 序列化结果、outerHTML 或遍历祖先样式决定是否刷新。

## 4. 施工方案

缓存包含父样本、作用域、配方、资源版本、状态及几何。按失效子树重算。卸载清除持有键、伪元素和监听，保护非本服务样式。禁止无变化时重建 HTML 再比字符串。

## 5. 依赖与施工边界

0725 和 0723 交付后，先独立挂载夹具，再由 0728 接 Controller。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

MutationObserver 覆盖整棵宿主树和 body 背景，重复计划零节点及属性变化。纯色、单渐变无额外绘制节点，多背景截图与顺序一致。改变 A 只更新 A 及有依赖的后代，B 节点和焦点不变。

在浏览器核对纯色无额外层、多背景次序、透明度不影响文字、图片缺失及 hover 复原。重复应用相同计划没有新增节点或样式写入。结合 tests/ui/theme/header-brand-color.test.ts 验证原品牌节点保留。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 最小 DOM 输出
- [x] 局部差异更新与退出清理
- [ ] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

复审返工待施工。下列为 31bdf0fa 时的原型记录，仅作复现依据，不代表本轮验收通过。

523de452 · 单纯色宿主可省去内部绘制层，其他图层保留现有几何与装饰。相同根样式跳过写入，相同背景保留节点。复杂多背景尚未压成 CSS，局部宿主仍需扫描。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。


2026-12-23 · 云端独立绘制实现已接入候选。src/ui/presentation/next-render-plan.ts 将解析后的同一层序编译为 RenderPlan，纯色与等价多背景走 CSS（CSS 较上层在前）；变换、组透明度、混合或单图透明度用按 layerId/kind 复用的装饰层。原始 inline 值与优先级仅为写入所有权/回滚保存（不参与配色决策），离开时清除自己拥有的键，业务节点与焦点保留。前景保护只施加到明确命名的局部文本元素，不对整个宿主盖白层。

npm test -- tests/ui/theme/next-surface-resolver.test.ts 1 文件 10 项通过（.test-artifacts/theme-surface-r1-summary.json、theme-surface-r1.log）。首次 Chromium 路径包装器失败，改用本环境可用的 Chromium/CDP，在独立真实浏览器测试页中通过：纯色 rgb(255,0,0)，CSS 90° 半透明渐变在黄底之上，装饰组 opacity=0.5 业务按钮 opacity=1，body 子树重复同一计划 MutationObserver=0，改变背景后业务焦点保留。保存 .test-artifacts/theme-surface-fixture-cdp.log、theme-surface-fixture.png、theme-surface-fixture.html、theme-surface-fixture-run.mjs。此证明不替代游戏入口；真实整场景、旧品牌头部回归和 0734 禁用旧服务验证仍由联合验收完成。
