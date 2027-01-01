# Task 1394 · 按事件绑定对象与一个随机问题

状态：待验收

C03-03 · [[ai/initiatives/afterclass-challenge-entities/README|C03 对抗实体与数值模型]] · 承接 1393。产品与测试仅限 prototypes/afterclass。

## 交付

仅在 Story 确定后，从本事件允许的对象选一个，按相容候选再取零或一个问题。提供可供 bind 调用的纯装配入口。对象有局部实例身份、名称、目标词、初值和卡引用。问题可追加数值、行为、出口。

本项只生成并验证快照，1403 再接真实演出。不要组合所有词条排列。

## 接入与验收

roaming-catalog.ts 的 compile、Place、Site 与 roaming.ts 的 selectStep、SiteSnapshot。对照 roaming.test.ts、roaming-edges.test.ts。

打印机 35 加积灰 5 得 40；未抽中积灰时不带灰尘干扰和清洁出口。无合法对象返回明确未发现结果，不全库重抽。已有角色引用不复制培养档。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

bindChallenge 保留事件、序号、对象与问题引用。普通打印机 35，积灰后 40 并增加 dust。对象筛空直接返回 not-found，学生仅存引用。清洁出口声明留在 dusty 上，尚不执行。

本机检查点 eaedadbc。原型 challenge.test.ts 及全套 30 文件 123 项通过，严格类型检查通过。Chrome card-proof.mjs 复验原培养与调查。未接入对抗演出，未跑主仓全套。
