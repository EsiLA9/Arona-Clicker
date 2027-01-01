# Task 1395 · 用当前世界线的真实能力装配双方

状态：待验收

C04-01 · [[ai/initiatives/afterclass-challenge-assembly/README|C04 遭遇与卡组装配]] · 承接 1394。产品与测试仅限 prototypes/afterclass。

## 交付

老师读取当前 r.teacherStats，viewpoint.stats 仅作新档初始值。核对 actorCards 目前固定取初值的差异，显式传入本线值。同行只取合格引用及真实培养，物品和事件临时来源按 C01。对象用预设值与局部卡表。

保留 Trip 存储与默认调用，不修改原型培养规则。

## 接入与验收

training.ts 的 actorCards、holdings、validItemSource，roaming.ts 的 teacherStats、creditGrowth，skins.ts 的 resolveCardContext。对照 card-capabilities.test.ts、card-context.test.ts。

成长跨过等级阈值时本线卡牌随之转译，另一线及学生 0 不变。无同行能开局。两件同名物品不重复入池，绑定失效不能偷换。打印机没有学生基础卡。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

assembleChallenge 读取当前世界线与有效同行。老师感知 399→400 时观察数值 5→6，另一线与学生 0 不变。无同行可装配，打印机只取 jam、dust。双物品来源合为一张，赠送后旧绑定失效。首次全测的同行测试缺模拟存储，补空档后复测。

本机检查点 1c392951。原型 challenge-assembly.test.ts 及全套 30 文件 123 项通过，严格类型检查通过。Chrome card-proof.mjs 复验原培养与调查。未接入对抗演出，未跑主仓全套。
