# Task 0592 · 消费真实交易回执的玩家反馈

状态：待处理

## 1. 任务目标与范围

拒绝保留选择，成功只展示实际发生的变化。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

商店清空购物车和失败保留的行为不同，领域码直接展示且刷新目标数量不等于实际绘制次数。

- `src/ui/controller/controller-actions-contacts.ts`，直接引用见 `src/ui/controller/controller-events.ts`
- `src/ui/controller/controller-panels.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/components/shared/toast.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

按命令身份和提交结果选择展示，金额、库存与授予取实际回执。未提交错误给差额或刷新报价，已提交警告只能恢复反馈。多抽显示已完成数、实际费用和终止原因。

购物车属于当前宿主，退出销毁临时选择但不删购买记录。迟到回执不能清空新购物车；抽取动效跳过、关闭或重播都没有授予入口。

## 4. 施工方案

购买、解锁、抽取共用错误翻译和提示分派。删除 UI 重算最终费用、动效结束发奖、异常自动补提交及全页刷新。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0564-engine-settle|0564]]、[[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

报价变动拒绝、重复点击、第三抽中断、监听失败和换页迟到各一次。对照账户与历史，提示无重复且保留有效选择。

定向回归从 `npm test -- tests/ui/commerce/shop-modal.test.ts tests/ui/controller/controller-init-select.test.ts` 开始。

## 7. 工作项

- [ ] 接入结算明细与错误映射。
- [ ] 验证表现退出不影响实际交易。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
