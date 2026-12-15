# Task 0563 · 业务提交与观察者故障分离

状态：施工中

## 1. 任务目标与范围

让调用者明确知道一次命令是否已经改变游戏。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0537|审查 0537]]。

## 2. 当前实现

0546 和 0549 已用 publishAfterPurchase 延迟通知，但观察者抛错仍可令调用者误判支付失败。

- `src/arona-clicker/runtime/runtime-commands.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/arona-clicker/state/state-mutation-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/core/event-bus.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

按后果分类：决定余额、奖励和进度的同步规则属于业务步骤；提示、动效及被动观察只消费已提交事实。命令返回拒绝原因或提交回执及观察警告。若发生部分写入且不能证明结果，阻止自动重试并交付可查询的故障记录。

领域服务在最终写入处生成一次结果，事件沿原有必要顺序发布。观察者逐个隔离并记录异常；规则异常仍须显式暴露。禁止在全局 EventBus 上笼统捕获所有错误。

## 4. 施工方案

先迁购买、单抽与剧情完成的命令出口，同改类型和直接调用者。删除靠捕获异常统一返回失败的旧适配。0549 的监听抛错样本改验命令回执，同时保留底层故障证据。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0564-engine-settle|0564]]、[[ai/plan/task-0565-engine-story|0565]]、[[ai/plan/task-0570-engine-trigger|0570]]。

## 6. 验收标准

分别注入准入拒绝、业务执行错误和展示监听抛错。后者仍能查到实际变化，后续独立观察者收到一次，重试不重复授予。嵌套事件顺序可复现。

定向回归从 `npm test -- tests/engine/core/event-bus.test.ts tests/engine/story/story-reward-receipts.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 划分领域反应与观察通知。
- [ ] 让三个真实命令返回可判定提交事实。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15　首件接入：世界购买、场景商店及单抽从真实 GameCommands 返回 committed/rejected/indeterminate；状态与统计先在私有工作区处理，最后发布只读回执，必要规则抛错与观察故障分离。定向样本验证规则抛错不写、通知异常不打断其余观察、准备/安装/通知故障位置及外部重入，实际商店核对余额、库存、限购一起可见。0564 的完整报价与重放、0565 的首次剧情结算和挂载内部回滚仍待接入，未标完成。没有运行浏览器端到端验收。
