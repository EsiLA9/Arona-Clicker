# Task 0559 · 有效内容的单次安装与实例隔离

状态：待验收

## 1. 任务目标与范围

让通过构建的内容只决定一次覆盖结果，每个游戏实例独享可变状态。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0535|审查 0535]]。

## 2. 当前实现

本节记录改造前的 before-0559 基线 490d93f（下表不再描述现行源码）。后续实际装载计数和当前调用链见第 8 节。

| 路径 | 当前行为 | 需要切断的耦合 |
| --- | --- | --- |
| 工作版本 | src/arona-clicker/runtime/runtime.ts 的 buildPackageCandidate 拿到 buildContent 的 registry 和 ordered。applyWorkspaceConfiguration 用前者检查世界线与区域，把后者交给 installPinnedPacks | 非同版正常替换时，构建、GameInstance.init 临时校验、正式 Registry 各 load 每包一次。三遍装载不等于三遍 JSON 解析 |
| 启动 | src/app/runtime-bootstrap.ts 先 restoreAppliedWorkspace，缺采用记录才 applyEnabledPacks。恢复路径检查摘要、validatePackDatapacks 后再次安装 | 已采用内容损坏必须报告。首次启动可选包诊断与停用策略不能吞掉绑定失败 |
| 重载 | runtime-game-instance.ts 的 reload 经 runtime-reset.ts 的 reloadRuntime 先 stop、clear、reset，再 init。工作区失败分支从 rollbackDatapacks、旧图像与检查点重建 | 直接 reload 时即使 init 的首个校验失败，调用方也已经清空原局。重放不能保证恢复订阅、运行中的会话与对象身份 |
| 服务装配 | AronaClickerRuntime 继承 GameInstance。runtime-wiring.ts 既有闭包读取 g.registry，也有 GearSystem、ShopService 直接保存 Registry，PicService 保存 g.registry.pics。Runtime 构造时还给 spotService 接入编辑能力 | 仅替换 registry 字段会分裂读取。复制实例字段也无法迁移私有字段、闭包和既有订阅 |
| 保存与发布 | 目前在工作文件 flush 前取检查点。GameInstance.save 会刷新可见性并回写 _tagResidue。PackageLibrary.publishConfiguration 在 saveDirectory 后更新内存，再调用 onPublished 和 changed | 包修订相同不能证明玩家未推进。Promise 拒绝也不能证明写入未生效 |

## 3. 目标设计

### 3.1 单次裁定与多局复用

把「有效内容」「一局游戏」「应用宿主」分成三个寿命。构建负责做完决定，实例负责把结果绑定到本局，宿主负责选择哪一局可被外部观察。沿用 [[ai/initiatives/engine-pipeline/content-build|构建规格]] 和 [[ai/initiatives/engine-pipeline/link-build-stage|0558 实测]]。下列名称为拟议接口。

| 持有者 | 保留的数据 | 写入与释放 |
| --- | --- | --- |
| PreparedContent | 身份、有效定义、来源和限定名、已合并配置、稳定顺序、按领域整理的绑定材料 | 由 content-build.ts 的 prepare 成功分支封装。对外只读，可重复开局。最后一个使用者退出后可回收 |
| GameInstance | 本局 Registry、状态、热改与暂停项、反向索引、计算缓存、播放与地图进度、实例事件总线、订阅及定时资源 | 每次准备独立创建。失败只释放本候选，成功后由宿主持有至退出 |
| AronaClickerRuntime | 包库、工作副本、作者检查点、对外读写入口、外部订阅、当前活动记录及切换请求 | 活动记录一起持有实例、内容身份、包来源、图像视图与运行修订。工作草稿与持久化材料不随旧局销毁 |

**构建封口。** 把 0558 暴露的可写 registry 收回构建内部。先沿用隔离 Registry 的领域装载和校验，从最终表导出定义及来源，提取只读查询供位置预检。ordered 留给包库生成 AppliedPackSnapshot，不进入实例安装参数。inspect、check、release、失败报告、手写 Datapack[] 均不得冒充 prepared。用模块私有构造入口产生可安装对象，避免仅靠类型断言。无需为每张表另建一套编译器。

