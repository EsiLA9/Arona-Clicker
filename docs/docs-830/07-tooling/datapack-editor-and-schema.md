# docs-830/07-tooling/datapack-editor-and-schema — 独立 Datapack Editor 与 Schema

独立 `/editor` 已弃用。现行包管理与内容编辑入口见 [[runtime-editor-and-project-checks]]。本文保留旧入口的表单、校验、文件组织和导入／导出实现供追溯。Schema 生成与同步仍按 [[ai/guide/conventions/schema-sync]] 列出的现行流程维护。

## 编辑器组成

`tools/datapack-editor/ui/main.ts` 是独立浏览器应用，使用三栏布局呈现表类型、记录列表和记录详情。`EditorModel` 在内存中持有多张表与包元数据，统一处理增删改、撤销/重做和变更通知；字段表单依据最终 `TABLES` 描述生成，保存/导出前可运行本地 Datapack 校验。

```text
Engine / Datapack TypeScript 契约
  → gen-engine-schema.mjs 生成 engine-defs.gen.json
  → editor-extras 提供编辑语义并与生成定义合并
  → TABLES / EditorModel 驱动表单、校验与导出
```

生成 Schema 负责一般字段结构、类型、枚举和引用；`editor-extras.ts` 补充复杂 tagged 字段、选项来源、字段分组、虚拟表和自定义编辑器。合并优先级为手写 override、生成定义、通用 JSON 控件。递归或复杂联合字段无法安全展开时保留 JSON 编辑能力，避免编辑器静默丢字段。

## 导入与导出

`io.ts` 支持加载默认分片、导入 JSON / ZIP / 目录、复制 JSON、下载 JSON / ZIP。文件和目录复用 Data Services 的项目读取，只有完整的结果进入独立 `EditorModel`。表单 ZIP 导出写出 `datapack.json` manifest 和内容 fragment。编辑器不会直接修改已运行游戏的 Registry 或玩家状态。

「文件组织」是独立编辑器侧栏入口。左侧查看按文件定位的声明，右侧预览拆合或分组后的目标树。可以打开目录、ZIP 或 JSON，按表／实体拆分，选合或全合，按类型、Init、角色、Story 系列或自定义规则分组。路径调整按文件或声明指定。确认导出新 ZIP，可再次打开继续转换。源数据是本次导入的文件内容，表单内改动另行保留。坏文件可定位，完整转换需要成功读入。

打开项目后点「定义与引用」，或直接点文件树里的声明。右侧可按表、名称或 ID 查询，查看原始声明与入向、出向引用，沿关系定位声明或原始字段。重复键分别显示文件位置，候选和未核实的边有独立状态。左侧会展开当前声明的文件。查询和布局预览可以切换，表单修改与布局配置各自保留。项目读入不完整时，仍可查看已读声明和诊断。

`npm run datapack:layout -- --help` 提供同源终端入口。省略 `--out` 只出预览。写入时给出不存在的目标文件夹或 ZIP，目标父目录需已存在。例如 `npm run datapack:layout -- split datapack-dev/addition_test --by entity --out .test-artifacts/addition-split.zip`。作者布局可用 `merge --compatible` 生成旧版发行结构，需已有有效包清单。

```shell
npm run --silent datapack:layout -- find datapack-dev/addition_test --table spots --query scanner --dependency src/arona-clicker/content/base-pack
npm run --silent datapack:layout -- refs datapack-dev/addition_test --table stories --id addition-test:story:welcome --direction in --dependency src/arona-clicker/content/base-pack
```

`--dependency` 可重复，查询覆盖明确给出的项目。输出按文件和 JSON Pointer 定位，`refs` 可用 `--package` 和 `--occurrence` 细查某处声明，对应输出的 `packageRef` 和 `occurrenceId`。这些标识用于同一输入范围。有效查询输出 JSON。退出码 0 表示输入范围已读全，2 表示输出包含未提供依赖或不完整项目，1 表示命令或打开输入失败。单条关系的解析状态以输出字段为准。

CLI 和界面共用 `src/data-services/authoring/definition-catalog.ts:createDefinitionCatalog` 与 `reference-index.ts:createReferenceIndex`。目录保留 `ProjectRead` 的原始声明。引用按单条 Entry 兼容转换后分析，能够证实字段映射时返回原始 Pointer，其他情况使用声明位置和分析路径。跨包同键全部保留，已提供的依赖也不参与有效值覆盖。当前界面查询本次导入的项目，CLI 可显式加入多份依赖。超级图鉴按既有 Runtime 组合继续运行，作者查询从项目输入独立构建。

源码入口：`tools/datapack-editor/ui/main.ts`、`model/editor-model.ts`、`ui/io.ts`、`schema/merge.ts`、`schema/editor-extras.ts`、`validate/index.ts`、`scripts/gen-engine-schema.mjs`。

旧入口相关测试见 `tools/datapack-editor/model/editor-model.test.ts`、`schema/datapack.schema.test.ts`、`schema/engine-schema.sync.test.ts`、`ui/io.test.ts`。

## 字段变更应该看哪里

当作者新增一个定义字段时，先修改权威 TypeScript 契约，再生成 Schema；独立编辑器按生成字段及手写元数据拼合最终表单。某些复杂联合字段由 JSON 控件承载，表单显示与运行时校验是两个不同问题。字段从契约进入表单的过程和同步测试边界见 [[editor-schema-to-form]]。
