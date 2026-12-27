# 0958 · 残余结构审理与归宿

> **历史测量，不是当前文件表。** 原始测量版本、数据和结论均未改。第 1003～1027 批及后续界面重构将部分路径退役；这些路径使用 Git 的 `提交:路径` 记法。复制到 `git show` 后可读取对应退役前版本的源码（不代表该版本就是当年的测量版本）。当前去向见 [[ai/initiatives/afterclass-playback/retirement|退役台账]]。

## 口径与复跑

基准 b1796308 的静态 atlas 保持不变。第八组起点 9bc9a98d；初次完整残余审计对应 d047973b，发现的真实全套回归随后在 24f720a5 修复。生产代码冻结于 24f720a5；随后测试提交 586b7aca 仅强化原生 Markdown 保存冲突证据（远端获胜版本未被覆盖、本地稿保留、显式选择写新修订）。真实 Git diff 确认 src 与 24f720a5 完全相同，测试变更唯一为 author-pack-indexeddb.test.ts +17/-4 行，不是产品新功能。全仓 TS 图及 tests 精确位置按 586b7aca 复扫，未跟踪 TS 文件为空。tracked 非 TS 计数以 586b7aca Git 树为准。机器行号、函数跨度、直接引用边及相似项以这次最终复扫覆盖，保持前两次审计的原始记录，不把早先 d047 或纯 24f 的测试行号当作最终位置。以下机器清单记录**全仓** TS 家族（产品 / 测试 / 原型 / 工具，声明与完整图仍由 atlas 记录）、每项异常的准确路径与 AST 行号；其数值会随整组后续接线变化。最终组验收以同一工作树最后一次扫描为准，不把静态数字视为玩家行为验收。

```sh
node scripts/architecture/residuals.mjs --revision "$(git rev-parse --short HEAD)+working-tree" --out .test-artifacts/architecture/residuals.json
npm run report:architecture -- --compare ai/initiatives/architecture-foundation/baseline/atlas.json.gz
npm run check:architecture
node scripts/architecture/controller-consumers.mjs . --game-instance
node scripts/architecture/controller-consumers.mjs .
node scripts/architecture/render-residuals.mjs .test-artifacts/architecture/residuals.json
```

机器清单 `residuals.json.gz` 按扫描时点压缩保存（可用 gzip -dc 解压）。包含完整原始 SCC、动态图、未解析边、所有达到复核阈值的文件 / 函数 / 类 / fan 路径、相似候选、类型解析后的完整实例转交位置、裸命名对象转交候选及非 TS 源规模。不是仅列前十名：规模 / 扇入扇出表完整；产品外项目也保留分类属性。边口径沿用 atlas 的真实 TypeScript 解析与 legacy917 独立相对路径图。动态 import 不混入值图；混合语句参与值图及混合图。

阈值（复核，不是合格断言）：普通文件 ≥600 / 优先 ≥1000 行；领域服务 ≥900 / 优先 ≥1500 行（总表含更低普通阈值）；函数 ≥100 / 优先 ≥200 / 业务目标不得超过500；类方法数 ≥30 / 优先 ≥50，另列跨度 ≥500 的类；值扇出 ≥20 / 优先 ≥35，总扇出 ≥30 / 优先 ≥50，扇入采用相同数字作为本次**调查线索**而非原任务的硬限制。所有异常位置进入机器清单。已知大型稳定数据、类型声明、测试脚本和组合根不应以压缩或机械分文件达标。

相似度：全部函数体 AST（含测试、嵌套函数），跨度 ≥15 行、词法 token ≥100。同一 lexer raw token SHA256 精确相同是一类；另用标识符与字符串归一化的 7-token shingle 集合 Jaccard ≥0.86 列出全部相似对，稀有 shingle 前缀筛选无抽样遗漏。排除同一文件父函数与其嵌入的重合跨度（不是两个重复实现），次数另记；相似度不是同义性证明，不因名字/格式一致直接合并。短函数、跨语言 CSS 规则、语义等价但词法差异大的实现不在此相似度口径，不宣称全语义去重。

## 本项真实整改

- 原运行时试玩入口 `RuntimeGameSurface.openDevelopmentCommands → bindDevelopmentCommands(GameInstance)`，由消费方查询、执行与训练的实际能力决定 `DevelopmentOwnerPorts`。构造方显式交付读目录能力、状态读函数、三个投送命令、训练能力、busy/未决与原 owner 断言；目录表投影是实际窄对象，方法延迟查询原 owner（不是用类型遮住整实例）。旧玩法依然禁止正式存档会话调用试玩命令，旧回调在换 game 以后不得写新局。
- `runtime-adoption.ts` 的 `bindSaveProof/currentCheckpoint/restoreCheckpoint` 不再进口 / 收取 GameInstance；证明读取固定候选的七个有效地图/作战目录表和原规则绑定方法，checkpoint 只取 capture 函数，恢复只取 prepare/install 函数（保留具体 issued plan 类型与对象身份，不移出 GameInstance 的验证和唯一安装授权）。在 Runtime 冷开、正式保存、重置、继续采用、持久化换局真实位置接通。外层以已取得候选 owner 建立闭包，并依旧在调用发生时查找方法，不从未来 adopted instance 取方法，也不把原始写权限交给 UI。
- `runtime-world-transition.ts → prepareWorldTransition` 只交付同一个 detached 候选的 bindRules/restore/读世界/observe/transition/读 revision/offline plan/apply/warn 能力。原步骤：绑定规则→恢复→核对 world id→装观察→切线→核对 activeInit 与 revision→必要离线计划/消费→finally 释放订阅。保留候选与旧 owner 的交换、持久化、失败清除、回执和权限在原外层；没有新服务定位或隐式写绕路。
- `runtime-ownership.ts`、`runtime-installation.ts` 保留真正的 GameInstance 所有权装配、factory 返回实例及装配调用；这些不是只读查询层。最终符号审计：GameInstance 直接 type import 3 文件，symbol 引用6 文件，外部整实例转交11 次（Runtime7、ownership2、installation1、开发 demo1），其余窄端口没有原始 GameInstance 实参。Runtime 内部仍持同一实例与旧实例身份比较，特权测试入口 `area-map-demo.ts` 保留显式开发 composition。原表面 `RuntimeGameSurface` 一体化的大量窄 forwarding API 尚集中在兼容内部适配器，进一步按实际消费者迁移，不改为 generic service locator。
- 本轮定向：真实 adoption-atomicity 26、R1 adoption failures 3、runtime-ui-ports 3 共 32/32；adoption-indexeddb 5 项按现有 Vitest 配置 skip（不算通过）。并行 UI/controller 改动中途出现语法/临时缺模块，后续组级重跑必须用稳定树。曾另外跑 adoption-atomicity 26/26；迟绑候选修复后 d047 四文件 36/36（adoption-atomicity 26、R1 world forms 4、R1 adoption failures 3、runtime-ui-ports 3）；`tsc --noEmit` 通过。全套实际发现的 save restore 回归（公开 `validateCursors` 原应按 proposed/live 两阶段调用，抽取后次阶段绕开同一入口）在 24f720a5 修复并重接真实验证，原计数断言保留并加强状态/训练重置顺序。原候选隔离复现 1 项失败，补修候选定向 58/58、原生 Chromium IndexedDB 5/5（冷恢复及 H07 读写完成/回滚、收据可读/不可读矩阵）及 TypeScript 全通过；未把旧失败计作基准既有问题。

