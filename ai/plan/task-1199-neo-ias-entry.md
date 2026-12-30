# Task 1199 · 重建区域主栏与地点、导航编辑

状态：待验收

## 1. 任务目标与范围

基本信息含封面、主题和所属世界线。默认地点编辑 defaultSpots。导航与相邻编辑 navigationMapId 和单向相邻。进入与揭示呈现原有条件、进入效果与发现规则。

## 2. 当前实现与调查入口

runtime-editor/neo-world-area.ts、neo-world-defaults.ts、create-world-area-edits.ts 与 AreaDef。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

复用世界线集合与 Entry 引用控件，候选按当前作者来源限定。导航图可跳往已有地图编辑器。地点反查留在右侧。变更归属时沿用原校验与冲突反馈。

## 4. 依赖与施工边界

前置任务为1198 试点合格。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

改导航图、取消改归属、移出默认地点并返回，检查旧新反查和保存差异。不得写地点文件或自动添加反向边。地图不可用时仍可查看并修正现有引用。

## 6. 工作项

- [x] 重建区域主栏与地点、导航编辑，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

Area 基本／默认地点／导航与相邻／进入与揭示布局重建，真实作者引用、导航、条件与已有集合功能接入。进入效果复合编辑及全部回读样本仍待验证。


追加 neo-world-rules 专业组合：Init/Area 进入效果、Init 触发器接入统一 typed collection 写入及现有条件/效果弹窗。neoias-rules-v3 真浏览器零错误，实际新增、修改 first/once、条件确认/取消、效果回读、触发器资源选择、上下移、删除恢复原列表及历史禁写；neo-world-host.test.ts 实际回归通过、全仓 tsc PASS。既有 trigger 局部 ID 固定，新条目由作者集合生成稳定局部 ID。主题内联、presentation、extra 仍按独立需求，不冒充本段完成。

第二检查点（2026-12-30）：共享 Theme/Presentation/Navi 已真实接通，真实 Init 与 Area 跨页故障恢复证据新增；导航、默认地点的各异常组合仍保留待验。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：真实 Area 默认 Spot 加/移、邻接修改、地图选择取消和真实关系跳转；仅本 Area 文件变化，不写 Spot，保留所属 Init。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
