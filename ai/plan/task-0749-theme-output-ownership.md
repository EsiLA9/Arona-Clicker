# Task 0749 · 分离作用域、内容与表面输出并限制 CSS 写入

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-ownership/README|Theme VII · 控件视觉所有权与 CSS 边界]]。把传导、内容、自绘与表面计划解耦。没有部件授权的节点不取得通用写入权限，业务宿主的布局不受背景层数量影响。

## 2. 当前实现

collectNextConsumerPlans.compose 无条件 solve，paint:false 仍走 compilePlan。next-surfaces.ts 内部几何回退与 geometryAuthored 并存。next-render-plan.ts 可能为无底色宿主写 transparent/none，为复杂背景写 position/isolation，为禁用按钮写 opacity。next-theme-sheet.ts 限定可写属性，尚不能证明特定目标有权写该项。

## 3. 目标设计

保留关系记录和 sourceChains，按实际输出分流。结构节点无 ResolvedSurface、通用 RenderPlan、主题装饰、状态订阅和绘制租约。需要局部来源时优先在后续消费者投影，只有明确的文档根或独立变量边界可发不含绘制属性的 scope 差量，单独计数。禁止用空计划维持诊断。内容部件从所属表面取指定墨色、currentColor 或必要保护，原生输入保留浏览器交互。选择图、自绘图片及固定遮罩按实际采样和最小专用投影处理。无订阅 own 仍可查询所有权和业务状态。

在 resolveHost 之前判定角色。仅已授权表面选择 baseRole、层、几何和装饰。surface-contract.ts 的缺省几何保持未覆盖，明确 0 可清除允许的覆盖；内部计算默认值不授予外写权。半透明合成只在背景组一次，单层 opacity 只在单层，禁止整宿主归一为 1。自绘已合成样本禁止二次叠加，未知需标原因。前景保护按实际区域授权。

将写入拆成受限目标。共有变量走语义白名单。表面只写已授权背景、边界色、显式几何和保护。内容只接收对应部件值。定位、display、尺寸、padding、滚动、z-index、transform、isolation、整元素 opacity 与裁剪归模板或业务。复杂效果仅可施加到专属背景目标，固定定位上下文由模板预先提供。无背景权连 transparent、none、initial 与清空业务内联都禁止。禁止主题代管输入值、焦点、原生外观或任意 DOM 属性。

在 compilePlan 与 applyPlan/syncProjected 两端验证目标与字段，含 shorthand、长写法、伪元素匹配、样式变量间接影响和原值压制。无授权候选在申请规则前拒绝。跟踪自身实际写入，原值、优先级和后续业务改写按 0746 规则归还。

## 4. 施工方案

让绑定和诊断先能表达无输出，接通求解分支、专用内容投影及精确目标校验。同步调整 next-native-follow.ts、next-selector-plan.ts、next-theme-vars.ts 和 next-surfaces.css 的直接消费者。为增量路径提供明确的“移除旧输出”信号。

## 5. 依赖与施工边界

依赖 0748。保留共享 Scheme、统一前景状态、保护底、现有作者字段和 CSSOM 降级。不得逐宿主复制整表或为原生节点新增背景包装。

## 6. 验收标准

对无声明、显式零、仅墨色、仅边、仅自绘背景、复杂图层分别断言求值次数和写入清单。注入越权 position、opacity、任意属性和伪元素漏色负例。多层结构新增表面求解、绘制计划、规则引用均为零；边界变量另证必要性。检查真实输入框、SVG、焦点环及 0/0.4/1 背景像素。

## 7. 工作项

- [x] 分流纯关系、变量、内容、通用及专用输出
- [x] 限定几何与背景组实际写入目标
- [x] 补编译、写入双重拒绝及无绘制成本验证

## 8. 施工记录

登记、状态、部件所有者与实际 writer 已分离；没有视觉职责的结构既不创建 Surface/Plan，也不借用祖先回执。根变量、正文保护、真正表面、专用投影分别编译；写入前再核对授权及部件目标。原索引、增量求值、回执、部件与回收路径已适配可空输出。见 `next-visual-output-ownership.test.ts`、`next-ownership-writer-0749.test.ts` 与后续规模报告。


### 签准补充

部件 owner、类型和实际 DOM 目标在登记/关系阶段批准。writer 不凭“最近有计划的祖先”认领后代；专测表面→结构→自绘→文字，禁止祖先接管。结构可真无输出，不造空表面/计划、不使用非空断言；真实表面能同时投影变量和部件。此任务内同步适配索引、刷新、回执及直接会话消费者；不能把基本接线推到 0751。
