# Task 0783 · 消除记录页绑定并验证跨页切换

状态：待验收

## 1. 任务目标与范围

让第二页接入无需追加特供选择器。

## 2. 当前实现

src/ui/controller/controller.ts 的同页刷新、prepareGamePageMount、applyMountedNextPageTheme 和 Portal 查询写死 records。查 controller-theme.ts、controller-core.ts 与 game-page-renderers.ts。

## 3. 目标设计

按实际挂载根及原路由实例识别同页、换页和切管线。统计刷新归记录页，其他页可正常重绘。页面局部预览、缓存、提示和浮层随实例释放，保留管线偏好及已确认主题。

## 4. 施工方案

用测试内第二个 Next 实现走真实挂载。准备成功后再交接，阻止过期回调写入，失败保持旧页可操作且不重复导航。

## 5. 依赖与施工边界

依赖 0782。沿用现有路由与静态表，不加产品假页。

## 6. 验收标准

验证 Next A→B→A、同类不同参数、A→Legacy→A、就地切换、异常恢复及 records-update-wave 回归。检查偏好、实际配色、浮层与滚动。

## 7. 工作项

- [x] 让第二页接入无需追加特供选择器。
- [x] 逐项验证第 6 节并登记证据

## 8. 施工记录

UIController 按登记实现和 sameWorkspaceRoute（含实际参数）识别页面实例。renderAppShell 仍是唯一分流入口：render 的单一 HTMLElement 候选先准备并染色，成功后才挂载；宿主赋予统一 data-next-page-root / data-game-page-key，不要求页面使用专属 CSS 选择器。失败时恢复原挂载导航和栏位记录，保留旧根、旧预览与 Portal。NextGamePage 只增加可选 refresh，记录页自行刷新摘要及成就组，其他实例仍正常重绘。同路由正常重绘保留该语境配方，DOM 绑定及已废弃 Portal 释放；跨路由/参数/实现或切 Legacy 时释放局部 recipe、palette、cache、HUD 与所属 Portal，取消旧主题实验预览待执行帧。主题数据和玩家偏好不改变。选择器仍明确为独立 Legacy 宿主，未来主游戏路由登记不误改 Lobby。新测试 next-game-page-handoff.test.ts 临时登记 area 并调用真实 UIController，在 A records→B area→A、B 同类型不同参数、无 refresh 同路由重绘、异常失败、跨 Legacy、新旧 Portal 与过期装饰器上全部通过，finally 退还登记；未开放产品假路由。records-update-wave 的 Legacy/Next 更新波及稳定行、焦点与滚动均通过。
