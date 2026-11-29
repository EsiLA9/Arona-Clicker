# Task 0443 · 高级编辑器数据包管理与共享启用器

状态：待验收

## 1. 任务目标与范围

在游戏内 Story／World Advanced Workbench 加入「数据包管理」工作类型。作者可以在原工作会话里导入或新建编辑态包、调整启用集、检查依赖并应用到 Runtime，也可在右栏查看记录与修改编辑态包的显示名称和作者。设置仍提供平行入口，两处共用包库、启用草案和操作实现。

## 2. 当前实现

- `src/ui/workspace/editor-workbench.ts` 在共享 Frame 中组合左栏 Explorer 与活动浏览实例。Controller 的 `setActiveEditorExplorer` 仅切左栏。目前 `Datapacks` Explorer 按包列出 Story、Entry 和 IAS。Workbench 左栏的临时替换专供 Story 试播。
- `src/ui/components/shared/service-workspace.ts` 的 `renderDatapackMain` 和 `renderDatapackInspector` 为设置生成双栏和属性。Inspector 目前从 `draftEnabledIds` 计算部分「正式」提示。`src/ui/controller/controller-actions-topbar.ts:bindDatapackActions` 绑定拖放、交换、草案、包操作、保存进度和应用，并持有设置专属刷新与路由。
- `src/ui/workspace/datapack-workspace-state.ts` 管理草案、设置页筛选和选择。`buildDatapackWorkspaceView` 已计算记录排序、依赖、能力与问题。Runtime 的 `getPackCatalog`、`getPackConfiguration`、`validatePackConfiguration`、`applyPackConfiguration` 提供包库读取和配置应用，`PackCatalogCommands` 已有编辑态新建与复制、普通态复制、移除及导出接口。
- `src/arona-clicker/runtime/runtime.ts:setRuntimeModMetadata` 同时维护临时 Mod 和旧编辑目标，`persistRuntimeEditingPack` 会生成内容投影后写包。右栏需要一个按包记录直接更新少量元信息的入口。

## 3. 目标设计

### Workbench 工作页

在工作类型栏增加「数据包管理」图标，用固定页签身份打开或激活同一个管理页。页签占用公共左、中、右栏，沿用共用顶栏、分隔条、滚动宿主和状态栏。给 Workbench 增加明确的管理页投影及左栏归属。原有 `Datapacks / Storys / IAS` 三个图标继续使用 Explorer 服务。激活原文档页签时恢复其活动目标、草稿和位置。管理页在三栏下完整呈现，双栏或专注状态仍可通过既有布局控件恢复两侧。

| 栏位 | 内容与行为 |
| --- | --- |
| 左栏工具 | 包库范围筛选、导入 ZIP、创建空编辑态包。开发来源沿用可见状态与诊断。操作后的新记录可直接成为当前选择。 |
| 中栏启用器 | 「未启用／启用中」按草案分栏，启用栏按加载顺序显示。点记录只聚焦，跨栏拖放与同栏排序修改草案。同名交换须确认，Base 沿用必需槽位与同名交换规则。中栏固定操作区提供放弃、校验反馈及应用。筛选时仍按完整草案解析拖放位置。 |
| 右栏属性 | 以 `packRecordId` 聚焦，显示名称、作者、Mod ID、版本、来源、记录模式、依赖、同名版本、包图标与颜色。正式状态来自已应用配置，草案状态单独呈现。按既有能力开放启用／停用、复制为编辑态或普通态、移除、现有编辑入口。编辑态可保存显示名称和作者。 |

### 共用草案与动作

Settings 与 Workbench 读同一份正式包配置，共享一个启用草案，包含 `enabledIds`、`order`、验证结果和应用状态。选择、筛选、列表滚动由各宿主持有，包库变化后以记录 ID 校正选择。共享动作读当前草案和能力，提供聚焦、拖放、交换、放弃、校验、确认应用与包管理命令。宿主负责弹窗外观、挂载和局部刷新。选择仅更新选中行和右栏，草案变动更新两列表及状态。切换宿主或关闭管理页签后草案可继续使用。

应用沿用现有流程。先校验和确认，再保存当前游戏进度，保存成功后调用 `applyPackConfiguration`。确认期间若草案或记录已变化，重新核对后才能提交。应用进行中共用一个忙碌状态。成功后按正式配置重建草案并刷新包库、右栏和 Workbench 来源视图。取消、校验失败、进度保存失败或重载失败时保留待处理草案和诊断，正式配置按原管线恢复或维持。应用后引用失效的文档使用现有缺失来源／只读恢复状态，保留未提交内容。

### 按记录保存元信息

在包库命令面增加类似 `updateEditingPackMetadata(packRecordId, { displayName, author })` 的记录级写入口。Runtime 定位最新记录、验证编辑态及可写能力和必填名称，仅更新所属记录的元信息。复用现有包库写入与持久化机制，按实际打包约定同步对应的名称字段。Mod ID、版本、依赖、来源、定义、资源和启用顺序沿用原值，名称与作者保存独立于启用草案应用。失败时返回具体原因并保留表单输入。切换记录前处理未保存输入，旧表单回调只可写其绑定记录。依赖、图标和颜色先展示，改 Mod ID 或版本沿用新建／复制流程。

