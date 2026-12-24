# Task 0902 · 物品、商店、抽卡与成长动作收口

状态：待处理

## 1. 任务目标与范围

让商店等业务动作可以在没有 UIController 的测试中完成真实报价和命令分派。

## 2. 当前实现

controller-actions-inventory、shop、gacha、variant-training 和 commerce-feedback 共同服务于背包、交易与成长。

主责索引 0902 共 10 条。基准路径样本 `src/ui/controller/commerce-feedback.ts`、`src/ui/controller/controller-actions-gacha.ts`、`src/ui/controller/controller-actions-inventory.ts`。关联验证样本 `tests/ui/workspace/next-gacha-integration.test.ts`、`tests/ui/workspace/next-inventory-integration.test.ts`。

## 3. 目标设计

物品、售卖、抽取和训练各取自己的查询、命令和反馈，金额与可用性仍由正式报价决定，页面无权更改其他业务会话。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按动作组迁移真实绑定，优先分开 inventory 内跨领域动作。保持报价修订、knownPrefix、重复提交保护、选择与监听释放，删除旧整对象传递。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0901，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

背包使用、过期购物篮、抽卡部分回执、训练拒绝分别测试。重复进入后一次点击一次命令，替身不需要非本领域能力。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按动作组迁移真实绑定，优先分开 inventory 内跨领域动作。
- [ ] 背包使用、过期购物篮、抽卡部分回执、训练拒绝分别测试。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
