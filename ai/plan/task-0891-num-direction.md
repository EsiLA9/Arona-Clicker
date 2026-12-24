# Task 0891 · GameNum 构建、投影与失效解除值环

状态：待处理

## 1. 任务目标与范围

使增量挂接与初始构建不再互相导入，保证数值重算结果不变。

## 2. 当前实现

game-num-build.ts 调用 markDirty、syncAffectorProjection。game-num-tag.ts 反向取 attachAffectorFlow、exprResourceDepsOf。attachAffectorFlow 还会补建资源树。

主责索引 0891 共 5 条。基准路径样本 `src/engine/expression/game-num-build.ts`、`src/engine/expression/game-num-internal.ts`、`src/engine/expression/game-num-tag.ts`。关联验证样本 `tests/engineering-modularization/game-num-invalidation.test.ts`。

## 3. 目标设计

GameNumSystem 或明确的构建协调入口负责基础构图、投影、最终排序。节点失效和依赖收集放在构图与投影均可读取的低层，流挂接保留真实构图能力。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。先固定 buildAll 的有无 state 两条路径与动态资源插入顺序。迁出失效传播和依赖分析，改接初始化、增量重算及清理。不要把两个文件简单合并。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0890，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

值环消失。对照 game-num-invalidation，验证新资源、父节点失效、重复投影、移除效果和全量重建的值、依赖及顺序一致。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 先固定 buildAll 的有无 state 两条路径与动态资源插入顺序。
- [ ] 值环消失。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
