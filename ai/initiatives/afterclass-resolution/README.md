# Afterclass · R04 老师六维与行为判定

无同行也可行动。判定属于故事步骤，概率选择和判定结果彼此独立。

## 接入与依赖

translation.ts 提供 rankOf 和 translateStats，training.ts 的 travelBuild 提供调查构建。对照 translation.test.ts、training.test.ts。 先读[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]，按表顺序交付。承接 1298，详见各任务依赖。

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1299-afterclass-resolution|1299]] | R04-01 | 确定老师的六维数值来源 |
| [[ai/plan/task-1300-afterclass-resolution|1300]] | R04-02 | 实现三档判定和贡献明细 |
| [[ai/plan/task-1301-afterclass-resolution|1301]] | R04-03 | 故事读取和复用多次判定 |
| [[ai/plan/task-1302-afterclass-resolution|1302]] | R04-04 | 区分行为失败和执行异常 |

## 交付依据

- **确定老师的六维数值来源**　打印一次空队判定的六维来源与等级。调整一个老师维度只影响相应判定。切换学生、装备调查卡和离队均不改老师原值。
- **实现三档判定和贡献明细**　固定随机值覆盖两个阈值上下及等号。更有利条件不降低档位。非法维度给出诊断，普通对话不消耗判定随机数。
- **故事读取和复用多次判定**　调查失败留下线索，成功获得发现资格，高成功额外发现。两次判定互不覆盖，重开选择页不重掷。
- **区分行为失败和执行异常**　故意触发两类失败，核对序号、事实和奖励差异。刷新、重复选择和重试不改变已掷结果，不自动涨六维。

施工证据写入对应 Task。验收和归档由负责人决定。

## 本轮交接

Task 1299–1302 已施工，待负责人试玩；见 [试玩手记与验证范围](../afterclass-acceptance/playtest.md)。
