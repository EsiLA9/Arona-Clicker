# 0958 · UI 整对象耦合、混合环与剩余边界

## 同口径核对

第八组起点 `9bc9a98d`，冻结行为候选 `d047973b`。从实际 TypeScript 静态图和同一 checker-based 消费者清点观察，不使用 import 字符串搜索代替真实类型解析。前一阶段记录 15 个直接纯类型导入 UIController 的文件、11 个类型消费者仍发生整实例转交（architecture-foundation/night-checkpoint）；本阶段开工前实际 controller SCC 15 个文件（全组上一轮最大 UI SCC 16）。

| 指标 | 本阶段/此前基准 | 冻结 d047973b |
|---|---:|---:|
| 最大 UI 混合 SCC | 16（上一阶段；开工实测 controller 分量 15） | **9** |
| UIController 所属 SCC | 15 | **6** |
| 直接纯类型 UIController import 文件 | 15 | **4** |
| 有整对象转交的直接纯类型消费文件 | 11（上一阶段） | **3** |
| 产品静态值 SCC | 0 | **0** |
| UIController 文件行数 | 4920 | **5477** |

直接 checker 输出：symbol-reference files 6（包含真实构造/开发公布的 main 和 area-map-demo），typed files with whole transfer 3，controller 本身的 compositionHandoffs 45。不是 45 个跨层消费模块：该指标也计算传给 object identity lease、结构类型和真正完整实例的参数，保留其字面计数。

复跑：
```sh
node scripts/architecture/controller-consumers.mjs .
npm run report:architecture
npm run check:architecture
```

## 实际接线与设计裁决

- 移除 controller/action-ports、area-map-host、author-file-actions、controller-service-ports、next-page-bindings 五个需要整 UIController 才能构造叶子回调的装配模块。其**回调构造**由 UIController 的各具名 composition 方法完成（createShopActions、createStoryActions、saveActionPorts、nextDatapackPorts、createAreaMapHost、createNextPageBindings 等）；controller 构造函数和真实页面 mount、局部刷新、存档/作者工具/开发 inspector 直接取得对应窄端口。各实际业务 binder、组件、renderer、save action、workspace owner 仍在原模块，未迁回完整服务。测试中原调用 adapter(controller) 改为调用实际装配方法，未用假的成功对象。弱引用保存 action lease、Next 滚动位置及游戏 world identity 保持原键和归属。
- Next Area 挂载 binder 只接 NextAreaIntentPort：具体选中页状态、路由、当前可见设施/强化、刷新右区和打开意图。scope、scroll/motion、旧 DOM token 拒绝路径仍由对应页面约束。
- controller-core 持有揭示指纹纯读、历史限量序列化及恢复，入参为 GameReadModel 或历史字段；不消费 controller。原本操作 controller 私有生命周期数据的 refresh/reset 协调回到唯一 owner 私有方法，tick 和用户入口共用同一实现。
- workbench-documents 只接文档注册 owner、StoryEditor 的实际 document methods、当前作者 runtime getter 与明确 route/close 回调；不需要 player UIController。StoryEditor 方法类型指向其自身类，故目前仍经 StoryEditor → UIController 进入混合 SCC。
- runtime-editor/launcher 注册扩展为已经绑定的 availability/select 回调；不向扩展传完整 UIController。目前仓库没有外部注册器依赖旧回调参数。开发导航仅拿 route、browse state、具体进入/定位/样式命令，仍复用真实 StoryEditor/Workbench owner。
- 取舍：controller 文件增 557 行，主要是之前散布在五个旧 adapter 的 closure composition + 私有 refresh/reset；不是将所有业务变成一个大 controller 或建一层兼容通配代理。但**大类体积与组合复杂度仍是待办**，不能用混合环下降掩盖文件体积。后续如果把装配迁出，按独立领域组合根及实际 owner 生命周期明确它接受的稳定资源，不能重新把整 controller 参数隐藏在装配器里。

## 剩余直接完整类型消费者（checker 的真实统计）

