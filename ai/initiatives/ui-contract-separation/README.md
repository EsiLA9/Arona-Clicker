# UI 状态、页面协议与最小能力

## 预期结构与结项依据

优先治理形成 102 文件混合环的三个汇集点。状态形状要能在不导入视图的情况下使用，页面协议要能在不载入页面实现的情况下引用。应用组合端同时知道 UIController 和消费者，消费者只知道自己的输入、查询、动作与失效规则。

以一次商店结算为例。页面拿到报价查询、确认命令、局部刷新和反馈。交易会话由原工作区持有，页面不能借此直接打开编辑器或修改世界进度。类似能力可跨页共享，按共同变更原因组合。新接口优先贴近使用者。仅在顶层映射一次真实实现，需保持 this 的方法显式绑定。

以 48 个 UIController 纯类型消费者为基数，先拿容易迁出的模块证明方法，再给主控制器、编辑器和 Gameplay B 各自的迁移片留下明确清单。验收以依赖图的实际边和能用小型替身测试为准。

## 施工边界

本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/architecture-foundation/README|架构基线、值环与基础层边界]]。完成后继续 [[ai/initiatives/ui-controller-decomposition/README|玩家 UI 应用控制与表现模块拆解]]。

## 模块切片

- [[ai/plan/task-0898-panel-contracts|0898 · PanelState 与工作区状态归属]]
- [[ai/plan/task-0899-page-contracts|0899 · 页面契约、策略与具体注册分离]]
- [[ai/plan/task-0900-view-context|0900 · UIContext、查询与展示基础契约]]
- [[ai/plan/task-0901-ui-host-ports|0901 · 盘点控制器消费者并建立窄能力试点]]
- [[ai/plan/task-0902-commerce-ports|0902 · 物品、商店、抽卡与成长动作收口]]
- [[ai/plan/task-0903-story-ports|0903 · 剧情、聊天、通讯录动作契约]]
- [[ai/plan/task-0904-service-ports|0904 · 系统页与存档操作端口]]
- [[ai/plan/task-0905-visual-ports|0905 · 视觉、主题与提示消费边界]]
