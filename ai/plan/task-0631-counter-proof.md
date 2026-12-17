# Task 0631 · 雾室温室与潮汐邮路验证通用性

状态：待处理

## 1. 任务目标与范围

证明无需角色、岗位、Base 专名或专用地图代码也能独立游玩。

归属 [玩家刷新、异构样包与玩法验收](../initiatives/gameplay-proof/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

原案的水滴设备和十二码头覆盖不同世界划分，现有地图、生产和作者发行入口可分别复用。

- [src/ui/components/navigation/selector-graph.ts](../../src/ui/components/navigation/selector-graph.ts)
- [src/ui/workspace/area-map-controller.ts](../../src/ui/workspace/area-map-controller.ts)
- [src/arona-clicker/state/resource-balances.ts](../../src/arona-clicker/state/resource-balances.ts)
- [src/ui/columns/area-navigation.ts](../../src/ui/columns/area-navigation.ts)

## 3. 目标设计

温室仅水滴设备、玻璃房及无人物留言。邮路复用同组地点数据，对照一个 Init 十二地与三个 Init 各四地。禁止为样例增加天气、供应链和新日程。

演练只改变一个变量。邮路不要求十二套布局，温室不需虚构角色。发现专属分支直接追到负责的公共服务。

## 4. 施工方案

固定起始余额、路线和时间，单独变化世界边界。比较作者声明量、地图热点及玩家每步账户、轮次、离线与解锁结果。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]]、[[ai/plan/task-0618-retire-manager|0618 完整撤出设施经理玩法]]、[[ai/plan/task-0623-atlas-motion|0623 为世界选择和进入制作可中断转场]]、[[ai/plan/task-0626-area-author|0626 在现有作者入口校准 AreaMap 素材]]、[[ai/plan/task-0628-area-chat|0628 让附近闲聊使用正式被动抽取]]。直接供 [[ai/plan/task-0632-loop-review|0632 汇总玩法、恢复与作者效率证据]] 使用。

沿用 0598 的测量方法和 0600 的正式采用边界。新验收负责玩法与范围语义，旧任务的性能和平台缺口独立跟踪。原探针、纸上数值或自动化截图不能代替玩家行为证据。

## 6. 验收标准

纯水滴能生产支付和开启地点；同线跨地不离线、多线各自结算。替换包 ID 与底图重导可用，无幽灵角色入口。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/area-travel-commit.test.ts tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/shop-init-settlement.test.ts
```

## 7. 工作项

- [ ] 生成无角色和多线对照。
- [ ] 比较地图与账户行为。
- [ ] 记录「雾室温室与潮汐邮路验证通用性」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
