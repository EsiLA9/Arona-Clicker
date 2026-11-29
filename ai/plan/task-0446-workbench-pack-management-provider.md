# Task 0446 · 将数据包管理接入 Workbench 统一实例

状态：待验收

## 1. 任务目标与范围

交付工程模块化 R01-A。作者从高级编辑器打开已有数据包管理工具、检查或修改包记录，再返回同一个工作文档。包管理作为真实 Tool 接管三栏、Ribbon、记录选择、筛选、元信息表单、状态反馈和滚动。Workbench 统一管理活动工具和活动文档。Settings 继续共用原启用计划语义。实现依据见 [Workbench 构造](../../docs/prototype-blueprints/engineering-modularization/02-workbench.md)。

## 2. 当前实现

- `src/ui/workspace/editor-workbench.ts` 同时持有 `browseInstances`、`packManagement?: 'active' | 'background'` 和 `packManagementSelection`，Ribbon 为包管理另造条目。
- `src/ui/controller/controller.ts` 的 `bindEditorWorkbench`、`createEditorWorkbenchProjection`、`openWorkbenchPackManagement`、`leaveWorkbenchPackManagement`、`refreshDatapackWorkspace` 识别该特殊对象，另存工具与文档滚动。Story 与 World 目前还有各自激活接线。
- `editor-datapack-management.ts`、`datapack-management-view.ts`、`controller-actions-datapack.ts` 提供实际管理页面与动作。元信息保存从旧包摘要取得 Story reconcile 信息。启用计划目前在 `panelState.datapackWorkspace`。
- `BrowseInstanceManager` 已有复用、准备激活、关闭和历史查询。Story `beforeLeave` 同时保存草稿并结束若干临时界面，迁移时须保留失败前仍活跃的预览与绑定。

## 3. 目标设计

### 宿主记录和业务状态

在原 manager 记录上增加 `kind: 'document' | 'tool'`。原 seed 通过窄适配解释为 document，使用当前来源/资源复用规则。Tool 实例通过 `providerKey` 和固定 `reuseKey` 复用，Ribbon 显示同一个 `instanceId`。只有 manager 持有活动 ID；允许没有活动实例，空时保留 Explorer、共同栏位及打开工具能力。包管理私有会话持有 `section/mode/selectedPackRecordId`、元信息输入与滚动。启用计划由显式端口取得，未接新会话之前从现有真相桥接。Settings 与 Tool 分别持有展现状态。DOM 更新和按钮绑定隶属实际挂载的实例，销毁或切换取消旧绑定。

工具注册提供种子、投影、绑定和按实际需要的生命周期 hook。简单 Provider 使用宿主默认处理。左栏由 Provider 投影显式声明，默认使用当前 Explorer。包管理声明完整三栏，Story 预览沿现有临时许可，实例 kind 仅用于宿主识别工具和文档。中央通过 `providerKey` 路由激活、关闭和投影。

### 切换与关闭

1. 初次进入可在没有旧 Provider 时直接准备目标。存在旧实例时，只读检查离开资格，准备目标及其路由/栏位，再准备当前会话的离开。持久化成功的草稿无需回退，预览和临时 DOM 在提交前仍可用。
2. 确认安装目标可用后切换活动 ID 及路由，卸载旧绑定。可逆安装失败时撤销已安装目标并恢复旧 ID、路由、焦点、滚动与临时许可。若目标是尚未登记的新实例，由打开流程释放其业务会话一次；复用实例失败则保留记录和已有业务状态。
3. 关闭活动实例时先准备历史中可用的回退目标。无目标时回到合法空态。成功后移除关闭的实例并清理其会话；背景关闭不切路由。保留外部会话主题、返回路径与 Story Preview 既有退出行为。

### 包管理的端口

工具只接记录读写、启用计划动作、管理视图及宿主的栏位失效能力。继续使用现有启用、预检、确认、保存进度及应用入口，显式临时加载维持当前产品纪律。元信息保存按确切记录提交，返回记录和可核对的变更信息。现有 Story 来源 reconcile 经显式小端口接收旧/新摘要，来源和标签 ID 保持稳定。旧实例异步回执可以完成记录级持久化，只有仍挂载且记录一致时更新相应 DOM。新输入不得被旧回执清空。

