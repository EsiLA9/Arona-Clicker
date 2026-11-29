# Task 0448 · 将包库与快照持久化迁到应用层

状态：待验收

## 1. 任务目标与范围

交付 R04-A 的包库及持久化阶段。应用拥有一份可独立于 GameInstance 构建、恢复和读写的 Package Library。改接真实启动、本机恢复、开发包登记及现有包记录动作。包身份、内置内容、存储格式、启动反馈和当前应用行为保留。接续 [Content、Authoring 与 Runtime 应用](../../docs/prototype-blueprints/engineering-modularization/03-content-authoring.md)。

## 2. 当前实现

- `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime` 在构造中创建 `PackManager`，持有 `packAsyncStore`、`packSnapshotTail`、记录级元信息并发状态与恢复方法。恢复可以替换 manager，后台快照保存另在错误时写开发日志。
- `src/ui/main.ts` 创建 IndexedDB store，通过 `game.restorePackManager` 读取，再拿 `game.packManager` 为启动报告查已启用记录。开发包登记及后续启用均由游戏对象启动。`src/app/runtime-bootstrap.ts:createAppRuntime` 是实际装配位置。
- `src/data-services/datapack/pack-manager.ts` 已定义记录身份、包库规则、`PackManagerSnapshot`、配置与 `PackApplyTarget`；`pack-storage.ts` 处理同步及 IndexedDB 实现和旧载荷迁移。现有主题内容编辑和运行编辑使用读写及快照回调。

## 3. 目标设计

### 库会话和依赖

Package Library 可以放在 `src/data-services/datapack/`，只接现有包管理构造输入、存储和日志/状态监听端口。应用在 `runtime-bootstrap.ts` 提供 Base、Gameplay B 等现有启动参数并持有 Library。先公开构造应用完整环境的最小入口（`library + game`），生产启动从该处取成员；现有 `createAppRuntime` 和直接构造路径可由兼容工厂注入同一会话。直接构造的默认路径复用工厂，禁止同时 new 两个 manager。应用在同一用户档案下重建 game 时继续向新实例注入同一 Library。

库拥有确切包记录、资产记录、已接受配置和其持久状态、底层 manager、存储句柄以及单一写队列。库的只读口提供记录查询、顺序、pane/选择及配置读面。可写口承接导入/登记、复制/转普通态、元信息、删除和与现有 Runtime 写回协作的记录更新；runtime 继续拥有实际运行包、Registry、应用目标与 Story/World 热变更。库给应用路径提供调用现有 PackManager Apply 操作的窄协作口，应用目标由 Runtime 传入。UI 和主题内容编辑不得重新获得可变 PackManager。若兼容测试或旧调用仍需 `game.packManager`，先验证真实调用，生产入口退出直接访问，兼容期只委派到同一 owner 并记录剩余用例和删除条件。

### 快照和失败协议

- `restore(store)` 经过同一队列，先读取原格式快照并构造/校验可用候选；现有内置包补齐、旧存档迁移、Gameplay B 自动登记与移除策略继续复用。读取失败保留可用库。归一化重写失败返回独立可观察的存储错误，明确内存是否已恢复，启动使用可用会话并如实显示。
- 后台请求和必须等待存储的动作使用同一串行队列。每个动作在队列执行时取得当前正确库与存储。失败释放队列使后继可运行，后台失败只通知实际请求方和日志，禁止出现旧快照覆盖较新代。同步存储走现有同步契约，避免叠加第二个持久化队列。
- 编辑包元信息接收确切 `packRecordId`，保留去空白、只读来源、同记录保存冲突及重新算摘要行为。保存成功回报记录和前后摘要；失败保持或有条件补偿元信息，保护同期已经发生的其他字段或记录写入。无宿主持久存储时报告会话内结果。
- 区分 persistent configuration 和 Runtime active。Runtime Apply 仍负责切换与其旧流程，库为持久队列提供对应快照的可核对结果。可用 `configuration revision + persistence receipt` 表达会话接受与落盘状态，晚到回执不得标记更新版本已经持久化。后台存储失败继续报告实际状态，后续 R04-B 补完整应用/恢复合同。

