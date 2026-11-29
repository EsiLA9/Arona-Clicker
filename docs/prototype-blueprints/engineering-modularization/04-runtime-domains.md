# 04 · Runtime、玩法与状态提交

## 装配的输入和生命期

应用宿主从已选包、环境 I/O、可选旧存档、时钟及配置进入。先得到候选有效定义，准备 PlayerState 所有者、Stats、EventBus、Trigger/Effect 及 tick，再构造 World、Character/Economy、Story、Map 和 Operation。实际初始化顺序以 `runtime-wiring.ts:wireGameInstance` 和 `runtime-game-instance.ts:constructor` 对照，尤其核实早期事件订阅、可见性刷新、角色能力和存档导入中使用的已装配服务。

```ts
type RuntimeParts = {
  readonly state: PlayerStateOwner
  readonly content: GameContent
  readonly foundation: RuntimeFoundation
  readonly world: WorldRuntime
  readonly economy: EconomyRuntime
  readonly characters: CharacterRuntime
  readonly progression: ProgressionRuntime
  readonly story: StoryRuntime
  readonly map: MapRuntime
  readonly operation: OperationRuntime
}
// 组合示意，已有门面先直接委派。
const runtimeMap = createMapRuntime({
  content: activeContent.map,
  party: character.mapAdmission,
  itemDebit: economy.mapItemDebit,
  worldFacts: world.mapFacts,
  rng: mapRng,
})
```

模块接收实际所需的定义读口和能力，各自构造命令、查询与私有状态。运行事件订阅的注册和解除随当前环境管理，重新 Init、Lobby 与切包时按现有语义使用全局、世界线、运行会话不同存续范围。存档优先沿 `runtime-save.ts:restoreFromSave`，先完成基础和有效定义，再恢复各拥有者，最后打开路由与时钟。恢复失败依旧有机制退出或拒绝，不提前让已废弃订阅接收事件。需长期保留的监听由所属生命周期挂接。剥离 `GameInstanceMutable` 按真实注入完成顺序做，兼容 getter 和 `createGameCommands` 保持既有读取与返回。

### 创建、换代和清理

| 部件 | 创建依赖、状态与寿命 | 查询、命令与清理 |
| --- | --- | --- |
| PlayerStateOwner | 每 GameInstance 一个；初始化或读档换引用，管理 global、per-Init 当前和快照。写规则经所属 Port 回到该引用 | 按域提供投影、独占提交、保存/恢复。退出 Init 按原归属存留，旧引用和准备凭据失效 |
| GameContent | 有效 Registry、图片及来源；按内容 generation 安装，候选单独校验。游戏部件接稳定的内容读取端口取当前 generation | 查所属域、捕获/安装/恢复。换代后清理旧资产引用和缓存；失败继续使用旧代 |
| Foundation | GameInstance 持有本实例 Stats、EventBus、Condition/Value/Effect 和 tick。Stats 依旧按当前保存及 Init 归属 | 提供派生/条件执行、领域事实或窄写口；暂停 tick，再解绑依附实例或 Init 的监听，释放实例时清队列和全部相关注册 |
| World | 依赖 Init/Area/Spot 有效定义、世界状态读取/写入、条件与效果。运行位置和设施来自 PlayerState | 读取当前 Init、区域和设施、可达性；调用进入、出入 Lobby、旅行及 Spot 行为。Init 变更撤销旧路线/cache 和旧等待调用 |
| Economy | 资源/物品/Shop 定义、库存与资源桶、专用 Stats 写面；游戏实例长期服务，当前状态以 PlayerState 为准 | 查询余额与购买资格，执行购买、奖励、道具准备/提交；换代或 Load 废弃旧准备凭据 |
| Character / Progression | 角色定义、变体、装备、等级/好感曲线和状态；Progression 使用 Character 的窄查询，持久指标归状态写面 | 查角色及入场能力，处理装备、培养和进度奖励；Init/内容变动按归属重算派生，清除旧版缓存/订阅 |
| Story | Story 内容、世界及进度查询、条件、演出与受权副作用；StoryService 持有通道，节点播放 session 为单次会话 | 开始、交互、取消、续接和回顾；关通道释放节点句柄，换游戏关全部作用域。预览创建另一个隔离 session |
| Map | Map 内容、入场角色能力、World 事实、库存写口和 RNG。游戏实例一个 owner，MapRun 从入场到终局/放弃 | 查询运行/关系、移动、规划/提交、恢复；明确回收版本/临时凭据，依当前规则保留终局与重放资料 |
| Operation | Operation 内容、参与者能力、RNG 和既有观察策略。游戏实例一个 EventRun owner，观察另归领域观察模块 | 入场、准备、结算、路径与查询。按当前 Init/Load/停止规则清除计划和观察，序列化只纳入实际持久项 |

