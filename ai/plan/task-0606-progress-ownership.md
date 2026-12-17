# Task 0606 · 统一玩家归属和世界轮次身份

状态：待处理

## 1. 任务目标与范围

让同一档案里的长期、分线和当轮数据在切换时有唯一归属。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

InitService 用 worldProgressId 区分轮次，活动字段和 initSnapshots 由状态清单及 checkpoint 分头搬运。旧代码中的 init 既指世界又可能指随轮清除的容器。

- [src/arona-clicker/types/state.ts](../../src/arona-clicker/types/state.ts)
- [src/arona-clicker/state/per-init-fields.ts](../../src/arona-clicker/state/per-init-fields.ts)
- [src/arona-clicker/state/init-savepoint.ts](../../src/arona-clicker/state/init-savepoint.ts)
- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)
- [src/arona-clicker/runtime/runtime-checkpoint-state.ts](../../src/arona-clicker/runtime/runtime-checkpoint-state.ts)

## 3. 目标设计

建立可执行的归属规则及字段表，列出自然键、所有者、读写入口、停放、恢复、重启和存档。Global 取档案，Init 加 initId，InitRun 再加 worldProgressId。Session、Area、MapRun、UI 和采用修订不能生成新轮。

每个字段给一个归属和一个负责写入的服务，派生值标出读取来源。新增规则优先进入现有清单或编解码器，避免再维护一套与实现漂移的手工枚举。

## 4. 施工方案

沿每个持久字段追一次写入和还原；统一混用范围的入口并加遗漏检测。保留有类型的领域容器，拒绝全实体万能 Map。核对内容换版与整档读回。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可从当前基线独立启动。直接供 [[ai/plan/task-0607-run-stats|0607 按真实轮次保存 CurrentRun 统计]]、[[ai/plan/task-0608-resource-scope|0608 用资源定义决定钱包归属]]、[[ai/plan/task-0611-run-retire|0611 分开停放、返回与彻底重启]]、[[ai/plan/task-0619-character-totals|0619 沿统一归属管理角色全局统计]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

A1→换 Area→B1→A1 身份稳定。两档同 ID 不串；活动与停放不得双持可写事实；新增未分类持久字段有测试报警。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/formal-init-transaction.test.ts tests/engineering-modularization/engine-0567-player-facts.test.ts
```

## 7. 工作项

- [ ] 建立字段归属及覆盖检查。
- [ ] 统一轮次身份与快照搬运。
- [ ] 记录「统一玩家归属和世界轮次身份」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
