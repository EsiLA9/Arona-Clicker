# Task 1000 · 统一工作区关闭与服务跳转的离开裁定

状态：待验收

## 1. 任务目标与范围

修复剧情等工作区拒绝关闭后，顶部栏或专用入口仍能进入其他服务的问题。保留临时覆盖、显式退出与实例重置的不同语义。

## 2. 当前实现

src/ui/controller/controller-actions-topbar.ts 的 navigateFromTopbar 在旧分支先 disposeWorkspace 再 navigateToService。src/ui/workspace/application-navigation.ts 的 disposeWorkspace 遇 departure.mayClose 为 false 直接返回 void。src/ui/pages/assembly.ts 将剧情交给 story.ts 的 mayCloseWorkspace，未完成回放可能请求取消后返回 false。controller.ts 的 createInventoryPage.open 也会连续关闭、跳转和渲染。

在真实 Legacy Story 页面强制 mayCloseWorkspace 返回 false，经 topbarActionHost().navigate('settings') 观察到检查一次、目标已提交、原工作区被清空。此探针证明拒绝信号丢失，尚需核实真实回放时序。

## 3. 目标设计

让来源与目标共享一次导航决定。区分无工作区、允许退出、明确拒绝和等待业务结束。复用 ApplicationNavigation、NavigationCommit 和宿主确认。只在目标生效后消费来源并释放原页，失败可恢复。原业务明确要求的取消可以发出一次，不能把已请求取消理解成获准切页。

## 4. 施工方案

1. 在 tests/ui/workspace 增加正式失败回归，真实挂载后经顶部栏操作，核对检查次数、原根、路由、历史与目标业务命令。另以真实未完回放验证取消及其后续事件。
2. 沿 disposeWorkspace、closeLegacyWorkspace、navigateToService 和 openInventory 查到端口包装与事件最外层。区分独立返回和关闭后进入新服务。消除先完整关闭并渲染中间页面再进入目标的双提交。
3. 覆盖目标构造或绑定失败、取消后重试，检查抽卡、商店和地图到背包的显式退出规则。拒绝后不自动重发请求。

## 5. 依赖与施工边界

遵循 [[ai/initiatives/controller-closeout/README|本组设计与施工顺序]]。Next 已接管但未成功时禁止借 Legacy 重试。未接管的旧分支仍要遵守离开裁定。正式换实例后禁止恢复旧实例。

## 6. 验收标准

拒绝后不进入设置或背包，原控件可用，无新增历史、重复取消或目标激活。成功只提交一次，挂载失败可重试。覆盖 Next、Legacy、真实无效编辑草稿和专用入口，单列强制拒绝与真实回放的结果。

## 7. 工作项

- [x] 复现并记录基准，核查实际消费者。
- [x] 统一工作区关闭与服务跳转的离开裁定，清理失效路径。
- [x] 完成第六节验收与相邻路径回归。

## 8. 施工记录

产品提交 `87745db9`。Legacy 顶栏的设置、背包、星图和侧栏背包原先先“返回”再进入目标；现在只向当前页申请一次离开，再把目标挂载和来源收尾放在同次导航中。引擎自己的剧情转向不走这条用户主动退出路径。Next 设置的临时覆盖不丢弃商店草稿，也不改变正式引擎机制。

- 独立红绿对照：在产品旧版 `9e64da51` 上运行最终的剧情回放和宿主两份测试，27 过、7 败。本项占 5 败：强制拒绝后设置和背包仍提交；星图换掉原根；真实未完回放取消后仍切走；专用背包渲染两次。在 `87745db9` 同两文件 34/34。
- 强制拒绝不是实际编辑错误。另在 `next-area-page-integration.test.ts` 验证了非法编辑草稿保留、目标准备/绑定失败时原稿能继续使用及重试；真实引擎回放先拒绝并取消一次，下一次用户点击才允许导航。
- `next-shop-integration.test.ts` 另有真实商店→背包目标构建失败及手动重试：原根/购物篮/历史都保留，重试成功只清一次，没有购买。正式引擎、Gameplay B UI 与原型未因此改变。
- 组末加查：`9b519d6d` 修复正式读档/重置把旧回放发给新实例。旧版正式保存回归 0/2，新版保存/回放/恢复三套 25/25，覆盖同一轮次重入仍能清理自己的回放。