Application 的 GameLifecycle 调用 `createRuntimeFoundation` 后显式构造 PlayerState、内容查询及各领域。Foundation 创建时只用私有依赖，Condition 读取 Stats 和世界查询由构造/装配时提供。领域命令、查询直接给消费者，`createGameCommands` 由这些公开端口组出兼容 API，无需 re-import GameInstance。先将 `wireGameInstance` 中可自立的构造改为返回对象并由构造器赋值，后把 `WiringHooks` 的状态、可见性和离线回调移给各自拥有者或生命周期调度，终于删除 `GameInstanceMutable`。每次切片均从实际 getters、启动、Init、Lobby 与存读档验证。

每次装配记录已建组件的释放动作。子部件失败时逆序回收已建资源；应用级包库和作者会话不随失败清掉。切换内容/读档时停止旧 tick 并建立候选，成功才对外发布新版本、重挂消费者及恢复 tick，拒绝则恢复旧可用的运行目标并清理候选。计时器、订阅及异步回执带运行/Init 代次，禁止旧结果写新代。纯 Rules、Projector 和 Codec 无长期监听；构造时接确定输入即可。

建议依次验收只读 Map 工作区、写命令与跨所有者协调、Runtime parts 显式装配。Map 查询从 `GameInstance.mapRun.getWorkspaceView` 迁，直接消费者为实际 Map 工作区及关系投影。完成后旧 getter 委派新投影。把图标、格式化、弹窗定位保留在 Game UI，自身输出仍包含旧 UI 所需的领域状态和不可操作缘由。命令先迁 `commitMapEncounterRound`，由 GameInstance 兼容委派。重连测试、存档协议和其他领域后，组合根保留构造和生命周期，退出具体选择、效果和购买规则。

| 运行组成 | 状态与接口 | 生命周期、消费者和首个接线点 |
| --- | --- | --- |
| World | Init/Area/Spot 定义读面，当前进入位置、设施、揭示和路线，持久写经领域状态命令 | 世界线进入、旅行、Lobby/恢复。先迁实际 AreaMap 旅行读写与保存入口，保留世界线归属 |
| Economy | 资源、库存、购买与消耗规则，给 Map、Story、World 提供最窄的消费/奖励能力 | PlayerState 世界线和全局桶沿旧规则。首个跨域样本为 Map 道具，另一独立样本是 `commitShopTransaction` |
| Character / Progression | 角色实例身份、变体、装备/经验/等级、派生能力，进度与奖励登记 | 同角色被 Map/Operation 读取能力时返回事实和所属页；各玩法拥有本局状态。测试兼顾练度、装备和外部奖励 |
| Story | 节点会话、通道、触发、续接和奖励 | 现有 StoryService、`createStoryNodeActionHost` 和播放会话转成明确宿主能力 |
| Map | 唯一 MapRun owner，本局版本、草案、回执等 | Gameplay B 入口和工作区，成功失败结果及存档 |
| Operation | 唯一 EventRun owner、计划及机关状态，观察记录按现有持久边界 | Operation 现有入场、卡牌计划、批次执行及恢复 |

## Map 如何从预览走到回合提交

沿 `tests/ui/gameplay-b/gameplay-b-map-vertical-slice.test.ts` 的真实基线，从设施选择 `gameplay-b:map:minimal-battle`，配置队伍、打开地图、移动进入遭遇。选择卡牌和合法目标，查看预览结果后提交。成功 UI 应显示下一回合或结局，Map 版本推进一次，关系和工作区读到同一版本。已有道具用例再见 `tests/engine/gameplay-b/gameplay-b-map-ag1-commit.test.ts` 和 `gameplay-b-map-source-transactions.test.ts`。准备阶段切换道具可用性作为失败对照，确认库存、回合、Stats 和 RNG 均按预期。保存读取 `gameplay-b-map-save-resume.test.ts` 与 `gameplay-b-map-ag1-restore.test.ts` 的现有档快照后按原语义恢复。

