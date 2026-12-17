# Task 0610 · 区分资源流入、生产和实际消费

状态：待验收

## 1. 任务目标与范围

让作者和玩家分别查询余额、总流入、生产、点击、奖励和支出。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

recordResourceChange 接到支付、授予和普通增量，单凭正负号无法反推出来源。现有 ProducedAmount 消费方可能依赖正增量。

- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)
- [src/engine/stats/stats.ts](../../src/engine/stats/stats.ts)
- [src/engine/expression/value-system.ts](../../src/engine/expression/value-system.ts)
- [src/ui/components/tooltip/tooltip-detail-resource.ts](../../src/ui/components/tooltip/tooltip-detail-resource.ts)

## 3. 目标设计

在正式变更时标明来源，消费已提交的实际数量。总流入含各正向子类，支出与修正分开。生产只统计自动生产。跨范围按同一事实投影，拒绝将统计数当余额。

修正余额、初始化、读取快照和撤销不自动产生新收入。若交易同时扣 10 返 2，收入和消费分别保留，不能只记净减 8。

## 4. 施工方案

盘点所有 ProducedAmount、CurrentRun 查询及 Base 的 schale_briefing 揭示条件。迁至表达实际意图的查询，保留已设计的揭示时机。同步 DSL、Schema、提示及回滚。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0607-run-stats|0607 按真实轮次保存 CurrentRun 统计]]、[[ai/plan/task-0609-resource-payment|0609 统一产出、支付和存档的资源寻址]]。直接供 [[ai/plan/task-0613-offline-compress|0613 默认用一次压缩计算结算 N ticks]]、[[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]]、[[ai/plan/task-0619-character-totals|0619 沿统一归属管理角色全局统计]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

点 6、花 6、产 8、赠 2、花 8，余额 2、流入 16、生产 8、支出 14。B 再生产 3，全局同资源生产 11，钱包不合并。零变化、失败、回执重放不计数。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/command-commit.test.ts tests/engineering-modularization/game-num-invalidation.test.ts
```

## 7. 工作项

- [x] 给实际变更加来源。
- [x] 替换模糊查询及展示。
- [x] 记录「区分资源流入、生产和实际消费」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

实际的支付授权逐账户记录扣款后的余额与最终余额，收费与返还即使相抵仍分别记账；交易返还、剧情奖励、手动采集、自动生产、人工修正有各自入口。所有者使用同一条实际增量记录 global、Init、InitRun。开发机投送和 set 不冒充生产；失败和回执重放无新增事实。Base 旧揭示、条件、奖励时机改读 Inflow，并更新两份正式导出；真正的 Produced 仅指自动产出。将受限 DSL 同步到条件唤醒、成就进度及资源详情。现有结构化槽位中的条件本来就是受限查询字符串，无新增 Schema 字段。

旧版交易反例首先因 Inflow 查询返回 null 而失败。通过实际命令验证：开局设置 25 不入统计；扣 20、交易返 5、触发奖励 2 得消费 20、TradeCredit 5、Rewarded 2、Produced 0，重放不变。另一水滴样例点 6/付 6/产 8/奖 2/付 8，余额 2、流入 16、生产 8、支出 14；B 产 3 生涯生产 11，A 余额仍 2。已付能力同一草稿内一次消费，滚回草稿不会泄漏流量。8 套定向 / 41 项、TypeScript、Schema、架构、Task、Base 双产物与差异通过（2 GiB）。手动采集的面向玩家按钮由 0616 将本处 `creditClickedResource` 接上；这里未据单测声明浏览器已验收。
