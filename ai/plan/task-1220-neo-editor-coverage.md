# Task 1220 · 复核已有专页并清除混合路径

状态：待验收

## 1. 任务目标与范围

逐项核对支持声明与实际内容。清除仍通过旧字段排列、旧绑定或隐式先开 Story 才能正常工作的混合实现。保留画布、图像与演出专用工作流。

## 2. 当前实现与调查入口

entity-workbench.ts 的 areaMaps、pics、enhancements、items、colorEquipments，Story、Entry 与 IAS 交付。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

按共用能力改接物品、强化、色彩装备，验证效果条件、图片与引用。复用 IAS 最新验收，不重复重建。对每页直接冷启动并切历史与恢复。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

逐表落实底表中的工具组合。对可选字段验证从无到有及移除，集合要能定位单项、增删和按语义排序，分支切换先校验完整候选再原子提交。无法确认的业务语义标为待裁定，不伪造写入口。提交已实现、需补命令、只读及放弃项清单。

## 4. 依赖与施工边界

前置与协作要求为1216；IAS 部分接 1204。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

每个专页可独立打开和退出，编辑、保存、删除保护及预览不退化。没有仅靠 neo-controls 包裹原表单的交付。

## 6. 工作项

- [x] 复核已有专页并清除混合路径，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

保留已有 Map/Pic/Enhancement/ColorEquipment 专页与原画布/图片功能，未整套重写。新增普通实体不以旧 form 为主体，共享字段/分栏和真实索引。专页中剩余混合旧内容与全部浏览器覆盖尚待审查。


后续专业段：全部36根的实际 NEO 页面打开、无页面异常。培养曲线与 Enhancement 真实 Edge 专项通过；Gacha/GameplayB 真实 Chrome 已验明确入口/数值/禁止误写；Theme/ColorEquipment 专项实际未采用工作副本、历史与领域校验通过（非独立Chrome视觉）。详细成员范围/缺口见 [[ai/initiatives/neo-editor-coverage/round-handoff|本轮交接]]。不将入口打开等同全部能力。

第二检查点（2026-12-30）：Enhancement 已共享 Reveal，保留真实专页。其 Theme/Presentation 尚需同源 typed commit，拒绝 raw兼容套壳；其他专页的联合删除/预览门槛继续复验。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：Enhancement 新主题与表现专业页经统一 typed member，实际未采用B rev=head6，创建/编辑/非法拒绝/历史只读及回读、其他强化字段不变；其他现有专页的用户验收仍由负责人。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
