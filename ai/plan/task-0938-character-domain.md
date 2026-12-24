# Task 0938 · 角色、成长、装备与结算

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿招募、重复转化、培养、穿戴与强化追依赖。
- [ ] star-settlement、character-global-statistics 与 player-character-collection 等通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
