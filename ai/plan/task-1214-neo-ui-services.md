# Task 1214 · 复用引用选择、关系卡与导航交互

状态：待验收

## 1. 任务目标与范围

统一引用输入、候选、确认、清除、跳转、缺失说明和关系行。保留字段是否必填、候选范围和业务标签差异。

## 2. 当前实现与调查入口

story-editor/neo-reference.ts、neo-navi.ts、workspace/neo-author-relations.ts 与 shared/neo-relation-card.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

抽离 Story 专用上下文，接 Entry→Story 与 Area→导航图。右栏反查复用解析和呈现；绑定按文档切换释放，取消恢复焦点。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1212、1209，对应 1197。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

历史可查不可改。相同目标多处引用独立定位。快速换实例、取消、失效候选不误写。无新的浮层体系。

## 6. 工作项

- [x] 复用引用选择、关系卡与导航交互，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

Entry 与 IAS 实际公共 Navi + 作者索引 + 关系卡，候选使用当前作者 owner/dependency；真实取消、输入法、来源权限、引用定位专项已验证。其余实体批量消费者及全量 stale/焦点回归仍待确认。

第二检查点（2026-12-30）：共用 Navi 接实际目录及作者资源预览；未采用作者包、关系跨实例和损坏/恢复真实浏览器证据；现有引用定位、历史保护定向测试。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