**身份。** 构建凭据至少含规则版本、按依赖排定的记录 ID 与模组版本、实际入选定义及资源的内容摘要。工作副本修订向量和预期旧采用版本另作提交前提。用固定字段和有序数组逐项比较，不能按集合、对象地址或仅按 modName 判同。摘要必须覆盖实际工作输入，不能借用编辑前摘要。若缺可信摘要，禁用跳过安装。将「内容相等」和「记录可以提交」分别判断。同内容且无运行覆盖、无剧情热稿、未要求新测试才可保留当前局，仅更新来源和采用凭据。显式新测试即使同版也建新局。

**定义视图。** 在 src/data-services/registry/registry.ts 内按现有表装载步骤列出导出与实例化对照。普通表复用已选值，保留来源、插入序和覆盖后的单例与 extras。实例从最终键值建立自己的可写表与索引，不调用 load、按包覆盖或重做依赖排序。Area→Init、Spot→Area、Spot→Tag 的数组与 Set、暂停集合、来源映射、Story 运行覆盖都按局拥有。共享值先与可编辑输入断开别名，深层可写字段改为替换式更新或在实例边界复制。只读类型和冻结 Map 外壳都不能阻止底层写入。首版优先显式复制可变容器，暂不引入代理、全量深拷贝整个 Registry 或通用写时复制框架。

**容易遗漏的第二条装载线。** GameInstance.init 还逐包调用 AffectorEngine.load、TriggerSystem.load 和 CharacterSystem.load。Registry.characters 与 CharacterSystem.load 目前均按 ch.id 写 Map。优先将 CharacterSystem 改为查询本局有效角色表，去掉重复角色表。逐项核对 registerPack、mount 的替换与顺序语义，用覆盖样本锁定旧行为。由构建给出有效角色表和有序注册材料，保留有意义的多重贡献及所属来源。实例只创建本局注册、状态与监听。不能把所有条目一律按 id 去重。GameNum、TagStat、被动池、可见性、Funclet 只从本局最终表和状态建立。Story 原始定义与运行覆盖分离，图像字节可共享，URL 的撤销权留给创建者。

### 3.2 安装接口与所有权

在 src/arona-clicker/runtime/ 内以普通函数组织安装。将 AronaClickerRuntime 对 GameInstance 的继承改成持有活动实例。保留 GameReadModel、GameCommands 及包管理对外入口，按域委托。GameInstance 继续作为独立游戏内核，离线工具和测试可直接通过同一工厂创建。先迁一个垂直样本验证边界，再迁其余服务。禁止用 Object.assign 搬运已接线对象，禁止给每个系统增加可切换全局 Registry。

~~~ts
type StartIntent =
  | { kind: 'lobby' }
  | { kind: 'defaultInit' }
  | { kind: 'resume', checkpoint: SaveData }

type InstallRequest = {
  content: PreparedContent
  expected: ContentIdentity
  intent: StartIntent
  expectedGeneration: number
}
type InstallFailure = {
  phase: 'identity' | 'bind' | 'restore' | 'stale' | 'publish'
  reason: string
  source?: string
}
type Preparation =
  | { ok: true, candidate: ReadyCandidate }
  | { ok: false, error: InstallFailure }
~~~

expected 来自本次请求固定的选择与规则，不能直接抄候选身份自证。首次启动使用空活动代。ReadyCandidate 只交给宿主内部，具有一次性消费权。准备函数在首次分配前建立清理范围，每获得一个资源立即登记逆操作，构造中途异常也能逆序清理。候选只能从 preparing 进入 ready 或 disposed。ready 只能被激活一次或丢弃，激活后清理权随活动记录转移。重复释放无害，失效或已经消费的句柄不能替换活动局。可重复使用的是 PreparedContent。

**局内装配。** wireGameInstance 在构造任何依赖前接收本局 Registry 与私有 EventBus。先装配状态、图像与领域服务，再绑定有效定义，最后按意图初始化。Lobby 不进入 Init，默认新局沿用首个可见 Init 规则，恢复直接严格恢复检查点，禁止先发一遍新局奖励。地图、行动、剧情游标任一必需恢复失败均丢弃候选。恢复后检查位置与派生索引。实例内为计算所需的事件可在私有总线分发，不能转发到 UI、保存器或外部效果。storyService.resumePlayback、会话时钟、自动保存和外部回调逐项拆出，准备期间不得启动。诊断可随失败结果返回。