## 风险解释（保留并非已达目标）

- 最终 UIController 5477 行、StoryEditorController 4691 行，远高于目标。UIController / StoryEditorController 仍主要是历史 façade 和页面交互绑定的大类，而非纯装配根；页面 owner、作者工作稿、源码/目录、导航绑定需继续分 ownership。禁止仅把几千行实现复制至 extension 或同一个巨型 context。用户此前目标 500–900 / 500–1000 行明确未达，不能视为完成。最终 UIController 直接 type import 4 文件（目标 ≤5 达成）但 runtime-editor/actions.ts 仍有 157 处整 class 实参/转交；继续将该动作编排收束到域能力（DOM 绑定、错误/通知、编辑 revision、真实命令），不能把 157 处当成 157 个独立漏洞，也不能因为类型入口文件数量达标就视为消失。Runtime 类也保留采用计划、持久化权限、作者关系与若干协调方法，可再把 author working session/persistence orchestration 分别迁入既有 owner，不能拆散唯一接纳/写 gate。
- GameInstance 大文件和高扇出主要来自创建并持有一致的 engine/registry/service identity、公开门面及生命周期，作为组合根接受指向稳定叶；但 checkpoint 读/恢复、domain world、地图 / 作战入口等仍可继续缩小实际业务方法。RuntimeGameSurface 有大量旧 API forwarding：方法数大但不拥有指令的业务规则。任何消费者直接取得完整实例必须由 checker 列出并核查，不能将 façade 转导为新万用对象。
- StateMutationService 是唯一正式状态事务写入与反应/回执通路，高扇入对保证一致性有理由，不对应每域都可以持整服务。现存量仍含支付、经济、角色、状态和世界事实；优先从独立纯计算/领域 mutation 能力及 callsite 投影持续拆出，禁止多写主人或并行事务。Registry 类集中已验证内容有效目录与元数据、作用域及对象变异路由，稳定查阅高扇入合理，但真实写能力必须按 domain 分割；PackWorkingCopies/PackageLibrary/PackManager/IndexedDB 存储仍保留 author draft、saved revision、library 和 IO 所有权，高风险继续拆 binding/lifecycle 而保持 CAS。
- StoryService 尚有 continuation 卡片、手动/自动推进协调、资格与查询若干职责；上一组实际生命周期、receipt、恢复、结算和启动泵已迁，巨大类不等于这些算法未迁出，下一步应将 continuation route 和 full scene move owner 逐片审查。MapRunService 约 1100 行接近目标 500–1200，主要统一 owner/token、草稿、安装，E1/AG1 算法分片；OperationResolutionPlanner 等总文件仍大但按可核对的函数阶段拆；独立 receipt 校验与生产规划刻意保留，不能共用一套逻辑导致自证。
- AffectorEngine/TriggerSystem/ColorSystem 的多方法与宽接口属于反应绑定、生命周期或状态投影；继续将数学计划、查询与修改分域，不触碰事件次序或引入 engine 对 product 的价值依赖。InitService 仍有世界选择/退休与离线启动的协调，保持现有单 owner 操作及新的跨 owner 候选端口。
- 业务优先的超长函数具体位置在机器清单。G7 Map effect planner 原约501 行主函数在 G8 已继续按真实职责拆至 500 行以下，hit/status/trigger/target+RNG 均为独立阶段；余下局部条件、表达式、词法循环及指令分派共享单个临时执行状态，下一轮如改应使用冻结状态/随机/trace oracle。G8 同组亦真正切开 Story directory、World browser 和 Story definition projection 旧超长函数。最终全仓产品 AST >500 行 0 项。Story directory 余留目录快照/编辑命令/视图 state 跨域合并有风险；需要继续按 revision transport 与独立目录组织下沉，保留作者草稿和选中位置，不是继续把整个 StoryEditorController 传入。其余长业务、渲染和验证方法按表中目录职责处理。
- 大型 authored data、contracts、JSON 生成物和非 TS 资源另审；body/代码阈值不应用于定义 DSL 表或 SVG 路径。CSS 大文件按界面职责分 layer/theme/组件/页面，下一轮应以 Next/Legacy 真页面截图和横跨主题的视觉回归验证，不随引擎算法迁移。
- 相似候选调查：receipt-view 的两个 status Remove trace freeze wrapper 原始 body 相同；可在下一地图域迭代时复用狭小 freeze removed history helper，但类型 DTO 各自保持。map-run-service Ability/Item additional-target 方法同结构但入口需各自消费 owner、映射与物品账户；不得仅因形状相同共用危险命令。encounter-view 的 party/enemy 投影行可用只读展示共用 helper，保留各自规则和 UI 归属。actor/team 恢复余额相似但独立身份与拒绝证明不同；Shop costs/effects 冻结相似但校验方向、金额意义和实际账本不同，不能为了相似指数合并。operation validateObjectives/validateOutcomeConditions 结构相似但失败路径、条件定义与 owner 含义不同，保留各自验证，重复纯字段校验可单独再审。测试 fixture 有意独立建立 GameInstance/存档 oracle，避免共享依赖掩盖回归。G7 已稳定提交，本组不重写其结算/校验。

