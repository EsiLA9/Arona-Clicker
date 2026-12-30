# Task 1025 · 旧路径退役台账

基线：`fd244af84fd6aed7f10d3cd3a3d07a83e9061572`。本台账记录源码消费关系与迁移范围，不把未执行的步骤算为验收通过。

## 源码去向

| 旧能力 | 基线正式消费者 | 去留 |
| --- | --- | --- |
| Operation 独立关卡（路线、组合、行动选择、抽卡、购买、老师预算、Track 和 Fact） | `src/arona-clicker/services/operation/`，独立 Runtime owner；`runtime-game-instance.ts` 与 world checkpoint 创建、持久化、恢复 | 正式独立 owner、命令、查询和恢复执行均退出。旧档识别属于恢复边界，不复活旧引擎。 |
| Operation 专用数据定义 | Datapack 的 operationEvents、operationLocations、operationActions、studentOperationProfiles、operationStrategyProfiles、operationCardPools；fragment-parser、registry、registry-table-steps、registry-validate 与运行内容局部引用规则 | 六张表及验证器退役。传统非玩法的 Story/Spot/Condition、普通物品和商店不动。包的未知声明须 fail closed。 |
| Operation 作者能力 | `entity-routes` 的行动区、`entity-workbench`、`working-spot-functions`、`collection-prototypes`、`content-policy-dsl` 及 Codex profile | 清退独立行动区及专用表单，改为同一现有世界编辑器的 Map 声明与 mapEntry 引用。不为旧档提供特殊 UI。 |
| MapRun 图与多活动执行 | `services/map/` 的 AG-1/分组计划器、手牌候选通用条件、MapRun 事实、局部效果程序、地图路线条件、商店、预算与附加目标 | 新 MapRun 序列化状态和有限操作接管唯一执行。旧代码等新路径端到端可用后再删；失去上游引用的旧 helper 不继续保留。 |
| 旧 Map/Operation 工作区 | `ui/pages/gameplay-b.ts`、`operation-actions`、`map-actions`、旧 map/operation-components、手势、地图 flow/patch | 新工作区负责唯一 Play/Continue，移除旧页面注册、路由分支与开发台旧执行命令。保留正式 FlowScroll、统一导航、页面 token 与正常 AreaMap 页面。 |
| 旧的角色专用剧情外演练局 | Base 设施 `variantTrainingEntry`、`variant-training-content`、`VariantTrainingService`，开发台及 UI action/Panel | 若独立 AG-1 局仍可运行则尚未退役。保留正式角色拥有、成长、装备、好感及角色页面；局内演练入口并入新路径或撤出。不要把正式角色培养当作退役对象。 |
| 真实数据包 | `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` 的办公室地图终端与 24 个地图样例（含旧规则示例） | 单一废墟短线由正式内置包承载；不扫描旧备份补回实验数据。保留 Base 与开发增补包中无关的数据。 |
| 工具层 | 包解析器、Schema 生成、作者通用设施、新旧游戏皮肤、通用 Condition/Effect | 保留，删除仅供旧玩法的字段、引用上下文，重新生成 Schema 而非手改。 |

## 旧测试审理口径

不为了绿色结果删除其他领域测试。与新玩法仍共享的提交边界、身份隔离、只读查询、失败回滚、通知异常和恢复语义需要迁移，而不是沿用旧模型。历史冻结快照由 Git 基线追溯；只覆盖已裁定退出的旧计算模型的 golden 不续编新数据造旧行为。

| 基线测试 | 处理方向 |
| --- | --- |
| operation-boundary.test.ts | 队伍准入、过期请求、损坏存档、通知失败与实际提交一次映射至新旅程正式行为；旧预算、干预批次和旧 tactical RNG 退役。 |
| operation-step.test.ts | 单次提交、过期决策与恢复映射到新旅程；独立 Route/Beat/Operation 奖励义务退役。 |
| map-step.test.ts | 仅迁移查询无副作用、单次合法确认、旧局不误写新局；商店及图推进、手动完结遭遇、调度契约枚举退役。 |
| map-ag1-phase-golden.test.ts / map-effect-phases-golden.test.ts / map-grouped-phase.test.ts / map-restore-receipt-golden.test.ts | 旧程序解释器、AG-1/E1/E2 的顺序和历史收据结构退役；对新有限规则重建确定性、护盾弱点、等速度稳定槽序、重复确认、失败无部分提交、存档续局不重抽。 |
| map-author-validation.test.ts / current-operation-authoring.test.ts | 替换为新场景定义的具体路径校验和真实包的接受/拒绝；六张旧表及旧图的作者校验退役。 |
| entity-files.test.ts / tests/data/datapack/pack-parser.test.ts | 保留实体文件与包解析所有无关断言与用例。只替换六张 Operation 表的成功解析/引用校验为退役声明拒绝；区域地图无关边验证保留。 |
| engine-0567-domain-restore.test.ts / engine-0567-product-checkpoint.test.ts / engine-0567-session-bindings.test.ts | 新 MapRun 取代旧 Map/Operation 场景：地图局持有、挂起、恢复与来源身份隔离继续测试；所有 Story、世界、时钟、资源、冷启动和其他轮次测试保留。 |
| engine-vertical/fixture.ts / ownership.test.ts / product.test.ts | 独立宿主、版本/撤回/progress 与新局相同来源恢复的实质覆盖保留。旧 Operation 未领奖终局活动不属于新 Gameplay-B（不发账户奖励），可独立退役；混合测试需保留无关的支付、时钟、存档断言。 |
| runtime-ui-ports.test.ts | 原 UI 门面无写入方法、所有权与过期端口测试保留；换旧 Operation 查询对象为新版 MapRun 查询。 |
| commerce-action-ports.test.ts / tests/tooling/engine-repairs.test.ts | 正常商店、资源、公用编辑器、存档与生命周期测试保留；旧专用 Variant 演练 token 与独立局可退役，但保留实际正式角色成长操作。 |
| r1-regressions-world-forms.test.ts | 保持完整的 Init/Area/Spot 流程与支付作者测试。新增地图入口作者验证；不改其他领域行为。 |

