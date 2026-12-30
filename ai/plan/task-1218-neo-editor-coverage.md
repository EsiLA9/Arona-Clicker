# Task 1218 · 接管角色、玩法与经济实体

状态：待验收

## 1. 任务目标与范围

逐项接管角色、变体、人物、演出档案、培养、装备、爱用品、专武、特质、玩法地图、掉落表、商店和招募池。物品专页由 1220 核对。

## 2. 当前实现与调查入口

entity-routes.ts 的 characters、economy、world.maps 和各实际提供者。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

按 1205 表核定每项原能力与新组合，复用 1217。区分 gameplay map 与 AreaMap，保留合法目标筛选、价格和复合字段结构，不新增玩法。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

逐表落实底表中的工具组合。对可选字段验证从无到有及移除，集合要能定位单项、增删和按语义排序，分支切换先校验完整候选再原子提交。无法确认的业务语义标为待裁定，不伪造写入口。提交已实现、需补命令、只读及放弃项清单。

## 4. 依赖与施工边界

前置与协作要求为1217。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

每项可达入口有实测记录。每类写入模型至少一例保存重开，断链与历史各核一次。角色变体、商店引用、玩法地图不得串表。

## 6. 工作项

- [x] 接管角色、玩法与经济实体，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

陆续接入角色、差分、人物、Gear、爱用品、专武、Traits、Shop 分区、Drop Table 等明确成员。Gear 层级数值真实 DOM 修改及非法拒绝通过；集中校验保护装备等级范围、商品占用分区、掉落范围、被动池循环。完整装备成长成本、商品 offer/price/stock、角色成长/培养配置及玩法地图复杂字段尚未全部完成。


后续专业段：全部36根的实际 NEO 页面打开、无页面异常。培养曲线与 Enhancement 真实 Edge 专项通过；Gacha/GameplayB 真实 Chrome 已验明确入口/数值/禁止误写；Theme/ColorEquipment 专项实际未采用工作副本、历史与领域校验通过（非独立Chrome视觉）。详细成员范围/缺口见 [[ai/initiatives/neo-editor-coverage/round-handoff|本轮交接]]。不将入口打开等同全部能力。

第二检查点（2026-12-30）：补齐独立角色成长、Gameplay B 深层结构、Shop购买约束/交易奖励/揭示。真 Edge fieldTrip r20持久回读、历史只读、非法/引用不写、无页面异常；仍需逐业务模型/复杂效果人工验收。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：实际角色Shiroko新技能、非法0拒绝、等级12、费用0及效果2，历史只读、其他槽与运行不变。Gameplay B 专业图 r20回读证据沿用；全部当前顶层成员和实际业务操作逐项核对，进一步复合样例由负责人验收。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
