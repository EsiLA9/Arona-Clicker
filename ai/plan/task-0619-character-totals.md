# Task 0619 · 沿统一归属管理角色全局统计

状态：待处理

## 1. 任务目标与范围

用和普通统计一致的接口查询角色原型及各形态的历史事实。

归属 [角色全局统计与设施 Manager 退出](../initiatives/character-progress/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

Registry 缺省 roster、gacha、equips 为 global，chatRead 为 init。memoryOf 与 variantMemoryOf 已记录形态峰值，不能把历史最高值当当前持有。

- [src/arona-clicker/state/character-memory.ts](../../src/arona-clicker/state/character-memory.ts)
- [src/arona-clicker/content/character/character-persist.ts](../../src/arona-clicker/content/character/character-persist.ts)
- [src/arona-clicker/services/character/roster-system.ts](../../src/arona-clicker/services/character/roster-system.ts)
- [src/arona-clicker/services/economy/gacha-service.ts](../../src/arona-clicker/services/economy/gacha-service.ts)
- [src/data-services/registry/registry.ts](../../src/data-services/registry/registry.ts)

## 3. 目标设计

新增统计仅 Global。按现有 Character 与 Variant 键保留曾获、实际获得次数、形态数、等级星级好感峰值和按单位分开的培养投入。先复用已有事实；首次时间无可信证据就留空。原型聚合按指标分别去重、求和或取最大。

当前拥有从 roster 读，历史从持久事实读。不得把曾获当持有或把两个差分共用一个可写进度。与其他统计共用按范围查询、条件读取和失效规则。

## 4. 施工方案

在正式获得、培养、装备等已提交变化处更新，沿已有统计查询和恢复入口发布。只读不得顺带创建记忆。避免双份可写计数；不改持有范围、不新增地方关系或派遣。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0606-progress-ownership|0606 统一玩家归属和世界轮次身份]]、[[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]、[[ai/plan/task-0618-retire-manager|0618 完整撤出设施经理玩法]]。直接供 [[ai/plan/task-0620-collection-view|0620 在现有收藏和角色详情中读全局统计]] 使用。

F、G。移除设施 Manager 玩法及其全部投影。保留招募、装备、培养、好感、对话和既有合法持有范围。新增角色统计只归 Global，沿用统一查询、命令、失效和存档方式。Character 与 Variant 是领域键，不是新账户。

## 6. 验收标准

双形态分别获得再重复获得一种，原型形态数 2，次数按实际回执。第三抽中断只计成功部分。切线、重启不重计；读完整旧档恢复旧截面，同名不同源不继承。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/gacha-settlement.test.ts tests/engineering-modularization/star-settlement.test.ts tests/engineering-modularization/engine-0567-player-facts.test.ts
```

## 7. 工作项

- [ ] 定义角色统计口径和聚合。
- [ ] 接入已提交事实及存档。
- [ ] 记录「沿统一归属管理角色全局统计」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