## 实际迁移与验证（施工侧）

- Spot 当前作者表单由 operationEventId 改为 mapId 和可选 mapEntryLabel，两条现有编辑路径使用相同地图定义引用。
- 行动专用 workbench 各表菜单及 Codex 独立摘要已撤除；Map 继续使用现有通用实体文件。
- 已切换唯一 MapRun owner：旧 AG-1/E1/E2、旧地图事实/效果程序、旧 Operation 领域执行文件和六个注册表全部删除。保留共享确定性随机源 `map-hand-random.ts`。旧存档 v2 的材料由恢复边界保留，不会进入旧引擎，只有确认关闭才销毁局内材料。
- 旧 Operation 独立工作区、旧地图图路线与卡面/手势、旧 FlowMap 子投影、专用开发台执行和旧独立培养演练场全部撤出。开发准备台只保留获取资源/学生/设施的准备能力，用户仍须真实 Spot 出发。共享角色培养、普通聊天 FlowScroll、AreaMap 和页面导航仍沿既有管线；不复制域引擎。
- `OperationObservation` 是普通设施升级命令的通用事务诊断，并非 Gameplay B 的 Operation Run。它的 store 与公开诊断读写保留；不要按目录名称误删。包中退役六张表和旧 Spot 入口类型仅残留明确拒绝机制。
- 新 Map 作者实体可用普通通用实体页编辑；原验证错误地要求新 Map 必须含图 nodes/edges，现该校验仅保留给独立 AreaMap。MapEntry 通过现有引用索引检查当前 maps。
- 施工专项（2026-12-26 云端）：新 Spot codec 2/2；包解析 10/10（六张旧表各一个拒绝反例）；vertical product 10/10（真实持久化、同一回合回执、原来源找回、全局支付/时钟无副作用）；修订后的 0567 product checkpoint 8/8；vertical ownership 4/4（含实际十轮跨包覆盖撤回与冷恢复）；entity-files 37/37。上述五文件合计 69/69。正式浏览器及全仓检查由验收工作汇总，负责人手工验收仍待。

### 冻结剧情存档中的旧训练设施持有记录（1025 独立复核）

0945 的四个原始 Story 恢复测试金样均包含旧 Base 自动持有的 `base:spot:variant_training:1`。删除旧定义使一般 `spot-scope` 校验正确识别为不属于现行定义，却连带阻止与玩法 B 无关的剧情恢复。

保留原始金样、现行严格校验和旧训练功能的退役。仅通过 `state/retired-spot-holdings.ts` 描述一个准确历史事实：该定义**现在确实不存在**、ID 恰为上述旧设施、世界恰为夏莱办公室、本地持有、等级恰为 1。`restore-plan` 仅承认该组合，`InitService` 的世界归属清理亦只保留该世界中的该组合。没有新增 Registry 声明、默认设施、购买路径、剧情玩法、作者 UI 或一般未知设施宽容规则；其它世界、全局持有、不可达旧等级、相似未知 ID 全部拒绝。

实测命令：

```text
node node_modules/vitest/vitest.mjs run tests/engineering-modularization/story-recovery-golden.test.ts tests/engineering-modularization/retired-training-spot-identity.test.ts --reporter=dot --silent
```

2 套件、6/6 测试通过，4.71 秒；原冻结剧情存档 4 项全过。新增 2 项覆盖无旧设施定义/不在区域列表/不能购买或写入/新局不授予、旧档冷恢复及再次存档、停放后另一线不污染并回到夏莱保留、四种非法历史记录拒绝。旧历史持有仅为无业务作用的持久事实；本阶段没有恢复任何旧执行链。
