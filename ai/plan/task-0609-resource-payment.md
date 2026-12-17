# Task 0609 · 统一产出、支付和存档的资源寻址

状态：待验收

## 1. 任务目标与范围

让第三种资源可以真正生产、购买、解锁并重新读档。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

支付报价和状态写入口分别处理账户，恢复计划还会核对资源所在层。仅改变余额选择器不足以改变所有消费者。

- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)
- [src/arona-clicker/services/economy/payment-service.ts](../../src/arona-clicker/services/economy/payment-service.ts)
- [src/arona-clicker/services/economy/shop-service.ts](../../src/arona-clicker/services/economy/shop-service.ts)
- [src/engine/system/tick-system.ts](../../src/engine/system/tick-system.ts)
- [src/arona-clicker/runtime/restore-plan.ts](../../src/arona-clicker/runtime/restore-plan.ts)

## 3. 目标设计

一笔命令固定档案、有效定义和轮次，解析账户后报价、预检、扣付、给予、记账共用地址。混合成本同时成功或全部拒绝，禁止从另一线或另一钱包补款。

跨钱包支付须在同一受理点同时确认，已存在的报价授权仍然有效。失败不改变统计、历史或剧情资格，外部观察错误不重放交易。

## 4. 施工方案

贯通被动产出、点击、奖励、设施、商店、条件、正式快照与冷开；淘汰旧路由。校验过期报价和跨轮写许可。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0608-resource-scope|0608 用资源定义决定钱包归属]]。直接供 [[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]、[[ai/plan/task-0613-offline-compress|0613 默认用一次压缩计算结算 N ticks]]、[[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

A 有水滴 8、B 有 99、全局券 1。A 支付 9 水滴加 1 券失败且两处不动，改 8 成功。通知失败不重扣，切回和重启读数一致。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/payment-authorization.test.ts tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/engine-0567-player-facts.test.ts
```

## 7. 工作项

- [x] 改接全部账户消费者。
- [x] 核实事务和恢复边界。
- [x] 记录「统一产出、支付和存档的资源寻址」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- 红灯：在 A 的水滴为 8 时做扣 2 的预检，切换到同样有 8 的 B 后传入旧支付证据；旧写入口只比余额，实际在 B 返回了 committed。现在没有本命令草稿有效且尚未消费的证明、档案或轮次变化、实际钱包不一致、余额已变化，均在任何扣款前拒绝。连净余额不变的交易也不能消费同一个证明两次。
- 有效资源定义通过 `resolveResourceAddress(definitions,id,state)` 映射到 0606 的 Global/InitRun 结构化所有者；`readResourceAt` 只读同一个所有者。自动生产 `produceResource`、Effect/Story 的 `setResource/changeResource` 共用地址，不翻别的桶。用于界面、流水和诊断的账号标签 `scope: "init"` 指的是 InitRun 钱包通道，不是跨轮的 Init 统计。
- 用 `StateMutationService.authorizePayment(rows,state,capacity?)` 聚合并固定当前草稿的全部账户，`applyAuthorizedPayment` 在同一草稿一次提交。商店、设施、抽卡、强化、世界、升星、Operation 奖励已走该写口；设施移除了将报价重新拆回 ID 差额的路径。现有报价确认依旧对比价格和所有者，显示 DTO 本身不能用来扣款。扣款必须先满足原始支出，发放与别处余额不能补款；观察通知在提交后失败只留下警告。
- v4 正式截取和恢复、临时存档保存/载入使用同一钱包校验，拒绝未声明和错误钱包的余额，不自动补值或迁移。流水仍保留其发生时的账目。
- 真实调用对照：A 自动产生水滴 8，B 入场获得 99，全档券 1；9+1 拒绝，8+1 成功。通知抛错后原确认回放不重扣，切回及 v4 冷恢复保留 A=0/B=99/券=0；设施扣两钱包后所发事件已可读到 Lv.1。真实 Story 点击与奖励分别入应属钱包，不因复按旧令牌重复。测试无需改期初状态绕过业务条件。
- 2 GiB：扩展 19 套 113 项通过、1 个既有 Windows junction 跳过；最终定向 9 套 54 项通过，含当前提交新增的重复证明与 Click。TypeScript、Schema、Base 内置/发行、开发包、架构、Task 和差异检查通过。原生浏览器 UI 与 Windows 未实操，完整集成回归由主施工线统一复验。
