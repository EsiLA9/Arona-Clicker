# Task 0832 · 店铺身份与店长留白

状态：待验收

## 1. 任务目标与范围

把店铺接到 Next 并留好未来店长对话的位置。

## 2. 当前实现

controller/controller-modals.ts 创建含 spotId、shopId、ShopSession 的 shop 工作区。components/inventory/shop.ts 的 createShopWorkspaceFrame 定义旧三栏。

## 3. 目标设计

复用 shop 的实际会话身份与返回来源。左侧采用当前 AreaHero 的图层和标题语言，明确显示正在访问的店铺、所属位置。下方仅保留空间，不生成消息或输入框。

## 4. 施工方案

先核对原左栏 feed 与持有量信息，把交易必要信息放到右栏。绑定现有 Spot 与店铺资源，缺图沿用所属区域主题。销毁时释放该会话的视图状态。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-shop/README]]。参考背包的挂载方式。禁止接入聊天服务、伪造店长或把店铺当作玩家当前 Area 写回。

## 6. 验收标准

分别从两个店铺进入，核对名称、背景、返回位置和购物篮隔离。左下无假消息、空白错误或无效按钮。

## 7. 工作项

- [x] 把店铺接到 Next 并留好未来店长对话的位置。
- [x] 分别从两个店铺进入，核对名称、背景、返回位置和购物篮隔离。左下无假消息、空白错误或无效按钮。

## 8. 施工记录

从真实 `openSpotShopModal` 的 Spot/Shop/WorkspaceLocation/ShopSession 入口注册 `shop` Next 页面，不套旧三栏。返回入口使用同一 Next HUD（左上及店铺左侧的真实返回），保留原区域/设施来源并退出单一主题会话；从店铺进入背包按离店处理，释放购物篮与临时主题，避免未挂载会话泄漏。入口检查当前 Area、现存商店与条件，远处废弃 Spot 不会开店。左侧真实名称、所属区域和店铺介绍；图层优先店铺声明、设施主题、区域主题，均走 NextVisualStack/NextAreaVisualRuntime，下部仅自然延伸，未模拟任何店长对话。开关店使用现有 native transition 导航标记。

本机 Happy DOM 实际引擎测试 `next-shop-integration.test.ts` 5/5，Legacy `commerce-receipt-feedback.test.ts` 6/6。实际阿比多斯从 Area 设施聚焦开店、原路恢复 Area 与同一设施 focus；在同一 GameInstance 正式开始 theme_showcase 世界线并由真实设施入口打开第二实际 Spot（theme_showcase_b），共享原 ShopDef 而不是篮，左栏真实设施名称、同一 HUD，测试确认两次不同 ShopSession/空篮、旧按钮失效、远处 Spot 拒绝、背包退场均通过。浏览器组末记录由 0835 汇总。
