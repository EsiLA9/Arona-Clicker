# Task 1212 · 提取双栏装配、主栏页签与视口生命周期

状态：待验收

## 1. 任务目标与范围

公共组合管理列标题、主栏 SwitchTabs、活动正文、独立滚动和释放；页签内容与右侧服务由领域页提供。Map、Story 画布保留专用组合。

## 2. 当前实现与调查入口

createNeoEntryColumns、components/shared/switch-tabs.ts、renderOverlayViewport、bindOverlayScrollbars。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

先检查 1195 已提取部分，再从 Entry 与 Init 的重合装配消除重复。复用原有列规范，提供绑定解除与上下文更新，不要求通用组件接收 StoryEditorState。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1211、1207，与 1195 共用成果。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

切页只挂活动正文，焦点、键盘、栏宽和返回正常。首次从 IAS 打开无需先访问 Story。两个消费者引用同一实现。

## 6. 工作项

- [x] 提取双栏装配、主栏页签与视口生命周期，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

已提取 neo-document-columns，Entry 与 IAS 多个页面实际调用；切页只挂活动正文，独立 OverlayScrollbar 绑定释放。neo-management-final 中 Entry 独立 tab scroll 回归通过；IAS 浏览器复验进行中。

第二检查点（2026-12-30）：真实 Entry 和 IAS 双消费者已核，新增窄栏、键盘、中文输入、快速模式往返、视图与数据独立。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
