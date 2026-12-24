# Task 0891 · GameNum 构建、投影与失效解除值环

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 先固定 buildAll 的有无 state 两条路径与动态资源插入顺序。
- [x] 值环消失。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- GameNumSystem 仍独占图、投影、反索引和缓存，写资源的正式 mutation 仍经 onResourceChanged 转定向失效。没有新增状态写入端口或订阅。改前初始化由 build 模块清图、构图、投影、排序；改后由宿主私有 rebuildGraph 严格协调 buildBaseGraph → 有 state 才 syncAffectorProjection → updateResourceOrder。整图构造、动态插树的顺序、资源排序快照、原位父链标脏均保留。Spot 定义发生结构变化时直接进入私有协调入口，不经过公开 buildAll，以保持原 profile 的调用边界；增量 Affector sink 仍只同步传入 id。
- `game-num-build.ts` 负责构图及挂接，不再导入 `game-num-tag.ts`；后者保留真实挂接、贡献排序及删除反索引。新增 `game-num-invalidation.ts` 接受仅含 parents/allNodes/zoneIndex 的图索引协议，移动三个缓存失效函数；新增 `expression-resource-deps.ts` 仅依赖表达式、资源输入契约，并保留 funclet 通配、clamp/单目及二目遍历。原取值和缓存算法未替换。内部类型 `game-num-internal.ts` 保留 zoneReaderKey，GameNum/ZoneNode 改为直连 0893 的节点契约；不从求值实现反向读类型。
- 改前新增独立的通用 Engine（不启用产品私有资源目标校验）真实 AffectorEngine 与 GameNumSystem 特征测试，覆盖新资源动态插树、暖缓存父链、重复 id 投影、失效后重算、有无 state 两种重建、移除后的读者清理与冻结资源快照顺序。最初使用产品 Fixture 加未声明资源正确触发 UnknownAffectorResource，改用通用引擎而没有放宽产品校验。调整后在迁移源码之前通过 game-num-invalidation 10 项。
- 改后首次 `npm test -- tests/engineering-modularization/game-num-invalidation.test.ts tests/ui/workspace/game-page-renderers.test.ts tests/ui/workspace/next-game-page-handoff.test.ts tests/ui/workspace/next-area-page-integration.test.ts --maxWorkers=1` 共 4 文件 30 项通过。整组联调中 profile 捕获公开 buildAll 调用次数的变化，随后改私有协调入口而非放宽测试；以 `node node_modules/vitest/vitest.mjs run tests/engineering-modularization/game-num-invalidation.test.ts tests/engineering-modularization/engine-profile.test.ts tests/ui/workspace/game-page-renderers.test.ts tests/ui/workspace/next-game-page-handoff.test.ts --maxWorkers=1 --silent` 隔离共享日志最终复跑，4 文件 31 项全通过（含 engine-profile 11 项）。TypeScript `npx --no-install tsc --noEmit` 通过。
- 0889 atlas 在同时施工的工作树实测 product 935 文件、静态值 SCC 0；原 build/tag 值环消失，无忽略或转导。剩余混合类型环和全量回归由当组后续任务处理，未声称已通过负责人验收。
