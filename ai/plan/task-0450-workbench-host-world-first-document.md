# Task 0450 · R01-B1 Workbench 宿主事务与首个 World 文档

状态：已完成

施工与产品验收入口为 `/game` 内的高级编辑器。

## 1. 任务目标与范围

交付 R01-B1。Workbench 宿主实际接管高级编辑器中 `addition-test:spot:scanner` 与包管理工具的打开、激活、关闭和回退。两条入口使用已存在的 `EditorWorkbench` 与同一个 `BrowseInstanceManager`。用已生效样本验收界面事务，核对打开和回退时运行版本无变化。样本由正式包配置预先启用。原型依据见 [Workbench 设计](../../docs/prototype-blueprints/engineering-modularization/02-workbench.md)。

## 2. 当前实现

`dispatchEditorResource` 接收 Explorer 的资源请求。World 通过 `openWorldBrowseSeed` 和 `enterEditorRoute` 安装目标，包管理通过 `EditorWorkbench.openTool` 建实例。Controller 的工具、文档和 World 入口分别编排切换与关闭。Story 的 `prepareWorkbenchLeave` 与 `commitWorkbenchLeave` 已在工具入口分阶段调用。

评审提交 `4390430` 的 `restoreActivity(activeId, discard?)` 只恢复活动 ID，普通 `snapshot()` 未包含激活顺序。本地 0446 复审修订已增设 `captureActivity()`，复用包管理挂载失败时会还原 ID 和完整 recency。此修订尚在当前工作树，施工工作区须以实际版本复核。`WorkspaceColumns.update()` 换绑定时会先清理旧监听和换掉旧 DOM，再调用新 `bind`。新 `bind` 的局部清理尚不能还原旧挂载。

## 3. 目标设计

### 入口、所有权和快照

宿主以现有 Manager 作为实例记录、活动 ID 与激活顺序的权威，独占本切片的实例生命周期写入。资源请求按 `providerKey` 分给注册的拥有者，标签操作按 `instanceId` 定位。Provider 提供 seed、业务资格、可释放的准备结果、路由意图和投影。UIController 提供应用路由、渲染挂载及错误展示的窄端口。结果区分成功、准备拒绝、挂载失败与正忙，并携带实际可显示的原因。包管理使用固定工具复用键，scanner 按确切来源加资源键复用。

事务捕获旧活动 ID、完整 `activationRecency`、标签顺序、路由、焦点、滚动、Explorer 与临时栏位许可。Manager 可以沿用 `captureActivity()` 的活动快照，标签顺序及待修改记录可用独立快照或精确的提交／撤销记录覆盖。失败后比对整个可见实例顺序和任何本次改过的复用记录。实例记录只保存视图状态和内容引用，快照和回滚只处理界面与挂载。持久化经既有内容端口执行，后续由 M04 接管。Provider 负责接线和反馈，内容所有权遵循 [文件内容迁移合同](../../docs/prototype-blueprints/engineering-modularization/07-file-content-ownership.md)。

### 切换事务

| 阶段 | 必要合同 |
| --- | --- |
| Resolve | 解析请求，核对所属 Provider、来源和资源资格，返回候选身份。已有实例和可见 UI 保持原状。 |
| Capture | 取得事务快照，锁定本次允许修改的范围。 |
| Inspect / Prepare | 对旧实例做只读离开检查。目标 Provider 解析内容引用并准备视图、挂载与路由。确认恢复属于显式内容命令，普通准备只读取。候选可释放。 |
| Prepare Leave | `prepareLeave` 可调用既有持久化端口并转发失败原因。原预览、弹窗、DOM 和监听继续可用。 |
| Install / Commit | 将目标挂载和路由、记录及活动 ID 作为一次事务提交。候选先安装可撤销绑定，所有目标栏位通过后才公布提交结果。 |
| Release | `commitLeave` 执行成功离开后的业务清理。`unmount` 临时释放旧 DOM 绑定。`dispose` 只在记录最终退出时销毁实例。卸载和销毁各自幂等。提交后的清理异常单独报告。 |

Workbench 在事务开始到释放／撤销完成期间持有单飞锁。重复提交返回正忙，同一实例的无变化激活可以返回已有结果。0450 以同步事务施工。后续如需等待异步准备，必须在每次 await 后验证同一事务、源实例和目标资格，过期候选只能释放。

### 原子挂载和关闭

为 `WorkspaceColumns` 提供局部可准备、提交、撤销的操作，或可用测试验证的等价机制。目标绑定需要实际连接 DOM 时，将旧 DOM 与绑定一起保全至提交点。某个监听装好后再报错，逐项释放本次目标的部分绑定。旧挂载仅在目标全部可用后释放一次。回滚按逆序处理目标绑定、路由和实例变更，再恢复旧栏位、许可、焦点及滚动。成功保存的草稿继续有效。新建失败实例可释放，复用实例恢复原记录并可重试。

