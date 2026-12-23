# Task 0741 · 落实三种绘制权限与自渲染投影

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。给确实需要自行绘制的少数节点提供按类型裁剪的输入，使星图图形可以保留自己的几何和绘制逻辑。

## 2. 当前实现

src/ui/components/navigation/selector-graph.ts 生成 SVG 图标、路径与选中标记。next-theme-session.ts 对 data-init-select、data-global-enh-select 生成 paint:false 计划，next-render-plan.ts 在关闭背景绘制时仍会展开整份 nextThemeVars。普通顶栏的 SVG 已可通过所属按钮的 icon 与 currentColor 工作。

## 3. 目标设计

### 控件主动接纳

按照 0745 的约束，专用控件使用制作方写好的绘制实现。数据包不能替换实现、填写 CSS 或指定目标 DOM。先消费 0738 的权限结果，再决定如何送给绘制者。follow 使用该类型的标准绘制。patch 只接管 take 列出的部件，其他部件仍可随主主题和状态改变。own 的默认主题写入集合为空，包括属性、变量、伪元素、动画、保护底及装饰节点。业务身份、无障碍、布局、交互和所有权边界标记仍由原系统维护。自控控件不申请主题值时，单纯换色不得重绘它。显式请求颜色时，只交付所请求的只读值，应用和撤销由控件自身完成。

```ts
interface PaintOwnership {
  themeParts: readonly PaintPart[]
  controlParts: readonly PaintPart[]
  requestedRoles: readonly Role[]
}
type BackingResult =
  | { kind: 'composite'; samples: Samples }
  | { kind: 'unknown'; reason: string }
```

以字段所有者表检查背景、效果、装饰、边界、正文、次字、图标和保护底。透明度归其所在背景组，不能被多个写入器相乘。自有底图按“接收背衬与状态 → 返回实际合成样本或 unknown → 决定前景与保护 → 一次提交”执行，禁止先改 DOM 再取色。composite 已含背衬，不得二次叠加。保护底跟所保护区域走，只有获授权者才能画。公共前景所需保护被接管时，由该控件确认实现或记录未解决风险。完全自控只报告风险，通用服务不强制改色。

明确四个最小实例。普通按钮无额外参数；只改标题色用角色或局部部件差量；卡片 patch 接管 background 和 backgroundEffect 后保留公共文字与边界；星图 own 可仅订阅颜色并独立绘制。另测不订阅任何主题输入的 own 子树，内部显式重新接入的按钮可恢复主方案，其他区域不受影响。

### 专用输出

由可信模板按节点类型登记专用投影。首个真实类型为星图节点。用判别联合限制输入，示意如下。

```ts
type GraphPaint = Readonly<{
  kind: 'selector-node'
  fill: Color
  edge: Color
  icon: Color
  label?: Color
  iconPlate?: Color
  labelPlate?: Color
}>
```

每一字段必须能指出实际消费部件。无标签或保护底时省略。业务身份、雾状态、选中和几何沿原路径传递。宿主只获一次解算后的必要值，按部件选择局部 CSS 变量、SVG 展示属性或绘制器参数中的一种。普通按钮内的 SVG 继续使用 currentColor。禁止向自绘节点交付整份 ThemeInput、Scheme、RenderPlan、任意样式对象或回调式主题查询器。

自绘背景提供与实际绘制一致的样本或明确 unknown，保护底由声明的绘制者实现。注册表列明目标、字段、写入与释放方式。类型缺失、请求未授权字段或必需部件缺失产生可定位错误并保留前一候选。包内容不能注册脚本或任意 CSS 属性。

## 4. 施工方案

先列星图节点、图标、选中标记和实际文字归属。将选中和未选中节点连接至 0737 实例，适配 0739 的独立输出分支。删除该节点的全量变量路径。验证撤销预览、局部替换、退出选择页能回收专用字段。

## 5. 依赖与施工边界

依赖 0738、0739，与 0740 共享状态和 CSS 约定。暂不建立通用 Canvas 引擎或重写星图。

## 6. 验收标准

以两个不同 Init 和一个全局强化节点验证同屏异色、聚焦、雾状态和重绘。断言实际写入键是声明白名单的子集，普通节点没有自绘载荷，真实路径和标记颜色匹配。删除可选字段后旧值消失，故障注入不得改变已提交图形、选择与相机。

## 7. 工作项

- [x] 界定三档权限、按需订阅和无输入自控路径
- [x] 定义受限投影及字段归属
- [x] 迁移真实星图节点与图形
- [x] 验证白名单、降级和回收

## 8. 施工记录

产品接线：`src/ui/components/navigation/selector-graph.ts` 的真实 SVG 节点与母图背景节点明确登记独立 renderer、业务状态与实例；`selector-page.ts` 在原地更新状态时保留 SVG 几何、相机和节点身份。由 0737/0738 统一实例、逻辑配色与实际背衬，不再为星图节点展开整份公共变量。专用 `next-selector-plan.ts` 仅输出 `GraphPaint` 所列属性：fill、edge、ring、icon、label、badge、check、badgeEdge 以及局部 iconPlate、labelPlate；无对应部件则省略值。对应 `selectors.css` 约束明确 SVG 部件；普通按钮仍使用通用投影。未知背衬时只在实际 icon / label 附近实现保护，不画全图保护层。非法模板、缺少部件与不可解析状态直接拒绝候选，保留前一计划。

验证：`tests/ui/theme/next-selector-paint.test.ts` 2/2，通过生产 SVG 模板生成两种 Init 与一全局强化节点，检查专用白名单、同屏配色差异、已拥有/迷雾态、图形 ID 和位置属性不变、可选保护值退出、错误模板拒绝。0738 森林/作用域测试提供 follow/patch/own、无输入 own 及重新接入的小模型验证。真实浏览器的双管线、同屏焦点/路径与退出回收，故障注入后图谱相机与选择状态保持等最终证据仍统一由 0744 补齐，不能以本阶段单位测试代替人工视觉验收。
