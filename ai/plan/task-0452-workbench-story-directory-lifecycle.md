# Task 0452 · R01-C Story 与 Directory 生命周期接管

状态：已完成

施工与产品验收入口为 `/game` 内的高级编辑器，Story 和 Directory 都在该 Workbench 中打开。

## 1. 任务目标与范围

交付 R01-C。把 Story 和独立 Directory 文档迁至 0450 的 Workbench 生命周期，通过标签、Explorer 与引用跳转打开、切换、关闭和恢复。保留 Story 草稿、试播、弹窗和目录管理操作。参见 [Workbench 设计](../../docs/prototype-blueprints/engineering-modularization/02-workbench.md)。

## 2. 当前实现

`story-editor/controller.ts` 提供 `openResourceRequest`、`activateManagedBrowseInstance`、`prepareManagedBrowseActivation`、`prepareWorkbenchLeave` 和 `commitWorkbenchLeave`。现有 `beforeLeave()` 会连续执行两阶段，目录打开等入口在目标装入前调用它。`closeDirectoryBrowseInstance()` 将后继准备传入 Manager，背景关闭时 Manager 也会传入当前活动实例，使背景关闭可能重跑其路由准备。`directory-instance.ts` 已有独立 Provider key、资源键、脏状态与 seed。

## 3. 目标设计

### 文档、实例与挂载

Story Provider 按 `providerKey + sourceKey + resourceKey` 生成或复用记录。`resourceKey` 保留 Story／Entry 种类与规范 ID，明确内容绑定。相同 Story 的显式复制取得新的视图 `instanceId`。Document Session 是读写句柄与订阅的装配点。不同实例各自恢复当前节点、Inspector 页面及历史，通过句柄订阅同一内容。实际字段输入一经编辑即写共享内容端口，半成品或非法值同样处理。只有搜索、筛选、弹窗选择等纯界面状态随控件和标签保留。通过每个实例持有的会话引用装配视图，退出由全局可变 `this.state` 充当所有已停放标签的状态权威。接入顺序及所有权见 [文件内容迁移合同](../../docs/prototype-blueprints/engineering-modularization/07-file-content-ownership.md)。

| 状态 | 权威所有者 | 共享规则 |
| --- | --- | --- |
| 实体内容、非法或半成品字段原文、文档级撤销 | 当前共用 Story 草稿端口，M04 接入后由统一文件内容服务持有 | 同一内容绑定用一个写入端口。历史草稿冲突沿用 0451 的显式恢复规则。 |
| 当前选中节点、Inspector 标签、搜索筛选、弹窗选择、浏览历史 | Instance State | 随 `instanceId` 保存和恢复。 |
| 对话框和 DOM 监听 | 实例的当前 Mount | 绑定挂载身份，在提交后释放。 |
| 试播播放器 | Preview Session | 沿用现有独立试播的启动、结束和隔离规则。 |
| 栏位滚动、焦点 | Workbench Host | 随实例和挂载恢复。 |

### 切换、目录关闭和迟到回执

所有 Story、Entry、Directory 及引用导航通过 0450 宿主提交。还原 Story 业务入口时复用现有草稿保存能力。只读离开检查与 `prepareLeave` 分工，后者保存草稿但保留当前界面。目标准备、挂载和路由均完成后，宿主触发一次 `commitLeave` 清理旧试播和弹窗，再释放旧挂载。用统一路径替换 Provider 内执行整套切换的 `beforeLeave()` 调用。

Directory Provider 保留独立视图生命周期和 `sourceKey`、`initId`、逻辑目录键、写绑定及可选归档目标。目录定义、目录分组和引用修改属于实体内容。当前复用既有写命令，M04 接入后改为针对实际文件位置提交，跨文件变更使用同一内容事务。目录脏态关闭沿用确认。背景关闭确认后只销毁该视图，跳过当前活动实例的进入准备与路由切换。活动关闭按宿主规则准备后继。来源失效时保留恢复提示和可显示原因。

内容回执以来源地址和修订归属，原标签失焦或关闭时仍由内容端口登记结果。更新界面的订阅另外核对 `instanceId` 和发起绑定的 `mountToken`／`ColumnToken`。新挂载经句柄读最新修订，过期挂载不能刷新 DOM、焦点或滚动。

## 4. 施工方案

