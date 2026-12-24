# Task 0836 · 抽取入口与抽取点身份

状态：待验收

## 1. 任务目标与范围

从设施和全局入口进入同一个 Next 抽卡页面。

## 2. 当前实现

controller/controller-modals.ts 的 openGachaModal 与 openSpotGachaModal 使用弹窗，后者带 spotId、own/global 和 opener。workspace/game-page-renderers.ts 负责页面分流。

## 3. 目标设计

在既有导航体系补最小页面身份，保留来源、作用域和返回点。左上复用 AreaHero 展示真实抽取点。无设施来源时用全局抽取标题与通用资源。

## 4. 施工方案

查清所有入口，先分流再决定页面或旧弹窗。复用现有可访问性检查，离开时恢复原 Area 或其他入口。原弹窗只给仍走 Legacy 的路径使用。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-gacha/README]]。无需把抽取点伪装成新的 Area。不要同时挂载弹窗和 Next 页面。

## 6. 验收标准

分别从设施及全局打开，核对标题、可选池范围和返回。不可访问或设施失效时无残留遮罩、错误来源或绑定。

## 7. 工作项

- [x] 从设施和全局入口进入同一个 Next 抽卡页面。
- [x] 分别从设施及全局打开，核对标题、可选池范围和返回。不可访问或设施失效时无残留遮罩、错误来源或绑定。

## 8. 施工记录

2026-12-24，基线 f268a497。正式设施原 data-open-spot-gacha 入口保留，Next HUD 菜单增加此前缺少实际模板的全局招募入口，统一进入注册的 gacha route（sessionId 属于 UI 页面，不伪装 Area/Shop 或新业务实例）。实际 Spot 必须仍在当前区域、revealed utility 且具有真实 gacha functionality；通用入口沿用 general route。临时页面保留真实 source route、workspace、选中角色/会话 owner、Area/Spot 焦点与强化选择，原 Play 滚动恢复机制继续适用。全局与 Spot 使用同一个页面、不会同时打开旧 modal。Legacy 选择或不接管来源仍使用正式原 modal；Active Gacha 转 Legacy 时先清理本页临时会话并恢复合法源，不为 Next-only route 编造旧页面。

真实 Controller 复验：设施的专有/通用范围，Area 聚焦及滚动83原路返回，全局实际菜单，切 Legacy 恢复 Area，旧全局 modal 打开、再切 Next。原 Next 支付 portal 依旧保持源，原招募 modal 验收按新正式页面迁移（Same Spot 的局部主题依旧生效且无旧弹窗）。联合 5/5，临时会话 token 精确增加 sessionId 后抽卡专项 3/3。真实 Chrome 主要路径证据由 0839 联合记录。
