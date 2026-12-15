# Task 0558 · 统一构建入口、发行闭环与旧路径退役

状态：已完成

## 1. 任务目标与范围

让作者检查、预览、发行、运行候选共用一条真实处理链，并完成开发期格式切换。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0533|审查 0533]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

buildReleasePack 对无 selection 的记录构造 content.json 和空资产占位，对有选择的记录经 buildStoredPackFromSource，再次 readProject，某些输出还会再 parsePack。validateReleaseReferences 又从结果创建作者索引。Runtime 的 validatePackDatapacks 另有领域检查。这里既有重复处理，也有真正需要独立执行的输出验证。

- `src/data-services/datapack/pack-release.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 18 行
- `src/data-services/authoring/authoring-project-index.ts`，直接引用见 `src/data-services/datapack/pack-release.ts` 第 2 行
- `src/data-services/datapack/pack-authoring-source.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 14 行

## 3. 目标设计

构建请求固定来源快照、启用顺序、用途、规则版本和发行选择。按共同规格返回 blocked、inspected、released 或 prepared。作者检查保留部分结果，无错误也不得冒充已采用版本。发行先确定参与集合再做严格链接；prepare 才交付不可由坏稿取得的有效内容。业务入口负责保存、采用与安装，构建本身不得修改工作副本、包库或游戏。

让真实输入沿 0553–0557 各走一次。构建报告提供来源、诊断、完整性及阶段计数。校验图片和图标时核对最终资产集合，不能拿占位 Blob 证明资产已发行。对内置依赖使用同版可验证的声明与资产清单。实际产物重新打开另算一次请求，比对规范值、顺序、引用和资产，允许物理路径按发行策略变化。

## 4. 施工方案

先用 Base、开发 ZIP、编辑工作稿接通同一入口，再切换 Runtime 的检查、候选准备与发行操作。一次性转换受控样本、生成产物、工具与回归，删除旧格式自动探测、旧清单降级、重复读取、临时双跑及虚构项目。给出旧入口消费者清零或保留独立职责的证据。最后让 0559 直接消费有效内容。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0556-engine-analysis|0556]]、[[ai/plan/task-0557-engine-link|0557]]。现状复演和对照样本可先行。0556 与 0557 都是硬前置。0559 负责实例级可变索引与生命周期，0560 负责采用快照，0574 负责跨次复用。不能借后续任务保留两条生产构建链。禁止自动转换个人数据或为测试清库。

直接后续为 [[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0575-engine-schema|0575]]。

## 6. 验收标准

共同样本 A–F 均经过真实入口。排除被引用声明或图片必须失败且说明原因；恢复后发行重读等价。相同输入多次构建诊断顺序一致，坏稿与换版请求不能写入当前局。默认 Base 能直接启动，仓库开发样本能够由现行协议重读或作为明确负例。

定向回归从 `npm test -- tests/engineering-modularization/author-roundtrip.test.ts tests/data/datapack/pack-parser.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 切换现有消费者、Base 产物与受控样本，退出历史协议。
- [x] 交付端到端对照、阶段计数和旧入口去向表。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。正式包导入只接受版本 2。迁移内置、目录与 ZIP 样本、作者文件事务和编辑器输出。工作台候选、配置检查和发行使用 buildContent，原始定义与位置保留在报告中。真实 Edge 验证增删、重开、撤销、并发冲突、坏稿恢复及发行排除。旧布局观察限于离线整理，运行端未增加兼容重试。

联合回归 39 个文件、288 项通过。完整入口去向、计数和未验范围见[[ai/initiatives/engine-pipeline/link-build-stage|链接和构建复测]]。
