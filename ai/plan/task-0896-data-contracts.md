# Task 0896 · 数据声明、Registry 与验证职责

状态：待验收

## 1. 任务目标与范围

让包内容的结构验证可以脱离游戏实例与具体编辑器运行。

## 2. 当前实现

data-services/contracts、definition、normalization、registry 和 validation 共同处理内容定义与校验。

主责索引 0896 共 63 条。基准路径样本 `src/data-services/contracts/affection-config.ts`、`src/data-services/contracts/area-map.ts`、`src/data-services/contracts/chara-profile.ts`。

## 3. 目标设计

把声明形状、纯定义解析、索引组装与校验入口分开。查询侧不依赖编辑 UI 或产品运行实例，写入和校验规则有明确入口。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追一条故事、地图和实体定义从输入到注册链。消除跨域回路，按原依赖顺序组合独立校验器。分清通用定义校验与运行中合法性检查。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0895，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

有效包结果、错误路径与诊断顺序保留。覆盖重复 ID、失效引用、缺资源及正常包，确认现有 Schema 与内容数据无意外变化。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追一条故事、地图和实体定义从输入到注册链。
- [x] 有效包结果、错误路径与诊断顺序保留。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 入口、所有权与真实接线

- 分片输入 `datapack/fragment-parser.ts`（parseFragment → mergeFragments）保留 JSON 路径和声明顺序。正式 Build 在 `datapack/content-build.ts` 中创建独立 Registry，按选包 load 后做 world/character/area-map/shop 的跨包最终检查；只有成功的准备态才 captureInstallation / bindPreparedContent。不是调用玩家运行实例做静态验证。
- Story：stories、activeStories/passiveStories 分片 → 激活方式结构检查 → Registry.validate → validateDatapack（Story 初始化归属、Entry 目标、池、后续关系）→ validateStoryDirectories（目录和 Pic 引用）→ RegistryTableSteps 合并 story 及独立 Entry 表、目录和出处索引。saveStoryAuthoring 仍校验候选再由 Registry 修改；不替换写入口。
- Map：maps 分片 → validateDatapack 原序检查 Map id、拓扑、初始队伍及 HP、动作/局部资源/候选池及效果上下文 → tableSteps 的 maps 步骤安装。静态检查已明确只读取声明、已知角色 ID 与物品类型；MapRun 当前回合/余额/回执合法性仍由产品运行域负责。
- Entity：items / inits / areas 等分片 → 重复、ID 与引用规则 → tableSteps 所属表、来源与 Area/Spot 关系索引。RegistryTables 是每个 Registry 单独拥有的数据；装配函数不会持有全局实例。全部表的 merge 与 clear 仍共享同一张有序步骤表，不改变覆盖次序、Map identity、资源冻结、Tag 重建和安装快照行为。Registry 保留查询、验证、变更及封存绑定的稳定外部接口，不向调用者暴露内部表步骤。

### 文件去向与保留理由（主责 63 项全片路径对账）

