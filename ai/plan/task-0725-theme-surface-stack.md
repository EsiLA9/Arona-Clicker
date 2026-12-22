# Task 0725 · 按宿主与状态解析表面和图层

状态：待验收

## 1. 任务目标与范围

让画布、面板和控件从同一份局部颜色与图层顺序获得绘制和分析输入。

归属 [[ai/initiatives/theme-surfaces/README|Theme III · 表面、图层与 DOM 输出]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/runtime/context.ts 的 hostInk 和 backgroundForHost 各自合并状态层，前者读取 background.themeVars。src/ui/controller/controller-theme.ts 另向 data-theme-scope 写局部变量。src/ui/presentation/theme-cascade-service.ts 区分语义底与显式空层。

替换 context.ts 的 hostInk、backgroundForHost 双重组层，退出 next-surface.ts 消费旧 BackgroundView 的路径。

## 3. 目标设计

resolveSurface(key,parent,spec,state,resources) 产出不可变 ResolvedSurface。表面键区分视图、宿主和实例。按父环境、局部和状态逐项求值。层按底至顶排序，同级重复 ID 报错，状态同 ID 原位换，新增追加，显式 order 中未列出的项保持相对顺序。

Linear 使用 CSS 角度制，Radial 的中心和色标位置为 0～1，旋转用度，scale 为正值，透明度 0～1。声明几何至少含形状、等半径像素值和倾斜角，装饰含线型、线宽、内距、透明度及 LayerColor。匿名层转换时补局部 ID。层组透明度在子层合成之后生效，不可逐层乘算。父环按实例隔离，回到本视图根环境并报告链路。

## 4. 施工方案

状态优先 disabled、active、hover、default。区分清底、无声明和透明覆盖。解析真实资源、色标、几何与裁切，缺资源降级留证。普通叠加逐层合成，渐变保留端点与中间样本，未知仅允许已知全覆盖不透明层消除。先算样本再调 0723。禁止从 DOM 反推父色。

## 5. 依赖与施工边界

0721 后构造，0722、0723 完成后联调。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

构造同 host 两实例、父环、缺父、局部深色、状态撤销、匿名层、重复顺序、旋转图片和失效 Pic。断言源层顺序、样本、几何、问题路径和兄弟实例隔离。快照中不能出现旧 View 或 DOM 对象。

构造白色根、深蓝子面板和引用子颜色的半透明按钮。检查分析和绘制来源相同。测试状态恢复、透明底、同 ID、缺图、重复 ID 和非法 URL。拒绝父级循环且其余表面可用。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 表面与图层解析
- [x] 局部合成及安全回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 复用既有 BackgroundView、资源校验和状态合并，Next 依据同一绘制列表与局部变量做采样。复杂混合、图片和无法解析的图层按未知处理。无独立递归表面树。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。


2026-12-23 · 云端独立求值实现已接入候选。原始表面声明位于 src/engine/theme-next/surface-contract.ts；Next 表面解析和实例树缓存位于 src/ui/presentation/next-surfaces.ts。表面键区分视图、宿主与实例；每个状态的同 ID 层原位替换，匿名层只在本地赋 ID，重复与非法资源报告问题。群组透明度先组内合成后整体与父样本叠加，不重画父层；图片、变换、渐变样本和混合模式按可信程度报告；只有确定全覆盖的非透明层消除之前的未知。前景按配方 textMin/controlMin 从共享样本求值，不读 CSS、DOM 或旧 BackgroundView。

npm test -- tests/ui/theme/next-surface-resolver.test.ts 1 文件 10 项通过（.test-artifacts/theme-surface-r1-summary.json、theme-surface-r1.log）。覆盖同宿主多实例、缺父、跨视图父级、环、局部继承、状态恢复、重名顺序、透明层、未知图层、缺失/不安全图片和逐表面缓存失效。独立真实 Chromium 夹具亦核对透明群组与父/子内容边界。完整游戏消费者接入及真实入口验证归 0728、0730、0731、0734；负责人尚未验收。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：逐层求值实测覆盖父子继承、透明/叠加、清空与禁用、渐变、资源缺失和同角色不同宿主；同一份表面结果用于前景和绘制。浏览器校验附宿主的视图、实例和提交凭据，不用静态配置代替。
