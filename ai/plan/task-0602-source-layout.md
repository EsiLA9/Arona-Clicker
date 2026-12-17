# Task 0602 · 按来源决定保留文件或生成类型分册

状态：待处理

## 1. 任务目标与范围

给只有解析内容的包一个稳定、可读的文件结构。

归属 [作者原文、无源分册与普通定义预设](../initiatives/author-output/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

PackageLibrary 优先用 pinned.files，缺失时 generateAuthorFiles 直接写 content.json。planProjectLayout 已具备显式布局规划。

- [src/data-services/datapack/pack-authoring-source.ts](../../src/data-services/datapack/pack-authoring-source.ts)
- [src/data-services/datapack/package-library.ts](../../src/data-services/datapack/package-library.ts)
- [src/data-services/datapack/project-layout.ts](../../src/data-services/datapack/project-layout.ts)

## 3. 目标设计

由数据服务区分真实文件、确实无源、应有源但读取失败。仅无源生成类型目录及同类文件，例如 items/items.json。按现行表注册枚举，保留元信息、显式顺序、依赖和合法扩展。未知无法表示时逐项报错，不能漏表。

分册输入以当前解析结果为界。资产按相对路径归还并保留引用，不能还原的注释或已丢失的原文件名不作虚假承诺。输出清单必须可以直接交给正式加载器。

## 4. 施工方案

先做纯规划，复用归档路径规范、declarationOrder 及布局工具。固定排序并检查大小写、保留名、控制文件、资产冲突，生成清单与文件同时验证。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可从当前基线独立启动。直接供 [[ai/plan/task-0603-source-export|0603 让转编辑、发行与归档共用分册结果]] 使用。

H、I。文件来源优先于文件数量。哪怕原作者真的只有一个 content.json，也属于有源。已经解析的记录若原源应在却暂时读不到，必须报错，禁止借无源回退掩盖读失败。分册只产生一层类型目录，单个类型先用一个普通定义文件。保留 Base 内部加载、作者主动合并和已有文件组织能力。

## 6. 验收标准

同一输入两次路径和正文稳定，空表不生成噪音，空包可编辑；同名资产冲突不覆盖。显式单体源、缺源错误、真正无源三条分支分别断言。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/current-project-layout.test.ts tests/engineering-modularization/current-base-export.test.ts
```

## 7. 工作项

- [ ] 实现来源判定及类型路径规划。
- [ ] 校验清单、顺序与冲突。
- [ ] 记录「按来源决定保留文件或生成类型分册」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
