# Task 0572 · 可重放的冷启动与稳定帧基线

状态：已完成

## 1. 任务目标与范围

在新架构施工前留下能重复比较的旧实现成本。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

单次生产事件可包含十条贡献，零增量也可能完成多次求值，单看事件条数不能定位开销。

- `src/arona-clicker/runtime/runtime-game-instance.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`
- `src/engine/system/tick-system.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/expression/game-num.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

先固定受控包、生成种子、命令与结果摘要。输入覆盖 1 包与 10 包、100 条与 1000 条声明、同资源与稀疏跨资源写入，拆开首次加载、热改、稳定帧和卸载。

每份请求分别统计读取、解码、链接、装载、标脏、求值和派发的真实次数，重复执行必须累计。按调用身份去重采样，耗时分别记录含子调用的总时间和自身独占时间。记录环境、预热、样本量、中位和高分位；样本不足只报工作量。

## 4. 施工方案

在旧入口退出前采基线，保存可版本化夹具与摘要。新接口复用同一输入，临时日志归测试产物。关闭测量时不保留钩子。

## 5. 依赖与施工边界

可独立启动。先于生产路径替换留样。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0573-engine-invalidate|0573]]、[[ai/plan/task-0574-engine-incremental|0574]]。

## 6. 验收标准

相同种子多次输出相同状态摘要；改变包数或命中率能解释计数变化。报告失败和异常值，禁止只选最快一次或放宽语义换速度。

定向回归从 `npm test -- tests/engine/core/tick-system.test.ts tests/engine/core/game-num-invalidation.test.ts` 开始。

## 7. 工作项

- [x] 固定基线输入、运行命令及状态摘要。
- [x] 验证计数口径与测量退出。
- [x] 记录测量环境、分布与复测命令。

## 8. 施工记录

2026-12-15。新增 tests/engine/core/engine-profile.test.ts，固定 Base、物品声明、热增 Spot、10 帧推进和两种资源分布。前后各 8 组 × 20 次，状态摘要一致。区分入口计数与内部调用，确认测试退出还原原型。

详见[[ai/initiatives/engine-pipeline/engine-profile|装载基线与成本对照]]。npm test -- tests/engine/core 通过 34 文件 400 项，TypeScript 无错误。未测浏览器、物理文件 I/O 或全游戏帧率。
