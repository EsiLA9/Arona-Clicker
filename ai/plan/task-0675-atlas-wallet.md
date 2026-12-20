# Task 0675 · 跨轮次钱包与离线到账回归

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。验证作者更换内容或玩家切换世界后，离线收益只进入有资格的余额，统计只记录实际到账。补回归并修复复现的归属、截断或重放问题。

## 2. 当前实现

`src/arona-clicker/state/resource-balances.ts` 的 resolveResourceAddress 选择 Global 或 InitRun，readResourceAt 校验 owner。`services/world/offline-window.ts` 的 planOfflineWindow 处理资格，`runtime/runtime-game-instance.ts` 调用压缩计算并经 `state/state-mutation-service.ts` 的 applyOfflineProduction 提交。`offline-compression.test.ts` 已区分理论收益与到账，也已有稳定在线对照。

## 3. 目标设计

构造两条世界线及同一世界的前后两轮，固定时钟、产率与资源定义。分用例让同 ID 分别归全局与本轮，保留陈旧地址作负例。逐项记录窗口 owner、整 tick、余数、计划量、容量、实际增量、统计及领取凭据。有效定义只选择一个钱包。旧轮地址不得给新轮入账，全局余额与角色全局经历按既有规则延续。在线逐 tick 和离线冻结速率只在稳定条件下比较。

## 4. 施工方案

从 init-run-offline-window、offline-settlement 与 offline-compression 测试复用真实停放和恢复入口。覆盖接近满仓、已满、重复地址、跨轮失效、领取后保存重开和重复请求。若出现分歧，区分窗口规划、压缩计算与提交校验，修正对应层并验证失败原子性。

## 5. 依赖与施工边界

可独立开工，对照 world-economy、character-progress 的既有裁定。与 0672 共享重开场景，避免同时修改宿主。保留分开的时间模型及现行角色归属。

## 6. 验收标准

通过 npm test 对照两条世界线的前后余额、统计、余数和凭据。无资格时无新增，满仓不倒扣，重复领取只到账一次，非法批次不产生部分写入。重启轮次后旧地址不可用，角色历史未被清空。交付用例与断言位置。

## 7. 工作项

- [ ] 两世界与换轮样本
- [ ] 窗口到入账的逐层断言
- [ ] 重开防重与修复证据

## 8. 施工记录

待施工。
