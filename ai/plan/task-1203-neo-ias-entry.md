# Task 1203 · 拆除旧 IAS 的 NEO 分栏和重复绑定

状态：待验收

## 1. 任务目标与范围

逐一核对新入口已接管的职责，删除只服务旧 IAS NEO 的分栏、属性页、功能右栏详情、重复模板、遗留监听和样式。按当前需求保留数据服务，旧页面可直接删除。

## 2. 当前实现与调查入口

world-browser.ts 中 splitWorldPage、worldNeoInspector、worldInspectorTabs、WorldFieldSection 与旧 properties、center 分支及相关绑定和样式。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

从实例注册追到最终列，检查隐藏 DOM、旧选择器、残留状态及测试。更新仅冻结旧布局的断言，改测可观察的切页、写回和返回行为。禁止加兼容开关让旧断言继续通过。

## 4. 依赖与施工边界

前置任务为1202。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

列出移除与保留清单。每次操作仅提交一次，无隐藏旧视图或重复监听。StoryEntry、Enhancement、Map 未被误改，IAS 当前承诺已实现。新路径不依靠历史任务文件。

## 6. 工作项

- [x] 拆除旧 IAS 的 NEO 分栏和重复绑定，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

移除 IAS 的旧 NEO inspector.page 分栏与重复挂载，真实新主栏组成，旧 Classic 全局切换仍待1223门槛，不提前清退。

第二检查点（2026-12-30）：共享控件受旧 IAS select handler 意外重置的真实 bug 已修，绑定只处理自身字段。保留 Classic 专用旧路径直至1223，逐事件唯一提交仍保留门槛核查。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：真实隔离验收每项合法操作 revision恰+1，最终14/14，无重复监听／隐形写回。原 Classic 保留待1223门槛，不应当提前清除。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