## 机器复核清单摘要（扫描時点：586b7aca2a80d9a04dd7327a8d0c58306712769a）

|  scope  | TS files | 值 SCC | 仅纯类型语句 SCC | 静态完整 SCC | 含动态 SCC | 最大混合 |
| --- | --- | --- | --- | --- | --- | --- |
| product | 1129 | 0 | 11 | 15 | 15 | 9 |
| test | 260 | 0 | 0 | 0 | 0 | 0 |
| prototype | 16 | 0 | 0 | 1 | 1 | 2 |
| tool | 10 | 0 | 0 | 0 | 0 | 0 |
| legacy917 | 1129 | 0 | 8 | 13 | 13 | 8 |
| all | 1422 | 0 | 11 | 16 | 16 | 9 |

产品非声明 TS 1129；全分类复核记录：文件 53、fan 72、函数 267、类 21。确切阈值及所有下列位置可从同目录机器清单重算。

### 每个产品完整 SCC（真实回路示例 + 归宿）

- 9 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/story-editor/author-story-analysis.ts:6` → `src/ui/story-editor/relations-model.ts:5` → `src/ui/story-editor/model.ts:90` → `src/ui/story-editor/author-story-analysis.ts`。全成员：`src/ui/story-editor/author-story-analysis.ts`、`src/ui/story-editor/flag-catalog.ts`、`src/ui/story-editor/flag-fields.ts`、`src/ui/story-editor/local-flag-navi.ts`、`src/ui/story-editor/model.ts`、`src/ui/story-editor/property-model.ts`、`src/ui/story-editor/property-options.ts`、`src/ui/story-editor/relations-model.ts`、`src/ui/story-editor/structured-value.ts`。
- 7 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/presentation/host-visual-intent.ts:3` → `src/ui/presentation/next-control-forest.ts:1` → `src/ui/presentation/next-control-relations.ts:3` → `src/ui/presentation/host-visual-intent.ts`。全成员：`src/ui/presentation/host-visual-intent.ts`、`src/ui/presentation/next-consumer-bindings.ts`、`src/ui/presentation/next-control-forest.ts`、`src/ui/presentation/next-control-relations.ts`、`src/ui/presentation/next-native-follow.ts`、`src/ui/presentation/next-render-plan.ts`、`src/ui/presentation/next-surfaces.ts`。
- 6 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/controller/controller-events.ts:12` → `src/ui/controller/controller.ts:188` → `src/ui/controller/controller-events.ts`。全成员：`src/ui/controller/controller-events.ts`、`0e666f00:src/ui/controller/controller-panels.ts`、`src/ui/controller/controller.ts`、`b037535d:src/ui/controller/workbench-documents.ts`、`src/ui/runtime-editor/actions.ts`、`src/ui/story-editor/controller.ts`。
- 4 文件，Product；稳定 DTO 类型交叉：拆共同叶依据是实际共用数据，独立契约不靠重导出掩藏。 路径：`src/arona-clicker/contracts/character/variant-training-scenario.ts:2` → `src/arona-clicker/contracts/character/variant-training.ts:2` → `src/arona-clicker/contracts/map/map-run.ts:698` → `fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts`。全成员：`fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts`、`fd244af8:src/arona-clicker/contracts/character/variant-training.ts`、`fd244af8:src/arona-clicker/contracts/map/map-relations.ts`、`fd244af8:src/arona-clicker/contracts/map/map-run.ts`。
- 4 文件，Product；稳定 DTO 类型交叉：拆共同叶依据是实际共用数据，独立契约不靠重导出掩藏。 路径：`src/arona-clicker/contracts/operation/operation-beat.ts:2` → `src/arona-clicker/contracts/operation/operation.ts:6` → `fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts`。全成员：`fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts`、`fd244af8:src/arona-clicker/contracts/operation/operation-resolution.ts`、`fd244af8:src/arona-clicker/contracts/operation/operation-scene-action.ts`、`fd244af8:src/arona-clicker/contracts/operation/operation.ts`。
- 4 文件，Product；产品同域组合/领域类型交叉：核对真实消费者与装配责任；保持唯一状态归属。 路径：`src/arona-clicker/contracts/operation/operation-view.ts:305` → `src/arona-clicker/services/operation/operation-entry-service.ts:19` → `fd244af8:src/arona-clicker/contracts/operation/operation-view.ts`。全成员：`fd244af8:src/arona-clicker/contracts/operation/operation-view.ts`、`fd244af8:src/arona-clicker/services/operation/operation-entry-service.ts`、`fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts`、`fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts`。
- 3 文件，Product；产品同域组合/领域类型交叉：核对真实消费者与装配责任；保持唯一状态归属。 路径：`src/arona-clicker/runtime/runtime-game-instance.ts:78` → `src/arona-clicker/runtime/runtime-wiring.ts:10` → `src/arona-clicker/runtime/runtime-game-instance.ts`。全成员：`src/arona-clicker/runtime/runtime-game-instance.ts`、`src/arona-clicker/runtime/runtime-options.ts`、`src/arona-clicker/runtime/runtime-wiring.ts`。
- 3 文件，Product；产品同域组合/领域类型交叉：核对真实消费者与装配责任；保持唯一状态归属。 路径：`src/arona-clicker/state/character-history.ts:3` → `src/arona-clicker/types/state.ts:2` → `src/arona-clicker/state/character-history.ts`。全成员：`src/arona-clicker/state/character-history.ts`、`src/arona-clicker/state/progress-owner.ts`、`src/arona-clicker/types/state.ts`。
- 3 文件，Engine；引擎同域相互类型依赖：权威数值/效果定义留同域叶；避免 engine 向 product。 路径：`src/engine/expression/game-num-build.ts:21` → `src/engine/expression/game-num.ts:34` → `src/engine/expression/game-num-build.ts`。全成员：`src/engine/expression/game-num-build.ts`、`src/engine/expression/game-num-tag.ts`、`src/engine/expression/game-num.ts`。
- 3 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/workspace/editor-explorer-column.ts:7` → `src/ui/workspace/editor-workbench.ts:22` → `src/ui/workspace/editor-explorer-column.ts`。全成员：`src/ui/workspace/editor-explorer-column.ts`、`src/ui/workspace/editor-explorer-service.ts`、`src/ui/workspace/editor-workbench.ts`。
- 2 文件，Product；稳定 DTO 类型交叉：拆共同叶依据是实际共用数据，独立契约不靠重导出掩藏。 路径：`src/arona-clicker/contracts/runtime/offline-production.ts:22` → `src/arona-clicker/contracts/runtime/save-checkpoint.ts:1` → `src/arona-clicker/contracts/runtime/offline-production.ts`。全成员：`src/arona-clicker/contracts/runtime/offline-production.ts`、`src/arona-clicker/contracts/runtime/save-checkpoint.ts`。
- 2 文件，Product；稳定 DTO 类型交叉：拆共同叶依据是实际共用数据，独立契约不靠重导出掩藏。 路径：`src/arona-clicker/contracts/runtime/runtime-content.ts:4` → `src/arona-clicker/contracts/runtime/runtime.ts:36` → `src/arona-clicker/contracts/runtime/runtime-content.ts`。全成员：`src/arona-clicker/contracts/runtime/runtime-content.ts`、`src/arona-clicker/contracts/runtime/runtime.ts`。
- 2 文件，Product；产品同域组合/领域类型交叉：核对真实消费者与装配责任；保持唯一状态归属。 路径：`src/arona-clicker/runtime/runtime-checkpoint-domains.ts:14` → `src/arona-clicker/runtime/runtime-checkpoint-state.ts:14` → `src/arona-clicker/runtime/runtime-checkpoint-domains.ts`。全成员：`src/arona-clicker/runtime/runtime-checkpoint-domains.ts`、`src/arona-clicker/runtime/runtime-checkpoint-state.ts`。
- 2 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/runtime-editor/world-authoring-source.ts:4` → `src/ui/runtime-editor/world-browser-provider.ts:7` → `src/ui/runtime-editor/world-authoring-source.ts`。全成员：`src/ui/runtime-editor/world-authoring-source.ts`、`src/ui/runtime-editor/world-browser-provider.ts`。
- 2 文件，UI；UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。 路径：`src/ui/workspace/author-markdown-workbench.ts:8` → `src/ui/workspace/pack-working-files.ts:3` → `src/ui/workspace/author-markdown-workbench.ts`。全成员：`src/ui/workspace/author-markdown-workbench.ts`、`src/ui/workspace/pack-working-files.ts`。

仅类型 graph 的具体路径另保留于 `pureTypeGraphs`。静态未解析 / 非文字动态入口：零。

### 所有规模异常文件（≥600 行，含产品外分类）

| 类别 | 行数 | 路径 | 责任 / 归宿 |
| --- | --- | --- | --- |
| product | 5477 | `src/ui/controller/controller.ts` | UI façade；继续抽页面 owner 和真实绑定，明确未达体积 |
| product | 4691 | `src/ui/story-editor/controller.ts` | 作者 façade；继续分文稿、目录、表单及预览 owner，明确未达体积 |
| product | 3252 | `src/arona-clicker/runtime/runtime.ts` | 应用采用/恢复/作者协调；独立持久化与作者租约路由 |
| tool | 2253 | `tools/node-graph-ui-demo/app.ts` | 工具 / 审计；单独维护输入与产物 |
| test | 2240 | `tests/engineering-modularization/author-pack-indexeddb.test.ts` | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| product | 1771 | `src/arona-clicker/services/story/story-service.ts` | 单会话/调度 façade；继续独立续接路由、scene 与查询 |
| product | 1682 | `src/ui/runtime-editor/actions.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 1557 | `fd244af8:src/arona-clicker/services/operation/operation-resolution-planner.ts` | 独立 plan 总文件；已有阶段提取，逐行为进一步分片 |
| product | 1533 | `src/arona-clicker/runtime/runtime-game-instance.ts` | 稳定实例装配，查询与业务协调余项待按 owner 往下迁 |
| product | 1517 | `src/arona-clicker/state/state-mutation-service.ts` | 唯一事务写入；内部经济/状态事实分域，保留单 owner |
| product | 1389 | `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` | 内容编制/基准定义；数据体积独立审理，不伪拆算法 |
| product | 1283 | `src/data-services/registry/registry.ts` | 内容中心目录+有效来源；窄查阅，高扇入合理，继续域内变异分片 |
| product | 1258 | `fd244af8:src/ui/components/map/map-workspace.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 1107 | `fd244af8:src/ui/components/operation/operation-workspace.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 1100 | `src/arona-clicker/services/map/map-run-service.ts` | 唯一 map slot/token；已抽算法，草稿/入口继续小片治理 |
| product | 1078 | `fd244af8:src/ui/flow/map-flow-model.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 1068 | `src/ui/controller/user-theme-dialog.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 1039 | `fd244af8:src/arona-clicker/services/operation/operation-definition-validation.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 1027 | `src/ui/runtime-editor/view.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 985 | `src/data-services/datapack/working-copy.ts` | 工作稿/CAS owner；继续读源/文件 I/O 分域 |
| product | 974 | `src/ui/workspace/editor-workbench.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| test | 945 | `tests/engineering-modularization/adoption-atomicity.test.ts` | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| product | 941 | `src/engine/effect/affector-engine.ts` | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| product | 920 | `src/ui/components/navigation/selector-graph.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 874 | `src/ui/story-editor/model.ts` | 作者交叉 model 中心；继续读图/草稿结构边界 |
| product | 871 | `fd244af8:src/data-services/registry/operation-content-validation.ts` | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| product | 830 | `src/data-services/datapack/package-library.ts` | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| product | 826 | `src/ui/navigation/selector-page.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 816 | `fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 815 | `fd244af8:src/arona-clicker/services/map/map-encounter-statuses.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| test | 779 | `tests/engineering-modularization/engine-vertical/product.test.ts` | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| product | 742 | `src/arona-clicker/services/world/init-service.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 722 | `src/arona-clicker/services/progression/color-system.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 720 | `fd244af8:src/arona-clicker/contracts/map/map-run.ts` | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| product | 713 | `src/data-services/datapack/pack-manager.ts` | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| product | 708 | `fd244af8:src/data-services/validation/gameplay-map-effect-context.ts` | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| product | 705 | `src/ui/runtime-editor/state.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 692 | `src/ui/workspace/editor-workspace.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| test | 687 | `tests/engineering-modularization/r1-regressions-file-persistence.test.ts` | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| product | 686 | `b037535d:src/ui/controller/operation-card-gestures.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 665 | `src/ui/story-editor/view.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| test | 663 | `tests/engineering-modularization/r1-regressions-story-forms.test.ts` | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| product | 661 | `src/data-services/registry/runtime-content-browser.ts` | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| product | 650 | `src/ui/presentation/next-render-plan.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 638 | `src/ui/story-editor/property-fields.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 631 | `fd244af8:src/arona-clicker/services/operation/operation-plan-preparation.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 631 | `src/data-services/datapack/pack-storage.ts` | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| product | 630 | `src/ui/components/story/story.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 616 | `fd244af8:src/arona-clicker/services/map/gameplay-b-hand-resolver.ts` | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| product | 613 | `src/ui/runtime-editor/collection-prototypes.ts` | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| product | 610 | `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| product | 610 | `src/engine/core/theme-runtime.ts` | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| product | 600 | `src/data-services/authoring/content-policy-dsl.ts` | 支撑模块；逐真实消费者审查，避免移动指标 |