| 内部模块 | 输入与结果 | 现有迁入点 |
| --- | --- | --- |
| Run Lifecycle | 有效 Map 版本、队伍确认、路线等输入，返回本局状态；入口、移动、完成、失败、放弃 | `MapRunService.start`、move 和终局记录，现有 GameInstance 入口 |
| Encounter | 从 owner 取得只读快照，准备回合、动作替换、提交判定，返回 detached plan | `prepareEncounterRoundCommit` 中可独立核对的纯规划；安装与重放记录在 owner |
| Cards & Actions | 当前牌区、actor/target/候选池规则与随机输入，返回合法目标、选择及候选 | `gameplay-b-hand-resolver.ts`、`gameplay-b-target-selection.ts`、card catalog |
| Effect Resolution | 当前回合计划、有效定义、规则顺序、RNG 输入，输出效果及凭据 | `map-effect-planner.ts`、`map-effect-receipt-validator.ts` |
| Status System | 状态集合、持续时间、作用局部值，返回更新或拒绝 | `map-encounter-statuses.ts` 与 `map-encounter-locals.ts` |
| Commerce & Reward | Map 内权益、道具、交易或奖励，计划外部玩家写入 | 先提取现有道具使用条件和库存协作。Shop/奖励按具体命令逐项迁 |
| Save & Restore | owner 快照、规则版本与已接受定义，返回校验后的恢复结果 | `createSaveSnapshot`、`restoreSaveSnapshot` 及定向存读档测试 |
| Projection | 只读 run/card/effective content/preview，返回工作区、关系及失败数据 | `map-relation-projector.ts` 和 `GameInstance` 视图构造 |

### Map 两级内部构造与输入

```text
map/
  runtime/       owner、run-lifecycle、跨所有者 encounter-commit
  encounter/     planner、draft、cards/（牌区、候选、目标）、status/（状态、局部变量）
  effects/       program/、execute/、receipt/（shape、identity、trace、replay）
  persistence/   snapshot、restore
  projection/    workspace、relations、results
```

`runtime/owner` 验证 run/round/version，抽取只读运行输入交给 Encounter Planner。Planner 按选择和已确认牌区调用 Cards & Actions，产生具名行动、来源、合法目标与排程。它将有序行动和 status/local 当前值传给 effects 执行器，执行器按当前定义和顺序产出效果、状态增量、凭据及下一 RNG 游标。Planner 得到 detached plan 后由 owner 叠加到私有状态候选，符合前置才安装。过程输入按机制传递，公开命令或投影保持既有形状。

```ts
type EncounterPlanningInput = {
  encounter: ReadonlyEncounterInput
  chosen: readonly ChosenAction[]
  cards: ActionCandidates
  content: EncounterRuleSlice
  rng: RngCursor
}
type DetachedRoundPlan = {
  mapChanges: EncounterChanges
  nextRng: RngCursor
  receipt: EncounterCommitReceipt
  external: readonly MapExternalWrite[]
}
```

Cards 只接牌区、行动候选、actor/target 局部事实与规则。Effect 执行只接规范化、固定定义、目标、状态和 RNG。Status 模块供 Planner/Effect 使用纯演算函数。上述叶子不取完整 Registry、PlayerState 或 MapRunService。展示和存档只通过快照，恢复 codec 通过内容规则返回合法候选再由 owner 安装。预览和提交复用只读规划过程，只有 owner 可决定是否消费下一 RNG 游标。

大型 `map-effect-receipt-validator.ts` 从入口 `validateMapEffectCommitReceipt` 按校验所需证据分组。shape 负责解码和路径错误，identity 核实来源及目标，trace 按有序行动检查 guard、局部状态及资源变化，replay 用保留下来的输入与执行过程验证序列和结算，状态凭据规则接 status 专用函数。入口收集原有顺序的错误，保持坏形状不会传进 replay。纯 program 输入从现行 normalization 衔接，execute 和 replay 可共用确定性依据与正规类型，各自负责生成或验证。每批以现有回执、篡改目标/顺序/局部状态及两个版本存档对照再拆下一组。

现有提交命令使用 `runId`、`requestId`、`expectedCommitVersion` 以及 `draft` 的 `nodeId`、可选 `activityId`、`round`、`draftVersion`。保留这个形状及校验，预览不推进 RNG 或消耗库存。当请求时过期，提示刷新预览并重选被失效的目标。重复请求使用既有命令匹配范围和回执规则，相同请求返回已有结果。相同 ID 配不同参数拒绝，不能双扣。

