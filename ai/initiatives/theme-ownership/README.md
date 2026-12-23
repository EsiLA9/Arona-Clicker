# Theme VII · 控件视觉所有权与 CSS 边界

## 为什么立项

作者给设施或故事区换色，应该能预见哪块底板、哪段文字会变。制作方把按钮包进滚动容器，按钮不能因此换掉配色来源，包装层也不能突然出现底板。用户在 Legacy 与 Next 间切换时应保留布局、输入和交互现场。目标是减少意外着色和无效工作，沿用现有配色算法与数据包。

基线 `90be3f43c5c510444f5be87de837c987493c8710`，含 [[ai/plan/task-0746-theme-controls-repair|0746]]。原阶段保持待验收。本轮只完成核实、设计裁定和任务登记。下述实测用于建立整改基线。

## 现状链路

```text
作者 ThemeDef / ColorGroup / PresentationHostDef
  ├─ Legacy  ColorSystem → controller-theme.applyTheme
  │    ├─ root.style 语义变量 → applyThemeScopes 内联差量 → 组件 CSS
  │    └─ createUIContext → renderUIHost / renderHostDecoration
  │       → refreshPresentationHostElementsIn / refreshBackgroundElements → 背景子层
  └─ Next  selectThemeInput → compileContentTheme → 主 Scheme
       NextThemeSession.prepare / local → collectNextConsumerPlans
       → placementEdges → buildControlForest → scopeAt / resolvePaintOwnership
       → resolveHost → resolveSurface → compilePlan 或专用投影
       → NextPipeline.commit / replace → applyPlan → syncProjected
       → next-theme-sheet 共享变量规则 + next-surfaces.css + 装饰子层
两路最终共同受到组件 CSS、内联值、伪元素、祖先合成及业务后写的影响。
```

`src/ui/runtime/ui-host-registry.ts` 的 UI_HOST_REGISTRY 通过 presentation-targets 提供语义目标、种类、父目录和可编辑性。这里的 parent 不能描述同一个设施在两栏中的两个实例。Next 主要从宿主标记和显式 placement 收集实例，另有 selector、preview 和弹窗适配。两路都缺少从模板到最终写入者的一致授权。

- Legacy 的 `presentation-service.ts` 中 renderUIHost 无条件请求背景装饰，useHostGeometry 只控制外框变量。实际有无装饰还取决于声明与渲染函数。检查 CSS 时区分布局、原有产品底色、Legacy 专属强制色和 Next 规则。禁止用删除全部组件样式的方式求一致。
- `next-consumer-bindings.ts` 默认 standard 即 paint，resolveHost 以名称和后缀添加语义底色，templateCapabilities 从标签、类和后代推断能力。即使 paint 为 false，常规路径仍求表面并编译计划。无背景也可能写 transparent 和 none，覆盖原值。
- `next-control-relations.ts` 已校验显式引用和三类环。隐式逻辑父、背衬和样式父仍经常共用 nearest。登记允许显式 styleParent，`next-render-plan.ts` 的 inheritedValues 却独自沿 parentElement 比较。此处为潜在分歧，尚未证明正式模板已传入错误的显式样式父。
- `surface-contract.ts` 允许省略 geometry。`next-surfaces.ts` 的内部圆角回退为 8，geometryAuthored 已阻止常规无声明外写。实际越权还来自静态 CSS、背景堆栈引发的宿主定位和禁用态整宿主 opacity。背景组与内容已有分层，应保留。
- `next-pipeline.ts` 已有局部增删、失败恢复和 suspend，`next-control-index.ts` 已有来源、背衬、样式等反向关系。当前 binding 假定有 surface 和 plan，receipt 依赖 writer。有必要使这些记录可独立存在，保留原事务边界。

## Chrome 基线与裁定

使用仓库浏览器入口、隔离资料目录与真实 /game，读取生产回执、实际 DOM、computed style 及 adoptedStyleSheets。另用受控探针增加一个 none 列和一个包装层。临时原始记录在本机 `.test-artifacts/vii-detail.json`，正式可复现测试由 0747 提交。以下数字是观察值，不作硬编码验收常量。

| 现场 | Legacy → Next → Legacy | 裁定 |
|---|---|---|
| 办公室自然出现的旁白 span | 透明、0 圆角、0 内边距 → rgb(249,252,255)、6px、3px 9px → 恢复 | story.ts 同时给内容标 host 与 ink，background.css 开头另加几何。默认改为内容，保留真正需要的保护底 |
| 正式 renderWorkspaceColumn 构造额外 rightPanel.spot，surface 为 none | 无 Next 装饰 → 与同名 panel 一样出现堆栈、定位、隔离和规则 → 回收 | 280×120 夹具位于 (25,200)，(155,280) 像素 #32141e → #e9e9ed → #32141e。Next @stack 透明度 0.92，底层 @semantic-base 为 rgb(249,252,255)。默认办公室三列实际皆为 panel。反例验证模板能力丢失，不宣称三个正式面板均误画 |
| 配色按钮外临时加标记 shell 并给按钮 sticky | 包装底色 rgb(30,40,50) → 透明 → 恢复。按钮 sticky → relative → sticky。三条父边从 header 一同转向 shell | 可复现的布局与业务底色覆盖，即便最终回切成功也属于越权 |
| 选择页 shell、workspace、workbench | 同名 selector，前两处透明，workbench 自带边框与 22px 圆角。均能读到 108 个计划变量，样本没有自身规则标记 | 诊断展开变量不等于 108 项内联写入。保留模板自有外观，减少空计划 |
| 设施招募 own/subtree，沿用 0746 工作稿 | 弹窗打开后切 Next，overlay 逻辑父为 card.action，背衬与样式父均显示 global，面板与按钮有回执，公共 vars 为零。回切清空受管表 | 保留固定自绘与发起者，验证 global 的画布和文档根是两个实例 |
| 页签区 | 两路都有预期视觉。workspace-controls.css 已声明底色、底部分隔与装饰互斥 | 保留可见页签条，内部 switch-tabs 只排版，单个 tab 独立绘制 |

