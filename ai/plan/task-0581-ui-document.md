# Task 0581 · 一个声明文档与多个独立视图

状态：待验收

## 1. 任务目标与范围

同一声明多开共享内容，选区和未结束输入互不覆盖。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

EditorBrowseInstances、Story workspace-session 与 entity-document 的文档种子和草稿有不同寿命。

- `src/ui/workspace/editor-browse-instances.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`
- `src/ui/story-editor/workspace-session.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-document.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

明确文件是持久化单位，声明是编辑目标，实例是一个视图。按记录与声明身份复用文档。无键坏稿按文件位置打开修复视图，多解不得自动合并。

文档引用工作副本的已受理值，视图只留局部输入、光标和滚动。另一处提交触及当前未结束字段时保留本地输入并显示冲突，不能以广播覆盖。

## 4. 施工方案

让 Story 与物品先接同一打开、分离和最后释放路径，撤销各标签复制的可写正文与旧地址猜测。保留工作稿，即使所有视图已关闭。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]、[[ai/plan/task-0562-engine-write|0562]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0588-ui-receipt|0588]]。

## 6. 验收标准

同声明双开，一处提交另一处更新且选区不跳；同名异包不串。关闭后台标签不丢前台输入，移动后旧路径不能劫持实例。

定向回归运行 `npm test -- tests/ui/workspace/entity-document-views.test.ts tests/engineering-modularization/entity-document.test.ts tests/engineering-modularization/entity-files.test.ts tests/ui/workspace/editor-frame-geometry.test.ts`。原规划中的测试文件在本基线未跟踪，不计作验收证据。

## 7. 工作项

- [x] 统一文档复用与视图分离。
- [x] 验证并发输入和最后一个视图退出。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

实体浏览实例只持声明身份 `[recordId, table, key]`、当前视图选择和未提交文本。打开和渲染从当前工作副本的唯一声明读取，确认写入时再查当前精确副本并验证文件位置。不同字段可重基线；同字段旧值、旧文件位置或**已观察到**缺失、移位、多解的声明不能静默覆盖，新旧值和未提交文本继续可见。丢弃或明确采用最新基线均是视图操作；已失去原地址的输入只能丢弃，不能重基线到替身。后台标签关闭无需重新挂载前台，关闭最后视图不删除工作文件。

接收同一个工作副本的发布通知时就记下缺失/地址变化，不等索引异步读回，以免同一帧内的删除与重建被合并。未发布或在工作台会话之外发生的中间历史不在观察范围内；这不是通用 ABA 或数据库唯一声明的代次服务。

本轮 Chromium 复审还发现，文件已发布而新索引未到时，旧表单被替换，旧绑定收到保存结果后无法报告「已保存」。现在这段间隔直接在当前不可变副本定位唯一声明，不用旧索引假装成功。真正保存完成才通知仍活动的同一视图；新的输入或保存操作会使旧回执失去更新提示的资格。原固定用例已按实际作者文件路径复验保存和读回。

文件驱动的 Story、Entry、World 保留各自领域编辑行为及 0562 受理边界，不向工作台再复制正文。Story 标签的发送方、未发送正文与定位面板选择归各自标签；共享文件的已受理变更不属于标签草稿。无法定位、多解及旧路径保持拒绝，不自动猜另一个声明。工具栏刷新观察当前视图和记录；切换/卸载撤销观察。

已验证实体真实打开、复制、后台关闭、焦点保留、两个视图的冲突与已提交值，另有工作文件对账及跨包/旧地址写入负对照。未把假 DOM 自动化记作实际浏览器，也不在本任务迁移旧浏览夹具、变更持久化回执或重写领域字段（后续 0587–0589）。
