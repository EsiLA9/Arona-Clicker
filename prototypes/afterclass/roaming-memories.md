# Afterclass 漫游回访与行囊

本轮在原型内独立交付，保留 C09 尚未覆盖的投喂、概率对照和全链路验收。

| 任务 | 入口 | 验证 |
| --- | --- | --- |
| R01 足迹 | 右栏老师下方的漫游足迹 | 原有 history 保持编号，另存最近 64 次完成的地点、结果和关联实例。老存档从下一次完成开始记录。 |
| R02 场景后续 | 作为正常 Entry 抽取、展开、结算 | 早先经历在新到访的地点匹配；最早合法线索进入当地候选池，实际抽中才绑定并演出。按普通事件推进、计数、消耗精力、成长；每次到访至多结算一个。 |
| R03 行囊 | 右栏查看行囊 | 携带容量、估值、属性、用途与条件，按实例展开物品经历。离手记录沿用原物品上限 32 件。 |

## 调整

后续规则归属原事件 echo 或物品用途 echo：hint 为题名，opening/action/text 为三个演出节点，verb 为行为按钮语义，stat/amount 为成长。roaming-content.ts 在装配时生成 later- 原规则 ID 的普通 Entry，根事件池以权重 6、每次最多 1 次提供它们。仅最早满足新到访、同 Spot 或全部标签条件的旧线索可以参与抽取。绑定后保留来源编号，完成时按原子结算写入原线索 resolved 与新记录 from；未抽中或未完成不会发成长，离手也能沿原物品实例追溯。历史 echo 保持只读。

行囊沿用 roaming-belongings.ts 的 itemActivity 和 eligibleUse。实际能否抽到仍取决于当前候选池、次数与物品状态。roaming-journal.ts 只负责展示，未增加手动丢弃或出售。

## 验证入口

从仓库根运行 npm test -- --config prototypes/afterclass/vitest.config.ts。roaming-memories.test.ts 覆盖中断、重放、读档、同名物品和窗口边界。challenge-daily.test.ts 用 100 个种子各走 12 个事件，沿默认首选，未指定事件，31 条路线触发共 35 次后续。该样本不能代表任意长度游玩的固定概率。

node prototypes/afterclass/challenge-proof.mjs 使用隔离 Chrome 复验普通与特殊维修、离手记录及连续漫游。可用 AFTERCLASS_PLAYWRIGHT 指向本地 playwright-core 入口。

真实 Edge 可运行 roaming-followup-proof.mjs：普通抽取 later-clock，完整三段演出，中途刷新，独立完成与成长，未插入旧式后来奖励。全部 184 项原型测试通过。
