# Task 0900 · UIContext、查询与展示基础契约

状态：待验收

## 1. 任务目标与范围

让展示函数只通过最小输入获得一致、可测试的用户可见内容。

## 2. 当前实现

runtime/context.ts 的 commonUIContext、createUIContext、createNextUIContext 汇集游戏查询、格式化、展示与地图能力。

主责索引 0900 共 11 条。基准路径样本 `src/ui/presentation/avatar-renderer.ts`、`src/ui/presentation/character-facts.ts`、`src/ui/presentation/condition-presentation.ts`。

## 3. 目标设计

基础格式化、只读事实和场景投影可分别消费。只读模板不要求完整游戏写口、应用控制器或全局 DOM。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按消费者核对 context 与 presentation 之间的 10 文件混合环。拆下稳定参数形状，保留顶层组装。角色事实、头像、条件与资源回退各只取得必要输入。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0899，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

构造纯展示样本无需真实 UIController。对照 Legacy、Next、空进度和局部主题，报告实际解除的反向依赖。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按消费者核对 context 与 presentation 之间的 10 文件混合环。
- [x] 构造纯展示样本无需真实 UIController。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成，本组统一集成验收仍待负责人。

- 0889 Atlas 复算的原 10 文件回路：entity-presentation → runtime/context → next-consumer-bindings → entity-presentation；另有 presentation-service 与 Next 控件样式图返回 context 的边。实际迁移后 runtime/context、runtime/context-contracts 在 legacy917 和 product 全解析混合图均不再处于任何 SCC。原 Next 视觉内部组仍为 7 个文件：host-visual-intent、next-consumer-bindings、next-control-forest、next-control-relations、next-native-follow、next-render-plan、next-surfaces；其内部算法责任留 0912。工作树整个 UI SCC 最大组仍有 53 文件（其它组继续处理），没有值 SCC。
- UIContext、MapFlowReader、PresentationHostStateResult 归 type-only runtime/context-contracts，原 context.ts 保留 createUIContext/createNextUIContext 顶层组合与兼容类型出口。背景、宿主、Region 和 Asset 展示 DTO 归 presentation/view-contracts，实际合成与渲染算法仍在 background-color、background-service、presentation-service。格式化（数字、HTML、时间）归纯 presentation/view-format，老出口保留实际消费者；author-diagnostic-review、pack-working-files、author-declaration-controls 的格式化直达源。区域渲染使用 RegionDecorationContext，宿主局部视觉使用 HostPresentationContext，不读 UIController 或其它视图服务。
- makeConsumerTheme 与 Next 计划构造只拿 ThemeLookupContext/ThemePlanContext 所需的场景、图片、实体表现查询，保持当前会话的静态/动态读语义。characterFacts 仅需 CharacterFactsRead（角色声明、拥有态、披露统计、图片和装备色查询），条件文案直接消费引擎纯描述契约；avatar-renderer 已接受独立颜色与尺寸并且不需要状态，原实现保留。用户的世界线和会话状态仍由 GameReadModel/Runtime 持有，UIContext 是上层组合，不是叶子查询。
- 全部 11 主责路径：service-definitions 保留既有显式服务注册及 ID，file-download/legacy-authoring 为独立平台适配；inventory-view、layer-css-safety 保持纯数据筛选和样式校验；surface-styles 保留共享加载/取消门闩，只需 toast.show；import-export 的 IO 服务仅取 state/getDevLogs 与实际文件接口，不再借 ReturnType 引入整个 runtime-ui-host，删除从未使用的 reset/start 回调。纯展示叶子不调用这些 IO 操作。
- WorkspaceFrameSpec 已由 0899 放至 workspace-frame-contracts；历史 author 声明/文件/语义引用 DTO 集中在 author-view-contracts，渲染器和 Runtime 共同使用的 AuthorEditorFileSource/Version 在产品 contracts/runtime/author-file-version 定义，避免具体历史编辑器和 Runtime 反向拖入纯 context。原历史读/恢复/修订权限与解码没有变化，Owner 仍为已有 author session。ConsumerTheme 的既有精确返回类型保留为 Next 构造器推导，未伪造化简的色彩或缓存形状。
- 施工前：theme-portal-transaction-0746/theme-switch-transaction/next-theme-cascade/next-theme-projection/theme-independence 与 tests/ui/character 7 files/32 tests 通过。最终整组工作树相关 11 files/54 tests 全通过（并含 card、host portal、spot-growth、独立 visual-read-ports）。新增测试无 UIController 构造，验证 Legacy/Next 宿主底层几何授权、纯格式化、空 Map 进度回退及最小实体主题选择。完整 tsc 与架构检查由组末统一复跑；中途跨片映射未完成时测试失败已随对应映射修复复验通过。
- 补充回归：surface-styles、next-datapack-integration、author-version-readiness-probe、author-version-provider-targets 17 tests 通过、2 tests 默认跳过。修改 ImportExportHost 后对应原生 Chromium IndexedDB 全套实际执行且 1 test 通过（导入取消/确认、关闭重开、作者工作修订与容量场景）；3000 Story+100 Area+4 MiB 资源的容量记录为冷读 793ms、单文件保存 35ms，本次不视为性能对照。系统 Chromium 启动器不可用，测试使用已有独立 Chromium 131 项目测试程序。修正旧测试 fixture 未使用的 reset/start 回调。架构边界检查通过，原超大文件与 adapter 混合环仅剩审查提示。
- 未验：独立真实浏览器手动交互；完整界面运行、全部回归及剩余 Next 内部图重塑交 0912/0961。
