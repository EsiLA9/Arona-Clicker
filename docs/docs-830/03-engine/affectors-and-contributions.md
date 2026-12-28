# docs-830/03-engine/affectors-and-contributions — Affector 生命周期与贡献

> 当前相关回归见 `tests/engineering-modularization/command-affector-integration.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

本文回答：Affector 如何挂载到运行对象、响应条件变化，并影响持续产出。

## 实例与状态

强化或物品在自己的 `affectors` 数组里写规则，色彩装备在 `whileEquipped` 里写。例如徽章的持续收入就写在徽章的作者文件中。每一组可以有多个带条件的条目，也可以在活跃期间开放服务或星图入口。组和条目都不需要 ID；可选的 `label` 是给人看的名称，重复、改名或不填都不影响计算。相同规则需要给另一个主体使用时，复制内容，而不是链接到共享规则文件。

引擎从实际提供者、规则在其声明中的位置、宿主和当前世界识别一次挂载。它产生自己的 MountId，绝不会要求作者为此造实体。满足条件的条目以本地序号组成当前有效集合，`reconcileMounts()` 根据库存、解锁、穿戴及设施状态补挂或卸载。例如，同一套装备分别挂在两个角色上，退下一件不会影响另一件。

```text
主体内的规则组 → 挂载实例 → 条件求值 → Active / Latent
                           ├─ Active entry.effects：激活沿执行一次
                           ├─ perTickEffects：每次 Tick 执行
                           └─ flows / zoneModifiers：贡献到 GameNum
```

## 条件新鲜度与更新

Affector 条目的条件登记到共享 `ConditionDepIndex`。相关资源、Spot 等级、标签、物品或角色进度事件命中时，只重新检查受影响实例。包含 `stat` 或未知 target 的条件进入轮询集合，在 Tick 时复核。`Active` 翻转、活跃条目变化或挂载被替换后，AffectorEngine 发出包含受影响实例 ID 的事件。GameNumSystem 按来源更新 zone 记录和 flow 贡献，仅使涉及的节点失效。

普通 `effects` 在实例由非 Active 转为 Active 时执行一次。读档重建与同版挂载重建只更新条件、持续贡献及每帧效果的登记，跳过激活发奖。每帧只遍历有 `perTickEffects` 的活跃条目。数值贡献使用 `flows` 和 `zoneModifiers`，由 GameNumSystem 按需求值。`setSpotMaxLevel` 等声明型 Effect 由宿主按当前实例动态查询。

## 定时发放与存档

触发行为在 `applyAffector.value.rule` 直接写规则；宿主、数值落点、持续时间和叠加策略也在该行为里说明。明确的 `stackGroup` 是业务含义，不是作者标签。游戏生成授予序号并在下一帧登记；恢复时核对声明来自哪一个实际行为、还剩几帧以及规则是否仍属同版采用内容。不按标签查库或借用另一个主体的规则。

## 一次激活与持续贡献的区别

测试 `addResource grants once on Latent→Active edge` 使用一个条件为 `credit >= 10`、激活时加 1 credit 的 entry：

1. 起初条件不满足，实例为 `Latent`，没有发放奖励。
2. credit 变成 10 并复核后，实例转为 `Active`，一次性效果将 credit 改为 11。
3. 保持 Active 时再次复核或应用活动效果，不会再次执行这条普通激活效果。
4. 条件转为不满足再满足时，会发生新的 Latent→Active 转换，因此再次发放。

这表示“每次进入 Active 执行一次”，不是“整个存档只能执行一次”。如果挂载时条件已经满足，测试显示效果会在挂载激活时执行；被移除的实例不再重新激活。相关测试：`0e666f00:tests/engine/core/affector-engine.test.ts`。

| 内容 | 发生时机 | 用途 |
| --- | --- | --- |
| `effects` | 非 Active 转为 Active | 激活时的一次性动作 |
| `perTickEffects` | 当前 entry 活跃时的 Tick | 每帧效果 |
| `flows` / `zoneModifiers` | 由 GameNum 计算时读取当前贡献 | 持续产出及乘区 |

排查某个产出未更新时，先确认宿主是否挂载和条件是否满足，再区分它属于激活动作还是 GameNum 持续贡献；不要仅凭界面数值判断实例已经卸载。

源码：`src/engine/effect/affector-engine.ts`、`src/engine/expression/condition-deps.ts`、`src/engine/expression/game-num.ts`、`src/arona-clicker/runtime/runtime-wiring.ts`。测试：`0e666f00:tests/engine/core/affector-engine.test.ts`、`0e666f00:tests/engine/core/affector-reconcile.test.ts`、`0e666f00:tests/engine/core/affector-text.test.ts`。

条件与依赖索引见 [[conditions-and-visibility]]；产出树见 [[expressions-and-production]]。