**外部绑定。** src/ui/controller/controller-events.ts 的 on、onAny 及 controller.ts 的临时资源订阅需要跨切换继续有效。宿主保留稳定订阅入口，每局预装受活动代约束的转发，只有当前局能对外发事件。先记录当前特定事件与通配监听的相对次序。若单一 onAny 转发改变原本 on 的执行位置，改用按类型预绑定，不能用重复转发掩盖顺序差异。保持事件类型、顺序、退订与重入行为，避免把外部事件再送回局内。候选事件丢弃，不在成功后补放。控制器缓存的服务、图片表、编辑器回调逐项改成调用时取活动记录，或附带代号拒绝过期写入。局内服务只引用本局，不能经宿主读到下一局。RuntimeEffectReactor、ColorUnlockReactor、地图与行动 owner、Story、时钟和外部转发都要能追到释放者。仅 stop 不能代替 dispose。

### 3.3 提交区、并发与失败结果

把切换点放在安全的命令边界。游戏正在执行 tick、命令、事件分发或批量 flush 时不得在回调栈中切换，排到边界后重新核对请求。宿主可维护一个在途申请，重复点击明确返回忙。请求结束、宿主销毁和晚到异步结果都核对所有权，不得由旧请求清掉新请求的锁。

1. 固定请求。复制选择顺序、工作修订、活动代、目标意图。工作文件保存和编译可以等待，旧局继续运行。草稿写入成功独立于采用成功，不回滚作者文件。工作副本保存失败后的继续确认只对原版本向量有效。
2. 候选装配。先完成与进度无关的表和服务准备。内容复核失败立即释放。无变化分支也要核对选择和修订，不得跳过采用记录更新。预览、检查、发行没有激活权。
3. 取得进度。等待包库队列到本请求后，在安全边界进入短写入保护区。阻止新命令、推进、异步旧回调写入及自动保存，排空已开始的写入，保留进入前运行或暂停状态。只读请求仍见完整旧局。常规继续在此刻捕获最新检查点，不能使用 flush 前的快照。编辑器要求恢复进入时检查点时，必须能证明期间未推进或修改，否则拒绝并提示重新进入，不能只比较 runningPackRevision。首版若无完整变更计数，采用编辑期间的明确写入隔离，覆盖调试命令和离线推进。
4. 复核与恢复。用独立快照编码路径读取当前进度，复用存档编码规则，避免 save 的残留回写和对外通知。恢复只写候选。再次比对当前活动代、包记录、工作修订、依赖次序、规则版本与预期旧采用版本。若有等待，保护持续至提交结果确定。等待存储期间允许查看，不能用提前开放旧局写入来缩短表观停顿。记录保护区耗时，区分恢复和存储等待。
5. 发布与接管。纯内存启动直接进入接管。需持久化时，包库只接受已就绪候选对应的采用材料。将当前 publishConfiguration 的写入结果与后续回调分开，明确返回未提交、已提交或结果未知。成功后同步交换一个已准备好的活动记录，期间不 await、不触发用户回调、不再做校验和装载。代号随记录一起替换。此刻起旧代无写权限。先解除旧转发和时钟，再按意图开放新局时钟、播放与保存。保持 Lobby、用户暂停与正常运行的区别。最后释放旧资源并通知观察者。
6. 收尾。提交前退出恢复旧局原写权限、计时基准与暂停状态，不补算保护区等待，不重放数据包。提交后释放或通知异常单独记录并继续其他清理，不得走旧包重建。按 0560 的持久化边界区分下表结果。

