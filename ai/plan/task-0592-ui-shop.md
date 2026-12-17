# Task 0592 · 消费真实交易回执的玩家反馈

状态：待验收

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

定向回归使用 `npm test -- tests/engineering-modularization/commerce-receipt-feedback.test.ts tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/gacha-settlement.test.ts tests/engineering-modularization/map-step.test.ts --maxWorkers=1`。

## 7. 工作项

- [x] 接入结算明细与错误映射。
- [x] 验证表现退出不影响实际交易。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

### 实际入口与状态归属

- 设施商店的结算按钮持有它绑定时实际展示的报价、购物车修订、工作区和表面身份。后台构造的新报价不能替旧按钮签字。报价变更或余额不足不清单、不补提交，失败显示从拒绝回执带回的差额。已确认后仅清空原修订，重复回执和替换工作区不重复发成功提示。商品数量/余量和账户扣款、直接授予、规则增减取同一已提交回执。
- 招募按钮不向表现层暴露授予入口。每次实际命令按自己所持报价受理；十连中断时逐个使用已确认回执统计完成数、实付、成员、碎片和奖励。未确定结果只说明可证明的前缀，提示勿重试。动画、重开弹窗或切页不重放业务。
- 初始实例解锁、强化、升星、地图行动商店继续调用原引擎入口。已确认扣费来自各自回执；设施解锁和升级回执只有设施和等级，界面不拿报价补写实付。可见表现警告与业务已提交分开，不把监听失败写成失败或重新支付。
- 购物车、弹窗和反馈属于当前挂载宿主。拒绝后刷新相关报价或面板，确认后据实际消费刷新必要区域；不因招募完成重绘整个应用。未增加支付引擎、兼容路径或历史记录写入口。

### 实证与边界

2 GiB 独立跑上述 4 套 19 项通过。挂载实际设施商店：把报价从 5 改到 9，仅构建未挂载新视图，旧按钮拒绝且保留购物车；新按钮被连点，25→19，实付 9、直接赠 2、规则增 1、历史仅一笔，附加监听故障不抹掉业务。余额从 25 降至 3 时显示缺 2，无授予或历史。真实提交的通知回调中替换表现所有者，不污染后续清单；实际招募第三抽故障后只显示 2/10，扣掉两次费用。定向用真实运行实例+挂载 DOM；未运行原生坐标逐个遍历设施购买、升星、强化及地图支付，原真实地图引擎回执回归与此限制分别记录。