## 4. 施工方案

1. 从 `editor-workbench.ts:project` 和 `browse-instance-manager.ts:activate/close` 入手扩展已有记录，先让一个真正的包管理实例出现在正常 Ribbon 中。以原 Story/World 入口的窄适配验证路由回退。
2. 迁包管理的业务投影、绑定、刷新和滚动到 Tool。Settings 和 Tool 的共同命令绑定通过窄 host 复用；应用仍由现有游戏存档和进度端口承接。
3. 接通打开、重选和关闭实际按钮；处理首次开、最后关、关闭背景、从 Story Preview 拒绝跃迁。用真实页面核对焦点、栏位、选择和主题。
4. 移除 `packManagement` 活动态、合成 Ribbon 条目、中央专用三栏、滚动及动作分支。若共享配置尚未迁接，对同一现有 draft 的窄适配保留到 Task 0449。

## 5. 依赖与施工边界

可独立于 Map、包库迁移开工。与 [[ai/plan/task-0449-shared-pack-configuration-session]] 共享包管理动作及投影文件，先按当前命令桥接，随后由 0449 接管草案读写，避免两份可写计划。[[ai/plan/task-0448-application-package-library]] 给现有记录命令换所有者，0446 消费旧签名或新窄接口均可。现有运行资格、草稿恢复和 Story/World 各自逻辑按工作树基线保留，完整编辑器迁出由后续 R01-B/C 和 R02 承接。

## 6. 验收标准

- 在测试包库和 Base 上应用 `datapack-dev/addition_test`，从 IAS/Datapacks 打开 `addition-test:spot:scanner`，记下实例、Inspector、Explorer 展开和滚动。打开包管理、重选工具两次、返回再关闭。Ribbon 中仅一个 Tool；原文档保持同一 ID、视图和位置。初开无文档及关末实例均可继续操作。
- 创建可编辑副本，保存显示名/作者。Settings 和 Workbench 读到同记录，原 Story 标签身份和未保存文本保持。对只读记录和迟到回执验证原输入与准确反馈。启用计划仍为两面共用。
- 从活动 Story 预览注入新实例准备/安装失败，核对旧路由、预览、焦点、临时栏位保持，新会话仅释放一次；已有 Tool 复用失败时记录仍在。普通读、定位和渲染不加载未激活包。
- 检查原 Workbench 包管理特殊状态和 central 分支退出，以及新增 Tool 只需所属实现和注册。运行 `tests/ui/workspace/editor-workbench.test.ts`、`browse-instance-manager.test.ts`、`editor-explorer-service.test.ts`、`datapack-workspace-state.test.ts` 及命中的 Story 工作区/来源回归；另做一次宽屏鼠标实测。

## 7. 工作项

- [x] 统一 manager 实例形状、激活失败和合法空态。
- [x] 接管真实包管理工具投影、动作、选择和滚动。
- [x] 迁两处共享命令并移除中央包管理特殊状态。
- [x] 记录 DOM 验收、可恢复失败和剩余适配。

## 8. 施工记录

基于 `1d83a41` 施工。工具已进入同一 Manager，删除中央包管理专用活动态、合成实例条及投影分支。动作迁到 `workspace/datapack-actions.ts`，元信息保存通过应用装配的来源刷新端口交给现用文档。Story 的持久保存准备和 UI 清理由不同阶段承担，目标挂载异常后恢复原实例、滚动、焦点和试播，新工具实例释放。

实际浏览器使用 Base 的夏莱办公室 World 文档及本地 `r1-browser-smoke` 编辑态包，走通三栏、元信息、关闭工具回原文档和 Settings 共用草案。故障注入覆盖在 Story Preview 离开准备之后的工具挂载异常。Story/World 的外部 Provider 适配留给 R01-B/C。