| 最后可信事实 | 应用结果 | 可观察行为 |
| --- | --- | --- |
| 冲突、绑定异常、严格恢复失败、确认未写入 | 拒绝，附阶段、来源和原因 | 候选资源归零，旧局对象、图像、覆盖与运行代保持，允许修订后重试 |
| 已写入，尚未完成接管 | 已提交待恢复 | 保持禁止旧局写入，从采用记录恢复。禁止返回普通失败诱导重复提交 |
| 无法确认存储是否提交 | 待核对 | 保留保护，读取权威记录比对请求，确认旧版才解锁旧局，确认新版走接管，无法确认则显式阻断并提示恢复 |
| 已接管，通知或旧资源释放失败 | 已采用并附诊断 | 新局仍为唯一权威，旧代回调无效，失败的清理项可重复执行 |

准备失败使用上节 InstallFailure。提交后的结果必须单独建模，不能再塞进一个 catch。0559 提供内存接管和包库边界的实际分流，0560 实现跨进程持久化凭据、原子写入与重启裁决。若现有存储无法证明提交结果，0559 保持阻断并报告待核对，不声称已实现崩溃恢复。

## 4. 施工方案

| 次序 | 可独立验证的改动 | 退出条件 |
| --- | --- | --- |
| A 基线 | 在真实工作区应用与游戏夹具记录每包解码、Registry.load、领域注册、监听、时钟及激活次数。用受控 Promise 停住发布，在失败点比较对象身份 | 先得到能暴露重复载入及旧局提前销毁的样本，区分按包和按文件计数 |
| B 构建与视图 | 从 content-build.ts 的 prepare 导出可复用定义视图。先贯通 Area、Spot 和图片，再覆盖 Registry 全表、角色、Trigger 与 Affector | 与当前有效结果逐表比较，含顺序、来源、覆盖、组合配置和上下文引用。两局热改不互染 |
| C 独立实例 | 工厂注入视图，拆分 init 内定义绑定、进度准备和外部激活。把构造、恢复失败和取消纳入同一释放范围 | 不启用包库和 UI 也能创建、丢弃、激活、退出。候选无外部副作用 |
| D 宿主切换 | 将 Runtime 变成活动局持有者。迁移读模型、命令、控制器订阅、图片、工作区热改与作者来源。先验证一次跨局查询、事件和命令，再迁全部入口 | 旧局可保留至接管，旧服务不能越代写入，UI 无需重建控制器 |
| E 发布与退役 | 调整 publishConfiguration 的调用时点与结果分类，补齐启动、应用、直接调用和沙盒，删除破坏式 reload 与回放式回滚 | 从启动和工作台跑故障矩阵，核对实际退出入口与仍保留的诊断调用 |

**入口迁移清单。** restoreAppliedWorkspace 从固定采用材料重建，缺记录才走 applyEnabledPacks。首次启动只对已定位的可选内容错误执行原停用策略。applyPackConfiguration、applyPackSelection、createPackApplyTarget、applyWorkspaceConfiguration 一律把最终应用交给安装器，不能先 check 再为同一次安装重复 prepare。保留独立的用户主动校验。运行时 Spot、World、Story 的局部替换继续走实例热改，凡涉及整套内容重装的分支和沙盒启动必须走同一工厂。测试使用显式夹具把原始包送入严格构建，领域单元测试可直接验证 Registry 规则。按调用方清除 installPinnedPacks、reloadRuntime、init 内逐包回放和 rollbackDatapacks；确认无消费者后移除 applyingPackScope 的旧读视图模拟，保留必要的交互阻断。构建与工具诊断可以使用隔离 Registry，禁止成为安装旁路。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0548-engine-area|0548]]、[[ai/plan/task-0550-engine-restore|0550]]、[[ai/plan/task-0551-engine-lifetime|0551]]、[[ai/plan/task-0558-engine-compile|0558]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

本任务只处理安装结果与通知故障的区分。通用命令的观察者异常治理归 [[ai/plan/task-0563-engine-command|0563]]。直接后续为 [[ai/plan/task-0560-engine-adoption|0560]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0574-engine-incremental|0574]]。

## 6. 验收标准

下表是待执行的断言。用真实跨包覆盖样本与虚拟时钟、可控存储完成验证，故障从已有依赖注入或测试替身进入，不在生产路径埋全局故障开关。

