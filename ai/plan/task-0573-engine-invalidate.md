# Task 0573 · 资源反向依赖与精确失效

状态：已完成

## 1. 任务目标与范围

资源写入只触达可能变化的计算节点。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

GameNumSystem.onResourceChanged 扫描收益、区域依赖，flowNodesByInput 已按输入反查。

- `src/engine/expression/game-num.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/expression/game-num-build.ts`，直接引用见 `src/engine/expression/game-num.ts`

## 3. 目标设计

复用已有依赖登记动作，建立资源到收益和区域的反向关系。普通与通配命中去重，多个来源持有同一依赖时最后一个撤销才删除。

写入先标脏，读取前保证所需值更新。只在中间无可观察读取时合并；热改换源必须先撤过期边。增量方案获选后，全扫只作为测试判据，生产不双跑。

## 4. 施工方案

先测低命中、高命中及频繁挂卸三组。若维护成本抵消收益则交付测量和稳定回归，删除无益的新索引。若成立，移除旧扫描。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0572-engine-measure|0572]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

每一步对照完整重算，覆盖随机写、通配重叠、写读写及来源移除。报告访问节点、时间、常驻内存和撤销后残余。

定向回归从 `npm test -- tests/engine/core/game-num-invalidation.test.ts tests/engine/core/game-num-hot-spot.test.ts` 开始。

## 7. 工作项

- [x] 完善依赖登记与注销。
- [x] 按正确性及净收益裁定唯一执行路径。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15。旧实现先复现最后一个来源移除后仍标脏。以 ResourceReaders 统一表达式、flow 和区域的直接与通配订阅，按贡献计数撤销。移除 gain 整树依赖收集与区域全扫。100 步写读对照完整重算，三轮千键挂卸无残余订阅。10 包千键稀疏路由从 7.827 降至 0.195 ms，集中组撤销略贵，保留反向索引。

详见[[ai/initiatives/engine-pipeline/engine-profile|装载基线与成本对照]]。npm test -- tests/engine/core 通过 34 文件 400 项，TypeScript 无错误。未测浏览器、物理文件 I/O 或全游戏帧率。
