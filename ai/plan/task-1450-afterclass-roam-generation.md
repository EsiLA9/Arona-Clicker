# Task 1450 · 内联分支、自动收束与流内交互

状态：待验收

P04 · [[ai/initiatives/afterclass-roam-generation/README|P01–P04 漫游抽取与局部故事生成]] · 前置 P03。仅限 prototypes/afterclass。

## 交付与迁移

保留旧线性 Episode。新增可内联的顺序、选择、随机分支、判断结果、局部写入、回复、对峙、结束和共享片段调用。沿用阶段回复与原有出牌、结果、收益多点击。

## 算法与边界

用序列与返回位置栈解释，进入分支先保存下一位置，分支自然结束弹栈，显式结束退出整个事件。只保存局部路径、游标、已定选择和绑定结果，不复制共同后缀。编译拒绝递归片段，限制无交互连续步数。局部写入即时可读，外部效果沿现有提交边界一次生效，精力归零仍完成当前事件和回执。旧档走原游标，失效路径可诊断退出且不发奖。

## 施工入口

roaming-content.ts、roaming-play.ts advanceRoamClick、roaming-events.ts settleEvent、roaming-flow.test.ts 和 roaming-challenge.test.ts。

## 验收

落地打印机三路共用修复结尾、纸箱发散至遗失物或对峙。验证嵌套两层后续句恰好一次、提前结束不串线、读档不重掷不重复发奖。连续 N 个二选一的编译规模随节点数增长，禁止展开 2^N 条完整路线。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 负责人补充裁定

首版单事件最多一个实际对峙，不支持嵌套或连续对峙；路径限定检查身份；沿已有演出及原子结算。

## 施工记录

44b035e7、25a7f28d：作者内联分支单事件执行、共享后续、一次真实对峙；打印机与纸箱分别展示收束及分散；单元测试嵌套与真实 Click/Choice、刷新共享后续恰好一次。

固定产品修订 `0f04c655` 已全量复验；等待负责人手工验收。综合实机覆盖与未逐项验证范围见 [[ai/initiatives/afterclass-roam-world/delivery-review]]。