| 场景 | 必须观察到的结果 |
| --- | --- |
| 一次构建、两次开局 | 同一 prepared 启动甲乙。每个实际解码的入选文件每次构建至多一次，已物化输入不重复解码。正常严格构建每包领域合并一次，安装零次。每局创建一套索引，每个有效注册按计划绑定一次。再开乙时无解析、合并或读盘 |
| 深层隔离 | 甲移动 Area、暂停 Spot、修改 Story、推进进度、变更效果。检查乙与源定义的顺序、Tag 成员、来源、游标、状态及缓存。销毁甲后乙仍可运行，第三局从原定义启动 |
| 输入与重入 | 交换包顺序、更换同 ID 内容、变规则版本、等待期间修改工作稿、重复点击、取消后晚到、事件中申请切换。过期请求不能发布，重复激活与释放不能改变当前代 |
| 进度 | 在 flush 等待中让旧局推进一帧，继续时保留该帧。编辑器检查点过期则拒绝。Lobby 无默认奖励，新测试同版也重建，正常恢复不重复发奖。地图与行动恢复分别注入失败 |
| 失败隔离 | 分别在装配中途、监听建立后、严格恢复、外部绑定预备、存储写入前失败。旧 Registry、服务和图片对象身份不变，下一帧执行一次，原暂停局仍暂停。候选监听、定时、保存、外部事件均为零 |
| 接管与清理 | 连续切换十次，检查 on、onAny、退订、图片、热改、旧代异步回调与监听基线。成功每次只升一代。接管后注入通知抛错，新局继续，旧局不复活。存储确认成功后接管异常与结果未知分别验证阻断 |
| 实际入口 | 恢复已采用版本时破坏最新工作稿仍能启动原版本。破坏已采用材料则报告错误。首次启动可选包坏稿可定位，绑定异常不得自动停包。工作台应用失败仍可继续操作原局 |

定向回归从以下现有样本开始，新增实例交接专项测试。记录实际命令、样本规模、每阶段次数与失败前后监听基线，计数通过不能替代行为验证。

~~~powershell
npm test -- tests/engine/runtime-content/runtime-hot-content.test.ts tests/engine/core/game-instance.test.ts tests/tooling/engine-repairs.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/engineering-modularization/r1-regressions- tests/engineering-modularization/content-link.test.ts
~~~

## 7. 工作项

- [x] A 交付装载计数基线、故障复演与旧局身份断言。
- [x] B 封装可复用定义和实例独占索引，检验覆盖顺序和单次有效绑定。
- [x] C 交付隔离工厂、严格恢复、一次性消费与清理。
- [x] D 完成宿主组合、稳定订阅和跨代读写验证。
- [x] E 迁移正式启动、采用与测试入口，删除运行层重复裁定与破坏式回滚。
- [x] 记录实际改动、剩余调用、回归证据和未验范围。

## 8. 施工记录

### 已接线的安装闭环

- `src/data-services/datapack/content-build.ts` 的严格 `buildContent(inputs, 'prepare')` 只能由符合用途和规则的结果签发 `PreparedContent`。声明项目行与实际编译行逐项核对；公布值来自内层有效表，报告中的来源和定义不能指向不同内容。覆盖值取最后合格定义、有序表保留原槽位；`triggerDefs` 单独按有效登记次序重排，角色从本局有效 Registry 查询，不再由实例逐包另选。
- `src/data-services/registry/registry.ts` 提取定义、来源及查表索引；`runtime-installation.ts/createPreparedGame` 为每局分配独占 Registry 及领域服务，通过有效镜像绑定并只做局内索引/注册。即使定义相同，甲乙活动状态、局部覆盖、Tag/地图/故事/行动 owner、事件与释放权互不借用；安装阶段不调用 `Registry.load`。正式候选使用自身的行动/地图 resolver，不能捕获旧宿主的 Registry。
- `runtime.ts` 不再继承整个 GameInstance。宿主持有唯一活动记录和一个未接管候选，向 Controller 暴露稳定门面；`ownGame` 仅从活动代转接已提交的观察事件。候选绑定/恢复错误只销毁候选，底层 `dispose()` 逐一释放计时、Story、Operation、地图、GameNum、Affector、Trigger、事件和图片。成功交换后不会回放旧包。恢复候选在浏览器收到正式回执前也暂停 Story 播放，不让旧局在提交保护区继续走播放队列。
- 当前 `/game` 的正式入口只由 0560 采用权威选择局。候选准备期间读者仍看完整旧局，开始排空才阻断局写，保存源进度为排空后实际旧局而不是较早一次存档。直接嵌入式/沙盒入口是临时运行，没有正式读写权限。旧版快照帮助函数仅供未挂载正式权威的临时测试局复演，正式宿主拒绝它们，即使由浏览器开发者工具发起也不例外。该隔离不能代替浏览器行为验收。

