# Task 1392 · 为基本事件声明默认结果和内联问题

状态：待验收

C03-01 · [[ai/initiatives/afterclass-challenge-entities/README|C03 对抗实体与数值模型]] · 读取 C01–C02 交付 2175cd30 及 1371 记录。产品与测试仅限 prototypes/afterclass。

## 交付

从仓库维修例出发，为现有 episodes 提供可选对抗声明。活动词、对象候选、进度名、预算、成功和失败是主体，超时可明确复用失败。问题和出口可为空。定义稳定的局部结果键，装载时查漏。

不执行对抗，不批量改写 repair 原有的两步判定。

## 接入与验收

roaming-catalog.ts 的 compile、Place、Site 与 roaming.ts 的 selectStep、SiteSnapshot。对照 roaming.test.ts、roaming-edges.test.ts。

删掉全部修饰与出口仍可表达普通事件。错引对象、非正进度、非法权重、重复局部键和缺失结果能定位到事件及字段。旧闲聊无需增字段。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

为 Episode 增加可选 challenge。compileChallenges 在装载时检查本地引用、权重、预算、进度及结果，错误带字段路径。workshop 的 move 不声明问题或出口。原 repair 仍走两步判定。

本机检查点 eaedadbc。原型 challenge.test.ts 及全套 30 文件 123 项通过，严格类型检查通过。Chrome card-proof.mjs 复验原培养与调查。未接入对抗演出，未跑主仓全套。
