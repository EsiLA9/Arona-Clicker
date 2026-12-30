# 区域地图与废墟调查

> 当前相关回归见 `tests/engineering-modularization/area-travel-commit.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## 区域地图交通

区域地图交通沿用 `area-map-workspace.ts` 的节点和详情区：当前区域通过主题色实心节点标记，详情显示到访状态，固定动作区区分普通前往、乘交通前往与快速返回。`area-map-dom.ts` 按节点身份原位更新。连线只显示领域中的真实连接，单向通路使用箭头。地图不授予通行资格。此为现有地图组件的扩展，行为覆盖见 `0e666f00:tests/ui/area-map/area-map-controller.test.ts`。

区域导航图复用游戏三栏 Frame/Titlebar 和左侧真实 Area rail。中栏为平面 SVG 节点画布，右栏为独立详情滚动区与操作反馈。point/landmark/portal 仅区分外观，选中/Focus 用既有 cyan 与主题文字色，行为来自领域脱敏投影。图册切换复用中栏工具条，更新只协调图册控件与地图区域，保留现有地图节点和视口。复用入口：`src/ui/components/map/area-map-workspace.ts`、`src/ui/workspace/area-map-dom.ts`、`src/ui/css/area-map.css`。稳定节点 / 刷新与会话语义见 [[area-map-overview]]。不复制 Init / GlobalEnh 的母子图层级。

## 调查入口与现场

入口仍来自当前区域的正式设施。准备页用左侧选择真实队员、中栏说明出发或续行、右侧查看当前名单；已有结局先返回结束本次，才可重新出发。现场沿用 Next HUD：左学生和手中牌，中间经典消息流和唯一 Click，右侧镜像摆放遭遇对象。门的“阻碍”、学生的“疑虑”用自己的词；普通摆设没有假血条。

点击卡牌在原槽查看；悬停预览合法对象，拖到目标改指，拖到中间 Click 打开普通牌替换。真正的费用、退场、发现和开箱结果在确认回合后才呈现。顶部可以开关播片；离开或跳过不重新结算。基础牌面也用于培养页，三栏、指向与演出样式只在这套页面加载。

源码：`src/ui/components/map/field-trip-page.ts`、`src/ui/pages/field-trip-interaction.ts`、`src/ui/css/field-trip.css`。旧扇列和独立 Operation 工作区不再是视觉规范。

[[ai/guide/afterclass-evidence/afterclass-playback/verification|现行废墟调查：游玩入口、验收与限制]]
