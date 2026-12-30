# Task 1196 · 复用身份预览、文档动作与字段交互

状态：待验收

## 1. 任务目标与范围

基本信息开头复刻 Entry 的身份预览及其与名称、说明的层次。共用可分离呈现，真实类型、图像与名称来自 IAS。无图按既有缺省处理，不编造渠道、渐变、头像或 ID。

## 2. 当前实现与调查入口

view.ts 中 renderStoryCardOverview 的调用、authoring-view.ts、neo-fields.ts、neo-navi.ts 和 world-browser-bindings.ts。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

逐项接入现有文本、长文本、枚举、布尔、引用和集合操作。对照 Entry 的编辑、取消、只读原因、Navi 与高级选择。保存、删除按现行权限归位，IAS 改 ID 和声明复制另案处理，不在每页追加操作尾巴。

## 4. 依赖与施工边界

前置任务为1195。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

改名后预览和身份同步，取消或非法输入不污染稿件。资源断链可辨认并能修正。对照 Entry 完成同一操作，入口、反馈和退出方式一致。不能仅复用外层类名。

## 6. 工作项

- [x] 复用身份预览、文档动作与字段交互，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

共同身份与正文字段实际接通：Init/Area/Spot 名称、说明、已有资源引用使用 neoIdentityOverview、neoControls、同一 Navi。实际 Init 名称变化同步右栏、取消未写。ID 改名、声明复制明确另案，未施工。

第二检查点（2026-12-30）：复用真实目录/高级选择器与作者资源预览。neoias-visuals-v4 实际选取作者图片、写回引用并看到实际图像；修复身份图片过大，卡高小于100px。原身份/改名/取消数据边界已有验证。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
