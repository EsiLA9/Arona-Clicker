# Task 0559 · 有效内容的单次安装与实例隔离

状态：待处理

## 1. 任务目标与范围

让通过构建的内容只决定一次覆盖结果，每个游戏实例独享可变状态。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0535|审查 0535]]。

## 2. 当前实现

validatePackDatapacks、validatePackConfiguration、installPinnedPacks 与 GameInstance.init 均可参与装载，0550 只提前了位置检查。

- `src/arona-clicker/runtime/runtime.ts`，直接引用见 `src/app/runtime-bootstrap.ts`
- `src/arona-clicker/runtime/runtime-game-instance.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`
- `src/data-services/registry/registry.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`

## 3. 目标设计

只接收 0558 prepared 产物。按输入身份核对选包顺序和规则版本，借用只读定义，实例持有热改索引、进度、计算缓存与监听。若已有隔离候选可一次性交接所有权，禁止再按包回放 merge。

把安装拆成创建候选、准备新局或恢复检查点、激活、释放。准备阶段不得触发正式事件、计时器或保存。激活仅交换预备好的绑定，旧局退出由实际所有者执行。

## 4. 施工方案

将启动、测试直调和热替换收归同一安装器。测试原始包走显式构建夹具，删除直调绕过严格构建与重复 Registry.load 的路径。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0548-engine-area|0548]]、[[ai/plan/task-0550-engine-restore|0550]]、[[ai/plan/task-0551-engine-lifetime|0551]]、[[ai/plan/task-0558-engine-compile|0558]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0560-engine-adoption|0560]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0574-engine-incremental|0574]]。

## 6. 验收标准

同一内容启动甲乙两局，甲热改 Area 后乙不变。分别注入候选装载和重绑失败，旧局下一帧仍可执行、候选无监听。列每包解析、合并与实例绑定次数。

定向回归从 `npm test -- tests/engine/runtime-content/runtime-hot-content.test.ts tests/engine/core/game-instance.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 交付隔离候选及唯一安装入口。
- [ ] 双局测试证明定义复用与状态隔离。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
