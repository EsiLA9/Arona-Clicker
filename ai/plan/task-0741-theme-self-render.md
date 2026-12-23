# Task 0741 · 按节点类型向自渲染控件交付必要颜色

状态：待处理

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。给确实需要自行绘制的少数节点提供按类型裁剪的输入，使星图图形可以保留自己的几何和绘制逻辑。

## 2. 当前实现

src/ui/components/navigation/selector-graph.ts 生成 SVG 图标、路径与选中标记。next-theme-session.ts 对 data-init-select、data-global-enh-select 生成 paint:false 计划，next-render-plan.ts 在关闭背景绘制时仍会展开整份 nextThemeVars。普通顶栏的 SVG 已可通过所属按钮的 icon 与 currentColor 工作。

## 3. 目标设计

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

- [ ] 定义受限投影及字段归属
- [ ] 迁移真实星图节点与图形
- [ ] 验证白名单、降级和回收

## 8. 施工记录

待施工。
