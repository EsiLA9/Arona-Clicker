# Datapack 作者结构、布局和查询

现行包管理和内容编辑从游戏内高级编辑器打开。独立编辑器及它的单体模型、表单 Schema 和页面入口已经退出。游戏内数据包菜单、Story 与 World 编辑器经 `openAuthoringWorkingView` 打开同一包记录的工作文件，不会借用旧页面的内存数据。

## 结构合同

`Datapack` 引用实际领域合同，`CurrentPackManifestSource` 定义保存前的 v2 清单。Node 生成器从这些 TypeScript 类型提取必填字段、判别联合、数组、字典与递归节点，输出 `src/data-services/authoring/schema/current.gen.json`。已知字段之外的内容不会凭另一份手工表进入运行时。当前解码把生成的结构约束施加在清单所选文件上；同文件未入清单的草稿不会被误装进游戏。缺字或坏 JSON 能保存在作者文件中修理，但不通过正式构建或发行。Extra 字典键、业务身份、领域条件及跨文件绑定继续由各自的服务验证。

表单控件是游戏内编辑策略，不是生成 Schema 自带的写许可，参见 [[editor-schema-to-form]]。运行 Codex 查询已采用的报告，工作稿查询自己的文件向量，二者共享同一个内容查询服务。

## CLI 布局与引用

`npm run datapack:layout -- --help` 提供检查、按表/实体拆分、选合、全合和分组。省略 `--out` 只出计划；实际输出用新目录或 ZIP，不覆盖输入。布局使用 v2 清单、声明的业务键次序和原本资产字节；未选附属文件不会被静默删除。单文件可以检查声明，但不能直接输出可安装包；旧布局和旧格式不会生成成品。

```shell
npm run --silent datapack:layout -- find datapack-dev/sources/addition_test --table spots --query scanner
npm run --silent datapack:layout -- refs datapack-dev/sources/addition_test --table stories --id addition-test:story:welcome --direction in --dependency src/arona-clicker/content/base-pack --effective
```

默认是声明视角，物理路径、声明位置和候选都可查，不宣称得到某个实际运行版本。`--effective` 显式用列出的包及依赖产生覆盖与绑定图，反向查询只计真实绑定边。`--package` 和 `--occurrence` 使用输出的 `recordId`、`at.occurrenceId` 区分同键来源；入边字段用 `sourcePointer` 定位。退出码 0 表示所请求覆盖范围完成，2 表示依赖或项目不完整，1 表示命令参数或 IO 失败。直接证据见 `tests/engineering-modularization/current-project-layout.test.ts`。
