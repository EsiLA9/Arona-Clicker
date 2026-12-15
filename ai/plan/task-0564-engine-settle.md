# Task 0564 · 支付报价、授权与结算明细

状态：进行中

## 1. 任务目标与范围

让报价和实际扣款共用账户、数量、精度和余额规则。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0536|审查 0536]]。

## 2. 当前实现

purchaseInit 已按账户合计，商店有商品行及净变化，单抽经 commitGachaPull 提交，三者不应继续各算一遍余额语义。

- `src/arona-clicker/services/economy/shop-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/arona-clicker/services/economy/gacha-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/arona-clicker/services/world/init-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

纯计算接收解析后的账户、单价、数量与当前事实。先合计本次支出再校验，授予单列，不能借同次返还支付。报价明确有效上下文与不足项，仅当规则允许才提供最大数量。

提交阶段重新核价并核对库存、资格与当前账户；变化后不能无提示按更高价格成交。实际明细保留费用、到账、部分完成数和终止原因。抽取随机数只在真实提交准备阶段消耗。

## 4. 施工方案

替换商店与解锁的重复授权，再接抽取和一条培养路径。库存、保底、奖励转换由各领域掌握，不建设通用事务脚本。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0546-engine-price|0546]]、[[ai/plan/task-0549-engine-draw|0549]]、[[ai/plan/task-0563-engine-command|0563]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0592-ui-shop|0592]]。

## 6. 验收标准

同币种分行、同名不同账户、多币种和返还同币种各跑一例。预览前后随机位置不变，失效报价拒绝。对账逐项等于账户变化，重复命令只提交一次。

定向回归从 `npm test -- tests/engine/runtime-content/shop-service.test.ts tests/engine/character/gacha-service.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 统一报价与支付前置判断。
- [ ] 逐账户核对实际结算和部分完成结果。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15　统一支付纯计算已接入商店、世界、招募和升星，设施支付方案共用费用聚合；玩家确认绑定实际账户、用量和报价。商店先校验真实支出，返还不垫资；世界重试回原记录；招募按已成立的原始字游标逐抽记账，观察异常和第三抽失败均不抹前缀；角色突破仅支付该差分的碎片。新增全局进度和世界身份以及招募种子，等待 0567 正式检查点采用；旧 GameInstance 存档往返样本只证明当前编解码行为。定向测试六文件、26 项通过。未完成正式存档联合验收、规则附带变化与浏览器表现复核。
