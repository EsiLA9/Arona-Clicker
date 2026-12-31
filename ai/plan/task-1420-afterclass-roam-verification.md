# Task 1420 · 核验存档迁移、单次结算与自然节奏

状态：待验收

R11-01 · [[ai/initiatives/afterclass-roam-verification/README|R11 连续试玩与恢复验收]] · 前置 1410–1419。

## 目标与入口

复用 roaming-play.test.ts、roaming-journey.test.ts、roaming-memories.test.ts、roaming-challenge.test.ts、challenge-daily.test.ts 和恢复测试。

## 交付

用真实 advanceRoamClick 驱动，分别覆盖旧档、每个新阶段中途恢复、过期输入、提交失败、条件变化、活动结束、回访与离场竞争。对比固定指令和自然漫游，保留终止上界，测量新展示状态的存档增量。

## 接入与迁移

沿用 100 个种子各 12 件事的默认首选口径。保留旧样本 367/1200 次挑战、59 条路线共 61 次回访作为对照，不锁死数值。分开报告每事件 Click、每场事件数、连续挑战、首遇位置、后续、消耗及未完成路线。

## 验收

运行原型全套和覆盖原型的严格类型检查。记录真实命令、失败、跳过与未验项。不得单靠放宽原断言、手改奖励、固定所有抽取或浅层 playback 代替玩家路径。列清配置差异及其对结果的影响。

范围限 prototypes/afterclass。遵循 [[ai/initiatives/afterclass-roam-flow/README|共同裁定与节奏表]]。从实际调用方验证，记录测试入口、修订、异常与未覆盖项。保留并行改动。

## 施工记录

产品检查点 `c164d8dd`。原型完整 36 文件 153 项通过、严格类型通过。100×12 实际推进完成 1200，372 挑战、58 回访，新增阶段字段最大 510 bytes；统计、命令、条件未验均记于交付。

完整证据与未验项：[[ai/initiatives/afterclass-roam-verification/delivery|R04–R11 交付报告]]。
