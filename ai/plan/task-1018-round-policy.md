# Task 1018 · 统一轮序、随机决策与保底

状态：待验收

## 1. 任务目标与范围

用一条精简 MapRun 管线跑完正式短线，去掉通用条件工具与并行玩法。 本项交付「统一轮序、随机决策与保底」，属于 [[ai/initiatives/afterclass-encounter/README|1018–1022]]。

## 2. 当前实现

tests/engineering-modularization/map-ag1-phase-golden.test.ts 与 map-grouped-phase.test.ts 记录原有阶段差异。 原型对照 prototypes/afterclass/scene.ts、round.ts、resolve.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

单一稳定排序，按优先级、速度、原始槽序。随机选择合法普通牌、可选技能、敌方意图和默认目标。只有一个决策函数接口。

## 4. 施工方案

按共同设计实现准备、校验、效果与轮末，替换 AG-1 和分组执行分支，去掉策略配置与条件树。保留正式种子。

## 5. 依赖与施工边界

默认接 1017。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

同种子可复现，费用不足或目标失效待命，打断与退场跳过。测试同速、连续干扰与轮限，旧阶段黄金测试按 1025 迁移。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 按共同设计实现准备、校验、效果与轮末，替换 AG-1 和分组执行分支，去掉策略配置与条件树。保留正式种子。
- [x] 同种子可复现，费用不足或目标失效待命，打断与退场跳过。测试同速、连续干扰与轮限，旧阶段黄金测试按 1025 迁移。

## 8. 施工记录

一份有序计划统筹普通牌、技能和敌意图。规则及预算失败有透明保底。 实现和针对性自测见 [[ai/initiatives/afterclass-encounter/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