### 所有扇入 / 扇出异常（值≥20 或总≥30）

| 路径 | 值入 | 值出 | 总入 | 总出 | 责任 / 归宿 |
| --- | --- | --- | --- | --- | --- |
| `src/app/runtime-bootstrap.ts` | 50 | 5 | 51 | 5 | 支撑模块；逐真实消费者审查，避免移动指标 |
| `src/arona-clicker/content/base-datapack-source.ts` | 0 | 29 | 0 | 33 | 内容编制/基准定义；数据体积独立审理，不伪拆算法 |
| `src/arona-clicker/content/def-factory/index.ts` | 24 | 16 | 24 | 16 | 公开 barrel；禁止内部反向走 barrel 或再聚合实现 |
| `src/arona-clicker/content/default-datapack.ts` | 74 | 0 | 76 | 1 | 内容编制/基准定义；数据体积独立审理，不伪拆算法 |
| `src/arona-clicker/content/index.ts` | 0 | 38 | 0 | 39 | 公开 barrel；禁止内部反向走 barrel 或再聚合实现 |
| `src/arona-clicker/contracts/index.ts` | 0 | 1 | 31 | 30 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` | 0 | 0 | 34 | 5 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `fd244af8:src/arona-clicker/contracts/map/map-run.ts` | 3 | 0 | 62 | 5 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `fd244af8:src/arona-clicker/contracts/operation/operation.ts` | 11 | 0 | 39 | 9 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/contracts/runtime/command-outcome.ts` | 18 | 0 | 32 | 1 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/contracts/runtime/game-read-model.ts` | 0 | 0 | 4 | 34 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/contracts/runtime/results.ts` | 0 | 0 | 36 | 6 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/contracts/runtime/runtime.ts` | 0 | 0 | 76 | 38 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/contracts/runtime/save-checkpoint.ts` | 5 | 0 | 41 | 2 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/runtime/command-commit.ts` | 23 | 2 | 24 | 5 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/arona-clicker/runtime/runtime-commands.ts` | 37 | 1 | 38 | 18 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/arona-clicker/runtime/runtime-game-instance.ts` | 86 | 88 | 93 | 121 | 稳定实例装配，查询与业务协调余项待按 owner 往下迁 |
| `src/arona-clicker/runtime/runtime-wiring.ts` | 2 | 58 | 3 | 64 | 高扇出合法装配根；不承载领域算法 |
| `src/arona-clicker/runtime/runtime.ts` | 17 | 45 | 22 | 69 | 应用采用/恢复/作者协调；独立持久化与作者租约路由 |
| `src/arona-clicker/services/index.ts` | 0 | 28 | 0 | 28 | 公开 barrel；禁止内部反向走 barrel 或再聚合实现 |
| `fd244af8:src/arona-clicker/services/map/map-run-model.ts` | 21 | 0 | 30 | 4 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/story/story-service.ts` | 7 | 23 | 10 | 46 | 单会话/调度 façade；继续独立续接路由、scene 与查询 |
| `src/arona-clicker/services/world/init-service.ts` | 5 | 22 | 9 | 40 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/state/state-mutation-service.ts` | 3 | 19 | 7 | 42 | 唯一事务写入；内部经济/状态事实分域，保留单 owner |
| `src/arona-clicker/types/character.ts` | 0 | 0 | 35 | 11 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/types/ids.ts` | 43 | 0 | 61 | 0 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/arona-clicker/types/state.ts` | 0 | 0 | 94 | 18 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/archive/archive-writer.ts` | 34 | 0 | 34 | 0 | 支撑模块；逐真实消费者审查，避免移动指标 |
| `src/data-services/contracts/color.ts` | 0 | 0 | 32 | 5 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/contracts/datapack.ts` | 0 | 0 | 54 | 26 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `fd244af8:src/data-services/contracts/gameplay-map.ts` | 0 | 0 | 70 | 3 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/contracts/story-entry.ts` | 24 | 0 | 73 | 8 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/contracts/story.ts` | 0 | 0 | 51 | 1 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/contracts/world.ts` | 0 | 0 | 50 | 14 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/data-services/datapack/declarations.ts` | 26 | 4 | 26 | 5 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/fragment-parser.ts` | 28 | 1 | 33 | 22 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/pack-parser.ts` | 23 | 4 | 26 | 6 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/pack-storage.ts` | 38 | 10 | 44 | 14 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/project-source.ts` | 26 | 8 | 34 | 9 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/source-snapshot.ts` | 21 | 2 | 23 | 2 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/source.ts` | 27 | 0 | 29 | 0 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/datapack/working-copy.ts` | 41 | 13 | 72 | 18 | 工作稿/CAS owner；继续读源/文件 I/O 分域 |
| `src/data-services/datapack/working-definitions.ts` | 34 | 10 | 38 | 15 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/data-services/index.ts` | 3 | 25 | 4 | 40 | 公开 barrel；禁止内部反向走 barrel 或再聚合实现 |
| `src/data-services/registry/registry.ts` | 27 | 12 | 78 | 43 | 内容中心目录+有效来源；窄查阅，高扇入合理，继续域内变异分片 |
| `src/data/base/datapack.ts` | 1 | 27 | 1 | 29 | 内容编制/基准定义；数据体积独立审理，不伪拆算法 |
| `src/engine/contracts/state-query.ts` | 0 | 0 | 32 | 4 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/engine/core/event-bus.ts` | 25 | 0 | 43 | 3 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/engine/core/tag.ts` | 35 | 0 | 61 | 0 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/engine/expression/condition-system.ts` | 21 | 4 | 34 | 9 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/engine/index.ts` | 0 | 21 | 0 | 21 | 公开 barrel；禁止内部反向走 barrel 或再聚合实现 |
| `src/engine/theme-next/color.ts` | 31 | 2 | 31 | 2 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/engine/theme-next/types.ts` | 19 | 0 | 36 | 1 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/engine/types/expression.ts` | 3 | 1 | 81 | 3 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/engine/types/ids.ts` | 1 | 0 | 42 | 0 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/engine/types/index.ts` | 51 | 8 | 83 | 9 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/engine/types/theme.ts` | 1 | 0 | 77 | 3 | 稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象 |
| `src/ui/components/shared/workspace-frame.ts` | 22 | 2 | 22 | 4 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/controller/controller.ts` | 63 | 153 | 70 | 174 | UI façade；继续抽页面 owner 和真实绑定，明确未达体积 |
| `src/ui/interaction/modal.ts` | 5 | 0 | 34 | 0 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/runtime-editor/actions.ts` | 6 | 23 | 6 | 30 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/runtime-editor/world-browser.ts` | 3 | 24 | 4 | 34 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/runtime/context.ts` | 51 | 7 | 199 | 14 | UI 装配最小明确状态能力的稳定入口；仍需防扩成万能 scope |
| `src/ui/runtime/service-definitions.ts` | 30 | 1 | 31 | 1 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/ui/story-editor/authoring-view.ts` | 1 | 22 | 1 | 25 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/story-editor/controller.ts` | 1 | 94 | 3 | 116 | 作者 façade；继续分文稿、目录、表单及预览 owner，明确未达体积 |
| `src/ui/story-editor/model.ts` | 27 | 4 | 49 | 16 | 作者交叉 model 中心；继续读图/草稿结构边界 |
| `src/ui/story-editor/structured-value.ts` | 24 | 3 | 26 | 4 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/story-editor/view.ts` | 3 | 24 | 3 | 38 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/editor-workspace.ts` | 27 | 4 | 28 | 7 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/game-page-contracts.ts` | 0 | 0 | 33 | 5 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/panel-state.ts` | 5 | 1 | 62 | 8 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |

### 所有类方法 / 巨类异常

| 类位置 | 方法数 | 跨度 | 责任 / 归宿 |
| --- | --- | --- | --- |
| `src/ui/controller/controller.ts:420 UIController` | 306 | 5058 | UI façade；继续抽页面 owner 和真实绑定，明确未达体积 |
| `src/ui/story-editor/controller.ts:135 StoryEditorController` | 232 | 4557 | 作者 façade；继续分文稿、目录、表单及预览 owner，明确未达体积 |
| `src/arona-clicker/runtime/runtime.ts:107 AronaClickerRuntime` | 183 | 2919 | 应用采用/恢复/作者协调；独立持久化与作者租约路由 |
| `src/arona-clicker/services/story/story-service.ts:104 StoryService` | 131 | 1668 | 单会话/调度 façade；继续独立续接路由、scene 与查询 |
| `src/arona-clicker/state/state-mutation-service.ts:99 StateMutationService` | 114 | 1419 | 唯一事务写入；内部经济/状态事实分域，保留单 owner |
| `src/arona-clicker/runtime/runtime-game-instance.ts:168 GameInstance` | 124 | 1366 | 稳定实例装配，查询与业务协调余项待按 owner 往下迁 |
| `src/data-services/registry/registry.ts:83 Registry` | 111 | 1201 | 内容中心目录+有效来源；窄查阅，高扇入合理，继续域内变异分片 |
| `src/arona-clicker/services/map/map-run-service.ts:82 MapRunService` | 46 | 1019 | 唯一 map slot/token；已抽算法，草稿/入口继续小片治理 |
| `src/data-services/datapack/package-library.ts:34 PackageLibrary` | 76 | 793 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/engine/effect/affector-engine.ts:162 AffectorEngine` | 63 | 780 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/ui/workspace/editor-workbench.ts:185 EditorWorkbench` | 61 | 767 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/datapack/working-copy.ts:234 PackWorkingCopies` | 47 | 752 | 工作稿/CAS owner；继续读源/文件 I/O 分域 |
| `src/ui/navigation/selector-page.ts:91 SelectorPage` | 49 | 730 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/datapack/pack-manager.ts:37 PackManager` | 42 | 677 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/arona-clicker/services/progression/color-system.ts:50 ColorSystem` | 47 | 673 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/world/init-service.ts:120 InitService` | 45 | 623 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/data-services/datapack/pack-storage.ts:113 IndexedDbPackSnapshotStore` | 39 | 519 | 作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:62 OperationRuntimeService` | 33 | 360 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/engine/effect/trigger-system.ts:117 TriggerSystem` | 34 | 312 | 引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片 |
| `src/ui/workspace/editor-workspace-appearance.ts:38 EditorWorkspaceTheme` | 34 | 308 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/runtime/runtime-game-surface.ts:9 RuntimeGameSurface` | 128 | 301 | 内部兼容 forwarding；逐能力迁真实消费者，不建 service locator |