| 文件 | 访问数 | 实例转交点数 | 保留原因/风险 |
|---|---:|---:|---|
| controller/controller-events.ts | 166 | 5 | 同一全局 UI 事件订阅者的生命周期、故事上下文路由及 replay 暂存。事件路由和 presentation 提交仍跨统一页面 owner；需要下一步按实际订阅 owner 继续分解，不能用新的万能事件 host。 |
| controller/controller-panels.ts | 82 | 5 | Legacy 星图/世界选择页生命周期和进入界面语义（initSelectMode、showBackToGame、renderSelectorPage）；仍需明确独立 selector owner 后迁出，否则易破坏回到原游戏与存档入口。 |
| runtime-editor/actions.ts | 211 | 157 | 最大剩余风险：运行时编辑器表单、工作稿 cache、异步保存、应用与关闭分支仍共享原 controller。WeakMap 身份、旧编辑稿保护和挂载时序在同一轨道；本组只清掉 launcher 扩展透传，没有宣称这个整对象问题已解决。 |
| story-editor/controller.ts | 280 | 0 | StoryEditorController 仍持整 player owner 作为构造依赖，即使 checker 未观察其内部把整对象再传出，仍属耦合。来源、save、绑定、preview 等此前已有独立职责；剩余路由/工作台的接口需要沿真实 owner 拆。 |

额外两个 symbol-reference 文件：main.ts、development/area-map-demo.ts 为真实对象构造、根生命周期和开发观测入口；不是业务叶子整对象导入。其余轻量结构 host（比如带 root/commands/toast 的 entity-presentation action、用于样式异步 ownership 的 WeakMap key、replay 暂存 identity）仍计入 compositionHandoffs，后续可明确身份令牌，但不能换新 key 导致跨请求去重失效。

## 冻结全图所有 UI 混合 SCC

- **9** 文件：story-editor/author-story-analysis.ts、flag-catalog.ts、flag-fields.ts、local-flag-navi.ts、model.ts、property-model.ts、property-options.ts、relations-model.ts、structured-value.ts。作者构建的声明/属性/Flag/引用分析共享模型类型；未作同义重复合并，下一轮迁稳定作者 DTO 之前需验证字段语义、局部 flag 与作者全局 fact 归属。
- **7** 文件：presentation/host-visual-intent.ts、next-consumer-bindings.ts、next-control-forest.ts、next-control-relations.ts、next-native-follow.ts、next-render-plan.ts、next-surfaces.ts。视觉渲染计划与控制树的既有类型互依；保留其布局/主题关系的一致性，未将 static mixed 误称成值环。
- **6** 文件：controller.ts、controller-events.ts、controller-panels.ts、workbench-documents.ts、runtime-editor/actions.ts、story-editor/controller.ts。返回 controller 的四条直接纯类型边在 events:12、panels:15、runtime actions:92、story controller:87；workbench-documents:1 → StoryEditorController 是窄文档方法类型，间接返回 controller。控制器实际组成边见 controller:50/79/179/188/235/240（冻结行号），不依赖倒置的通配 port。
- **3** 文件：workspace/editor-explorer-column.ts、editor-explorer-service.ts、editor-workbench.ts。工作台 Explorer 状态、当前文档、列投影共享类型，保持旧选择/滚动归属。
- **2** 文件：runtime-editor/world-authoring-source.ts ↔ world-browser-provider.ts。World 内容选择与 provider 数据的类型关系，需单一稳定 source contract 再移。
- **2** 文件：workspace/author-markdown-workbench.ts ↔ pack-working-files.ts。Markdown provider 与作者工作文件 runtime 类型关系；实际工作文件操作仍有独立 AuthorFileActions，未用循环值引用补齐。

最终最大 UI 混合 SCC 9，因此达到 ≤10；纯 UIController import 4，达到 ≤5。全仓产品值 SCC 0。静态结构不等于行为验收，正式组级浏览器/完整回归由主任务汇合记录。
