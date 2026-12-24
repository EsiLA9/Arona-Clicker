# Task 0814 · 验收设施、强化与真实服务往返

状态：待验收

## 1. 任务目标与范围

验收一期实际游戏循环并为通讯录留下一套可沿用的组件行为。

## 2. 当前实现

扩展 scripts/browser/game-area-hero-proof.mjs 与 next-area-facility、next-area-page-integration、next-play-scene 相关测试，核对全局强化与成长回归。

## 3. 目标设计

以无长悬停为主路径。记录仍需 Legacy 的入口、原因及恢复点，避免把可用范围扩大到尚未接通的页面。

## 4. 施工方案

从真实聊天进入区域，浏览卡片、进详情、切强化、查看购买结果、回列表、访问服务并返回。检查资源 Tick、换图和切区时的节点、滚动及动作次数。

## 5. 依赖与施工边界

依赖 0813。无足够游戏数据时用自动化夹具覆盖缺项并说明。

## 6. 验收标准

给出大卡、详情、强化、失败原因四种画面及复现步骤。短提示可以保留，关键数据不得仅在鼠标停留时出现。

## 7. 工作项

- [x] 验收一期实际游戏循环并为通讯录留下一套可沿用的组件行为。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

真实 Chrome 完整隔离正式 /game 路径：.test-artifacts/game-area-services-final.json、.log、同前缀15张 PNG（01b-selected-hover、02-insufficient、03-purchase、07-gallery、08-gallery-detail、11-area-enhancement-retained 等）；首次 first 证据查到的 zoneModifiers 未转译、产出取整、选中 hover ink 已按正式共享规则修复并于 final 复验。实际购买 217→17（200 信用点），财政倍率真实生效，图册/详情/右栏、两种 tab、管理、全局选择返回、招募、跨区退出通过，无旧设施串区；实际图库列表滚动160返回160。首次7套27/27（Next area integration/facility/model、global enhancement selector、spot growth、visual layers、play scene）；最终按 npm test -- tests/ui/workspace/next-area-page-integration.test.ts tests/ui/workspace/next-area-facility.test.ts tests/ui/components/global-enhancement-select.test.ts，3套11/11，.test-artifacts/latest-summary.json/.log；全仓 TypeScript --noEmit 通过。未跑全仓测试，未迁移或逐个实测所有旧服务、移动端/极宽屏、每种作者包；原命令保留。人工路径：npm run dev → /game → 夏莱普通聊天切 Next → 右栏强化读费用/缺口/购买及已购管理 → 左 AreaHero → 大卡→正文阅读成长/服务，回列表再切右栏；资料室/天台确认本地/空内容，未迁移功能仍走原页。
