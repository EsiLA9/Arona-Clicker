# Task 0955 · 作战恢复校验与只读表现

状态：待验收

## 1. 任务目标与范围

让恢复校验与显示投影分别服务可靠性和表现，避免读取即写入。

## 2. 当前实现

OperationRuntimeService.validateRestoredRun 约 269 行，与 operation-save、operation-observation 和 operation-view-projector 消费相邻结构。

主责索引 0955 共 6 条。基准路径样本 `src/arona-clicker/contracts/operation/operation-observation.ts`、`src/arona-clicker/contracts/operation/operation-save.ts`、`src/arona-clicker/services/operation/operation-observation.ts`。关联验证样本 `tests/engineering-modularization/operation-step.test.ts`。

## 3. 目标设计

恢复验证分离结构、引用、阶段和跨字段不变量。只读展示从有效运行投影，不在查询中纠正或推进状态。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出独立校验阶段，复用明确数据形状。按不同中间阶段保存并恢复，接回正式安装流程。复核运行服务仅保留状态转移与协调职责。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0954，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

损坏存档、缺定义、旧版本计划拒绝与正常保存恢复均可验证。预览与实际结果一致，查询不消费随机源或写进度。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁出独立校验阶段，复用明确数据形状。
- [x] 损坏存档、缺定义、旧版本计划拒绝与正常保存恢复均可验证。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

2026-12-25，接续 b5e4e04b。6 个主责路径：operation-observation/save/view 契约不改；operation-observation 和 operation-view-projector 继续作为只读投影；operation-step 原有四套测试及跨版本黄金对照留父代理维护。

- `operation-run-restore.ts` 先核对 header/Event/版本/准入快照及冻结规则，再复制候选 run 交 `operation-run-checkpoint-validation.ts`；将原约269行 validateRestoredRun 内部按 header/身份/游标、Location&Scene顺序、Event/Actor/Team/Deck边界、共同 timeline/route/entry cost/resolution 跨字段历史、活动/终局计划五阶段独立校验，错误顺序与文本保留；accepted step evidence 继续单独核对最后提交/奖励/路线/动作回执。恢复 canonical Character Hand/PreparedBeat 和 staged preview 仅通过原纯 planner，对照而非安装或推进。
- owner `prepareRestoreSnapshot` 返回带原 recipient+私有 Symbol 的候选；只有空的同 owner 且令牌仍匹配时 `installPreparedRestore` 可认领。失败不改 owner/版本，冷安装不消耗 RNG/ID、不通知新的 runStarted。保存格式仍 operation-run-v2，getView 使用同 Run Character Hands，previewIntervention 已迁出只读计算，其他只读 facade 原样。
- 新增负例验证错误版本、坏 tactical cursor、缺 Location、非法 PlayerCost、当前内容找不到 Event 均拒绝且无 Run 安装，正常 restore 保留状态，重复 preview 不改 snapshot。
- **原始已知缺口（非本次引入，须后续单独裁定）**：旧源码若 fixed physical card 被自动纳入提交，但原输入 cards 未显式带该卡，`validateAcceptedStep` 会因输入/实际回执 card 数量不一致，冷恢复报 `invalid-run` / `invalid Operation Run checkpoint: accepted-step evidence`。1ea99b26 原始试验真实复现（`.test-artifacts/0953-0955-golden-before-detail.log`）。依本轮不修改校验语义，没有放宽规则；新增 fixture 验证隐式 fixed 卡预览和显式保留已确定 card identity 的正常提交/冷重放，原始及迁移后均通过。不宣称 auto-included fixed 卡冷恢复已修。

### 实测命令与基线

隔离 Git archive 1ea99b26（第六组 b5e4e04b 对本作战领域、协议及原测试无变更）作为原始对照。`npm test -- operation-boundary operation-step current-operation-authoring engine-0567-domain-restore --maxWorkers=1` 原始四文件 14/14（含新增独立 test 的最初三个负例），施工后中间四文件 14/14。最终在 b5e4e04b archive 加本作战源码及真实 `operation-step` 跨版样本、`operation-boundary` 新样本，四文件 **15/15 PASS**；新固定卡/一次采购/费用/冷重放用例在原始源码单独跑 `operation-boundary` 4/4。进一步加入 owner 通知样本后 `npm test -- operation-boundary --maxWorkers=1` 在原版及最终版各 **5/5**，合并去重本片验证16项通过。隔离 `npx --no-install tsc --noEmit` 无诊断；并行工作树另有 map/UI 施工的诊断，不算本项成功。对应 `.test-artifacts/0953-0955-{before,after,golden-before-explicit,final,notification-before,notification-after,isolated-ts}.log`。

范围外：未运行真实 UI 浏览器手势及完整组验收；没有新增/删除作战玩法、规则、RNG 或存档字段。
