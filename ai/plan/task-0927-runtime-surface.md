# Task 0927 · 运行时公开面、契约与只读投影

状态：待验收

## 1. 任务目标与范围

让上层只依赖运行时承诺提供的能力，不再了解具体游戏实例的内部构成。

## 2. 当前实现

contracts/runtime/runtime.ts 约 953 行，另有 runtime/runtime.ts 实现。runtime-ui-host、runtime-ui-read-model、runtime-commands 和 runtime-game-surface 连接外部调用。

主责索引 0927 共 27 条。基准路径样本 `src/arona-clicker/contracts/index.ts`、`src/arona-clicker/contracts/presentation/entity-presentation-query.ts`、`src/arona-clicker/contracts/presentation/pic-query.ts`。关联验证样本 `tests/engineering-modularization/runtime-ui-ports.test.ts`。

## 3. 目标设计

按消费者区分稳定读模型、命令、开发工具与平台能力。公共协议无反向实现引用，聚合门面保留最小稳定出口。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。从 UI、作者工具和测试夹具追正在使用的接口。按真实共享程度迁出领域契约与投影，移除内部往返聚合出口的依赖和多余转交。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0926，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

runtime-ui-ports 与查询调用通过。只读用例无需构造 Runtime，未引入用 getter 访问整实例的绕道。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 从 UI、作者工具和测试夹具追正在使用的接口。
- [x] runtime-ui-ports 与查询调用通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 真实 UIController 构造仍调用 createRuntimeUiReadModel、createGameCommands、createRuntimeUiHost，各只输出实际公开能力。新增 contracts/runtime/ui-read-model.ts 把读模型及来源从 Pick<GameInstance,...> 改成声明式字段、查询方法、只读定义存在索引及世界代次读取；不要求 GameInstance、Registry 写入服务或 getter 返回整实例。原动态 active owner 读取不变，状态 Proxy 只复制被读取字段、表 get/iterator/forEach 脱离真实定义，来源快照仍按引用 identity 记忆，instanceId 与 Init generation 合成仍保留。UI type-only 消费者已转至实际协议所有者。
- runtime/runtime.ts 公开聚合不再定义庞大的游戏读模型和 MapRun query DTO；迁至 contracts/runtime/game-read-model.ts 和 map-run-query.ts，兼容原公共 type export 供当前消费者。Achievement 查询的值对象从 read-model/achievement-view.ts 迁至 achievement-query.ts；查询算法仍属于原投影。progress-port.ts 只含已核实正式进度 DTO、读取监听、保存/恢复/重置入口；UI 保存动作和检查页面改接真实新协议，旧实现保留仅类型出口。没有改变持久化格式、正式采用或写权限。
- runtime-commands.ts 的来源取消对 GameInstance 和 Story/Init/Shop/Spot 等具体服务类型引用，按既有 GameCommands 签名声明真实所需命令子集；原 hostAvailable、捕获 owner、嵌套命令 fence 和经济回执顺序保持。runtime-ui-host.ts 的 EventBus/DevLog 使用最小能力、Pack 读写使用 PackCatalog 现有公开协议、progress 使用新正式接口。作者工程/采用与 IO 仍按现有 Runtime 命名接口投影，不暴露 Runtime 实体；其内部数据适配分层在 0933–0935。其余稳定领域 DTO、事件目录、ID/state、开发命令等本组主责路径已审查，不为机械拆分搬动；正式消费和候选实例交接在 0929 以后处理。
- 改前 4 文件 34 项通过：runtime-ui-ports、shop-init-settlement、engine-profile、game-num-invalidation。改后同组加 game-instance-composition，5 文件 37 项全通过，其中真实 UI 无嵌套数据别名、开发命令旧 owner 不越界，新增不构造 Runtime 的独立 plain state/table 投影验证。新增 progress 契约改接后另复跑 next-saves-page、runtime-ui-ports、game-instance-composition 共 3 文件 11 项通过。当前 npx --no-install tsc --noEmit 通过，依赖 atlas 值 SCC 0、混合 SCC 17，新增 game-read-model 和 map-run-query 均未参与多文件 SCC；无忽略项。命令均用 node node_modules/vitest/vitest.mjs run <上述文件> --maxWorkers=1 --silent --reporter=dot（隔离共享施工日志）。全量及真实浏览器待整组核查。