1. 从 `prepareManagedBrowseActivation` 与 Story 现有离开两阶段建立 Provider 适配。先验证 Story → 工具／World，以及 Story → Story 的草稿拒绝与回滚。
2. 从 `createStoryDirectoryBrowseSeed`、`directoryBusinessProjection`、`bindDirectoryInstance` 接入目录。让目录打开、引用回跳、脏确认和关闭后继通过宿主。
3. 按真实调用改接 Explorer、Ribbon 和引用，移出中央 Story／Directory 打开、激活和关闭分支。用现有 Story 会话承接业务及恢复。

## 5. 依赖与施工边界

依赖 0450 的宿主事务与回滚证据。Story／Directory Provider 内部工作可与 0451 并行。中央分发、激活／关闭及路由改接在 0451 合入后接续，合入后核对双向 Story／World 切换。0453 承接临时栏位许可和已注册的 Story／Directory。Canvas、Inspector、试播 UI 组件内部结构归 R02-B。

本批用现有草稿端口交付共享会话，复用 `StoryDraft.structuredInputs`／`localFlagInputs` 等现有原始字段入口。未覆盖的字段半成品经同一既有草稿写口记录。M04 接管文件缓冲与持久化后，Story、World 和文件视图共同从唯一工作副本取得缓冲和版本。完成切换的包退出原 Story 草稿和直接包写入路径。进出测试游戏的包应用由 [[ai/plan/task-0454-editor-game-test-roundtrip]] 接管。

本批沿用旧入口已有的显式 Story 运行应用，仅做兼容验收。普通标签打开、刷新、切换及离开时的草稿保存均不得触发 Story 运行应用。隔离试播按原合同验收。新文件路线只走 M04 保存与 0454 应用。

[[ai/plan/task-0456-authoring-form-save-apply-restart]] 使用本 Task 的来源和生命周期入口接管 Story、Entry 和 Directory 的内容写入、原文恢复及旧草稿迁移。按包接管后停止旧草稿、直接写包和热改入口。

## 6. 验收标准

- 从 Story、Entry、目录根及引用目标往返，核对实例身份、历史、草稿和目录归属。
- 同一 Story 的两个标签共享同一草稿入口。在 A 输入一个非法的领域字段值，B 重新激活后看到同一原文与诊断。在 B 修正后 A 看到新值。两个标签的搜索、Inspector 页面、选择和历史独立。关闭 A 后 B 的内容仍可恢复。M04 接入时增加 JSON／表单互改、同一文件修订及共同撤销回归。
- 注入草稿保存拒绝、重绑失效、目标挂载失败以及目录取消关闭；原文档、试播、弹窗、选择及焦点可继续使用。
- 成功切换只做一次离开清理，背景关闭和后继选择由通用宿主处理。
- Story A 活动、脏 Directory B 与 World C 位于背景。取消关闭 B 后三者保持原状，确认后仅释放 B 一次，A 的路由、挂载和 C 的实例及历史顺序仍有效。另测活动目录关闭后的后继选择。
- 保存后切走标签或重新挂载，核对成功结果进入对应会话，同时旧挂载的 DOM、焦点与滚动保持释放状态。
- 补 `story-editor-workspace`、`story-editor-workspace-session`、`story-editor-pack-source` 与可入库失败回归。核对中央 Story／Directory 生命周期分支退出。

## 7. 工作项

- [x] 将 Story 文档会话与每标签状态分开，接管打开、挂载、离开和恢复。
- [x] 接管独立 Directory、引用往返与脏确认。
- [x] 验证失败恢复和旧中央接线清理。

## 8. 施工记录

Story、Entry 的标签切换、复制和关闭接入 Workbench 挂载事务。Story 标签共享既有文档草稿和原文输入，各自保留浏览状态和栏位滚动。切换时相同 Story Explorer 的节点与搜索保留，候选栏位全部准备完成后释放旧业务挂载。Directory 候选用复制的状态校验写绑定和归档目标，挂载失败无需回写原目录。关闭背景 Directory 在脏确认后只释放该实例，活动关闭交由宿主准备后继。旧 Story 启动入口仍负责从本地读取历史数据和初次恢复，专用表单的文件写入由 0456 跟踪。

真实工作台回归覆盖 Story 挂载失败保留原标签和 DOM、两个标签共享文档且恢复各自选中节点和滚动、Directory 背景关闭取消及确认、Story 与 Directory 往返。新增断言随集成测试入库。
