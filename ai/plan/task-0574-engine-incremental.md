# Task 0574 · 增量构建与删除传播

状态：进行中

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

定向回归从 `npm test -- tests/engineering-modularization/content-incremental.test.ts tests/engineering-modularization/authoring-project-index.test.ts` 开始。

## 7. 工作项

- [ ] 实现正向变更和删除失效闭包。
- [ ] 提供逐步差分及内存释放证据。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15，先完成可独立验证的解码、局部分析和发布边界。相对声明模板只记表、键、相对指针和局部问题，重新绑定本代来源；连用同一正文不会沿用旧路径。验证固定来源与完整文件向量后，`content-build-lane.ts` 缓存当前发布所需的 JSON 文档。证明键由记录、不可复用记录代次、规范路径和文件版本组成。缺版本、清单不全、重复来源或可变目录退回现有读法。任何时候至多一个构建在处理、一个最新请求待处理；中间请求不再消费正文，关闭后也不发布。发行和工作视角分别持有各自的槽。

用 1000 份含可见对白的合法 Story 证明：冷读/解码 1001 份含清单；重建所有文件对象、只改一句且文件版本前提成立时，实读及解码都只有 1，结果与完整构建逐项一致，另从真实 Base 加载严格验证。当前链接阶段仍以同一函数重算完整选择与绑定；已测上层撤回、未命中补回、坏文件恢复、改变启用顺序和相关位置。未用旧图补边。七个新增测试覆盖迟到、发布检查重入、无证据、I/O 恢复、关闭和租约，不把上下文不明的链接失效假报成局部重算。

这不是整个 0574 的交付。下一步由工作会话提供有证明的文件向量与规范字节入口，再接到 0561 的当前报告；正式候选与发行路径待 0559/0560 装配和保存凭据稳定后验证。真实存储是否仍需枚举或取回所有 Blob 句柄与本地只解码一份正文分开统计。