办公室 Next 48 个登记计划中 28 个含 position、29 个含 isolation、2 个含 opacity、0 个含 border-radius。18 条 adopted 规则供 113 个带规则标记的元素使用，回切两项归零。计划字段数不代表同数量的可见变化。现有证据支持修复默认授权，不能推断所有容器都画错或 CSSOM 已普遍泄漏。

独立复跑 `--next-theme`，1280×720，预热两轮、正式十轮。首挂、整页单色、空刷新、局部声明、切 Legacy、切 Next 的提交中位分别为 58.40、17.50、0.50、4.90、27.45、56.25 ms。空刷新首个正式样本扫描、求解和 writer 均为零，局部声明访问 15、求解和写入各 10。保留这些路径，另测去掉空计划后的全量成本。

## 统一模型与取舍

保留一份会话实例表。六个问题各有权威来源，不建立六套可变树、六份生命周期或一个通用 CSS 编辑器。

```text
原始声明与修订 ──按逻辑边和 reach 重放──→ 有效 Scheme / policy
模板意图 + 实例能力 + 有效策略 ──────→ 每个部件的实际写入者
实际背衬边 + 自绘采样 ─────────────→ 合成样本 → 前景与保护
物理 DOM 与变量提供点 ─────────────→ CSS 差量与恢复点
布局、内容和浏览器原生行为 ──────────→ 留在模板与业务系统
```

来源可能多对多，沿用有序声明链和反向索引。逻辑、背衬各自校验并可跨包装。物理样式依赖由真实 DOM 投影，布局由工作区持有。所有权按部件计算，背景、边界与正文可以不同。允许同一元素承担排版和明确授权的表面，禁止从排版角色取得绘制权。只有真实表面走通用表面求解。纯传导节点不出计划，文档根等必要变量边界只发作用域值，内容只领取指定墨色或保护，专用绘制保留最小订阅。

沿用制作方写死的有限样式，不扩充包字段。普通包装不需逐个登记。已有真实底板、独立装饰、自绘模板、原生输入反馈不可误删。无主题覆盖表示释放该层贡献、恢复较低层有效值；完整退出才清理整条管线的租约。Legacy 保持默认，不做退役决定。

## 施工顺序与停止点

- [[ai/plan/task-0747-theme-ownership-audit|0747 · 固化双管线宿主清单与越权绘制反例]]
- [[ai/plan/task-0748-theme-host-intent|0748 · 分离宿主意图、逻辑关系和真实背衬]]
- [[ai/plan/task-0749-theme-output-ownership|0749 · 分离作用域、内容与表面输出并限制 CSS 写入]]
- [[ai/plan/task-0750-theme-layout-boundary|0750 · 迁移双管线列容器、旁白、页签和浮层]]
- [[ai/plan/task-0751-theme-ownership-lifetime|0751 · 保证角色切换、局部失效和资源回收可回滚]]
- [[ai/plan/task-0752-theme-ownership-proof|0752 · 验收视觉所有权、实机回切与性能]]

按序逐项授权。前五项各自落到真实调用和测试，最后一项给出同版本证据与实机路线。以两路模板边界一致、无额外底板、局部变更正确、回切恢复及负责人手动核对为结项依据。主题审美差异与仍需裁定的历史外观单列。


## 2026-12-23 · 对路线图的正式补充裁定

负责人批准 0747→0752 连续施工至待人工验收。可编辑目录归 UIHostRegistry，实例意图归组件模板，支持能力归可信模板，实际授权归会话，最终字段归输出，验收预期由独立测试维护。没有主题绘制权不等于视觉透明：产品固定底色、自绘图和未知内容均须对后代背衬如实负责。默认只传结构，普通调用不填权限字典；部件归属先于绘制计划确定；结构可确实没有任何输出。继续使用原有前景算法。删除被取代的名称授权、空计划、重复装饰和 CSS 接管，不在外面包一层维持旧实现。Legacy 仍默认，不替 0746 结项。

## 交付状态：等负责人实际操作验收

0747–0752 的生产与自动化已完成。最终性能修复和浏览器候选为 `638baa85`；源码阶段保留在同一个本机 main。[[ai/initiatives/theme-ownership/0752-acceptance|先看人工路线、逐项证据与实测性能]]；[[ai/initiatives/theme-ownership/0752-architecture|再看谁传数据、谁画底板、怎样退出]]。Legacy 继续默认，0746 的单独人工裁定不变。
