# Task 1215 · 提取集合、支付与条件编辑的公共行为

状态：待验收

## 1. 任务目标与范围

只共享集合选择、插入、移除、排序、资源行与条件编辑交互。方案层级、条件语义、功能类型与写回归领域所有。

## 2. 当前实现与调查入口

story-editor/neo-collection.ts、统一条件与效果编辑器、workspace/neo-world-service-rows.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

用默认区域和默认地点、开局资源与设施支付、Entry 与地点条件验证。先复用已存在的重叠成果，保留不支持排序或删除的约束。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1213、1214。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

改第二个同类条目后重排、取消和重开，不影响兄弟项；金额错误不丢其他方案。无需通用表单语言。

## 6. 工作项

- [x] 提取集合、支付与条件编辑的公共行为，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

使用共同集合/Navi/条件和资源行，保留各业务支付方案、升级与功能语义；实际默认名单与 Spot 支付回归已通过部分样本。复合进入效果/触发组等不能等同纯 effect 集合，继续由领域能力和页面接入。


追加 neo-world-rules 专业组合：Init/Area 进入效果、Init 触发器接入统一 typed collection 写入及现有条件/效果弹窗。neoias-rules-v3 真浏览器零错误，实际新增、修改 first/once、条件确认/取消、效果回读、触发器资源选择、上下移、删除恢复原列表及历史禁写；neo-world-host.test.ts 实际回归通过、全仓 tsc PASS。既有 trigger 局部 ID 固定，新条目由作者集合生成稳定局部 ID。主题内联、presentation、extra 仍按独立需求，不冒充本段完成。

第二检查点（2026-12-30）：Reveal 列表共用现存条件工具、同一领域合法性；Init/Spot、Item/Enhancement/Shop 接实际命令。复合能力全量组合仍保留待验。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：实际共享支付列表与 ValueExpression：父草稿别行未确认值保留，子取消/确认不写作者，非法来源拒绝，父确认一批提交，导航后旧窗口无法写。共同现行 ModalManager 和原领域写入，不新增框架。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