## 4. 施工方案

1. 从 `runtime.ts:restorePackManager/queuePackSnapshotWrite` 移出存储和队列，再将 manager 构造和更换只留在 Library。复用 `PackSnapshotStore`、`AsyncPackSnapshotStore` 与原快照格式。
2. 在生产 `createAppRuntime` 旁接应用持有的同一 Library，将 `main.ts` 实际本机恢复、启动内容摘要和开发包登记改接。恢复后再由现有 Runtime 入口应用实际启用集。
3. 迁已有记录动作和元信息，通过同一 Library 修改、查询和持久化。将 `ThemeContentEditorService` 和 Runtime 作者编辑接必要记录端口。旧命令显式委派；包库和实际运行聚合读面分别取自己的当前数据。
4. 删除 Runtime 中库私有字段、快照队列实现及构建/替换 manager 的代码。初轮在兼容入口中增加新旧投影对照和首个无 game 库消费者。检查生产入口没有绕回可变旧对象。

## 5. 依赖与施工边界

可与 0446、0447 并行。0449 需要库的已接受配置凭据和持久状态时可先用现有读取适配，最终接本 Task 的窄接口。保留 `createPackApplyTarget`、游戏快照与恢复、实际运行资格判定、临时载入与现有热变更规则。跨游戏世代的 Content Coordinator、作者环境写权限和 M03 候选准入归 R04-B。新增动作的写回策略应与已有自动存储一致。

## 6. 验收标准

- 单独构造库并恢复已存包，核对顺序、启用选择、确切记录和开发包；在真实浏览器启动中让 `main.ts` 从该库恢复、显示计数，再从现有启用应用进入游戏。对无快照、旧快照和损坏/失败存储对照。
- 在可控 IndexedDB/测试 store 上重叠发起元信息、恢复与后台保存，注入一次拒绝。核对旧回执、最终快照、下一次可存与重开读取，确认同一活动档案只有一个库和写队列。构造第二个 game 同注该库时读取同一包记录，尚不要求扩展运行资格。
- 用存在实际 Store 的 Settings 或 Workbench 改编辑包名称及作者，重启后相同记录带最新摘要；只读及并发保存反馈正确，当前生效的包集合不因改元信息自动切换。
- 运行 `tests/data/datapack/pack-storage.test.ts`、`pack-manager.test.ts`、`tests/engine/runtime-content/arona-runtime-pack.test.ts` 和 `tests/ui/startup/development-datapack-loader.test.ts`。退出证据是启动与写入真实改接，Runtime 没有第二个 manager 或写队列。

## 7. 工作项

- [x] 迁 Package Library 拥有权、读取和快照持久化。
- [x] 改接真实启动、开发包登记与实际记录操作。
- [x] 迁元信息、应用快照委派及主题/Runtime 必要读写口。
- [x] 验证独立库、错误恢复、并发、重启及旧职责退出。

## 8. 施工记录

基于 `1d83a41` 施工。实际启动从应用装配取得 Package Library，同一公开端口在启动恢复后继续访问当前内部 manager。生产包库读取、开发包登记、记录操作、主题内容编辑与持久写使用此 owner。活跃游戏拒绝整库替换。排队写在执行时捕获快照，旧元信息失败只补偿仍属于该写的记录，更换后的同 ID 记录得到保护。

通过本机浏览器新建编辑态包、保存元信息、应用并重载验证 IndexedDB。定向覆盖替换后的稳定读取、运行中拒绝整库恢复及分别注入元信息写失败和记录替换。旧测试及直接嵌入路径的 `game.packManager` 是同一 Library 的兼容入口；实际 Runtime Apply target 和运行来源迁移由 R04-B 承接。
