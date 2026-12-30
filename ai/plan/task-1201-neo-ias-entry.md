# Task 1201 · 重建地点功能集合与就地详情

状态：待验收

## 1. 任务目标与范围

在主栏功能页按 Entry 集合方式展示自身声明。选中后在同一主栏进入详情，沿用现有二级返回。类型、条件、目标和专属参数按真实分支编辑。卡池按实际字段作用域放置，不能误归某条功能。

## 2. 当前实现与调查入口

renderWorkingSpotFunctions、renderWorkingSpotPools、neo-world-service-rows.ts、story-editor/neo-collection.ts 及原 worldNeoInspector 的 selectedFunction。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

按现行功能定义接入修改命令。保留同类多项、未知分支、重排和取消。用稳定声明身份处理切换，不能凭显示名或排序复用旧绑定。外部强化提供的内容只呈现可证实来源。

## 4. 依赖与施工边界

前置任务为1200。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

编辑第二个同类功能、切页、返回、重排、删除和取消。右栏始终保留地点身份与关系。未选条目及卡池不变，运行时追加功能不写回地点。

## 6. 工作项

- [x] 重建地点功能集合与就地详情，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

Spot 功能列表与就地详情不再挤在右栏，使用既有 functionality 数据与真实 id/index 身份，实际浏览器打开/返回。二者独立修改及重排等完整组合仍待验证。

第二检查点（2026-12-30）：规则 Reveal 控件已共享，历史只读/模式切换已核；地点功能的全部同类排序、删除及取消组合保留待验。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：真实第二同类 linearYield 修改、条件取消、重排保持选中身份、返回和删除；其他功能、支付、未知字段和运行状态不变。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
