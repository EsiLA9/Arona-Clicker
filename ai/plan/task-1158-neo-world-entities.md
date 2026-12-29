# Task 1158 · 核实四类实体的字段、页面与引用来源

状态：待验收

## 1. 任务目标与范围

给施工者一张可复核的现状表，查明哪些数据能直接改、哪些只能跳转、哪些要等待别的专题。

## 2. 当前实现

src/data-services/contracts/world.ts、enhancement.ts 定义四类声明。src/ui/workspace/entity-workbench.ts 的 supportsNeo 已包含 enhancements，未包含 inits、areas、spots。entity-document.ts 的简表不能证明字段已有写入能力。

## 3. 目标设计

逐字段列出声明类型、可缺省性、实际作者文件、编辑入口、校验、引用路径、消费方和首期处理方式。将编辑、只读摘要、关系跳转、沿用现有入口四种结论落实到字段。记录未识别扩展数据的保留方式。

## 4. 施工方案

从四个真实 Base 记录各走一次左树→实例→中右栏→保存→重开，记录已有页面与缺口。沿 entity-sources.ts、entity-routes.ts、author-file-versions.ts、author-view-save.ts 追踪草稿及版本。对照 registry/runtime-content-reference-rules.ts、author-semantic-reference.ts 与 tests/engineering-modularization/authoring-project-index.test.ts 查正反查覆盖。核实功能、揭示专题实际落地版本。

## 5. 依赖与施工边界

无前置。只调查并回填本专题 README，禁止先写页面。 遵循 [[ai/initiatives/neo-world-entities/README|专题设计]] 的版本、复用与数据保留约定。

## 6. 验收标准

列出四个可复现的包、文件和 ID，至少一条默认与归属不同的反例及一个无目标强化。缺样本用临时副本构造。每个缺口有接手任务，明确哪些行为仅由运行态决定。

## 7. 工作项

- [x] 补齐字段与入口表
- [x] 记录真实关系样本及缺口

## 8. 施工记录

见 Initiative 回填区及两份真实字段表。正式 Edge 在独立 Base 副本通过既有 world / entity-document 作者入口分别修改四个实体名称，R1–R4 保存在各自物理声明，切走再打开仍在，游戏注册表未变化。没有先行增加业务页面，默认名单、直接归属及临时功能来源各自分开。
