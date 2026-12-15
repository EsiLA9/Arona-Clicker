# Task 0574 · 增量构建与删除传播

状态：待处理

## 1. 任务目标与范围

编辑一句对白无需重新解析全包，结果始终与完整构建等价。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

## 2. 当前实现

Story 与 Spot 已有局部热改，直接修改 Registry 不能证明作者引用、覆盖链和诊断同步。

- `src/data-services/authoring/authoring-project-index.ts`，直接引用见 `src/data-services/datapack/pack-release.ts`
- `src/data-services/registry/registry-story-mutation.ts`，直接引用见 `src/data-services/registry/registry.ts`
- `src/data-services/registry/registry-spot-mutation.ts`

## 3. 目标设计

按阶段区分缓存输入。解码看文档内容，局部分析还看规则版本，链接还看依赖集合与顺序。删除必须沿旧边传播，新增定义要唤醒以前未解析的引用。

编辑、移动、删除和覆盖反转生成受影响集合。先在隔离结果中计算，再按请求身份一次发布。无法界定影响时走唯一完整入口，禁止另写一套简化校验。

## 4. 施工方案

以 0558 同一处理函数替换平行热改解释。测试环境逐次对照全量，生产只提交一份结果。缓存按工程和修订释放，禁止旧结果迟到覆盖。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0572-engine-measure|0572]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

千文件改一句只重解必要正文；补回缺目标、移除顶层、改变顺序和改坏再修复后，对照定义、顺序、来源、边和诊断。给出冷热成本及峰值。

定向回归从 `npm test -- tests/engine/runtime-content/runtime-hot-content.test.ts tests/engineering-modularization/authoring-project-index.test.ts` 开始。

## 7. 工作项

- [ ] 实现正向变更和删除失效闭包。
- [ ] 提供逐步差分及内存释放证据。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
