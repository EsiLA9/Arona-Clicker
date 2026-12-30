# Task 1198 · 重建世界线主栏与默认区域编辑

状态：待验收

## 1. 任务目标与范围

基本信息编辑名称、描述、主题等。开局设置放开场故事与开启费用。默认区域负责有序名单。触发与揭示承接已有进入效果、触发及揭示能力。

## 2. 当前实现与调查入口

runtime-editor/neo-world-defaults.ts、world-browser.ts 的 worldWorkingLists 与 InitDef。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

按 Entry 的业务分组重排，引用走 Navi，资源与默认区域用已有集合交互。右侧所属区域由 Area.initId 反查。默认名单增删只改 defaultAreas。复杂字段依照 1194 实现当前需要的动作或明确后置。

## 4. 依赖与施工边界

前置任务为1196、1197。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

打开夏莱办公室先见身份与基本编辑。加入非默认区域、移出、修复断链、打开故事再返回。确认归属未改、名单顺序及未触碰效果完整。提交四页和 Entry 对照，作为后两类页面基准。

## 6. 工作项

- [x] 重建世界线主栏与默认区域编辑，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

Init 主栏基本／开局／默认区域／触发与揭示已接。真实默认 Area 加入/移出，改名及文件归档对照通过；复合 enterEffects、triggers 等尚未构造专用写入口，保留声明。


追加 neo-world-rules 专业组合：Init/Area 进入效果、Init 触发器接入统一 typed collection 写入及现有条件/效果弹窗。neoias-rules-v3 真浏览器零错误，实际新增、修改 first/once、条件确认/取消、效果回读、触发器资源选择、上下移、删除恢复原列表及历史禁写；neo-world-host.test.ts 实际回归通过、全仓 tsc PASS。既有 trigger 局部 ID 固定，新条目由作者集合生成稳定局部 ID。主题内联、presentation、extra 仍按独立需求，不冒充本段完成。

第二检查点（2026-12-30）：补内联 Theme、Presentation 与源图片实际写入/删除保护、失败重试和窄屏键盘；默认区域断链修复组合尚需逐条人工验收。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：真实 Init 孤儿默认条目移除、实际拥有区域加入/移除与取消；归属和其他实体字节不变、跳转返回同实例，主题/表现/触发保留。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
