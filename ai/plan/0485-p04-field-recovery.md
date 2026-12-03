# 0485 / P04 · 字段自动保存与重启恢复

状态：字段恢复管线已接通。

## 目标行为

在 A Spot 表单输入 - → 自动保存恢复项 → 重开表单显示 - 和待修正状态 → 同路径 JSON 仍展示实际字节 → 修正输入后提交文件并清除。处理 compositionend、仍聚焦输入、关闭和重试。

## 当前实现

working-copy.ts 的 WorkingFieldInput 与正文差量放同一副本；world-browser.ts 和通用声明编辑器提交输入。UIController 在离开/隐藏时已有保存衔接。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

恢复项绑定包、路径、声明、字段、基础文件版本。输入 - 增加辅助版本，文件头和 JSON 不变。合法值提交与辅助项清除同事务。

world-browser.ts、pack-working-definitions.ts、pack-working-files.ts、controller.ts 的取输入与关闭保存，pack-storage.ts 的恢复项。实测输入地址不能唯一解析时显示冲突。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P03。完成后首链能处理最后的聚焦文本和非法中间值。

## 失败与重试

恢复项保存失败时保留当前原文。字节提交失败不清除已持久化项。跨标签变更同路径时重新定位或显示冲突，禁止用过期输入自动覆写。

## 独立验收

真实存储和独立启动中回读 -；B 无辅助项。修正后 r+1、旧输入已清除；注入事务 abort 时仍是旧文件／恢复项；两窗口 auxiliaryVersion 竞态拒绝过期更新。

## 工作项

- [x] 包内辅助项与正文文件共同进入保存队列。
- [x] Chromium 验证非法输入持久化、重开恢复，以及修正时一并清除。

## 施工记录

包文件会话把字段原文、原值和明确的地址映射到作者辅助项。Chromium 用例在 Spot 已保存 r1 后输入 `-`，确认只有辅助版本递增；新连接及 Runtime 重开后读回原文，修正后正文进 r2 并清除辅助项。JSON 面板仍显示实际文件；同路径有待修正输入时保留只读状态。World 与 JSON 处理 compositionend 后的输入，真实输入法交互保留在后续验收。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
