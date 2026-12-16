# 0557–0558 · 选包、链接和构建交付

2026-12-15，main c604da71 上的增量。前置证据见[[ai/initiatives/engine-pipeline/declaration-stage|单包声明与局部检查]]。正式导入只接受 formatVersion 2。编辑归档的外层描述符有独立版本，不参与内容协议判断。

## 从来源到实例的实际交接

| 阶段 | 执行者 | 输入、结果及边界 |
| --- | --- | --- |
| 固定输入 | pinAuthorFiles、workingViewFromAuthor、snapshotSource | 选定记录及其修订，按文件捕获字节或已固定对象。后来的同名记录不能替换本次输入 |
| 解码与收集 | readDeclaredProject | 清单选取定义文件。原文、JSON Pointer 与业务顺序分别保留。检查保留可读兄弟文件，严格读入失败不会产生 StoredPack |
| 依赖 | dependencyOrder | 按实际配置访问依赖，已合法顺序保持不变。同模组多记录、缺依赖、包循环分别报告。内容间互引不形成包依赖 |
| 选择 | selectDefinitions | 逐表逐键保留来源链。普通列表取最后有效层，同包重复整组冲突，不回落。Tag 按限定名判重。三个单例配置与 extras 保留贡献者，字段和叶子由对应领域规则合并 |
| 绑定 | createReferenceIndex | 搜索模式保留所有候选。已选模式先收集有效声明，再分别解析全局和带上下文的位置。只有已解析出边进入反向索引。工作台能取得实际运行顺序时使用已选模式 |
| 严格构建 | buildContent | inspect 保留问题且不装载。check、prepare、release 共用来源和资产检查、Story 投影与候选 Registry 校验。只有 prepare 交出候选，release 交出选定文件。外层 Runtime 持有实际写入与安装权 |
| 实例边界 | 0559 | 本阶段返回隔离候选和有序包。Registry 仍按包执行领域装载、索引维护和配置合并。运行实例接管、重载以及回滚的生命周期归下一阶段 |

选包只是构建输入的一部分。引用方不变时，移除一个声明、撤回一个依赖包和排除一个文件会产生不同结果。前者在完整范围内为 missing，缺包时为 unverified 并附带 dependency.missing。排除文件只提供未入选原因，不补入有效目录。无法确认的文本候选不阻断构建。

## 消费者与退出路径

| 入口 | 当前职责 |
| --- | --- |
| readProject | 作者查看、坏稿定位和离线整理。无版本的独立分片与旧布局只用于编辑工具观察。严格安装不调用旧布局解析 |
| parsePack、parsePackWithProject | 前者提供包 API，后者保留同次收集结果给工作副本与发行。删除按目录扫描全部 JSON、按路径猜实体、合成旧发行包重读等严格解析分支 |
| buildStoredPackFromSource | 已删除。buildWorkingInput 保留项目及版本，storedPackFromParsed 校对包身份和依赖。试播复用同一次结果 |
| createAuthoringProjectIndex | 搜索与链接共用地址、目录和引用规则。已编译包通过 compiledProject 逐表读取，来源明确标记为编译记录，不伪造原始路径 |
| validateReleaseReferences | 已删除。buildReleaseContent 复用严格构建报告，仅在失败时补充排除位置。选择阶段仅扫描被清单列入且排除的 JSON 一次，原始图像使用实际字节 |
| validatePackDatapacks | 保留给读档、恢复、局部预览等已取得 Datapack 的调用方，委托 validateDatapacks。配置检查、工作区候选、发行进入 buildContent |

## 版本 2 写回及样本迁移

新建作者工程从空 definitions 和 order 开始。普通编辑不能借清单提交改写包身份。新增、移除、跨文件转移声明与激活分类切换同时更新清单，IndexedDB 以当前 head、辅助修订与各文件版本执行原子提交。已有清单外的草稿不会因普通编辑而激活。一次事务中的键搬移保留原序，暂时无法解析的 JSON 也保留已有顺序。作者合并、拆分或整理目录后重新发出文件清单。重新导出时使用真实声明和资源。

