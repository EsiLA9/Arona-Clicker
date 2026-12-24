# Task 0913 · HUD、弹窗、浮层与交互设施

状态：待验收

## 1. 任务目标与范围

让菜单、提示和弹窗的共同交互在跨页与局部替换时遵守同一生命周期。

## 2. 当前实现

controller-modals、controller-actions-topbar、next-game-hud 与 interaction 模块分别处理菜单、弹窗、焦点与浮层。

主责索引 0913 共 16 条。基准路径样本 `src/ui/components/shared/errors.ts`、`src/ui/components/shared/header.ts`、`src/ui/components/shared/next-game-hud.ts`。

## 3. 目标设计

通用交互管理打开、定位、取消、焦点与释放，业务确认和目标资格由具体功能处理。HUD 工具使用同一导航入口。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按菜单、弹窗、提示和开发工具迁移绑定。保留原快捷入口、作用域和遮罩顺序，删除重复注册与全局 DOM 猜测。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0912，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

叠层退出、失去锚点、切页面、同页重挂后无残留。一次取消只关一层，一次确认只交一份命令。HUD 对齐保持。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按菜单、弹窗、提示和开发工具迁移绑定。
- [x] 叠层退出、失去锚点、切页面、同页重挂后无残留。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成交互宿主职责接线，正式业务确认保留原命令入口。

- controller-modals 不再接收 UIController：招募/强化 modal 使用实际 CommercePortalHost 的当前 surface lease、ModalManager.owns、spot eligibility、报价、GachaOfferPort、局部回执刷新和明确 opener。现有 bind-before-publish、reject/replace、成功后关闭/重建保持。ShopOpenHost 使用原路由、临时主题、真实 ShopSession 工作区 install 回调而非随意写模型。用户主题 modal 与其辅助浮层在 user-theme-dialog（见 0912），原 controller-modals 从 1216 行降至约 210 行，不把主题与业务结算合并到一个超级服务。
- 通用 topbar binder 只接收 TopbarActionPort；controller 组合点显式创建 route/Editor/style loading/collection/modal/save/主题浮窗 callbacks。navigateFromTopbar 本身只消费 TopbarNavigationPort，调用已有 Next system service trail 和非破坏性草案退出判定，而不读取 Controller。真实整页、局部列、独立 saves 绑定全部改为 topbarActionHost()。withSurfaceStyles 仍以真实 Controller lifetime 做加载门闩，不用每次新建 port 错当 owner。topbar 同一按钮重挂用 WeakMap lease 替换旧点击监听，主题浮窗拖动复用既有 bindOverlayDrag 的 pointer capture/取消/释放；保留之前 x/y 边界和恢复机制。
- HUD 本身只发出既有 data-service / data-topbar-action，NextPageHost 持有释放函数。同一 HUD DOM 重绑先撤旧 lease 后创建新监听；旧释放函数不会误销新绑定。Esc 先问 ModalManager 的真实栈/原生 dialog ownership，再由 HUD menu 处理；defaultPrevented/IME/旧离线 HUD 不抢焦点。新增独立 hud-lifetime regression：两次绑定同一节点只切一次，旧 dispose 不关闭新 lease，Modal Esc 只关一层，下一次才关 HUD；卸载后无残留。另测 topbar retained button 重绑只发一次导航且 detached 不调用命令。
- runtime-frame-inspector 接收 actual FrameInspectorNavigation port：现行作者工作副本查询、核实后精准文件打开回调、所属 document。历史证据校验不绕过原 source/report/file revision，仍由实际作者工具打开原文件，非展示层猜测当前同名条目。main 在 DEV 装配这项回调；无产品控制器类型反向引用。
- 主责 16 路径逐项覆盖：errors/header/rail/tabs/toast/workspace-titlebar 仍各自原模板或已独立提示服务；next-game-hud 更新生命周期；controller-actions-topbar、controller-modals 真实绑定迁移；frame-inspector 保留工具本体及释放，runtime-frame-inspector 改接端口；focus、overlay-scrollbar、popovers 已拥有各自具体资源与宿主释放，未重写其原机制；overlay-drag 直接复用于主题浮窗；modal 增加真实 keyboard ownership query，无新增全局 DOM 规则。现有弹窗关闭/失败回滚和 scope 释放测试继续覆盖。
- 验证同 0912 合并命令 43 files /187 tests 全通过（包括真实招聘 modal 异常回滚、好感/主题、独立 Next page handoff、host-owned-portals、HUD 及 topbar 寄存）。TypeScript exit 0。组负责人正式浏览器验证设置/主题工具/跨 Next–Legacy 与返回通过；本片未单独执行真实浏览器 HUD 截图目视验收，未声称未测的手工对齐。
- Atlas snapshot Controller 纯类型源 23 个；next-theme-session/controller-theme/theme-lab/controller-modals/controller-actions-topbar/runtime-frame-inspector 的控制器类型引用及旧整体实参入口退出。剩余新业务 adapter 为真正组合或后续编辑迁移对象，由组末继续复检。
