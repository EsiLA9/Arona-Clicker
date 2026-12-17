# Task 0630 · 夜班车站验证两世界经营与剧情

状态：待处理

## 1. 任务目标与范围

让真实作者用普通定义完成一条两线经营路线。

归属 [玩家刷新、异构样包与玩法验收](../initiatives/gameplay-proof/README.md) · 后续批，首批不执行。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

原案有南站分拣室、候车亭和北港售票处、旧码头。6 次起步和先升级或买票是试玩参数，当前支付及投送已有正式入口。

- [src/ui/workspace/datapack-actions.ts](../../src/ui/workspace/datapack-actions.ts)
- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)
- [src/ui/columns/area-navigation.ts](../../src/ui/columns/area-navigation.ts)

## 3. 目标设计

两线各两地，比较手点起步与免费设施、先买通行证与先升级。放置确定邀约和普通闲聊。时间按正式 tick 与真实报价推导。

禁止用测试直接注入最终余额替代首台购买和首次自动进账。数据准备和真实玩家操作分栏，报告无法从编辑器完成的步骤。

## 4. 施工方案

从高级工作台创建并导出，记录必须手写 JSON 的步骤。用独立档案重导、切线、补算、重启及冷读。样包限测试用途，不把专属条件写入引擎。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0603-source-export|0603 让转编辑、发行与归档共用分册结果]]、[[ai/plan/task-0615-offline-feedback|0615 显示每轮真实离线收益及暂停原因]]、[[ai/plan/task-0617-growth-view|0617 从玩家界面解释产能与下一个目标]]、[[ai/plan/task-0620-collection-view|0620 在现有收藏和角色详情中读全局统计]]、[[ai/plan/task-0628-area-chat|0628 让附近闲聊使用正式被动抽取]]。直接供 [[ai/plan/task-0632-loop-review|0632 汇总玩法、恢复与作者效率证据]] 使用。

沿用 0598 的测量方法和 0600 的正式采用边界。新验收负责玩法与范围语义，旧任务的性能和平台缺口独立跟踪。原探针、纸上数值或自动化截图不能代替玩家行为证据。

## 6. 验收标准

两路线均能完成并比较时间和收益，切地点不断产，北港与南站余额独立；同一回执不重奖。附 ZIP 清单、计数与双主题实机记录。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/author-pack-indexeddb.test.ts tests/engineering-modularization/formal-init-transaction.test.ts tests/engineering-modularization/passive-story-rng.test.ts
```

## 7. 工作项

- [ ] 制作两线样本。
- [ ] 复演两路线与发行。
- [ ] 记录「夜班车站验证两世界经营与剧情」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
