# Task 0553 · 固定输入与统一包源

状态：已完成

## 1. 任务目标与范围

让目录、ZIP、内置包和工作稿提供同样的构建输入。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

PackSource.list 给出 PackEntry，readProject 检查 originalPath、大小写冲突和文件角色，parsePack 另行选择清单、图片与分片。实体模式要求路径匹配，Base 清单尚无 formatVersion。两处都能读文件，却不能由此证明在读同一版。

- `src/data-services/datapack/source.ts`，直接引用见 `src/data-services/datapack/project-source.ts` 第 10 行
- `src/data-services/datapack/zip-loader.ts`
- `src/data-services/datapack/project-source.ts`，直接引用见 `src/data-services/authoring/definition-catalog.ts` 第 2 行

## 3. 目标设计

SourceSnapshot 是一次请求拥有的路径表。每项含原路径、规范比较键、角色、可用的版本凭据和按需读取函数。先完成清单定位、越界与别名冲突检查，再读取正文。输入不完整要与合法空包分开。源适配器不解析游戏表，也不创建 Registry。

有修订的来源固定到指定修订。无修订的目录先固定本次所需正文并复核版本或摘要；无法获得一致视图就中止而不发布。ZIP 固定归档对象，工作稿固定接收时的内容，内置源来自受控生成物。索引请求可以只带资产元数据，发行取字节时仍须证明同版。

## 4. 施工方案

从 source.ts 收拢路径表和来源能力。确定一个现行清单格式与格式号，列出 Base、开发包、生成器和测试清单的转换清册。此步不提前切掉仍在用的正式读取器，0558 随调用端一起切换。单文件只作明确的编辑输入，不自动发现为完整包。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]。现状复演和对照样本可先行。0553 拥有读取一致性，0554 才解释 JSON。开发发现失败是否退登继续由 0547 负责；不要将读取异常变成空目录。

直接后续为 [[ai/plan/task-0554-engine-decode|0554]]。

## 6. 验收标准

目录与 ZIP 的同一输入以不同枚举顺序读取，规范路径和文件角色相同。路径越界、大小写冲突、清单缺失、读取中换版各有独立结果。索引不读图片正文，发行不能混入下一版资产。

定向回归从 `npm test -- tests/data/datapack/pack-source.test.ts tests/data/datapack/zip-loader.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 按来源证明一次请求固定了哪一版内容。
- [x] 交付清单切换清册及并发换版反例。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。snapshotSource 统一路径核对、角色、版本与发布前复核。修复 FolderPackSource 丢失 originalPath。固定修订与 Blob 免二读，无版本目录比较路径集合与所读字节，确认版本变化时丢弃整份项目。版本 2 清单方案及切换清册已登记，正式协议切换留在 0558。

见[[ai/initiatives/engine-pipeline/source-input|输入边界和复测记录]]。联合回归 23 个测试文件、175 项通过，含实际 Chromium IndexedDB 读写。未切换正式包格式。
