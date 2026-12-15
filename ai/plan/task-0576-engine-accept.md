# Task 0576 · 引擎纵向验收与扩展成本

状态：待处理

## 1. 任务目标与范围

用真实扩展和完整撤回证明引擎边界。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/summary|审查 0544]]。

## 2. 当前实现

原审查对内容、交易和刷新做了分段探针；各自通过不能证明共享同一版本。

- `src/arona-clicker/runtime/runtime.ts`，直接引用见 `src/app/runtime-bootstrap.ts`
- `src/arona-clicker/runtime/runtime-game-instance.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`

## 3. 目标设计

同一测试工程串联可覆盖资源、限时增产、触发奖励与可撤活动。只经公开接口构建两局，记录每次请求的来源、版本、状态摘要和回执。

甲局应用覆盖，乙局留在主包；推进、购买、中断、重启、撤包再恢复。对比全量与增量，再关闭追踪重放。新协议存档必须可恢复，旧格式必须明确拒绝。

## 4. 施工方案

提交必要规则、注册、生成、装配和测试的实际改动清单；撤掉样本后再跑基础集。将意外传播修回责任模块，不在验收脚本补写缺失行为。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0545-engine-baseline|0545]]、[[ai/plan/task-0547-engine-discovery|0547]]、[[ai/plan/task-0560-engine-adoption|0560]]、[[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0564-engine-settle|0564]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0569-engine-duration|0569]]、[[ai/plan/task-0571-engine-trace|0571]]、[[ai/plan/task-0573-engine-invalidate|0573]]、[[ai/plan/task-0574-engine-incremental|0574]]、[[ai/plan/task-0575-engine-schema|0575]]。各子场景随对应实现交付，最终复演使用同一工程。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

全部步骤无需 DOM。坏输入不切局，甲乙互不影响，到期与奖励各一次，移除来源无监听和索引残余。列出仍需共同修改的文件及原因。

定向回归从 `npm test -- tests/engineering-modularization/r1-regressions.test.ts tests/engine/core/game-instance.test.ts` 开始。

## 7. 工作项

- [ ] 交付双局端到端重放。
- [ ] 实测新增和撤回成本并清除旁路。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