### 长函数：所有 ≥200 行优先项（含非产品）

| 函数位置 | 类别 | 行数 | 责任 / 归宿 |
| --- | --- | --- | --- |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts:1082 exerciseOrganization` | test | 705 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `tests/engineering-modularization/author-action-receipt.test.ts:63 (anonymous)` | test | 508 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/ui/story-editor/directory-management.ts:19 createStoryDirectoryManagement` | product | 492 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/validation/gameplay-map-effect-context.ts:122 validateGameplayMapEffectContext` | product | 490 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `tests/engineering-modularization/r1-regressions-file-persistence.test.ts:13 (anonymous)` | test | 488 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/ui/workspace/datapack-actions.ts:60 bindDatapackPart` | product | 475 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/ui/workspace/content-columns.test.ts:17 (anonymous)` | test | 468 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts:1789 (anonymous)` | test | 452 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/arona-clicker/services/map/map-effect-planner.ts:65 planMapEffectSource` | product | 445 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `tests/engineering-modularization/engine-0567-product-checkpoint.test.ts:32 (anonymous)` | test | 430 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/ui/workspace/pack-working-files.ts:85 openFiles` | product | 427 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:23 createAg1EffectLedger` | product | 416 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/controller/controller-events.ts:38 bindEvents` | product | 409 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts:178 exerciseImport` | test | 398 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `tests/engineering-modularization/author-integrated-buttons.test.ts:11 (anonymous)` | test | 392 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/data-services/registry/registry-validate.ts:147 validateDatapack` | product | 375 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `tests/ui/workspace/next-area-page-integration.test.ts:50 (anonymous)` | test | 370 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/data-services/registry/registry-table-steps.ts:30 createRegistryTableSteps` | product | 369 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/arona-clicker/services/map/gameplay-b-preview-input.ts:160 indexGameplayBActionPreview` | product | 364 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/data-services/validation/gameplay-map-action-definition.ts:25 validateMapActionContent` | product | 359 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/ui/workspace/author-diagnostic-review.ts:67 mountAuthorDiagnosticReview` | product | 353 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/map/projection/encounter-view.ts:110 projectEncounterWorkspace` | product | 347 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/map/map-ag1-source-schedule.ts:17 runAg1Sources` | product | 335 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/story-editor/catalog-dialog.ts:46 openStoryCatalogDialog` | product | 335 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/author-organization-controls.ts:8 bindAuthorOrganization` | product | 331 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/map/map-encounter-receipt-settlements.ts:110 restoreGroupedReceiptSettlements` | product | 326 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/data-services/validation/gameplay-map-effect-context.ts:276 validateEncounter` | product | 325 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/ui/controller/user-theme-dialog.ts:537 bindUserThemeLayerManager` | product | 323 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/registry/operation-content-validation.ts:519 checkEvent` | product | 316 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/ui/story-editor/condition-tree-dialog.ts:39 openConditionTreeDialog` | product | 306 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/controller/controller-actions-story.ts:101 bindStoryActions` | product | 301 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/entity-workbench.ts:178 entityTool` | product | 300 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/map/map-encounter-restore.ts:180 restoreEncounterSnapshot` | product | 299 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/controller/controller-author-adoption.ts:38 openAuthorAdoption` | product | 297 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/engineering-modularization/author-version-provider-targets.test.ts:38 (anonymous)` | test | 291 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/ui/story-editor/binding-node-interactions.ts:105 handlers` | product | 290 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/workspace/editor-explorer-column.ts:236 createEditorExplorerColumn` | product | 288 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/operation/operation-action-content-validation.ts:150 validateOperationActionContent` | product | 282 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/map/map-run-restore.ts:158 restoreRunState` | product | 278 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `tools/node-graph-ui-demo/app.ts:640 solveLayout` | tool | 277 | 工具 / 审计；单独维护输入与产物 |
| `src/ui/workspace/editor-explorer-column.ts:250 bind` | product | 273 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/operation/operation-definition-validation.ts:350 validateLocations` | product | 266 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/operation/operation-view-projector.ts:530 projectOperationView` | product | 253 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/workspace/pack-working-definitions.ts:37 openDefinitions` | product | 253 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/services/map/gameplay-b-hand-resolver.ts:365 drawGameplayBHands` | product | 252 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/controller/operation-card-gestures.ts:432 bindCardTargetGestures` | product | 247 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/registry/runtime-content-reference-rules.ts:307 collectDefinitionReferences` | product | 245 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/ui/main.ts:74 boot` | product | 242 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/runtime-editor/create-world-definition-edits.ts:10 createWorldDefinitionEdits` | product | 242 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/authoring/content-query.ts:138 createContentQueryProjection` | product | 241 | 支撑模块；逐真实消费者审查，避免移动指标 |
| `src/arona-clicker/services/operation/operation-definition-validation.ts:374 (anonymous)` | product | 240 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/ui/components/character/variant-training-panel.ts:8 mountVariantTrainingPanel` | product | 239 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/engineering-modularization/author-linked-story-navi.test.ts:13 (anonymous)` | test | 239 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/ui/runtime-editor/create-world-definition-edits.ts:12 editDefinition` | product | 237 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/data-services/validation/gameplay-map-action-definition.ts:132 validateEncounter` | product | 236 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/ui/presentation/next-consumer-bindings.ts:263 collectNextConsumerPlans` | product | 235 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/engineering-modularization/game-num-invalidation.test.ts:55 (anonymous)` | test | 234 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/arona-clicker/runtime/runtime.ts:1847 applyWorkspaceConfigurationInternal` | product | 231 | 应用采用/恢复/作者协调；独立持久化与作者租约路由 |
| `src/ui/controller/user-theme-dialog.ts:243 bindUserThemeEditor` | product | 231 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/arona-clicker/runtime/runtime-commands.ts:112 createGameCommands` | product | 221 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/ui/workspace/entity-workbench.ts:256 project` | product | 220 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `tests/engine/theme/user-theme-service.test.ts:10 (anonymous)` | test | 214 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/arona-clicker/services/operation/operation-definition-validation.ts:618 validateOperationEventDef` | product | 213 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/operation/operation-resolution-planner.ts:876 prepareSceneOffers` | product | 213 | 独立 plan 总文件；已有阶段提取，逐行为进一步分片 |
| `tests/engineering-modularization/content-incremental.test.ts:61 (anonymous)` | test | 212 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/data-services/registry/runtime-content-reference-rules.ts:339 (anonymous)` | product | 210 | 目录/独立 validation；共享纯校验但保留独立拒绝证据 |
| `src/arona-clicker/services/map/map-encounter-history-restore.ts:22 restoreAg1EncounterCommitReceipt` | product | 209 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `src/arona-clicker/services/map/map-effect-status-instructions.ts:17 applyStatusInstruction` | product | 206 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `tests/engineering-modularization/author-story-view-save.test.ts:18 (anonymous)` | test | 203 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |
| `src/arona-clicker/services/operation/operation-definition-validation.ts:833 validateOperationActorInitializations` | product | 201 | 领域服务；按一同变化的理由拆算法、查询与 transaction adapter |
| `tests/engineering-modularization/adoption-indexeddb.test.ts:161 (anonymous)` | test | 200 | 独立回归 fixture / oracle；保留跨域场景；可按测试主题审读 |

产品 >500 行 AST 函数：零。全部 100–199 行复核位置亦记录于机器清单（196 项）；AST 包含嵌入回调，不能加总为顶级方法数。

### 函数相似候选全部

词法候选 3969 个函数体；精确相同 1 组；近似 8 对；排除同一主体的重叠嵌套 134 对。

- RAW 完全相同：`src/arona-clicker/services/map/projection/receipt-view.ts:14 freezeMapEffectStatusRemoveTrace` ↔ `src/arona-clicker/services/map/projection/receipt-view.ts:48 freezeMapEffectStatusCategoryRemoveTrace`。
- Jaccard 1：`src/arona-clicker/services/map/map-run-service.ts:572 setItemAdditionalTarget` ↔ `src/arona-clicker/services/map/map-run-service.ts:515 setAbilityAdditionalTarget`。
- Jaccard 1：`src/arona-clicker/services/map/projection/encounter-view.ts:391 (anonymous)` ↔ `src/arona-clicker/services/map/projection/encounter-view.ts:285 (anonymous)`。
- Jaccard 1：`tests/engineering-modularization/working-content-query.test.ts:37 prepareFixture` ↔ `tests/engineering-modularization/author-editor-history.test.ts:44 prepareFixture`。
- Jaccard 0.9492：`src/arona-clicker/services/map/map-run-resources.ts:210 restoreTeamResourceBalances` ↔ `src/arona-clicker/services/map/map-run-resources.ts:192 restoreActorResourceBalances`。
- Jaccard 0.9466：`tests/engineering-modularization/story-recovery-golden.test.ts:50 make` ↔ `tests/engineering-modularization/story-completion.test.ts:211 make`。
- Jaccard 0.9218：`src/arona-clicker/services/map/map-run-node.ts:160 freezeShopEffects` ↔ `src/arona-clicker/services/map/map-run-node.ts:143 freezeShopCosts`。
- Jaccard 0.8824：`tests/engineering-modularization/story-recovery-golden.test.ts:24 fresh` ↔ `tests/engineering-modularization/story-press-resume.test.ts:25 fresh`。
- Jaccard 0.8814：`src/arona-clicker/services/operation/operation-definition-validation.ts:198 validateOutcomeConditions` ↔ `src/arona-clicker/services/operation/operation-definition-validation.ts:169 validateObjectives`。

具体归宿见前文，不将形状相似当作业务等价。

### 实例符号审计（真实类型，而非名称匹配）

- gameInstance：直接纯类型导入文件 3；实际 class symbol 引用文件 6；有 whole transfer 的直接类型导入文件 1；组合根自身转交 1。
| 路径 | 完整转交次数 | 归宿 |
| --- | --- | --- |
| `src/arona-clicker/runtime/runtime-game-surface.ts` | 0 | 内部兼容 forwarding；逐能力迁真实消费者，不建 service locator |
| `src/arona-clicker/runtime/runtime-installation.ts` | 1 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/arona-clicker/runtime/runtime-ownership.ts` | 2 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/arona-clicker/runtime/runtime-wiring.ts` | 0 | 高扇出合法装配根；不承载领域算法 |
| `src/arona-clicker/runtime/runtime-world-transition.ts` | 0 | runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner |
| `src/arona-clicker/runtime/runtime.ts` | 7 | 应用采用/恢复/作者协调；独立持久化与作者租约路由 |
| `src/ui/development/area-map-demo.ts` | 1 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |

- uiController：直接纯类型导入文件 4；实际 class symbol 引用文件 6；有 whole transfer 的直接类型导入文件 3；组合根自身转交 45。
| 路径 | 完整转交次数 | 归宿 |
| --- | --- | --- |
| `src/ui/controller/controller-events.ts` | 5 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `0e666f00:src/ui/controller/controller-panels.ts` | 5 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/development/area-map-demo.ts` | 2 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/main.ts` | 3 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/runtime-editor/actions.ts` | 157 | 渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域 |
| `src/ui/story-editor/controller.ts` | 0 | 作者 façade；继续分文稿、目录、表单及预览 owner，明确未达体积 |