### 验证与限制

- 0572 固定两包样本（Base 1.0.3 + Gameplay B 1.0.0），在 Baseline 490d93f 实际内存工作区正常新测试测得 6 次 Registry.load（3 个接收者，每者 2 次），相同选择继续为 2 次，已接受内容重开为 6 次。当前正式冷装/重启各只在严格构建内部合并 2 次，各候选绑定 1 次；运行 Registry 不作按包合并。计数不是毫秒承诺或业务一致性证明；精确同票且进度、时钟、来源、材料全同的路径仍按统一严格规则合并 2 次以复核图片/内容，走只读事务核对存储令牌，不装配候选、不旋转报告/活动局/进度，不写采用。若有效值相同但新来源或显式新测试存在仍构造候选并分配新的授权代；已采用 scope 的 contentRevision 不随纯来源换版变化。0572 单独记录实际计数。
- 实例交接、严格来源、包间隔离及位于提交前的错误由 `instance-handover.test.ts`、`content-link.test.ts` 与引擎回归测试覆盖。正式权威的新保存、跨连接、真实 Chrome 中断和重开证据列于 [[ai/plan/task-0560-engine-adoption|0560]]。采用保留旧局对象、展示不泄漏与替换后旧代过期，从不同断言分别核对，不能只统计构造次数。
- 尚需产品验收者复测其实际多包工程和偏好浏览器（特别是 Windows Edge 与触屏），空白新局首屏和原始 Chromium 证据不能代替长期开着工作台的体验。

- 正式宿主固定装配后明确拒绝旧 `save/load/reset`、面向临时夹具的 `init/reload/reloadPreservingState` 与同步启用。这些方法在临时测试局仍可用，但正式浏览器只能走异步采用、保存、读取和清空；刚挂接正式存储但尚未建活动局时也适用。定向测试从宿主和通用命令两面调用旧入口，核对同一旧对象、选择、正式指针和局内帧均未变化，然后用当前管线提交正常推进。

- 在完成正式入口阻断后，实例交接、真实浏览器 IndexedDB、采用故障、双实例实作场景共四个定向测试套件 24 项全过，同一工作树 TypeScript 检查通过。源代码已施工，状态「待验收」指负责人实际项目与设备复验，不代表仍从旧入口启动。

### 外部复审修订 W1 / W2：在真正写入的位置执行实例授权

采用宿主封闭写入后仍持有一个可读旧局，但业务写口、正式命令和旧回调不能进入它。每个 GameInstance 独立持有写授权，候选只有私有准备权限。接管撤销旧授权；确认未写且旧局仍有权才开放**新操作**，封闭前已经发出的异步回调不能在这一例外中续跑。采用事务真实完成后若接管结果未知，以正式头和回执为准，不恢复旧写权。

正式界面只持有 GameReadModel、GameCommands 和分开的非玩法宿主能力。缓存的编辑令牌、行动命令、地图会话按主机身份和世界有效期处理；开发服务单独取得授权，试玩台不会打开正式 IndexedDB。公开入口不再转发裸 Runtime 和内部领域写服务。架构门禁和实际控制器/开发浏览器用例一起检查，详见 [[ai/initiatives/engine-pipeline/review-runtime-ui-ports]]。

原反例在继续本局的采用停点旧局 0→7→9 后被无声丢弃；本次对照普通命令、现取和缓存写口均拒绝，旧局中途值、资源事实和冷开均保持 0。两个独立宿主即使数字实例代相同，也能一侧封闭、一侧正常生产。地图持有者显式退役，未发布计划失效，但已发不可变收据不再被污染，详见 [[ai/initiatives/engine-pipeline/q2-ownership-evidence]]。