唯一 owner 保有 `slot`、result、failureResult、终局重放凭据。跨所有者协调者从 Map 获取 detached plan；重放直接回已有结果，禁止再扣或再派发。道具新提交先检定义、类型、使用条件、库存和版本。源码中 `installPreparedEncounterCommit` 主要安装预计算字段，现有道具安装会先改库存再调用 `StatsService.recordItemChange`。目标合同将可失败准备、安装和发布彻底分开。

| 阶段 | Map / Economy / Stats 的合同 |
| --- | --- |
| Prepare | 构建 Map 下一槽、结果、RNG、回执，以及库存条目与本次涉及的 Stats 变更。各 owner 保留局部前镜像或可逆写凭据，拒绝时无任何写。所有可预见的定义、业务、余额、版本或统计条目校验在此完成 |
| Preflight | 复核同一 Map slot、PlayerState 引用、库存/统计基线和 token。无回调、I/O、视图或 EventBus。任一过期立即退出 |
| Install | Map、库存、Stats 的安装仅应用预计算写入，业务错误在此阶段视为合同违例。回滚范围包括存在性、旧值、Stat 相关本次受影响桶、Map slot/终局回执/提交标记。若任何一步抛出，逆序补偿，包括已经进入但部分写入的步骤。局部前镜像由拥有者保存、复原不走普通变更回调 |
| Seal | 三方全部安装后才封存 committed 回执及发布资格。若内部异常后补偿完成，返回未提交并丢弃这些准备 token，按旧版本允许重新准备。若复原失败，挂起该运行世代的后续提交、保存及正常发布，记录可恢复的错误并交给宿主按安全快照重新加载 |
| Publish | 按现有顺序发布一次，监听先读到完整状态。订阅异常是已提交后的投递问题，保留成功语义及回执，单独记录警告。重试同请求得到已提交结果。若需保证例外后的其他订阅收到事件，先核实现行同步派发次序，显式在该提交路径限定异常边界 |

Stats 只暴露本操作需要的准备/安装/恢复能力。`src/engine/stats/stats.ts:recordItemChange` 对负数变更写 global、当前 Init（如存在）和本轮 run 的 `itemsUsed[itemId]`。Map 道具的前镜像记录这些桶原有值和键存在性，以及对应的快照、Init 与 run 身份。逆向补偿恢复原键缺失状态。Stats 观察值与库存同时在 seal 前完成，发布时构造仍基于安装后的上下文。采用专用合约，避免任何跨域通用事务接口。验收增加三个独立故障注入，分别在第二个 owner 已开始写、Stats 部分写、监听器收到事实后抛错。前两种核对所有状态及重试版本，后一种核对回执成功且再次提交无副作用。旧命令的实际签名留兼容适配，正常业务拒绝仍沿原语义。

## Operation 与 Story 的独立演进

Operation 的入场定位玩家拥有的角色、场景身份与能力。选 `tests/engine/operation/operation-runtime-service.test.ts` 中的 `test:operation:office` 夹具固定事件、参与者和保存输入。在现有工作区进场、准备一批行动、提交并查看观察与推进。以改变计划版本后重提交、或者恢复到无效事件定义作为对照。具体 UI 入口由 `tests/ui/workspace/operation-workspace.test.ts` 用同一行为核实。

| 领域子模块 | 持有和提供 |
| --- | --- |
| Admission | 读取角色/内容，核验身份和入场，返回明确参与者及本局初始化数据。复用 `operation-participant-admission` 与 profile resolver |
| Route | 依据有效事件、场景、位置和状态，返回路线评价、开放和结局计划。复用 route / progress evaluator |
| Preparation | 用 EventRun 当前输入及候选构造计划、卡池、行动与目标。复用 `prepareOperationBeat` |
| Resolution | 固定计划与 RNG 生成单批变更，复用 `planOperationResolution`，由 Runtime Session 安装。仅 owner 检查版本和结局 |
| Runtime Session | `OperationRuntimeService` 管 EventRun、prepared beat、提交版本和保存恢复。保留安装后的结果和异常 |
| Projection | `projectOperationView` 产工作区。观察记录订阅及存档编码分别和现有 owner/生命周期接合 |

先接只读工作区和验证，再从 Session 剥离参与者准入、规划或观察连接，按真实消费者每次迁一个。更改 Operation 规则无需引用 MapRun。共享角色查询、稳定随机工具和纯目标选择基础可在两边行为明确相同时复用。两种玩法分别拥有回合、状态、规则与快照的演进权。