| 组（数量） | 处置 |
| --- | --- |
| contracts 全部 33 项 | 31 项原路径保持，声明形状、标识、小型纯解析器是稳定契约，按叶子依赖，无运行实例或编辑器导入。story-node.ts / story-node-actions.ts 的共有正文、呈现类型抽出到 story-content.ts，原类型导出保留、动作直接依赖叶子，消除该双向纯类型环。 |
| definition 全部 4 项 | 保留 types → resolution → reference-resolution → diagnostics 的具体依赖方向，无 Registry 或 UI；同类解析规则已独立。 |
| index.ts 1 项 | 保留外部公共出口。内部改用所属叶子的 import，无新增内部通过公共 index 建立回路。 |
| normalization 1 项 | gameplay-map-effect-program.ts 保留已经独立的效果程序归一化，仅引用声明及纯语法验证。 |
| registry 14 项 | registry.ts（1744 → 1282 行）移出 RegistryTables 与 TableStep 实现到 registry-tables.ts、registry-table-steps.ts；完整构造和表步骤真实调用替换，不遗留旧清单。registry-validate.ts（1598 → 559 行）保留编排，静态规则拆出 gameplay-map-definition.ts、gameplay-map-action-definition.ts、story-declarations.ts、datapack-effect-declarations.ts，以及 registry-error.ts / plain-record.ts 两个小叶子。原 12 项：area-map-validation、operation-content-validation、story-directory-validation、world-reveal-validation（已独立的静态领域校验）；registry-spot-mutation、registry-world-mutation、registry-story-mutation（修改/收据契约与候选投影）；runtime-content-browser 及四个 runtime-content-* 引用/context/type 文件（查询快照、引用关系与只读诊断，不包含产品运行状态和具体编辑器）。按责任保留。 |
| validation 10 项 | 现有 gameplay-map-candidate-pools/effect-context/effect-syntax、story-card-gradient/continuations/entry/node-structure/performance/run-flags、theme-scopes 已是领域规则，保持入口及错误语义；上表新增模块使用这些叶子，不建立 Registry 反向依赖。 |

另外沿直接消费者处理了真实 4 文件混合环：Registry → story-authoring → content-policy-dsl → content-policy-types → Registry。共享 `validateEffectList` 的实现移到独立 datapack-effect-declarations.ts，story-authoring 直接引用，content-policy-dsl 保持旧导出与实际校验调用。原作者规则、错误 code/path/message 不变。Registry 自身的 Extra / Engine 类型 import 指向实际所属叶子而不经大出口；没有用动态或忽略边掩盖环。

### 行为对照与验收证据

- 本片新增 `tests/data/datapack/registry-validation-order.test.ts`，同一个 fixture 在 d645bce8 源码快照与修改后树上运行；原样验证 fragment → validateDatapack → Registry.load 的 story、map、item、area 索引、Pic kind，clear / captureInstallation / bind 后 Map identity 以及恢复数据不变；静态 validator 不需要产品 Runtime 或 DOM。
- 诊断优先级按原先顺序逐个消故障：Duplicate item id → Map unknown start Node → Map unknown Character → Story entry unknown story；断言完整原错误文本及 RegistryError 类型；缺目录 cover Pic 的失败在 merge 之前发生，比较安装事实深等且 Registry.validate 不写入。实际字节缺失由原 content-link 回归覆盖，保持静态规则和资产层职责区分。
- d645bce8 隔离源码快照与修改后树，各直接运行 Vitest 同样四份测试（registry-validation-order、area-map-pack、content-link、prepared-content），均 4 文件/13 测试通过。经父任务确认避免并行 npm test 写同一个 latest.log 的冲突，使用 `node node_modules/vitest/vitest.mjs run --silent --maxWorkers=1 <四个路径>`；基线新增测试只临时复制后清理。最后移除两个混合环后，再增跑 r1-regressions-story-forms 与 r1-regressions-entry-pool，合计 6 文件/23 测试全通过（123.24s），验证 Effect 列表共享、Entry 激活/奖励/后续及池关系和已知作者交互。迁移期 TypeScript 检查无 src/data-services 诊断。最终全项目 Schema、类型、边界检查由 0897 汇总。
- 只调整声明的文件位置与依赖，不调整任何 Schema 字段、内容数据、错误文本或成功/失败次序。Story 契约叶子迁移可能更新生成 Schema 的源码 provenance，由父任务统一执行 check:schema / gen:schema，不手工修改。

### 剩余审查

Registry 仍持有正式变更和跨包关系检查，下一组 Data Services 生命周期/产品组装继续按实际使用收窄，不能为了行数改掉原子变更。Gameplay Map action 静态检查单函数仍约 780 行，具有有序上下文共享和失效先后依赖，后续 0947–0957 按地图领域继续拆分；本次避免重排。Operation 独立静态校验器仍约 871 行，同属后续 Operation 细化范围。未单独执行浏览器、运行时地图战斗全量或全仓回归；本片仅提供数据及直接消费者回归证据。
