# Task 1412 · 让当前气泡和行为自身显示蓄力

状态：待验收

R05 · [[ai/initiatives/afterclass-roam-flow/README|R04–R08 流内推进与行为演出]] · 前置 1410、1411。

## 目标与入口

conversation-ui.ts 的 clickControl、updateRoamInput 与 main.ts 的同节点快速更新分支目前只更新输入器。roaming-ui.ts 的 roamClickView 负责按钮文案。

## 交付

在流内激活唯一目标。气泡、旁白、物品、选项或行动各自使用低透明度填充，蓄满恢复历史样式。共用节点进度更新按钮和流内焦点，按钮只留动词与计数。顶部只留地点或原有对峙信息。

## 接入与迁移

快速路径和完整重绘共用同一读数，禁止每击新增消息。以稳定身份匹配，历史截断和同名行为不串行。回读保持锚点和未读数，回到最新恢复焦点。减少动态效果时保留静态进度，填充层不拦截交互。

## 验收

真实鼠标停在按钮连续点击，核对两处进度逐击一致、旧行不再填充、无跳滚。复验头像私聊、长文字、历史回看、窄屏及普通 Story 和 Trip 不受影响。

范围限 prototypes/afterclass。遵循 [[ai/initiatives/afterclass-roam-flow/README|共同裁定与节奏表]]。从实际调用方验证，记录测试入口、修订、异常与未覆盖项。保留并行改动。

## 施工记录

产品检查点 `c164d8dd`。流内稳定焦点、按钮同步快路径、旧行不串填充；实机固定鼠标 52 次，进度逐击相同、恢复及回读锚点通过。

完整证据与未验项：[[ai/initiatives/afterclass-roam-verification/delivery|R04–R11 交付报告]]。
