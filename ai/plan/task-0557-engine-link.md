# Task 0557 · 跨包链接、覆盖与反向引用

状态：已完成

## 1. 任务目标与范围

解释当前配置下每个引用究竟指向谁，以及为什么另一个来源未生效。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

definition-catalog 按表和键对声明分组，reference-index 有 resolved、ambiguous、missing、unverified 四态。Registry 则按表合并定义。validateReleaseReferences 主要筛选全局、声明式、带目标类型的 missing 与 unverified，无法靠该筛选裁定所有重复及合法覆盖。

- `src/data-services/authoring/reference-index.ts`，直接引用见 `src/data-services/authoring/authoring-project-index.ts` 第 2 行
- `src/data-services/registry/runtime-content-reference-rules.ts`，直接引用见 `src/data-services/authoring/reference-index.ts` 第 2 行
- `src/data-services/registry/registry.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts` 第 64 行

## 3. 目标设计

先固定启用记录和依赖集合，拒绝缺少必需依赖、同一模组多版本冲突及不允许的包依赖环。遵守已声明依赖顺序，同层按明确配置确定次序。随后应用表策略，分别输出全部候选、有效定义、来源链与未入选原因。覆盖不能突破领域对所属世界或类型的约束。

先收齐符号，再解析引用，最后检查跨声明不变量。前向引用可解析，故事内容互引不能按包依赖环处理。合法覆盖下作者能看全部候选，运行只绑定胜者。真正歧义且必需的声明式引用必须阻断；完整上下文缺目标为 missing，不完整为 unverified；可能只是文本命中的弱引用不得自动改写或阻断发行。

## 4. 施工方案

将 createReferenceIndex 的关系抽取与目标选择分开。构建一次绑定关系，由同一记录派生入边和出边，运行浏览及作者查询不再各自找第一个匹配。用 Area 父索引、Story 与 Operation 作用域验证，发行使用本次选择，排除项只供错误说明。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0555-engine-collect|0555]]。现状复演和对照样本可先行。可以用明确的局部分析样本先做链接，0558 接真实 0556 结果。保留领域合法性检查，禁止对所有类型套用通用深合并或强制无环。

直接后续为 [[ai/plan/task-0558-engine-compile|0558]]、[[ai/plan/task-0571-engine-trace|0571]]。

## 6. 验收标准

两个合法覆盖包换序、撤掉顶层、同包重复分别验证来源链与父索引。只删目标文件时未修改的引用方也失效，缺包和缺键结果不同。逐个已解析出边反查到原声明和原字段，候选边不得混作有效引用。

定向回归从 `npm test -- tests/data/runtime-content/runtime-content-reference-rules.test.ts tests/engineering-modularization/authoring-project-index.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 收敛覆盖选择与跨声明检查。
- [x] 验证双向关系、前向引用、合法互引和依赖环。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。统一包管理与链接的依赖排序，保留已满足依赖的配置次序。作者检索与构建绑定共用目录，选定配置只给有效声明建立引用。配置单例和 extras 继续使用领域合并语义。同包冲突、覆盖换序、父索引、未修改引用方的目标移除、包循环和内容互引已由 content-link.test.ts 复演。

联合回归 39 个文件、288 项通过。完整入口去向、计数和未验范围见[[ai/initiatives/engine-pipeline/link-build-stage|链接和构建复测]]。
