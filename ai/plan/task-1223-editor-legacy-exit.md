# Task 1223 · 核验现行必需能力与可见入口

状态：进行中

## 1. 任务目标与范围

只验收现行承诺。按已交付、明确取消、后置未开放、当前阻断分类。原版独占不是阻断条件。

## 2. 当前实现与调查入口

按 1205 的全入口表逐项复验，核对 editor-workbench.ts 的 supportsNeo、projectActive、工具绑定及 Ribbon。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

在不使用旧界面的环境走当前工具与样本。核对每个可见入口有真实页面或可恢复的来源错误；未计划能力从菜单、恢复、跳转中退出或给明确原因。不得借后置取消既定必需能力。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-legacy-exit/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1218、1219、1220、1221、1222。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

当前必需链路可用，无空白、越权、误写、丢稿或自动采用。旧 UI 缺失、旧草稿不可读、旧偏好失效均不阻断。达标后撤全局开关。

## 6. 工作项

- [ ] 核验现行必需能力与可见入口，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

未达切换门槛。当前已接通 Story/Entry、IAS、普通实体的一部分、已有 Map/Pic、配置及文本；复杂嵌套业务字段、部分工具/目录与预览、来源恢复退出需继续核实。保持当前选择开关，不提前退役旧 UI；不把后续施工伪装为取消既定需求。


入口层最新实机检查：实际 Base 作者副本25种，其他已载入 gameplay/development 包6种，隔离新建最小合规作者声明5种，共36个 Datapack array roots 均可通过实际 NEO 打开、非空，无 pageerror；三类配置另有实测。完整证据见 [[ai/initiatives/neo-editor-coverage/current-coverage|当前接管检查点]] 与 .test-artifacts/neo-coverage-{open,other,fixtures}-result.json。此结果只证明真实入口，不表示复杂字段都可写；1222 保持受阻、本轮不执行物理退役，故不可撤开关。

第二检查点（2026-12-30）：1222按负责人新增裁定继续暂停，剩余复杂成员及最终综合验收尚不满足门槛，不强制 NEO 或撤旧开关。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