Operation 从 GameInstance 构造中的 `createOperationEntry` 接线迁入独立 `operation-runtime`。Admission 接内容和角色查询生成入场结果，Session 仅接初始化输入。准备输入是不可变行动/路线快照，Resolution 输出批次变更和 RNG，Session 校验版本并发布。观察 store 与 `list/get/capture` 迁入 Operation observation，明确 Init 和 Load 何时清除，对 UI 开窄查询。存档适配只给 Session 恢复凭据。GameInstance 保留委派后只负责 lifecycle 调度。

Story 分成三个所有者。Story Content 拥有节点、Entry、目录、显式引用和判定结构。Story Runtime 拥有播放通道、节点 session、动作执行、续接、奖励和当前日志。Story Authoring 管理源、草稿、选中状态、诊断和预览请求。修改 `addition-test:story:welcome` 的节点 `welcome` 文本，在作者预览中看到草稿值，正式玩家当前会话继续使用原有效定义。坏节点或缺目标应提供定位，退出预览后回到编辑文档。最后用正常 Entry 运行比对文本、演出、续接和奖励等实际结果。

预览请求携带作者源快照、storyId／entryId、选择的场景与启动快照，根据 M08 区分作者阅读、玩家式试播和高级判定。复用 `story-node-player.ts`、`StoryPlaybackCoordinator`、节点 action host 和条件检查。按预览模式注入隔离状态、RNG、输出和受控写作用端口。禁止预览将真实奖励、队列通知或 PlayerState 写入在线环境。静态引用读取固定源和 M02，播放 session 只有运行状态。改接点包括作者 Story 预览入口、普通玩家播放入口，验证 `tests/engine/story/story-playback-coordinator.test.ts`、`story-node-save.integration.test.ts`、`story-reward-receipts.test.ts` 以及现有 Story 编辑器工作区测试。

从 GameInstance 的 `createStoryAuthoringPreview` 迁出候选定义、沙箱状态和播放器装配。新 Preview Host 输入固定 Story 快照、只读启动状态拷贝及内容解析能力，输出可关闭句柄和预览快照。玩家 Story Runtime 的 entry selection、StoryService 和 Playback Coordinator 继续接真实 action host。入场/续接的门面与监听在装配处转到 StoryRuntime；奖励从 Story Runtime 调其所属写面。两套会话唯一共用节点执行及适用规则，所有者、事件和 tick 不跨环境实例。

## PlayerState 的唯一提交纪律

PlayerState 的现任拥有者保有状态引用、世界线/全局桶及读档切换。领域提供窄写口和验证计划，共同提交能力负责状态归属、Stats 与事件，不公开任意字段写入访问。用现有 `StateMutationPort`、`EffectMutationPort` 兼容桥分批迁真实调用者。避免抽出只有转发的服务后仍由中央类保管所有规则。

| 写面 | 写入数据和必须保留的行为 |
| --- | --- |
| Economy | 资源桶、库存、购买限额和记录；Shop 先全面验证，安装后 Stats，按已有资源、物品、购买事件顺序派发 |
| World | Spot 交易、等级、揭示、区域进入/探索、动态 Tag；明确 Init 与全局桶，保留 Effect/Trigger 更新链 |
| Character / Progression | 角色经验等级、突破、装备、奖励；复用派生刷新和 Stats 范围 |
| Story | Story Delivery、完成与奖励等；播放 cursor 仍由 Story Runtime，跨域奖励由既有写入口 |
| Map | Map 相关持久收集与专用道具写入；MapRun 的内部状态由唯一 Map owner 安装 |
| Presentation 等小写面 | 用户主题与设置按真实状态归属接；没有直接消费者的抽象先不引入 |

首批可稳定落在 Map 道具和 Shop 两个明确的专用提交。准备结果必须绑定当前状态身份和适用前置，不把可变 PlayerState、Map slot 或广义路径写入授权交给领域。校验失败保持状态和 Stats，成功时既有同步监听读到一次完整写入。保存序列和读取旧档结果纳入边界。现有 `tests/engine/core/state-mutation-service.test.ts`、`tests/engine/runtime-content/shop-service.test.ts`、`spot-payment.test.ts` 与 Map 道具用例提供对照。退出某旧方法前核对 Effect、Trigger、存档及 UI 的真实调用，最后收敛广义门面。
