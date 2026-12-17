# Task 0616 · 打通无角色的基础经营循环

状态：待验收

## 1. 任务目标与范围

让自定义包从第一次点击走到购买、自动生产、升级与地点解锁。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

Base 的信用设施有基础产出与其他修正，声明常数不等于最终到账。现有编辑器分开配置支付和产出。

- [src/arona-clicker/services/world/spot-service.ts](../../src/arona-clicker/services/world/spot-service.ts)
- [src/engine/system/tick-system.ts](../../src/engine/system/tick-system.ts)
- [src/ui/runtime-editor/working-spot-functions.ts](../../src/ui/runtime-editor/working-spot-functions.ts)
- [src/ui/runtime-editor/working-spot-payments.ts](../../src/ui/runtime-editor/working-spot-payments.ts)

## 3. 目标设计

建立可复用的最小设施配置，支持零价首台和点击攒够首台两种开局。读取真实等级、报价、有效产能和条件。换 Area 继续生产；生产不要求角色或 Manager。

样本中给出一次能复算的真实参数，列明 tick 单位及所有有效倍率。排查同一设施经过 Area 往返被装配两次的路径。

## 4. 施工方案

以水滴演练设施创建、引用、支付、升级、存档与重开。解决写死信用、依赖人物或遗漏新资源的路径。按现有 tick 表达，不添配方或伪周期。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0605-author-preset|0605 用有限预设一次生成普通声明]]、[[ai/plan/task-0609-resource-payment|0609 统一产出、支付和存档的资源寻址]]、[[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]。直接供 [[ai/plan/task-0617-growth-view|0617 从玩家界面解释产能与下一个目标]]、[[ai/plan/task-0618-retire-manager|0618 完整撤出设施经理玩法]]、[[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

无卡池、无人、无供应链可走通两种开局。购买后余额准确，升级提升可复算，下一区域按条件解锁。拒绝支付不改等级和产出。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/spot-tag-authority.test.ts tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/r1-regressions-world-forms.test.ts
```

## 7. 工作项

- [x] 打通首次购买与自动化。
- [x] 验证换地点与再次升级。
- [x] 记录「打通无角色的基础经营循环」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- 红灯：独立世界从零启动，免费首台已可购买，设施也能产出；但两条实际路径都无法受理采集命令，付费首台因此没有启动资金。
- 新增普通设施功能 `clickYield`。地点、揭示、持有要求、功能条件及有效资源定义由当前命令草稿验证。玩家按钮只传设施和功能 ID，金额只由采用的定义给出，必须是有上限的正数常量；无采集脚本、额外周期、垫款或角色条件。正式入账用 0610 的 `creditClickedResource`，在点击流量中单记实际增量。声明链接和结构检查指出具体 JSON 缺字段、金额或资源引用。
- 世界编辑器和普通功能编辑同样可选点击采集。0605 的普通预设产物仍只生成现有 Spot、支付和连续流量，不新增模板运行对象；集成测试用真工作修订生成免费和付费设备、撤销/恢复后发行运行 ZIP，重导后以正常命令点击获得自定义印花、购买、产出自定义水滴和升级。两台首 tick 合计 +4 水滴，付费台升一级后合计 +6；不注入开局余额。
- 单设施独立样本没有 Base、角色、卡池或依赖包。免费方案可直接买；付费方案对水滴扣 6，先点击三次得 6。Lvl.1 自动产出 4 水滴/tick，积 8 才能升级，Lvl.2 为 8 水滴/tick（1 秒一 tick，四层无倍率，均为 1）。新区要求 Lv.2；往返不会停产或重复挂载。真实 v4 冷开仍为同轮、同等级、同余额。
- 玩家资源条移除了信用点/青辉石专用刷新。在真实已挂载 DOM 中，同一资源节点保留，首次点击才按作者声明显示水滴并更新余额。正式 Area Map demo 的商场导览补入真实资源定义，首次入场到账 1，重访无重复奖励；不用测试夹具临时补录。
- 2 GiB 在含 0605/0610 的集成基线：9 套、75 项通过，覆盖玩家按钮（Happy DOM）、正式作者 ZIP、世界编辑、跨区与冷开。TypeScript、Schema、Base 内置与发行、开发包、架构和 Task 检查通过；本项未做人为原生 Chromium 或 Windows 验收。
