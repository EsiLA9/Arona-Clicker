# Task 0571 · 按需记录真实计算和触发依据

状态：待处理

## 1. 任务目标与范围

无需重跑游戏即可追溯一项产量或一次未触发。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

GameNum 求值与触发分支掌握中间事实，DevLog 面向展示，不足以还原判定过程。

- `src/engine/expression/game-num-eval.ts`，直接引用见 `src/engine/expression/game-num-tag.ts`
- `src/engine/effect/trigger-system.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/core/dev-log.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

按实例、内容修订、帧与本次命令关联原始记录。贡献保存运算阶段、输入、来源、输出，条件只记录实际执行的分支，短路项标未求值。缓存命中引用原结果或标无明细。

默认关闭；显式选择目标、条数和字节上限，超限有截断标记。只保存值或稳定地址，禁止持有实例、DOM、整份工作副本。关闭与换局释放。

## 4. 施工方案

从一条同资源多贡献和一个未触发事件接入只读查询，删除为检查器重新执行表达式或触发器的做法。0557 提供来源，0597 负责显示。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0557-engine-link|0557]]、[[ai/plan/task-0570-engine-trigger|0570]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0597-ui-inspect|0597]]。

## 6. 验收标准

固定输入对比记录开关，余额、事件、随机和下一帧一致。缓存、短路、超限、来源撤回均能解释，关闭时不分配逐节点明细。

定向回归从 `npm test -- tests/engine/core/dev-log.test.ts tests/engine/core/game-num-snapshot.test.ts` 开始。

## 7. 工作项

- [ ] 提供受限的执行记录与查询。
- [ ] 核对解释准确度和零额外求值。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
