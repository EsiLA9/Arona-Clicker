# Task 0738 · 按传播范围衍生配色并独立合成背景

状态：待处理

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。让普通控件复用一次主主题解算，并精确执行 self、group、subtree 的颜色传播和边界恢复。

## 2. 当前实现

src/engine/theme-next/scheme.ts 的 resolveScheme 按角色合并 local、parent、init、system。src/ui/presentation/next-consumer-bindings.ts 的 makeConsumerTheme.resolveHost 同时用 parent 取得 scheme 和表面。src/ui/presentation/next-surfaces.ts 的 resolveSurface 再按背景样本选择 Ink。直接传整份 parent.scheme 会带入已经到期的来源。

## 3. 目标设计

每个视图持有一个主方案引用和按修订索引的局部来源。每个节点保存生效来源链、交给子级的来源链、有效 Scheme 引用、实际背衬引用及诊断。来源项保留发起实例、groupRoot、reach 与可重新应用的原始配色。相同链共享不可变结果。

进入节点先剔除过期项，再按从外到内的顺序应用实体和该宿主自己的局部块，内层优先。self 参与自身求值后不导出。group 仅在 groupRoot 不变时有效。subtree 穿过任意层级直到独立根。到期后从仍有效的前缀重新应用后续声明，严禁把继承所得的整份 Scheme 当成本地声明再次传播。无新来源节点直接复用有效方案。维持逐角色本地显式、本地衍生、可见父项、Init 显式与衍生、系统默认的顺序。状态补丁与局部保护底只属于当前表面。

表面解析显式接收有效方案和物理背衬样本。先求配色，再合成当前图层，最后决定 body、muted、icon、edge。透明子控件可以继承蓝色主题同时使用红色父表面的背衬。每个图层只合成一次。

## 4. 施工方案

将来源过滤和组合做成无 DOM 的纯函数，扩展 SurfaceResolver 缓存依赖。接通真实会话，诊断能还原某角色在哪个实例引入、为何停止、实际按哪个背景选字。禁止按每个按钮重新求根方案。

## 5. 依赖与施工边界

依赖 0736、0737。沿用现有 Recipe、色彩运算、固定色风险与未知图片规则。多人协同主题只保留来源身份与组合次序。

## 6. 验收标准

蓝根下红 A、同组 B、新组 C、末端 D、相邻 E 依次得到 self 红蓝蓝蓝蓝、group 红红蓝蓝蓝、subtree 红红红红蓝。另测红 group 内绿色强调 subtree 越界后主色恢复蓝、绿色强调保留，红 subtree 内绿色 self 的孙级恢复红。插入十层布局包装不影响结果。对百个无覆盖节点断言主方案只求一次且引用相同。

## 7. 工作项

- [ ] 实现来源过滤、重放与共享
- [ ] 分离主题继承和物理采样
- [ ] 验证嵌套越界、透明子级与求值次数

## 8. 施工记录

待施工。
