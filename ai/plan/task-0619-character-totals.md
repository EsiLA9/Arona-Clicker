# Task 0619 · 沿统一归属管理角色全局统计

状态：待验收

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

- [x] 定义角色统计口径和聚合。
- [x] 接入已提交事实及存档。
- [x] 记录「沿统一归属管理角色全局统计」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

唯一写入为 Global `characterHistory`，每条按原型和差分的实际逻辑来源定位。采用源使用包记录和世代，移动同一源声明、改文案不会重开历史；改用同名另包或重建同名记录，不继承旧历史。停用来源保留旧事实但不投影；回到原获事实时恢复可见。Roster 归属不改，当前持有和历史曾获分看。原型行不存，由当前赢家的一组差分按各指标叠加、去重或取峰值。旧 `protoStats`、角色记忆副本及 Roster 重复累计值已退出，无迁移。首次时间不虚构。

正式 Gacha 按每抽的实际提交更新，与支付、随机游标和事实同草稿；失败、自动回滚和已确认请求的重放不改次数。等级与好感只计实际接收经验，突破扣本差分碎片，Gear 按成功支付的材料 ID 独立统计。条件通过常规 `stat` 查询，例如 `$GlobalCharacterAcquisitions hoshino`；Base 23 个颜色/装备门槛已保持原比较关系和门槛，内置及分册重产。新增 7 条测试覆盖双形态、故障前缀及重放、必要规则回滚、切线/重开/整档回退、同 ID 记录与世代替换、封顶和读零写、按材料支付、伪造事实拒绝。初次 8 套 33 条通过，后加两条复跑新增套件全过。原生 UI 与整批合并态另验。

独立复审发现换源后第二次重复招募会把保留在 Roster 的旧峰值带入新源；现已改为仅真实变化的指标可更新对应峰值（招募只给基础等级/好感、无星，训练未升级不借旧值）。同 ID 换源两次实获、当级经验及回原源的测试覆盖此反例。

跨编辑器联验：移除旧的 protoStat 专门选择器时，曾一并删掉 area、hasAreaMap、affectionLevel 三个仍在线的引用映射，按钮能显示但打不开选择页。现仅恢复三种声明；除专门映射回归外，未采用工作区域的实际选择和两个源文件相互独立的断言也复验通过。没有恢复已退役的 protoStat。
