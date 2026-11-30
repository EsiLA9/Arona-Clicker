# Task 0453 · R01-D Explorer、公共栏位与工具绑定收口

状态：已完成

施工与产品验收入口为 `/game` 内的高级编辑器。Explorer、工具和测试 Provider 都通过该 Workbench 的宿主合同接入。

## 1. 任务目标与范围

交付 R01-D，收口 Workbench 的三个 Explorer、Ribbon、焦点、栏位滚动和实例绑定。通过当前包管理工具验收注册到实际挂载的完整路径。参见 [Workbench 设计](../../docs/prototype-blueprints/engineering-modularization/02-workbench.md)。

## 2. 当前实现

`editorExplorerTypes` 与 `UIController.editorExplorerProvider` 通过固定业务类型拼三树。`EditorExplorerService.scrollTopByHost` 与 `UIController.workbenchScroll` 同时保存位置。临时左栏在 `EditorWorkbench` 中限定为 `story-preview`。工具已有创建、投影与销毁，包管理选择、刷新及绑定仍从 `activePackManagementSelection`、`refreshDatapackWorkspace` 和 `controller-actions-datapack.ts` 接入。

## 3. 目标设计

### Explorer 注册

DATAPACK-FILES、IAS 和 STORY 各自在装配入口注册 Explorer。注册项提供 `id / label / icon`、按顺序装配左栏组件、只读 `canOpen(request)` 和提交结构化请求的 `open(request)`。现有浏览树提取为可选组件，通过配置接入只读数据投影、行键、搜索与展开行为、显式打开请求。DATAPACK-FILES 可组合文件树、文件搜索与目录工具，IAS 可组合实体树、搜索与 Area 分组，STORY 可组合剧本树、Entry 列表、阶段筛选与引用检索。各领域决定组件、布局与交互。Ribbon 只消费注册项标签和图标，`UIController` 只消费注册和通用挂载合同。

左栏统一按组件挂载合同工作。每个组件声明稳定组件 ID，取得该 Explorer 作用域的只读投影、组件状态句柄和窄命令，返回局部更新入口与释放动作。Explorer 可以并排或上下组合树与其他组件，允许一个筛选组件变更该 Explorer 的树投影。例如，大型剧本按阶段筛选后，树只呈现该阶段的 Area 与相关实例组。首版沿用三类现有展示，用一个测试筛选组件验证装配合同。

区分在树内选择与打开资源。切换 Explorer、搜索、筛选、展开、折叠和单独改变选中节点都只更新左栏。显式打开或引用定位提交结构化请求，宿主查找文档 Provider 并再次核对资格。打开成功后才切换中右栏。独立的业务刷新继续由当前文档或工具的业务端口驱动。当前投影复用既有读模型；M04 接入后作者导航消费按文件修订生成的目录、引用和诊断。组件只持有导航状态和投影引用，目录管理的显式修改经内容服务写入。见 [文件内容迁移合同](../../docs/prototype-blueprints/engineering-modularization/07-file-content-ownership.md)。

### 临时栏位及滚动

临时栏位许可最少包含 `ownerInstanceId`、`activationGeneration`、列投影和用于精确释放的许可身份。只有当前活动实例和本次激活代次的许可可见，工具固定左栏策略仍按原合同处理。宿主留存被覆盖的 Explorer 及其滚动／焦点。切换提交前，旧许可可参与 0450 回滚；切换成功后其显示资格失效。若产品允许临时场景挂起，保留该实例的恢复意图，回到实例时重新核对会话及代次、签发新许可。Story 试播若按现有规则在成功离开时结束，返回普通 Explorer。结束、关闭或失效后恢复被覆盖的树和位置，旧 token 的迟到释放或刷新无效。

| 状态 | 唯一写入方 |
| --- | --- |
| 搜索、筛选、展开、选中树节点及定位请求 | ExplorerService，按 Explorer ID 和组件 ID 区分状态，跨组件共享的筛选值归该 Explorer 会话 |
| 普通 Explorer 的实际滚动 | Workbench Host，以 Explorer ID 与挂载区域为键 |
| 文档及工具业务栏位滚动 | Workbench Host，以实例 ID 与栏位为键 |
| 正在覆盖的 Explorer 位置、当前 DOM 焦点 | 宿主许可快照与挂载 |

将 `scrollTopByHost` 和 Controller 的 Workbench 位置迁入上述路径。普通树切换保存各自位置，实例切换只刷新该实例负责的业务栏位位置。许可释放优先用捕获的原树位置，显式定位发生时由宿主执行一次新的焦点请求。

