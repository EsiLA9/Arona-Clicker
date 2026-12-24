# Task 0811 · 完成强化详情、购买与管理往返

状态：待验收

## 1. 任务目标与范围

让玩家点击查看强化、买入并管理已有强化，结果和条件无需 Hover。

## 2. 当前实现

核对 renderEnhancementCard、renderEnhancementManager、controller-modals.ts、data-purchase-enh、ctrl.commands.purchaseEnhancement 与 refreshCurrentEnhancementCards。参考 tests/ui/components/global-enhancement-select.test.ts。

## 3. 目标设计

默认用右栏内稳定展开的详情展示适用范围、效果、成本、限制和已获状态，避免抢占聊天或设施详情。明确区分查看、买入、全局选择及管理。长管理列表可用有明确关闭动作的独立面板。

## 4. 施工方案

走原命令与回执，成功显示实际支付和效果，失败原位说明。更新资源、强化及关联设施收益，清理失效按钮。保留已有互斥、选取和门控规则，过期响应不得覆盖新页。

## 5. 依赖与施工边界

依赖 0810。沿用正式管理和选择服务，可复用已有弹窗内部能力，避免主路径退整页。

## 6. 验收标准

覆盖可购买、余额不足、已拥有、选择或管理后返回、快速重复点击及切区。一次点击一次命令，失效目标不误购，金额与效果和正式查询一致。

## 7. 工作项

- [x] 让玩家点击查看强化、买入并管理已有强化，结果和条件无需 Hover。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

正式 EnhancementService 提取共享 getPurchaseQuote/quotePayment，经 GameReadModel 白名单提供只读报价，同购买命令原支付授权钱包/聚合/精度，UI 不另算余额。常驻展开给出缺口、已获、获取范围、条件、持续 zoneModifiers 和实际一次性效果；原 data-purchase-enh 命令及实际支付回执、manager 与 global selector 继续使用；不可撤回禁用。真实 final 02/03/04/05/06：129/200 显示还差 71 并禁购，自然收入至 217 后单次购买实付 200，获得后增强 ×1.5 并保留详情；管理弹窗和原全局选择页返回到同局 Next。集成自动化再核对一次命令、实付、节点与强化选中。全局购买/停用原回归 4/4，实际浏览器没有穷举所有强化或不可撤回变体。
