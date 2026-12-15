# Task 0567 · 现行存档协议与会话恢复预检

状态：待处理

## 1. 任务目标与范围

在替换当前局前给出可继续、可暂停或必须拒绝的结论。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0535|审查 0535]]。

## 2. 当前实现

0550 已保护版本、世界、区域和 Story 游标；地图、行动与训练的恢复仍需各自判断内容身份及进度。

- `src/arona-clicker/runtime/runtime-save-codec.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`
- `src/arona-clicker/services/character/variant-training-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`
- `src/arona-clicker/services/map/map-run-service.ts`，直接引用见 `src/arona-clicker/services/character/variant-training-service.ts`

## 3. 目标设计

只读写现行协议。按世界进度、剧情、地图、行动、训练列出必要字段、规则身份、随机位置与已提交事实。派生缓存重建。旧协议明确拒绝，转换受控样本，不保留永久版本分派。

对候选内容生成完全无写入的恢复计划。缺活动且可安全挂起时保留原始会话材料与原因，缺当前世界或无法证明奖励一致时整局拒绝。恢复来源后按原规则复核，禁止自动匹配同名新定义。

## 4. 施工方案

复用 0550 的安装前边界，把各服务加载后才发现的拒绝条件移到准备期；提供给 0559 安装器使用，不再维护独立的边读边改分支。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0550-engine-restore|0550]]、[[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0565-engine-story|0565]]、[[ai/plan/task-0566-engine-session|0566]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0569-engine-duration|0569]]、[[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0594-ui-sessions|0594]]。

## 6. 验收标准

坏游标、缺世界、替换活动和失效协议均不污染原局；新存档往返继续下一步与未中断序列相同。撤掉再恢复活动不重复奖励，拒绝旧档不能覆盖原文件。

定向回归从 `npm test -- tests/engine/gameplay-b/gameplay-b-map-save-resume.test.ts tests/engine/world/init-global-lifecycle.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 固定当前各会话的最小持久化事实。
- [ ] 用实际存档验证无写入预检与中断续行。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