### 工具 Provider 注册与绑定

工具注册声明实例构造、复用键、栏位及左栏策略、实例投影、挂载动作和监听、按区域刷新、卸载及最终销毁。业务绑定只需实例、区域根、`mountToken` 与窄刷新端口。绑定的释放动作归当前挂载，销毁归实例。迟到回执可沿真实数据端口处理，界面刷新核对实例和挂载身份。包管理从自己的实例 state 取得选中包与输入，与 Settings 共用配置会话和记录命令。Settings 持有独立选择。

## 4. 施工方案

1. 在真实三树入口梳理注册、定位、滚动和资格流。复用 `EditorExplorerService` 托管左栏交互状态，抽出现有树的组件挂载与释放，装配真实三种 Explorer 和 Ribbon。
2. 把通用许可和绑定通过实际 Story Preview、包管理和普通 World 接入，用 0450 的局部挂载与回滚。迁移滚动权威并删除旧 `story-preview` 类型特判。
3. 将包管理剩余中央选择、局部刷新与绑定改由 Provider 提供；给 Settings 保留直接业务入口。扩展现有架构检查，核实注册新增工具的验证样本无需中央业务分支。

## 5. 依赖与施工边界

依赖 0450–0452 的真实消费者与回滚行为。R02-B/C 后续在同一已注册入口重整业务表单和内部会话。维持既有横屏布局、主题及现用的展开和恢复语义。

## 6. 验收标准

- 让一个 World 或 Story 文档保持活动，依次切换 Explorer、搜索、筛选、展开和单独选择树节点。断言中右栏投影、活动文档实例、路由及 Mount token 保持一致，两个业务栏位的旧绑定仍可使用。显式打开另一资源时再验证宿主事务。缺失、未激活和恢复项的资格仍与真实来源一致。
- 显式打开请求遭资格拒绝或第二列绑定失败时，确认旧中右栏和编辑目标引用继续生效。只读投影和左栏操作无内容写入。
- 切换导航、选择树行、提交纯浏览请求时，验证不会触发临时载包、热写或游戏重载。包配置应用保留为显式业务动作。
- Story Preview 的临时许可与包管理的固定左栏策略分别走真实入口。验证切换失败回滚、成功离开、关闭与结束预览时的旧树恢复，挂起场景回归时重新签发许可，旧代次无法影响当前栏位。
- 局部刷新只替换目标列或目标区域；旁列身份、滚动、焦点和已有回调仍按当前挂载规则生效。
- 注册一个测试 Tool，通过真实宿主创建实例，覆盖自有左栏和默认使用 Explorer 的策略，展示中、右栏，绑定一个可触发事件，局部刷新后切换、重入、关闭。检查卸载时释放本次绑定的全部监听，关闭仅销毁一次。扩展点限于 Provider 与注册，验收时检查 UIController 的业务类型分支。真实包管理和 Settings 保留共同草案与各自选择。
- 测试 Explorer 通过注册组合公共树和独立筛选组件，操作筛选后树的读模型更新，切走时释放两组件监听，切回保持各自状态。最终完成 [第二批统一验收矩阵](../../docs/prototype-blueprints/engineering-modularization/05-staged-roadmap.md#第二批统一验收矩阵) 的组合回归。

## 7. 工作项

- [x] 提取树组件和左栏装配合同，改接三种 Explorer 与公共 Ribbon，验证组合及左栏独立性。
- [x] 接管栏位许可、滚动、焦点和局部挂载。
- [x] 将包管理监听迁到工具实例的栏位挂载，验证注册扩展和真实消费者。

## 8. 施工记录

三种现用导航注册到 Workbench，Ribbon 和左栏按同一注册读取。独立导航组件用稳定 ID 挂载到本栏位，筛选状态经 Explorer 服务保存，挂载失效会取消监听及更新。切换导航时保留活动业务实例。固定左栏的工具保留其栏位，选择在普通 Explorer 再次显示时生效。普通 Explorer 的滚动不再进入实例级滚动缓存。

临时左栏绑定使用活动实例、激活代次和栏目挂载身份，事务失败恢复原代次。包管理监听跟随实际栏位的挂载和局部更新，复用共享配置，Settings 的选择仍独立。组件和测试工具均从注册入口参与实际 Workbench。验证含筛选后树变化、离开时释放和重入恢复、工具事件与销毁，以及现有包管理与 Settings 回归。共 39 项定向用例通过。控制器仍在装配处提供共享配置、弹窗与刷新回调。
