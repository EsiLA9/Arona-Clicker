# Task 0555 · 声明收集、表策略与稳定顺序

状态：已完成

## 1. 任务目标与范围

让拆文件、合文件和重排物理目录不改变实际玩法。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

readProject 在解析分片前按数组或单例生成 DefinitionRecord，project-layout 另用路径、下标和 fingerprint 校验顺序。mergeFragments 拼接列表、覆盖单例并浅合并 extras。definition-catalog 又区分 resourceId 和 id。若提前合并就无法解释重复项来自哪里。

- `src/data-services/datapack/project-source.ts`，直接引用见 `src/data-services/authoring/definition-catalog.ts` 第 2 行
- `src/data-services/authoring/definition-catalog.ts`，直接引用见 `src/data-services/authoring/authoring-project-index.ts` 第 1 行
- `src/data-services/datapack/entity-file-layout.ts`，直接引用见 `src/data-services/datapack/project-source.ts` 第 6 行

## 3. 目标设计

以现有字段清单和 content policies 为起点，每表明确声明形状、键提取、是否有序、允许的合并方式。收集结果保留所有出现位置和原值，不在这里决定跨包胜者。列表、配置单例、extras 的逐键来源和 resourceDisplays 必须各有代表样本。一个实体文件与含多项的同表文件走同一收集器。

同包同键默认报冲突；确需允许的合并按表明确声明。跨包同键交 0557。按实际读取者判定语义顺序，以固定随机数从三条 Entry 选择第二条为首个例子。有序表使用现行清单里的完整键序，缺项、多项或重复键要定位。无序表稳定输出，不把路径当优先级。

## 4. 施工方案

先把键、单例和顺序策略从散落分支移到现有规则归属处，再让目录与构建消费同一批声明。原 .datapack-layout 只允许在转换仓库样本时读取，现行运行不读取它。迁移前先恢复旧顺序再生成新清单。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0554-engine-decode|0554]]。现状复演和对照样本可先行。只收集事实和表内约束。0556 与 0557 共用本项的有效、重复、缺键和跨包样本，禁止任一方重新扫描目录。

直接后续为 [[ai/plan/task-0556-engine-analysis|0556]]、[[ai/plan/task-0557-engine-link|0557]]。

## 6. 验收标准

同表三项先拆成两文件再合回，逆序完成读取仍选中同一 Entry。重复和无键声明全部可定位；单例冲突不能由最后文件悄悄覆盖。检查 extras 每个键的来源及未知字段原文。

定向回归从 `npm test -- tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/entity-files.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 交付表策略与带来源的有序声明集合。
- [x] 证明改变文件组织后数值、引用及有序行为保持一致。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。按显式版本 2 接通目录、ZIP、工作副本、严格导入和发行。表策略由 declarations.ts 对 DatapackListField 穷举，收集器保存逐项原值、位置、键及恢复后的 ordinal。发行直接沿用解析所得 ProjectRead。真实 Registry 和 PassivePoolSystem 验证两文件、三文件 ZIP、单文件三种布局命中同一项。

见[[ai/initiatives/engine-pipeline/declaration-stage|联合复测与未切换范围]]。跨包选择归 0557，默认格式及写入者整体切换归 0558。
