# Task 0809 · 核对设施与强化的真实动作和信息去向

状态：待验收

## 1. 任务目标与范围

把原功能拆成一份可核对的入口、查询、动作和信息去向表。

## 2. 当前实现

查 src/ui/components/world/next-area-model.ts、next-area-page.ts，inventory/enhancements.ts、global-enhancement-select.ts，tooltip/tooltip-detail-spot.ts、spot-growth-detail.ts、tooltip-enhancement.ts 和 controller-actions-inventory.ts。

## 3. 目标设计

列出现有设施揭示、可见强化、效果归属、全局选择、买入与管理规则。逐项标明放在卡片、点击详情、管理页或短提示，保留有效能力。

## 4. 施工方案

对照有生产、仅服务、未知、未解锁、已满级和无设施区域。复用 getSpotYieldBreakdown、getGrowthPreview 与现有经济格式。记录哪些信息目前只能 Hover 获取。

## 5. 依赖与施工边界

承接 0808 的附文。只提取多个消费者确实共用的查询，不复制价格、产速或成长计算。

## 6. 验收标准

给出真实例子与信息迁移表。明确哪些操作回退以及从哪里回来，列出未揭示时禁止显示的文字、图片与动作。

## 7. 工作项

- [x] 把原功能拆成一份可核对的入口、查询、动作和信息去向表。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

以 ai/initiatives/next-area-services/services.md 作为真实迁移表（基线 2f3caa4c）：列出 Spot/Enhancement 正式查询、可见性、一次购买/支付/管理和旧 Hover 的信息去向。核对 Base 信用印刷机、资料室卷宗整理台、空天台、财政升级、办公室动线、夜间照明；全局共享 Spot 是进度归属，并不改变真实 Area affiliation。旧阶段的 Legacy 与未迁移服务保留。游戏数值查询没有逐源完整归因，详情显示实际产量、可知规则及正式成长预览，不虚构数学贡献。
