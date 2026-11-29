# Task 0449 · 让设置与工作台共用启用配置会话

状态：待验收

## 1. 任务目标与范围

交付 R04-A 的共享配置会话阶段。作者从 Settings 调整启用序列后，在 Workbench 包管理看到同一份待应用计划，并可从任一入口检查、撤销或明确应用。仅应用命令会进入已有 Runtime 切换。会话由应用或包库档案寿命持有，在同一游戏重建时继续有效。

## 2. 当前实现

- `src/ui/workspace/datapack-workspace-state.ts` 把 `draftEnabledIds`、`draftOrder`、验证/应用反馈与 UI 选择组合为 `DatapackWorkspaceState`。既有 helper 实现切换、重排、版本交换、固定包拒绝和库变化同步。
- `src/ui/controller/controller.ts:ensureDatapackWorkspaceState/resetDatapackDraft` 持有共享根，`controller-actions-datapack.ts:bindDatapackActions` 操作该对象。Settings 与包管理共用根，但各自展示状态和中央刷新路径仍耦合。
- 应用按钮当前先查草案、正式配置和包摘要，显示确认，调用 SaveSystem 保存进度，再调用 `applyPackConfiguration`。成功才 reset 并通知 Story reconcile。Runtime 现行成功返回表示内存已切换，包库快照可能稍后才写入。

## 3. 目标设计

### 一份待应用配置

应用级 `PackConfigurationSession` 是待应用 `enabledIds/order` 的唯一 owner。读取口返回不可变快照，包含 `draftRevision`、正式基线引用（或比较快照）、启用顺序、脏标记、冲突和关联本版本的预检/应用反馈。编辑入口接收 `expectedDraftRevision` 及明确意图，如 toggle、move、swap、reset。处理后返回新快照或域内拒绝，以显式订阅或现行局部刷新钩子通知两面。筛选、选中记录、输入草稿、操作提示的位置和滚动由各界面拥有。UI 不向会话传 DOM 或控制器。

库对正式持久化配置及记录负责。配置会话保存的是基线及用于编辑的副本；实际运行集合继续由当前 Runtime 掌握。显示需区分待应用、已应用及持久化待定／失败。可以先适配 0448 可用的库版本/快照回执；旧接口无法证明磁盘写入时只记录内存应用成功，不能承诺落盘。正式基线或包记录变化时，干净计划可跟到已接受配置；脏计划保留合法变更，移除或替换目标留下可解释冲突，按现有排序规则同步可用记录。只在提交、库变化或显式 reset 修改计划，普通渲染只读。

### 确认与应用

预检固定草案版本、期望基线及受影响记录的身份和摘要。弹窗确认时和调度进度保存/应用之间分别复验；取消、旧版本、确认时包变化或保存进度失败保留当前草案并告知原因。实际切换继续调用现有 Runtime。应用开始后两个页面共享同一正在应用信息，重复确认不得启动第二次应用。

成功后按所用版本推进基线。同版本草案回归干净。若期间已产生较新计划，保留更新的意图，重新对照已接受基线，并提示冲突或需再确认。失败保留草案继续修订，将报告绑定到 submitted revision，避免旧回执覆盖新一轮动作。成功才按现有行为关联 Story reconcile；有对应持久回执时独立更新该 apply 的持久状态。确认携带 Runtime 世代，开始写入前核对当前宿主。旧世代的迟到回执可用于报告当时的结果，不能据此宣称新世代已实际应用。

## 4. 施工方案

1. 从 `createDatapackWorkspaceState`、draft enable/order helper 及 `ensureDatapackWorkspaceState` 开始，把规则迁入唯一会话，保留固定包、排序区块、版本冲突与现行初始配置读取。应用装配为现有可用宿主创建一个会话并提供窄端口。
2. 先在 Settings 贯穿读、改、检查、确认、应用与恢复，保留现有保存进度和进度窗口。将版本统一承载在会话，在现有有效入口检查草案、库和 Runtime 身份。
3. 通过 0446 的工具端口或当前窄桥接迁 Workbench 页面。设置与工具分别保存 UI 选择并订阅同一会话读面，同时移除对二者共享的 Controller 可变草案依赖。
4. 接 0448 最终读面及可用持久回执，验证应用成功、拒绝、存储失败及重新挂载。删除不再使用的全局草案同步、重复反馈或导出路径。

## 5. 依赖与施工边界

可用旧库与 Runtime adapter 先做 Session 核心和 Settings 接线。完整交付使用 [[ai/plan/task-0448-application-package-library]] 的配置读面，向 [[ai/plan/task-0446-workbench-pack-management-provider]] 的包管理工具提供会话端口。两项 UI 改动共享绑定与投影文件，整合时按一个顺序改接，避免重复抽出同一动作。当前继续由 Runtime 持有 Apply、实际来源、预览、存档兼容和落盘恢复策略。R04-B 接手运行目标整体换代及候选回执。应用 UI 保留现有宽屏行为和已存在的显式切换纪律。

## 6. 验收标准

- 用测试包库的 Base、Gameplay B 和可选 development/normal/Editing 记录，在 Settings 调序或交换允许的版本，切到 Workbench 读同一计划。两边独立筛选和选择。Workbench 继续修改，再从 Settings 预检、取消、保存进度并应用。只有显式成功才改变 Runtime，原有固定包和顺序约束保持。
- 模拟确认后改草案、移除记录或更新摘要，以及 SaveSystem 失败。均保留可继续编辑的计划并有准确拒绝。重复确认只应用一次。成功回执晚到时只推进对应基线，较新意图仍存在。持久存储失败时能够区分当前运行效果与落盘状态。
- 从两个真实入口查读写同一会话，核对开关/重挂 Workbench 时不从展示状态恢复出第二份计划。校验 `UIController` 无直接管理 draft order/enabled 列表，原 Runtime 管理入口只通过清晰协作调用。
- 运行 `tests/ui/workspace/datapack-workspace-state.test.ts`、`datapack-workspace-order.test.ts`、`tests/engine/runtime-content/arona-runtime-pack.test.ts`。补真实两页面一致与失效确认对照，做一次宽屏流程。

## 7. 工作项

- [x] 提取单一版本化配置会话和现有调序规则。
- [x] 接 Settings 预检、确认、存档、应用和反馈。
- [x] 接 Workbench 的共用端口，分离纯展示状态。
- [x] 验证草案冲突、记录变化、真实运行/持久结果和旧职责退出。

## 8. 施工记录

基于 `1d83a41` 施工。Settings 与 Workbench 已使用应用装配的共享会话，原 Controller 可变草案退出，页面只保留选择和投影。确认同步取得应用票据，在保存进度和实际 Apply 前复核。应用旧版成功后保存更新草案的完整次序，落盘结果关联对应完成版本。弹窗、进度、保存实现和文档刷新由界面及应用端口承担。

定向覆盖共享页面、重复取得票据、旧确认和有序意图保留。浏览器从 Workbench 加入测试包，回 Settings 确认应用并重载，实际包库中显示包名及启用状态。现行 Runtime 切换仍由已有应用目标完成。
