# C04 遭遇与卡组装配

[[ai/initiatives/afterclass-card-capabilities/challenge|共同裁定、概率与成本约定]] · 1395–1396 · 待验收

装配一次，后续每步只检查变化的条件。把作者简短的内联声明整理为本场可直接查找的候选。

## 施工顺序

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1395-afterclass-challenge-assembly|1395]] | C04-01 | 用当前世界线的真实能力装配双方 |
| [[ai/plan/task-1396-afterclass-challenge-assembly|1396]] | C04-02 | 生成本场局部候选并量化装配成本 |

## 接入点

training.ts 的 actorCards、holdings、validItemSource，roaming.ts 的 teacherStats、creditGrowth，skins.ts 的 resolveCardContext。对照 card-capabilities.test.ts、card-context.test.ts。

## 交付证据

- 成长跨过等级阈值时本线卡牌随之转译，另一线及学生 0 不变。无同行能开局。两件同名物品不重复入池，绑定失效不能偷换。打印机没有学生基础卡。
- 固定持有集扩大无关卡库，记录访问量。原始卡顺序与 Trip 抽牌不变。体育仓库里维修不开放运动卡；目标不变改搬运会更换适配。预览不推进随机源。

## 施工记录

装配入口为 assembleChallenge。候选查表次数在两种库规模下均为 5，测量边界见 1396。止于装配，未启动 1397。本机检查点 1c392951。原型 30 文件 123 项、严格类型检查和 Chrome 既有流程回归通过。
