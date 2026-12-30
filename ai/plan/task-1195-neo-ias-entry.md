# Task 1195 · 沿用 Entry 双栏装配与主栏 SwitchTabs

状态：待验收

## 1. 任务目标与范围

直接复用现有列服务与 SwitchTabs。将两端确有重复的列装配提取为小型中性组合，Entry 与 IAS 实际调用。保留各自的文档状态和动作，不构造假的 StoryEditorState。

## 2. 当前实现与调查入口

createNeoEntryColumns 使用 baseColumn、switchTabs(ctx, 'center', …)、renderOverlayViewport 与 bindOverlayScrollbars。旧 worldNeoInspector 将页签写进右栏正文。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

主栏标题后接页签，正文只挂当前 tabpanel。右栏独立滚动且无属性／关系切换。沿用现有实例记忆、可访问名称、键盘、绑定与销毁机制。先接世界线基本页和一页真实集合。

## 4. 依赖与施工边界

前置任务为1194。先用世界线真文档贯通，不批量复制。。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

实际切页不重建整个工作台，不触发保存，不产生第二份稿件。检查两个实例、键盘切换、焦点及滚动。附 Entry 与试点同尺寸实机对照；未经验证不得复制到 Area 和 Spot。

## 6. 工作项

- [x] 沿用 Entry 双栏装配与主栏 SwitchTabs，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

Entry 与 IAS 实际共用 neoDocumentColumns 及 SwitchTabs、OverlayScrollbar；Edge 真实四页和返回，切页不发写入。独立键盘/焦点/滚动完整组合仍待核查。

第二检查点（2026-12-30）：实际 Edge 的窄栏、中文组合输入、键盘切页、快速 Classic→NEO 和原实例保留已补过；结合首轮同尺寸对照、无整工作台重建、Entry 独立滚动证据，转待人工验收。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
