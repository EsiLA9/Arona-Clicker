# Next 高级设置与系统服务入口

## 首页与设置的关系

玩家从功能菜单进入高级设置，先看清当前环境，再决定调整偏好还是管理游戏内容。左侧简洁身份图与分类，中间首页展示大小有别的服务入口卡，右侧默认显示当前环境。选具体分类时，中栏变为设置组，右栏跟随所选项解释或预览。独立服务另开一页并可返回。

首批保证存档、数据包、记录、外观与已有高级编辑器入口可达。常规、音频、游戏行为等只在确有设置时出现。首页有明确的首要动作，避免三列重复同一套导航。

## 施工顺序

- [[ai/plan/task-0850-settings-next-host|0850 · 高级设置入口与三栏导航]]
- [[ai/plan/task-0851-settings-next-home|0851 · 服务首页与运行状态卡片]]
- [[ai/plan/task-0852-settings-next-options|0852 · 设置分组与真实控件]]
- [[ai/plan/task-0853-settings-next-preview|0853 · 主题预览与设置往返验收]]

## 6.2 施工约定

整批按 [[ai/initiatives/next-settings/README|高级设置]] → [[ai/initiatives/next-records/README|记录]] → [[ai/initiatives/next-datapacks/README|数据包]] → [[ai/initiatives/next-saves/README|存档]] → [[ai/initiatives/next-system-integration/README|联调]] 推进。接续 0828–0849，优先复用届时已完成的页面与控件。组内按下列编号连续施工至负责人手工验收。Task 所列源码以 src/ui/ 为相对起点，其他目录从仓库根写起。施工前沿当前调用方和测试核对变化。

- 从正式 /game 入口交付。沿用 Next/Legacy 偏好、路由分流和原有返回语义。每个页面只有一个活动宿主。保留现有可用功能和未迁移分支，临时回退不改变偏好。不要改造编辑器、原型、地图绘制或 Gameplay B。
- 遵循 [[ai/guide/context-packs/ui-presentation]]。以正式 Next HUD 和三栏为准，标题、左右工具锚点稳定。宽屏鼠标操作，统一圆角、图标、选中态和动作层级。大图用于识别内容，正文保持安静。长说明点击后常驻，短提示才使用 Hover。复用现有主题、背景、多图层和控件资源，限制页面自行配置结构的范围。
- 只有真实跨页才按 [[ai/initiatives/next-render-management/native-ripple]] 参与涟漪。筛选、选择、数量、校验和状态刷新保持局部，保留各栏滚动与输入。异步结果核对页面、对象与会话，离开释放绑定。复用已验证控件，不先造通用后台框架。
- 只接真实查询、命令和能力。需要补显示数据时优先扩充现有只读投影，组件不直读存储。缺失能力记录来源与后续需求，不用演示项填满页面。涉及存档、应用或清除的测试使用隔离数据。
- 依 [[ai/guide/task-workflow]] 更新任务和索引。经 npm test 运行相关用例，组末走真实浏览器并记录入口、结果、未覆盖分支及关键截图，临时证据置于 .test-artifacts/。每项无须全量回归。