内置 Base、目录版 base@1.0.3、Gameplay B、两个开发目录、三个 ZIP、Area Map 样本、Runtime Editor 和独立编辑工具的包输出均已切换。迁移时先在 .test-artifacts 中生成目录候选。比较发现旧目录版相对当前 TypeScript 源有 1 条主动 Entry、5 条被动 Entry 和 46 条 Story 内容差异。按键核对后确认新结果与既有内置 Base 一致，目录版同步当前源。按键表重新排序造成较大 JSON 差异。三个 ZIP 各自保留原有非清单条目的字节。没有清理本机包库，也没有提供启动时自动转换。

## 联合验证

| 场景 | 实测 |
| --- | --- |
| A 布局 | 三条等权 Entry 经目录、逆序 ZIP 与合并，固定随机输入命中同一个 ID。真实 addition-test 依次拆表、拆实体、分组和合并，清单随路径更新 |
| B 覆盖 | 左右两个包交换顺序与撤回上层，胜者和唯一父索引一致。冲突链不选择下层。被覆盖声明没有有效入边、出边 |
| C 依赖 | 同一引用方依次遇到正常目标、缺键、缺包、循环和重复版本。内容双向互引正常，原始字段与反查位置一致 |
| D 坏稿 | JSON 损坏、局部规则、Click 空文案与待修正输入阻断严格结果。真实浏览器保存坏稿再修回，撤销及恢复维持事务边界 |
| E 发行 | 排除目标物品、图片和图标会阻断。恢复后 ZIP 可重新读取。未列入的草稿不出包，发行与候选不使用空 Blob 代替图像 |
| F 版本 | 固定后发生同记录并发提交，运行版本与最新磁盘版本分别可查。失败恢复、重启、跨标签冲突与工作副本修订通过回归 |

计数口径为每个 SourceSnapshot 的枚举、实际字节读取、JSON 解码和对象读取。固定清单加一个保留分片的测试为 1、2、2、0。被排除文件的解释性扫描与输出重导属于快照外操作。构建报告另列声明、链接、候选与写入数。缺依赖时零候选，准备成功一次链接、一个候选，构建层零写入。该计数不覆盖 Runtime 后续安装与持久化。

定向回归 39 个文件、288 项全部通过。使用本机 Edge 执行 Chromium IndexedDB 测试。未运行全仓套件、手动 UI 走查或生产构建。以下是当时的命令；R1 在现行检出已分组，重新取样时按 [[ai/initiatives/engine-pipeline/regression-assets|R1 分组运行]] 使用文件前缀。

```powershell
$env:ARONA_TEST_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe';npm.cmd test -- tests/engineering-modularization/content-link.test.ts tests/engineering-modularization/declared-project.test.ts tests/engineering-modularization/authoring-project-index.test.ts tests/tooling/engine-repairs.test.ts tests/tooling/startup-assets.test.ts tests/engineering-modularization/entity-files.test.ts tests/engineering-modularization/entity-panel.test.ts tests/engineering-modularization/r1-regressions.test.ts tests/engineering-modularization/entity-document.test.ts tests/ui/runtime-editor/runtime-editor-definition-diagnostics.test.ts tools/datapack-editor/ui/project-layout.test.ts tests/ui/startup/development-datapack-loader.test.ts tools/datapack-editor/ui/io.test.ts tests/data/area-map tests/ui/runtime-editor/runtime-editor-pack-export.test.ts tests/engine/gameplay-b/gameplay-b-editor-authoring-workflow.test.ts tests/data/datapack tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/content-source.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/data/runtime-content/runtime-content-reference-rules.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/sync-base-datapack-bundle.mjs --check
npm.cmd run check:architecture
npm.cmd run task -- check
npm.cmd run check:docs
```