关闭活动实例先检查关闭资格，再以恢复后的激活顺序准备后继，后继成功挂载才移除并销毁原实例。后继准备或挂载失败时保留原活动记录。无后继时切到空 Workbench。关闭背景实例只检查并释放该实例，当前活动实例、路由及其他记录继续使用原状态。

## 4. 施工方案

1. 核对施工分支是否包含 0446 的完整活动快照与复用失败回归。若仅含 `4390430`，先接入或补齐该修订，再交由 `EditorWorkbench` 侧的共用事务使用。用 `WorkspaceColumns.update()` 的替换路径落地可撤销挂载并注入部分绑定失败。
2. 从 `dispatchEditorResource` 接入 scanner，从包管理 Ribbon／标签／关闭按钮接入同一操作。保留现有工具业务投影和数据包会话。
3. 用窄回调承接旧 Story 离开两阶段；接入 World 首样本之后，删除 `activateWorkbenchTool`、`closeWorkbenchTool` 各自持有的事务逻辑。按真实调用保留薄入口并登记尚未迁移的资源。

## 5. 依赖与施工边界

开工前记录分支、提交和可用的 0446 修订。测试使用真实安装并生效的 addition-test 包和现有包管理工具。0448／0449 的持久化状态与草案冲突已有本地复审修订，跟踪归属仍在包库与配置会话，0450 消费既有能力。0451、0452 在双消费者验收后接续，0453 接管 Explorer 与共享栏位策略。

## 6. 验收标准

- 通过生效的 addition-test 树打开 scanner，切到包管理再回原文档，保留原标签、当前资源、滚动和焦点。
- 复用工具时注入挂载错误，核对原活动实例、旧工具记录及后继顺序，关闭实例仍选择预期后继。
- 分别注入离开拒绝、目标新建失败、后继挂载失败。核对保存次数、部分绑定释放和当前路由。关闭背景实例无活动切换。
- 监测真实内容端口，核对重复打开、撤销挂载、关闭标签均不新建内容副本，不重写已经成功保存的内容。确认回原视图仍指向同一编辑目标。
- 注入第一列成功、第二列绑定异常。核对旧栏位、原绑定回调、焦点、滚动与临时许可可继续工作。重试成功后旧绑定只释放一次。
- 注入事务进行中重复打开、激活或关闭。核对单飞拒绝及提交完成后的正常重试。共享集成验收见 [阶段路线图](../../docs/prototype-blueprints/engineering-modularization/05-staged-roadmap.md#第二批统一验收矩阵)。
- 在 `editor-workbench`、`topbar-settings-workspace` 与可入库 R1 回归中补对应验证。核对真实入口及中央重复事务的退出。

## 7. 工作项

- [x] 建立完整快照、单飞宿主切换与可撤销局部挂载。
- [x] 改接 scanner 与包管理现用入口。
- [x] 验证正常、拒绝、复用故障及关闭后继并记录消费者。

## 8. 施工记录

2026-11-30 · 本地 `main` 施工。以 `a9b4c99` 固定 R1 复审基线，包含 0446 的完整活动历史回滚。源码提交 `3a05e2b` 和 `68afa99`。

- `EditorWorkbench.transition()` 持有单飞锁，`BrowseInstanceManager.captureTransition()` 捕获实例记录、标签顺序及激活历史。`WorkspaceColumns.prepareFrame()` 在连接到 DOM 的候选框架上逐列绑定，全部成功后提交。绑定接收挂载 `AbortSignal`，抛错后撤销本次候选监听。Controller 负责暂存路由和恢复焦点，移出包管理与 World 原有的各自关闭和回滚流程。
- 用仓库的 `datapack-dev/addition-test-0.1.0.zip` 安装并预启用 scanner。集成用例让包管理左栏返回释放函数，中栏注册生命周期监听后抛错。断言旧 scanner 栏位、焦点、滚动、监听、实例顺序与 Registry 运行代次保留，候选释放一次，重试成功。用例也注入首次进入和关闭后继的挂载失败。
- 全量首轮 4167 项通过、2 项失败，未发生堆耗尽。失败为 Story 离开检查未沿原入口执行，以及 World 重新进入时旧滚动被空框架位置覆盖。修正两处并补往返焦点恢复断言。最终运行 R1、World 浏览和 Settings Workbench 的 52 项回归，全部通过。中间复跑的 Story 工作区 56 项和共享栏位 18 项通过。最终 TypeScript 与架构检查通过。最后一轮为相关套件定向验证。
- 同一 World 标签内的既有资源切换和恢复入口仍由 0451 接管，Story 与 Directory 的独立标签切换与关闭由 0452 接管，导航与临时栏位通用合同归 0453。后续可直接复用候选挂载和失败注入样本。
