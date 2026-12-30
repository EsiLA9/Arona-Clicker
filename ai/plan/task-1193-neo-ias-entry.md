# Task 1193 · 实录 StoryEntry 与 IAS 的操作差异

状态：待处理

## 1. 任务目标与范围

建立可复看的标杆。记录基本信息、奖励信息、详细门控、编排与归属四页实际分别提供什么，区分可编辑字段、身份预览和辅助服务。

## 2. 当前实现与调查入口

src/ui/story-editor/view.ts 的 createNeoEntryColumns、authoring-view.ts 的 renderStoryEntryFields 与 tests/ui/workspace/neo-entry.test.ts。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

在真实工作副本同主题同栏宽录制首次打开、切页、改名、选择引用、取消、编辑集合、打开关系再返回、切历史。随后对 Init、Area、Spot 做相同动作。追到实际渲染、绑定、写回、释放符号。

## 4. 依赖与施工边界

前置任务为无。只读调查，先看 Entry 再看 IAS。。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

交付整屏并排截图和操作差异表。逐项注明照搬的结构、需替换的业务内容及必须退出的旧模式。仅阅读样式或原验收报告不能放行。

## 6. 工作项

- [ ] 实录 StoryEntry 与 IAS 的操作差异，标明 Entry 对应实现及 IAS 接入位置
- [ ] 按验收标准逐项记录证据与偏差

## 7. 施工记录

待施工。
