# Task 0892 · Engine 协议与工厂的反向引用

状态：待验收

## 1. 任务目标与范围

让一个新表达式数据类型的定义无需反向载入实现它的工厂。

## 2. 当前实现

engine/contracts、types、def-factory、core 之间存在包含 expression、affector、witness 与聚合入口的混合环。

主责索引 0892 共 53 条。基准路径样本 `src/engine/contracts/affector.ts`、`src/engine/contracts/chat-flow.ts`、`src/engine/contracts/chat-presentation.ts`。

## 3. 目标设计

最小表达式与效果数据结构可脱离工厂和求值器使用。契约与构造函数各有明确来源，内部不经 index 回到自身实现。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。从 0889 的 Engine SCC 生成边表，追最短回路。优先替换内部聚合导入，按实际共用含义下沉值形状或窄读取契约。核对外部导出、类型推导与声明生成。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0891，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

列出实消的回路及剩余边。构造器默认值、事件形状、公共类型导入和 Schema 一致。无为降指标增加的大型 types 聚合文件。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 从 0889 的 Engine SCC 生成边表，追最短回路。
- [x] 列出实消的回路及剩余边。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成契约迁移，待负责人及 0897 全组复核。

- 基准 d645bce8 中 Engine 混合 SCC 为 32 与 3 文件。最短 32 文件组回路为 `contracts/affector → types/expression → contracts/timed-affector → contracts/affector`；另一短路为 `types/expression → contracts/effect-runtime → types/expression`。较长的闭环由 state-query → tag-effect → game-num-eval → types/index → def-factory/index → affector-pack → affector 汇合。用 0889 的 `buildAtlas` 对 .test-artifacts/architecture-baseline-source 与当前工作树复算，实际边表与最短回路留在 .test-artifacts/0892-0893-engine-scc.json。工作树只余 3 文件 GameNum build/tag/宿主混合组（0891 并行处理），32 文件组消失；本片无新值环。
- 表达式值、Condition、Funclet 的数据声明统一归原 contracts/expression；Effect 及其参数形状归 contracts/effect。effect-runtime 持有操作元数据与运行处理器契约，直接消费声明，不再反向依赖兼容出口。types/expression 保留历史公开 re-export，内部工厂、事件、状态与故事契约已经改接定义源。
- Affector 的地址、来源键、宿主与目标归 contracts/affector-address，timed-affector 和 witness 不再经过带完整 Effect 的 affector。Zone 声明和记录归 contracts/zone，节点形状、实体引用归 contracts/game-num-node，ResourceInput 与唯一通配符归 contracts/resource-input。原 tag-effect、game-num-eval 与 resource-readers 仍保留稳定旧公开类型/值出口；内部契约只取基础定义。core/dev-log 与 event-bus 类型仅取 types/events，不载入工厂。
- 覆盖 53 项：contracts 下的旧字段形状保留；上述反向边以外 chat/receipt/event/resource/save/story/talklet/world-information 等均为已有稳定契约；core 的 anonymous-id/display-name/entity-id/resource/seeded-random/tag 和 witness 机制保持既有算法；def-factory 的各构造器仍持有构造职责，直接使用最小数据声明，types/character/ids/extra/reveal/trigger 等保留现行公共声明或兼容出口。三个公共 index 保留是为了外部消费者，不在新内层回路上。没有修改状态字段、写端口、构造默认值或事件形状。
- 施工前 4 个相关测试文件 (game-num-invalidation、engine-witness、timed-affectors、owned-affectors-runtime) 21 tests 全通过。施工后连同 read-evaluation 共 5 files / 23 tests 全通过（包含其它并行切片新增测试）。`npx --no-install tsc --noEmit` 成功；选定 engine/types/index、engine/contracts/index 与 game-num-eval 执行 `tsc --declaration --emitDeclarationOnly` 也成功，声明产物位于 .test-artifacts/0892-engine-declarations。现有 architecture 检查通过（UI 混合环、超大文件仍有审查提示）。
- Schema 生成器将声明文件来源纳入产物，因此 check:schema 在未重生时产生预期漂移。通过 parseCurrentContentSchema 对比基准生成文件：均 1237 nodes，去掉 sources 后完整 JSON 逐字节相等；来源变化集中在 tag-effect、types/expression 及并行 theme 类型迁移。组末协调执行 gen:schema/check:schema，不能手改生成物；本片未自行更新共享生成物。
- 未验：全量回归、浏览器与集成后的最终 Schema/架构验收，由本组收口复跑。