名为 game/controller/runtime/context/registry/state/this 等的启发式裸转交全部记录于 `namedTransferCandidates`，和真正 class symbol 清单分别读。方法的窄 owner 绑定、合法组合交换、内部 this 与不必要的整对象 forward 不等同。

### 非 TS 源文件单独计量（不纳入 TS SCC 和规模目标）

| 扩展名 | src 文件数 | 字节数 | 文本≥600 行路径 |
| --- | --- | --- | --- |
| css | 52 | 584396 | `src/ui/css/editor-workspace.css` (606)；`src/ui/css/layout.css` (992)；`fd244af8:src/ui/css/map-workspace.css` (1716)；`src/ui/css/modal.css` (890)；`src/ui/css/next-area-page.css` (640)；`src/ui/css/runtime-editor.css` (1930)；`src/ui/css/selectors.css` (945)；`src/ui/css/story-editor.css` (733)；`src/ui/runtime-editor/codex/codex.css` (1121) |
| html | 1 | 25527 | 无 |
| json | 6 | 877903 | `src/arona-clicker/content/base-pack/content.json` (20612)；`src/data-services/authoring/schema/current.gen.json` (14737)；`src/ui/development/area-map-demo/content.json` (692) |
| png | 2 | 1477775 | 无 |
| svg | 6 | 123600 | `src/data/ba_triangles.svg` (1353) |
| ttf | 3 | 264804 | 无 |

另有全 tracked 非 TS 顶层/扩展名数量于 `trackedNonTs`，包括 docs / ai / script / data，非编译输入或图形/字体资源单独治理。
