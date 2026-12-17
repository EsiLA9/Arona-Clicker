# Task 0608 · 用资源定义决定钱包归属

状态：待处理

## 1. 任务目标与范围

作者能声明真正可用的自定义资源，不必给引擎添加 ID 常量。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

GLOBAL_RESOURCE_IDS 只列青辉石，resource-balances 按固定集合选钱包；图标与显示定义不能证明可支付账户。

- [src/arona-clicker/types/ids.ts](../../src/arona-clicker/types/ids.ts)
- [src/arona-clicker/state/resource-balances.ts](../../src/arona-clicker/state/resource-balances.ts)
- [src/arona-clicker/content/resource-displays.ts](../../src/arona-clicker/content/resource-displays.ts)
- [src/data-services/registry/registry.ts](../../src/data-services/registry/registry.ts)
- [src/engine/contracts/resource.ts](../../src/engine/contracts/resource.ts)

## 3. 目标设计

让有效资源定义声明 Global 或 InitRun。Init 只作长期统计，禁止长期钱包。优先扩展现有资源定义，区分显示元数据与运行归属。将信用和青辉石显式纳入同一规则，普通自定义资源明确默认当地。

解决静态引擎枚举和包内定义之间的归属边界。优先沿有效目录提供不可变解析结果，不在进程单例保存跨档案的最新资源表。

## 4. 施工方案

查齐 isGlobalResource 调用，单一解析结果供内容链接、读模型、存档校验和作者界面使用。更新 Base 与生成 Schema。覆盖导致持有余额换范围时拒绝直接继续并定位来源。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0606-progress-ownership|0606 统一玩家归属和世界轮次身份]]。直接供 [[ai/plan/task-0609-resource-payment|0609 统一产出、支付和存档的资源寻址]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

新增水滴及非 Base 全局资源，交换两者显示名不改变账户。重复定义、非法归属、缺定义有可定位诊断；旧 ID 特判退出，跨实例解析隔离。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/current-schema.test.ts tests/engineering-modularization/content-link.test.ts tests/engineering-modularization/engine-0567-checkpoint.test.ts
```

## 7. 工作项

- [ ] 定义资源归属及创作字段。
- [ ] 迁移内置资源与链接检查。
- [ ] 记录「用资源定义决定钱包归属」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