## 4. 施工方案

1. 先从设置页抽出双栏、属性组件与动作绑定，同时拆出宿主专属的选择和筛选字段。让设置先通过公共入口，删除其重复的拖放、草案和应用处理。绑定限定在当前包管理根节点，局部更新后保持滚动和按记录恢复焦点。
2. 在 Workbench 接管理页签投影与三个栏位，将共享组件和动作绑定挂入现有 Frame。处理工作类型、页签切换、恢复活动文档及 Runtime 重载后的来源校正。新建、导入、复制和移除使用现有命令及确认流程。管理页使用 Workbench 的弹窗外观。
3. 接入按记录保存的公共命令与右栏表单。核对写入后的包库读模型，并用相同 Mod ID 的两个版本验证记录隔离。设置页继续使用共同属性投影与已有业务入口。必要时保留旧 Runtime 编辑器跳转作为既有内容编辑的兼容入口。

## 5. 依赖与施工边界

依赖现有 Workbench、包库、设置页和 Runtime Apply。与 [[ai/plan/task-0432-editor-entity-relations]] 的关系导航、M02 查询、M04 草稿及 [[ai/plan/task-0438-datapack-source-save]] 的原文件写回可独立推进。交付范围是已安装包管理和记录元信息。超级图鉴延续冻结，旧 Runtime 编辑入口继续承接既有编辑能力。包的原始文件组织继续使用 M01 工具。

## 6. 验收标准

1. 在一个 Story 或 World 编辑实例打开时进管理页，使用 addition-test 或其编辑态副本走查。点两次管理图标只出现一个页签。选中不同记录只切右栏。回原实例可继续编辑，管理页再次打开时恢复选择并读到当前草案。
2. 在 Workbench 将未启用记录移入启用区并排序。前往设置能看到相同草案，正式启用状态直到应用成功才变化。反向从设置编辑或放弃，Workbench 得到相同结果。重复 Mod ID 触发交换确认，Base 禁止直接停用；缺依赖、取消、进度保存失败或重载失败后，正式配置及待处理草案可核对。
3. 为同一 Mod 准备两个版本。修改其中一个编辑态的名称和作者后，从设置与 Workbench 核对只更新目标记录，原定义和启用序列保持原值。普通态和内置记录仅展示。模拟目标被移除或保存失败，反馈明确且表单可继续处理。
4. 通过 `npm test --` 运行包管理器、`datapack-workspace-state.test.ts`、`datapack-workspace-order.test.ts`、`service-workspace.test.ts`、`topbar-settings-workspace.test.ts` 及 Story／World Workbench 相关回归。补桌面浏览器走查三栏布局、拖放、右栏保存和返回文档。涉及命令面与跨层变更时运行架构检查。

## 7. 工作项

- [x] 提取双栏与属性公共投影、启用草案和动作入口，完成设置页改接。
- [x] 接 Workbench 单一管理页签与共享三栏，验证切换、拖放、应用和会话恢复。
- [x] 按包记录交付元信息保存，验证版本隔离和失败处理。

## 8. 施工记录

- 设置与高级工作台共用 Datapack 双栏、记录详情和按钮／拖放绑定。两个入口分别保留筛选、焦点记录和列表滚动。新增固定身份的「数据包管理」页签，支持从 Story 或 World 页面进入并返回原实例。
- 共用启用集草案、加载顺序、校验反馈与应用锁。应用确认前后核对草案和包库版本，使用原有进度保存与 Runtime 应用管线。右栏分别显示正式状态与草案状态。固定开发目录仍可查看来源与诊断，工作台的筛选拖放按完整序列定位。
- `PackCatalogCommands.updateEditingPackMetadata` 以包记录 ID 保存显示名称和作者。写入同时更新 manifest 与 Datapack 的名称，保留当前启用配置及内容定义。包库快照写入按顺序执行，失败时恢复元信息并保留表单。Story 会话在已知仅更新元信息时同步该包的草稿来源摘要。
- 桌面 Chrome 使用 `addition-test` ZIP 完成导入、编辑态副本记录隔离、双列表拖放、正式与草案显示、取消应用、模拟进度保存和重载失败后重试、从设置成功应用、返回 World 实例及从 Story 工作台新建空编辑态并返回文档的走查。已核对改动正在编辑的数据包作者后，原未提交 Story 草稿仍可继续编辑。浏览器脚本和截图位于 `.test-artifacts/0443-browser.mjs` 与 `.test-artifacts/0443-browser/three-columns.png`。
- 定向回归共 12 个文件、190 项通过。架构检查、文档检查、差异空白检查和 ES2021 TypeScript 检查通过。默认 ES2020 类型检查仍报告既有 `tests/tooling/task-manager.test.ts:89` 的 `replaceAll` 诊断。

- 后续视觉验收发现管理页正文沿用了设置模板，且栏标题存在双层留白和分隔线。作者工作台视觉重写与标题回归由 [[ai/plan/task-0444-workbench-datapack-authoring-ui]] 跟踪。
