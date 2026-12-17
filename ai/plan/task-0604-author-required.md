# Task 0604 · 创建时拦截缺失的定义必填字段

状态：待验收

## 1. 任务目标与范围

作者在新建窗口就能修正 Init 等结构缺项。

归属 [作者原文、无源分册与普通定义预设](../initiatives/author-output/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

Init 与实体创建都进入 createWorkingDefinitionFile。原调查只填 id、name、defaultAreas 后到发行才暴露 description 缺失。

- [src/ui/workspace/pack-working-files.ts](../../src/ui/workspace/pack-working-files.ts)
- [src/ui/workspace/entity-workbench.ts](../../src/ui/workspace/entity-workbench.ts)
- [src/data-services/datapack/working-definitions.ts](../../src/data-services/datapack/working-definitions.ts)

## 3. 目标设计

共用当前定义约束，区分结构必填和允许稍后补的引用。为必须由人给出的字段显示输入与就地原因。合法默认值可预填，不能伪造 Area、依赖或占位 ID。

不要把全工程尚未创建的互相引用误判为输入框缺项。允许保留未解析依赖的地方要列出后续修复位置，创建成功不能冒充已经可发行。

## 4. 施工方案

对比实际 Schema 与创建表单；先覆盖 Init、Item、Spot，表单与命令均校验，失败保留输入和焦点，不产生空文件。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0603-source-export|0603 让转编辑、发行与归档共用分册结果]]。直接供 [[ai/plan/task-0605-author-preset|0605 用有限预设一次生成普通声明]] 使用。

H、I。文件来源优先于文件数量。哪怕原作者真的只有一个 content.json，也属于有源。已经解析的记录若原源应在却暂时读不到，必须报错，禁止借无源回退掩盖读失败。分册只产生一层类型目录，单个类型先用一个普通定义文件。保留 Base 内部加载、作者主动合并和已有文件组织能力。

## 6. 验收标准

复演南站缺说明，修正后创建、编辑、发行和重开。重复 ID、非法路径、缺少依赖分开报告，失败修订不变。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/entity-files.test.ts tests/engineering-modularization/r1-regressions-world-forms.test.ts
```

## 7. 工作项

- [x] 统一字段约束和默认值。
- [x] 接通就地诊断与重试。
- [x] 记录「创建时拦截缺失的定义必填字段」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

工作文件 Init、数据页 Item、World 的 Init/Area/Spot 新建在写文件之前共用当前生成 Schema 的字段检验与包 ID 核对。说明需明填，普通档默认集合和 Item 类型、稀有度、堆叠数用合法值，不伪造 Area。重复定义 ID 和已有目标文件是不同错误；UI 保留文本、聚焦第一处需修正的输入。World 的所属引用用真实候选提示，也接受格式正确、尚未建立的 ID；就地说明需要在哪个字段修复，后续仍由正式依赖链接决定能否发行。既有文件的手动修复和临时编辑不受创建规则限制。

基线红：缺 description 的南站在指令层直接创建。绿：定向命令→保存→冷开→真实 ZIP，缺说明及 Spot 必填项拒绝，修正后提交；Spot 关联未创建的 Area 时可存但不能发行，补 Area 后发行。同轮 World 测试实点提交、保持现值/焦点与工作修订、补说明后创建，随后继续支付和升级编辑；53 个定向断言通过（另运行 Chromium 测试）。未人工体验验收。
