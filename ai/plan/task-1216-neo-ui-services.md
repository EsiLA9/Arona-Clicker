# Task 1216 · 以 Entry 和 IAS 验收公共组合并发布指引

状态：待验收

## 1. 任务目标与范围

发布常驻的 NEO 开发入口，写清正确导入、页面组合、生命周期、样式依赖和扩展范例，避免新功能从旧页面复制。

## 2. 当前实现与调查入口

StoryEntry、Init 实际进口和 utilities/surface-styles.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

先开 Init 再开 Entry，反向再跑。对比截图、事件、读写和加载顺序。将公共出口落到现有合适模块，移除两份重复实现；更新常驻指引的可发现链接。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1210、1215、1198。已有试点合并验收。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

新增一段现有类型字段可直接组合，不改引擎或扩充全局分支。组件不反向导入业务控制器，页面无需给 Story 注册假文档。

## 6. 工作项

- [x] 以 Entry 和 IAS 验收公共组合并发布指引，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

新增常驻入口 ai/guide/neo-editor-composition.md，并从 datapack-schema context pack 链接。实际 Entry 与 Init 共用组合；真实截图与工作副本测试已有证据，剩余联合失效、两向启动与完整试点成员尚未闭环。

第二检查点（2026-12-30）：既有组合指引现获真实 Theme/Presentation 与 Reveal 的多个消费者复用样本；联合失败、返回、真实键盘/窄栏验证。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
