# Task 0938 · 角色、成长、装备与结算

状态：待验收

## 1. 任务目标与范围

让多种玩法消费一致的角色事实，并隔离成长规则与写入。

## 2. 当前实现

character-system、roster-system、variant-training-service、star-settlement、progression 下装备和强化服务被多个玩法消费。

主责索引 0938 共 46 条。基准路径样本 `src/arona-clicker/content/character/affection-content.ts`、`src/arona-clicker/content/character/bond-content.ts`、`src/arona-clicker/content/character/chara-profiles.ts`。关联验证样本 `tests/engine/progression/global-enhancement.test.ts`、`tests/engineering-modularization/character-global-statistics.test.ts`。

## 3. 目标设计

角色身份、变体、名册、成长和装备规则独立可读。结算计划与写入入口分离，统计与显示通过投影访问。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿招募、重复转化、培养、穿戴与强化追依赖。合并同一事实的重复来源，保留资格、公开范围和世界归属。避免通过全局注册表代替显式能力。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0937，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

star-settlement、character-global-statistics 与 player-character-collection 等通过。验证同名不同变体、锁定、跨轮和读档后的结算结果。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿招募、重复转化、培养、穿戴与强化追依赖。
- [x] star-settlement、character-global-statistics 与 player-character-collection 等通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 真实招募/重复转化链仍由 Gacha 结算和 `StateMutationService.acquireCharacter` / character-history 持有；角色原型、变体 ID、来源胜者身份、世界级/跨世界 roster 和 accountFacts 统计不是同一份键，保留其各自事实。`RosterSystem`、`CharacterAvailabilityService`、`CharaProfileService`、`chara-profile-resolver`、`ColorEquipmentSystem`、`GearSystem` 的输入缩至实际定义视图，继续使用实时 adopted registry 的同一事实，不复制数据。`GearSystem` 只读显式 state，移除未使用的 getState 注入并更新真实 wiring。
- 装备正式入口 `GameCommands.equipGear/feedGearExp/upgradeGearTier` → 工作副本 StateMutationService → 新 `gear-rules.ts` 的纯计划（tier、消耗、值成长与当前 tier 效果），计划仅返回新 progress 与材料支付项目。实质写入、实际扣除、记录角色历史、事件、必要反应与事务回滚仍由 StateMutationService 负责。只读 GearSystem 消费同一 tier/effects 规则，装备显示原始材料逐行成本、提交合并同 ID 数量。这两个阶段的可观察差异既存：同 ID 重复成本，每行余额充足但总额不足时，原查询为可装、正式扣款拒绝；本轮明确维持，不改交互或数值。业务拒绝的 ready command 仍推进 revision（每次 +1），但不能变更材料/成长/历史。
- `StarSettlementService.quote/breakthrough` 复用新 `star-settlement-plan.ts` 的纯已采用变体/曲线/碎片账号计划；保留 `checkBreakthrough` 的既有条件判断与 `RosterSystem.cultivationOf` 同一培养曲线/资格事实。支付授权、decision stamp/ticket compare、正式 commandCommit、重复确认回执及实际伤害/支付统计无新写入路径，确认仍重算同一条价格并拒绝变更；Roster 通过 `StarSettlementPort` 消费，不持有具体结算实例。
- 原培养、羁绊、角色身份、角色可见性和名册关注点本来已分别位于其 owner；不机械搬迁高内聚内容、VariantTraining 的独立演练地图会话（后续 map/story 组另拆）、强化购买的旧事务顺序。颜色系统的表现部分移入 0939，装备和组库存保留领域服务。
- 基线：6 文件（current-base-export、character-global-statistics 7、star-settlement、global-enhancement、player-character-collection、player-character-facts）30 测试通过、既有 1 跳过。施工后：character-global-statistics 8、global-enhancement 5、player-character-collection 5、player-character-facts 2；star-settlement 1 单独通过。新增真实 GameInstance 测试覆盖重复成本/余额不足拒绝且业务数据完全保持、未拥有变体拒绝、真实装备/喂经验/升 tier、冷读档/统计恢复。旧用例覆盖必要 item 反应抛错回滚、相同原型不同变体、不同来源胜者/重建 epoch、跨 Init 与冷存档，真实两份宿主的锁定元数据。`tsc --noEmit` 与结构边界检查通过，未改 Gacha 本体、运行实例构造或正式持久化格式。
