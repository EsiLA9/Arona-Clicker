# Task 1213 · 统一身份预览、字段和文档动作

状态：待验收

## 1. 任务目标与范围

分离身份预览呈现、名称和资源输入、只读原因、危险操作及错误反馈。业务文案与支持哪些动作由实体决定。

## 2. 当前实现与调查入口

components/shared/neo-controls.ts、renderStoryCardOverview、story-editor/neo-fields.ts、workspace/pic-identity.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

接入 Entry 与世界线，检查输入法、取消、断链、禁用与权限变化。将确实公共的基础样式移至公共加载路径，不携带剧情渠道或默认头像。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1212、1208，对应 1196。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

两页动作位置与反馈一致。缺图、未知值和无操作权限不伪造内容。保存只经管理层，切换对象后旧按钮失效。

## 6. 工作项

- [x] 统一身份预览、字段和文档动作，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

neo-document-identity 从实际 Entry 概览提取，使用已有 neoControls；不携带剧情渠道、头像或运行 registry。IAS 接入公共身份；Navi 增加 IME 组合输入处理，真实 NEO Entry 测试通过，等待 IAS 视觉与权限联合校验。

第二检查点（2026-12-30）：真实共享身份的源图、图高、选择/失效禁写、回执和失败反馈；没有额外正常态顶部保存键，失败入口复用现有作者保存。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
