# docs-830/03-engine/statistics — Stats 与 TagStats

> 当前相关回归见 `tests/engineering-modularization/character-global-statistics.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

本文回答：统计查询如何积累全局、世界线和会话数据，以及标签进度如何从状态派生。

## StatsService

StatsService 按玩家全局、Init 生涯、真实轮次（worldProgressId）分别归集游戏事实。当前轮是已选择轮次的只读投影，不是独立保存、每次进场重置的会话。切走再回来仍读取同一轮的计数；彻底重开只退役该轮，保留全局及 Init 生涯。读档还原同一份已提交截面，不重新记账。

### 一次资源变化会记到哪里

钱包回答还能支付多少；统计回答已经发生过什么。同一次正式变更将实际数额分别投到 Global、当前 Init 和当前 InitRun。六类指标可以用 Global、Init、CurrentRun 三种前缀查询：InflowAmount（实收总额）、ProducedAmount（自动生产）、ClickedAmount（手动采集）、RewardedAmount（奖励）、TradeCreditAmount（交易返还或买到的资源）、ConsumedAmount（实际支付）。设置余额、初始化、开发机校正、失败支付和已提交回执的重放不产生收入。剧情点选后的通用奖励仍是奖励；只有明确的手动采集动作才是点击产出。

例如从零开始点得 6、花 6、生产 8、获赠 2、再花 8：余额 2，流入 16，自动生产 8，消费 14。另一轮生产 3 后，全局同资源生产为 11，两个当地钱包并未合并。一次交易若扣 20、返 5、反应再奖励 2，则消费 20、交易流入 5、奖励 2，不仅仅是净减 13。

资源揭示与成就按声明选择指标：原来由任意正常流入解锁的 Base 内容使用 InflowAmount；确实要求自动生产的作者条件使用 ProducedAmount。未知查询返回 null。Condition、Trigger 和提示读取相同的受限函数表及统计投影。测试见 `tests/engineering-modularization/shop-init-settlement.test.ts` 与 `tests/engineering-modularization/resource-wallet-settlement.test.ts`。

## TagStatService

TagStatService 从 Registry 定义构造 `declared` 索引，再根据当前 PlayerState 构造 `collected` 索引。两侧按实体种类分别统计，不把不同类型合并为一个总量；父级 tag 查询会包含子 tag 的登记。解锁、Area 进入、Spot、角色获得、Enhancement 与剧情事件增量更新 collected。状态整体替换或读档时则静默重建，不额外写入 PlayerState 字段。

`StatsService` 表达玩家行为计数；`TagStatService` 表达带标签实体的收集进度。Condition 的 `stat` 与 `tagCount` 分别通过注入查询口读取这两类数据。

## 如何选择查询

| 想知道什么 | 对应数据 | 示例 |
| --- | --- | --- |
| 玩家累计获得或消耗多少资源 | StatsService | 按 global 或指定 Init 查询累计值 |
| 当前一轮内完成了多少剧情 | StatsService | 使用 `currentRun` 范围查询 |
| 某类带标签实体有多少已收集 | TagStatService | 对比定义侧 declared 与状态侧 collected |

TagStats 的父级 tag 会纳入子级登记，但不同实体种类仍分别统计。读档或整体替换状态后的重建不应被解释成又发生了一次收集行为。

源码：`src/engine/stats/stats.ts`、`stats-counters.ts`、`tag-stats.ts`、`src/engine/expression/stat-dsl.ts`、`src/arona-clicker/runtime/runtime-wiring.ts`。测试：`0e666f00:tests/engine/core/stats.test.ts`、`0e666f00:tests/engine/core/tag-stats.test.ts`。

条件消费统计查询见 [[conditions-and-visibility]]；状态更新与事件顺序见 [[state-and-events]]。
