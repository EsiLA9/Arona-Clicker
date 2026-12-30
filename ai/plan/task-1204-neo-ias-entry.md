# Task 1204 · 按 StoryEntry 对照实机验收与无损回读

状态：待验收

## 1. 任务目标与范围

逐页比较 Entry 和三类 IAS 的标题、SwitchTabs、身份、字段、集合、引用、右栏、弹层、只读与滚动。功能、视觉、代码复用和数据安全分别裁定。

## 2. 当前实现与调查入口

复用 1193 的同一基准、1194 能力清单与 1198 试点。按实际工作副本验证，不能用测试夹具代替产品入口。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

从设置进入高级编辑器，走世界线→区域→地点→强化并返回，另走故事和地图。改费用、名单和第二条功能，保存导出重新读入。录制窄栏、键盘、中文输入、失败和历史态。执行 npm test 定向回归、类型与文档检查。

## 4. 依赖与施工边界

前置任务为1203。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

提交同尺寸整屏对照、核心动作录像或连续截图、真实调用表、字段差异和未验项。主编辑仍在右边、原表单换皮、操作丢失或仅靠 CSS 模仿均判返工。实机缺证不得声称视觉通过，不代签归档。

## 6. 工作项

- [x] 按 StoryEntry 对照实机验收与无损回读，标明 Entry 对应实现及 IAS 接入位置
- [x] 按验收标准逐项记录证据与偏差

## 7. 施工记录

Edge 同尺寸 final-*.png 共13张、无 pageerror；Init=base:init:schale_office、Area=base:area:schale_main、Spot=base:spot:field_work 导出工作归档内容逐字节一致，见 .test-artifacts/neo-ias-baseline-1230/implementation.json。新公共样式、实际 Navi、默认列表、历史态、功能页可供阶段手工体验。全链失败/键盘等未验项不代签。

第二检查点（2026-12-30）：新增真实视觉/失败与窄栏证据，全链归档和独立截图已存；具体未覆盖组合在第二检查点保留，负责人仍需审查画面与产品语义。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
