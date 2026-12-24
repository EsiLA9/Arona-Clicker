# 玩家 UI 应用控制与表现模块拆解

## 预期结构与结项依据

UIController 只保留应用级生命周期、导航、更新与必要的稳定兼容入口。启动装配 → 应用会话 → 导航或更新协调 → 页面宿主 → 模块局部投影和动作。读写端口由第二组提供。已建 NextPageHost、NextPlayScene、滚动工具、主题会话及更新调度器优先接管。不得再复制一层平行宿主。

从 renderApp、applyUIUpdate、bindEditorWorkbench 与构造器入手追到真正的变更原因。工作台由 0916 衔接，作战动作由 0956 接管。本组应让控制器无需感知每个具体按钮、图片槽、业务 DOM 或查询。新页面、新通知、新主题资源各试一次，说明究竟改了哪些模块。

沿用既有 HUD 几何、页面返回、聊天和原生过渡。控制器 500–900 行是方向，最终在编辑器和作战迁出后复核。

## 施工边界

保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/ui-contract-separation/README|UI 状态、页面协议与最小能力]]。完成后继续 [[ai/initiatives/editor-controller-decomposition/README|工作台、故事编辑器与运行时编辑器分治]]。

## 模块切片

- [[ai/plan/task-0906-ui-composition|0906 · UI 启动与控制器装配]]
- [[ai/plan/task-0907-ui-lifecycle|0907 · 应用启停、订阅与失效管理]]
- [[ai/plan/task-0908-ui-update|0908 · 调度、更新计划与实际提交]]
- [[ai/plan/task-0909-ui-navigation|0909 · 路由、返回与选择页协调]]
- [[ai/plan/task-0910-ui-render|0910 · 页面渲染、区域挂载与原生过渡]]
- [[ai/plan/task-0911-ui-chat|0911 · 聊天流、滚动与前台交互]]
- [[ai/plan/task-0912-ui-visual|0912 · 主题会话、资源与局部绘制]]
- [[ai/plan/task-0913-ui-overlay|0913 · HUD、弹窗、浮层与交互设施]]
- [[ai/plan/task-0914-ui-play|0914 · 区域、设施、通讯录与普通地图表现]]
- [[ai/plan/task-0915-ui-system|0915 · 系统服务呈现与应用门面收尾]]
