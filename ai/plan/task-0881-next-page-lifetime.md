# Task 0881 · 统一页面挂载、交接与释放

状态：待验收

## 1. 任务目标与范围

将 Controller 中重复的 Next 页面交接职责收拢为一条可独立验证的生命周期。

## 2. 当前实现

controller/controller.ts 内 NextGamePageScope、prepareGamePageMount、commitGamePageMount、retireNextGamePage 和 refreshMountedNextGamePage 分别处理准备、交接、刷新。退出与同一 scope 重挂重复清理 HUD、动作、Portal、动画与视觉资源。

## 3. 目标设计

以实际挂载实例为准区分可保留的场景数据和当前 DOM 的绑定。复用现有选择与页面 scope，从 Controller 提取内聚的宿主实现。共同完成准备、提交、局部更新、解除挂载与最终释放。Controller 提供导航、游戏上下文和必要工具调用。

## 4. 施工方案

先将同页保留、同身份重挂、跨页、切换世界或运行包、销毁整理成转移表。准备阶段不能破坏旧有效页。合并解绑顺序，重挂只保留允许复用的缓存与位置。失败时清理已创建部分并保留旧页或可恢复地重建。异步运动与图片结果复核当前挂载，旧清理不得误伤新实例。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0880。沿用 nextPlayOwnerKey、sameWorkspaceRoute 与已落地的场景比较。禁止传整份 Controller 给一个只做同名转发的新类。移出后原方法仅保留确有调用者的薄入口。

## 6. 验收标准

用 next-game-page-handoff、records-update-wave、next-play-motion 及新增故障用例覆盖准备失败、局部绑定失败、连续重挂、离开中动画取消与重复释放。旧资源各清理一次，当前页仍可操作，偏好不漂移。

## 7. 工作项

- [x] 写出保留与销毁清单
- [x] 合并交接和释放并移除原重复分支
- [x] 验证失败清理、快速返回与重复销毁

## 8. 施工记录

宿主 NextPageHost 明确区分：局部刷新保留根与资源；同身份重挂只保留主题缓存、配方和位置；实现/owner 改变及销毁释放全部。单一 detach 处理域绑定、HUD、弹窗、过渡、图层；旧根的异步回调拿不到重挂后的同一 scope。准备错误保留原 DOM；绑定中途失败逆序释放已登记资源、恢复上一有效路由，必要时单次借 Legacy 重建，不回写偏好。真实 Controller 注入中途失败，确认仅释放一次、复建页 HUD 可点击；覆盖同页重挂/离开、过渡取消，next-game-page-handoff、records-update-wave、next-play-motion、next-area-page-integration 共 20/20 通过。
