# Next 记录与图鉴

## 记录页定位

把纵向汇总页改为可浏览的只读档案。左侧选分类与可用范围，中间根据内容采用统计卡、成就条目、图鉴或回执流，右侧看具体档案。进入总览默认显示有可靠次序的近期活动。不要把已装载内容数当成玩家的收集进度。

首批纳入已有统计、成就、闲聊收集、色彩组、装备、角色与可查询交易。区域画册、物品发现史、完整剧情年表和历轮历史待有对应发现与归属数据后扩展。

## 施工顺序

- [[ai/plan/task-0854-records-next-layout|0854 · 记录三栏与范围切换]]
- [[ai/plan/task-0855-records-next-achievements|0855 · 总览与区域成就详情]]
- [[ai/plan/task-0856-records-next-codex|0856 · 内嵌闲聊、色彩组、装备和角色图鉴]]
- [[ai/plan/task-0857-records-next-history|0857 · 交易记录与近期动态]]
- [[ai/plan/task-0858-records-next-refresh|0858 · 记录刷新与浏览恢复验收]]

## 6.2 施工约定

整批按 [[ai/initiatives/next-settings/README|高级设置]] → [[ai/initiatives/next-records/README|记录]] → [[ai/initiatives/next-datapacks/README|数据包]] → [[ai/initiatives/next-saves/README|存档]] → [[ai/initiatives/next-system-integration/README|联调]] 推进。接续 0828–0849，优先复用届时已完成的页面与控件。组内按下列编号连续施工至负责人手工验收。Task 所列源码以 src/ui/ 为相对起点，其他目录从仓库根写起。施工前沿当前调用方和测试核对变化。

- 从正式 /game 入口交付。沿用 Next/Legacy 偏好、路由分流和原有返回语义。每个页面只有一个活动宿主。保留现有可用功能和未迁移分支，临时回退不改变偏好。不要改造编辑器、原型、地图绘制或 Gameplay B。
- 遵循 [[ai/guide/context-packs/ui-presentation]]。以正式 Next HUD 和三栏为准，标题、左右工具锚点稳定。宽屏鼠标操作，统一圆角、图标、选中态和动作层级。大图用于识别内容，正文保持安静。长说明点击后常驻，短提示才使用 Hover。复用现有主题、背景、多图层和控件资源，限制页面自行配置结构的范围。
- 只有真实跨页才按 [[ai/initiatives/next-render-management/native-ripple]] 参与涟漪。筛选、选择、数量、校验和状态刷新保持局部，保留各栏滚动与输入。异步结果核对页面、对象与会话，离开释放绑定。复用已验证控件，不先造通用后台框架。
- 只接真实查询、命令和能力。需要补显示数据时优先扩充现有只读投影，组件不直读存储。缺失能力记录来源与后续需求，不用演示项填满页面。涉及存档、应用或清除的测试使用隔离数据。
- 依 [[ai/guide/task-workflow]] 更新任务和索引。经 npm test 运行相关用例，组末走真实浏览器并记录入口、结果、未覆盖分支及关键截图，临时证据置于 .test-artifacts/。每项无须全量回归。
