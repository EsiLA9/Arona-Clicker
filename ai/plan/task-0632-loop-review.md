# Task 0632 · 汇总玩法、恢复与作者效率证据

状态：待处理

## 1. 任务目标与范围

给出这套预设能否供作者独立制作游戏的可复核结论。

归属 [玩家刷新、异构样包与玩法验收](../initiatives/gameplay-proof/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

0600 负责旧链路的同工程联合验收，0598 保留性能例外。此前纸上账单没有覆盖当前改造后的真实游玩。

- [src/arona-clicker/runtime/runtime.ts](../../src/arona-clicker/runtime/runtime.ts)
- [src/arona-clicker/runtime/runtime-checkpoint-state.ts](../../src/arona-clicker/runtime/runtime-checkpoint-state.ts)
- [src/ui/workspace/datapack-actions.ts](../../src/ui/workspace/datapack-actions.ts)
- [src/ui/controller/controller-save.ts](../../src/ui/controller/controller-save.ts)

## 3. 目标设计

按档案、世界、轮次、作者修订、发行内容、采用版本、存档和回执串起证据。明确阻断、人工待验和可接受差异，保留实际失败。

用原始路径和来源标记区分引擎错误、作者缺字段、界面未刷新与样包错误。每个未解决问题给最短重演步骤及首个修复点。

## 4. 施工方案

复演断写、切换中断、迟到报告和冷启动。统计手写字段、跨页次数、必须改 TS 的步骤及失败复原成本。索引已有证据，避免平行验收平台。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0629-player-wave|0629 按实际玩家变化刷新界面]]、[[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]]、[[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]]。交付时将独立证据链接回本组验收。

沿用 0598 的测量方法和 0600 的正式采用边界。新验收负责玩法与范围语义，旧任务的性能和平台缺口独立跟踪。原探针、纸上数值或自动化截图不能代替玩家行为证据。

## 6. 验收标准

每个样本可从空档独立复演；未覆盖性能、Windows junction、视觉与历史用例单列。不得代签 0598、0600 或将旧测试数算作本轮通过。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/adoption-atomicity.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/engineering-modularization/engine-0567-product-checkpoint.test.ts
```

## 7. 工作项

- [ ] 串起真实产物与版本时间线。
- [ ] 提交结果与未决项。
- [ ] 记录「汇总玩法、恢复与作者效率证据」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
