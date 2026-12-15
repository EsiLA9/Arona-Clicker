# Task 0571 · 按需记录真实计算和触发依据

状态：待验收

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

定向复演：`npm test -- tests/engine/effects/engine-witness.test.ts tests/engineering-modularization/engine-vertical/product.test.ts --maxWorkers=1 --minWorkers=1`。

## 7. 工作项

- [x] 提供受限的执行记录与查询。
- [x] 核对解释准确度和零额外求值。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

每局显式启动资源、设施×资源、规则或事件目标。唯一的 GameNum 求值器把真实折叠、条件短路和实际回执写入受限值记录，删除两次求值的旧分解入口。停用后不创建逐节点明细。追踪不额外读数值、RNG，不发布业务事件、写存档或联网。

游戏实例及宿主提供 start、stop、list、get、expand、pin；按实际 operationId、帧、事件序号、父事实和结果关联。缓存只引用本捕获中的原计算或明确原明细未采集；预算耗尽仍保留核心结算与截断状态。正式采用时只从当前报告选择实际获胜声明，有可靠文件修订才提供文件来源，不能定位时不冒充真实路径。

固定对比开关后的余额 65 与 Q=1、实际叶读取、条件短路、父事实与 once，验证失败帧中的暂写并未入账。另验证原缓存解释缺失和淘汰、除零不读分子、截断、换局失效。4 个追踪针对样本及相关 52 测试通过。0597 UI 和随机领域逐抽光标目前未纳入证据范围。

集成工作树复跑：0577 之后的前端改造不属本切片。实际装备、定时帧、触发与宿主跟踪，以及正式产品纵向样本合计 11 套件、44 用例通过；完整交付包另复核同一源码提交。
正式纵向样本在跟踪关、开两个独立实例复演；产出、到账与事件顺序一致。保存过的作者设施文件和限时规则文件返回物理路径及修订；普通编译 ZIP 仅声称可证的编译包来源。
