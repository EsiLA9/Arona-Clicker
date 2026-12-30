# Task 1194 · 重排三页字段与右侧服务并制作对照稿

状态：待验收

## 1. 任务目标与范围

按专题固定页签将每个现行需求内的动作和字段指定到唯一主栏入口，右侧只标辅助服务。逐项映射到 Entry 的控件、反馈、实际调用者与写回路径。

## 2. 当前实现与调查入口

对照 world-browser.ts 的 renderWorldWorkingFields、world-edit-model.ts、create-world-*-edits.ts 和现行 world.ts。旧 1159、1189 仅供查漏。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

先按 Entry 结构制作三页基本信息、世界线默认区域、地点多功能详情的同尺寸样稿。补右栏有关系与空关系、历史态。对照旧版列出迁移、明确取消、无对应项及理由。

## 4. 依赖与施工边界

前置任务为1193。设计交付前禁止铺生产页面。。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

将样稿与映射表回填专题。能从图上找到第一处可编辑内容、当前页、跳转和返回。没有右侧主表单、跨页重复输入或无意义占位。自查达标才进入 1195，缺少对照证据不得自行放行。

## 6. 工作项

- [x] 重排三页字段与右侧服务并制作对照稿，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

实机基准、现行能力清单及 IAS 逐页组合已记录于 [[ai/initiatives/editor-capabilities/current-baseline|本轮基准与接管清单]]。17 张同尺寸图与 trace、样稿见 .test-artifacts/neo-ias-baseline-1230。Edge 159 独立作者副本，无 pageerror；基准使用已采用编辑副本，未采用作者读取另由1207验证。未把旧形式列为继承义务。
