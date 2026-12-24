# Task 0787 · 建立经典区域三栏与主界面 HUD

状态：待验收

## 1. 任务目标与范围

做出能辨认出 Afterclass 的经典主界面常态。

## 2. 当前实现

src/ui/workspace/game-page-renderers.ts 只登记 records。components/shared/next-game-hud.ts 的返回游戏按钮在 game 会自跳。workspace/workspace-renderer.ts 的 createGameWorkspaceFrame 含会话、门控和回放。

## 3. 目标设计

复用无资源 HUD，页名为当前区域，左钮接真实上级或已有导航菜单，不做自跳。保留图鉴、背包、设置和主题入口。宽屏以原型 .layout 的 19fr 53fr 25fr、1.08vw 栏距、1.65vw 水平边距起步。三栏顶底齐平，同阴影同圆角，各自内部滚动。

## 4. 施工方案

搭出独立 Next 根，左、右接正式投影，中栏显示真实会话和必要推进操作。允许简化气泡与附件造型。处理空会话、长文本、剧情阻塞和切换偏好。必要时把未覆盖语境交还完整旧页并验证恢复。

## 5. 依赖与施工边界

依赖 0786。参考 tests/ui/workspace/next-game-page-handoff.test.ts。测试内先挂载，不提前向玩家开放半成品。

## 6. 验收标准

同尺寸比对 Chat.png 与真实原型。三栏无外层套卡、无旧页眉页脚、无横溢；用户能离开主页面，剧情不能卡死。

## 7. 工作项

- [x] 搭建经典三栏和 HUD
- [x] 验证常态及未覆盖状态

## 8. 施工记录

- 正式 Next 区域页面 src/ui/components/world/next-area-page.ts 与独立 CSS：55px 原有 HUD、三栏 19/53/25、1.65vw 边距、1.08vw 间距、同高同圆角和阴影的外围容器。资源留在设施栏，不进入 HUD。左圆按钮继续调用原世界线入口，未迁移功能走正常旧界面。
- 中栏直接调用 renderChatContent；既有 FlowScroll、剧情推进、选择、回执、滚动、唯一 data-send 管线不另做。普通 tick 保持页面及流节点身份。
- 真实 Chrome 1418×902 比较原型之后修复首轮依赖不定父高造成的全页滚动；三栏均高 812.28px、底缘 885.70px，文档高 902px，唯一 Click 底缘 870.70px。截图见 .test-artifacts/game-page-renderers-area-02-chat-ready.png 及 game-page-renderers-11-prototype-hud.png。
