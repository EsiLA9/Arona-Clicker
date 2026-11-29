# Task 0447 · 将 Map 工作区读投影迁入 Map 领域

状态：待验收

## 1. 任务目标与范围

交付工程模块化 R03-A。把 GameInstance 中实际执行的 Map 工作区及相关只读投影迁入 Map 领域。玩家由同一设施、工作区、关系提示及结局视图看到一致的结果；开发快测也读取同一个投影。当前调用协议和 MapRun owner 继续作为兼容入口与状态所有者。参见 [Runtime 与 Map 设计](../../docs/prototype-blueprints/engineering-modularization/04-runtime-domains.md)。

## 2. 当前实现

- `src/arona-clicker/runtime/runtime-game-instance.ts` 创建 `#mapRunOwner`、`#mapContentResolver` 及 `MapRunQuery` 门面。`getMapWorkspaceView` 分 active、success、failure 和 null，调用 encounter、actions、shop、activities、source preview 和 relations；大量回执复制、条件与效果表现仍在同一类及文件函数中。
- 同一 `MapRunQuery` 的 `getCurrentEncounter`、失败视图及替换行动的关系预览也复用这些片段。`src/arona-clicker/services/map/map-relation-projector.ts:projectMapRelations` 已持有关系计算。核心投影合同已见 `src/arona-clicker/contracts/runtime/runtime.ts`。
- `src/ui/workspace/workspace-renderer.ts`、`src/ui/controller/controller.ts`、`src/ui/components/tooltip/tooltip-detail-map-run.ts` 和 Gameplay B 快测都读取这个门面。`flow/map-flow-model.ts` 消费投影并组合玩家反馈。

## 3. 目标设计

Map 领域的 workspace 查询组合两个窄接口和纯投影。读取入口取稳定的当前 MapRun 读源，以及用当前激活定义解析 mapId 的读口。Run 源只公开所需的 `getSnapshot/getResult/getFailureResult/getCards/previewActions/previewEncounterCommit` 等读能力。Source Preview 若仍依赖宿主库存、条件与其他游戏状态，先把现有只读查询作为回调注入。回调只返回投影所需数据。禁止把 `GameInstance`、整个 `Registry` 或可写 owner 当输入。投影和 UI 生命周期都不持有跨 Init 运行快照。

候选文件组织为 `services/map/projection/workspace-query.ts`、`encounter-view.ts`，按职责就近放置回执、活动、商店与结局投影。Workspace 查询根据 runId 先读取快照。无活动值时按现有 success、failure、null 优先级返回。活动态验证定义 ID，组合现行节点、边条件、当前遭遇、牌、可选目标、行动和提交预览、活动、商店及关系。结局和失败视图保留现行输出。Relation projector 继续为单一规则实现；普通和替换预览的 role/phase 及定位标识保留。

按同一 runId 和现有只读输入计算。现有冻结、可选字段的缺省性、列表顺序、MapRunError 条件及聚合视图读到的 owner 世代纳入行为合同。读取不得安装 Map slot、耗 RNG、扣道具、写 Stats、发事件或改变存档快照。UI 保留面向玩家的 DOM、tooltip 和 flow，继续消费 MapRunQuery；GameInstance 实际把这些 getter 委派给领域投影。新投影不会缓存跨世代的 owner，`replaceMapRunOwner` 后重新绑定读源或由组装时的窄读端口提供当前 owner。

## 4. 施工方案

1. 从 `getMapWorkspaceView` 倒查直接读取及其他共享调用，固定当前 active/success/failure 输入和回执/关系输出。对预览先证明同一 run 快照在两次投影前后不变。
2. 利用现有领域类型和命令契约将节点、边、活动、商店和失败投影迁出，继续移交 encounter/行动/回执与替换关系的共享投影。Source Preview 若包含超出投影的准备逻辑，仍从原只读入口取得结果；记录接口边界。
3. 在 Map 查询构造中建立领域投影并接现有 `getWorkspaceView`、`getCurrentEncounter`、失败视图和被共享的替换关系预览。删除对应 GameInstance 投影和仅被其使用的 helper/import，保留纯委派和实际宿主接线。
4. 验证工作区、关系提示、开发快测、流程日志以及 Init/Load 后读取真实 owner。现有 UI 消费签名能够维持时优先复用，无需重写所有 UI import。

## 5. 依赖与施工边界

与 0446、0448、0449 可并行。仍保留 Map 的唯一 owner、原持久化、命令、结算、Source Preview 资格规则与 NPC/UI 行为。涉及 GameInstance 共享文件时，当前任务修改 Map 投影和窄读装配。回合提交、跨所有者写入及 Effect Receipt 结算拆分归后续 R03-B 与 R05。领域投影公开给装配与既有查询面，UI 不导入私有执行或校验模块。

## 6. 验收标准

- 用 `gameplay-b:map:minimal-battle` 从设施进入，配置队伍，移动到遭遇，选行动与目标并查看工作区、关系和 tooltip。对照活动节点、行动顺序、回执、来源、RNG 前后不变。预览不存在、目标过时、定义缺失及错误 runId 沿现有返回或错误语义。
- 对照已有商店、活动、终局成功和失败结果。重复读取与替换行动关系预览保持快照和已提交回执。Load/Init 后同一入口指向当前 owner，旧 runId 不泄漏新 run 的视图。
- 运行 `tests/ui/gameplay-b/gameplay-b-map-vertical-slice.test.ts`、`gameplay-b-map-workspace.test.ts`、`tests/engine/gameplay-b/gameplay-b-map-runtime-integration.test.ts`、`gameplay-b-map-relations.test.ts`、`gameplay-b-map-save-resume.test.ts` 及命中的 AG1 恢复对照。
- 完整迁移需核对 active、success、failure 及现用关系入口均走领域投影。退出证据为 GameInstance 无相应投影实现且投影无命令侧副作用。单个地图的首样本不能代替其余变体覆盖。

## 7. 工作项

- [x] 建立 Map 窄读取组装和现有行为基线。
- [x] 迁工作区、遭遇、活动、商店、结局和关系读投影。
- [x] 改接原查询并核对旧 owner 替换与 UI。
- [x] 清理旧算法并记录测试和静态边界证据。

## 8. 施工记录

基于 `1d83a41` 施工。GameInstance 装配窄 Map 工作区读口。每次读取固定当前 owner，按同一 run/定义组合工作区，遭遇、来源、活动及商店、结局、回执按职责拆开。实际 Map/UI、开发查询及存档恢复仍走原查询协议。现用的四类结果和替换行动关系均接领域实现，原 GameInstance 投影退出。

定向验证包含 Map 工作区、纵向流程、关系、运行集成、Save/Resume 和 AG1 Restore。Map 入场命令、回合提交及物品跨所有者协调留在后续 R03-B、R05。
