# Task 1396 · 生成本场局部候选并量化装配成本

状态：待验收

C04-02 · [[ai/initiatives/afterclass-challenge-assembly/README|C04 遭遇与卡组装配]] · 承接 1395。产品与测试仅限 prototypes/afterclass。

## 交付

用活动和目标分别调用 C02，显式补齐样例所需适配，不把能显示当成可用。按参与者保留卡引用、阶段、语义、来源与已转译效果。按声明或可装配组局部查找，避免在 actorCards 中每次遍历整库。

查询表属于派生数据。禁止按角色×地点×对象提前生成所有组合或将索引写进存档。

## 接入与验收

training.ts 的 actorCards、holdings、validItemSource，roaming.ts 的 teacherStats、creditGrowth，skins.ts 的 resolveCardContext。对照 card-capabilities.test.ts、card-context.test.ts。

固定持有集扩大无关卡库，记录访问量。原始卡顺序与 Trip 抽牌不变。体育仓库里维修不开放运动卡；目标不变改搬运会更换适配。预览不推进随机源。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

维修、搬运使用同一打印机。积灰使深度调查具有清洁语义，棒球皮肤不授予挥击。预览不改漫游状态。orderedAvailable 固定五张持有卡，索引大小 5 与 50000 均查 5 次。此数仅计候选查表。索引一次 O(N)，持有集合另按来源遍历，物品按携带件×授予规则检查，K 张可用卡按原序排序 O(K log K)，再逐卡匹配变体。

本机检查点 1c392951。原型 challenge-assembly.test.ts 及全套 30 文件 123 项通过，严格类型检查通过。Chrome card-proof.mjs 复验原培养与调查。未接入对抗演出，未跑主仓全套。
