# 剧情领域、演出会话与恢复

## 预期结构与结项依据

StoryService 是应用门面和生命周期协调入口。资格与入口选择 → 请求队列 → 权威会话 → 节点执行 → 完成计划 → 正式提交与后续通知。重读、预览与恢复使用原有隔离规则，共享真正一致的执行能力。一个运行只有一份权威进度和一个有效输入，不给各阶段各造状态机。

先核对 StoryNodeSession、StoryNodePlayer、StoryPlaybackCoordinator、快照与既有宿主已经承担的责任。把剩余巨型服务中的重复规则归还给它们。显式区分世界进度、owner、runId、replayId、输入 token 和当前场景。事件顺序、随机消费与提交点均属于行为契约。允许显式阶段函数，避免把所有步骤注册为全局事件。

使用一次正常主动、一次被动池、卡片换景、同通道替换、暂停恢复和重读形成贯穿对照。收尾说明预览已从 GameInstance 的业务主体迁到哪里。

## 施工边界

保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/runtime-composition/README|产品装配、运行生命周期与数据服务]]。完成后继续 [[ai/initiatives/map-operation-decomposition/README|地图、作战、校验与交互分片]]。

## 模块切片

- [[ai/plan/task-0940-story-entry|0940 · 入口资格、选择与内容绑定]]
- [[ai/plan/task-0941-story-request|0941 · 请求调度、连锁启动与移交]]
- [[ai/plan/task-0942-story-session|0942 · 运行身份、会话与状态转移]]
- [[ai/plan/task-0943-story-node|0943 · 节点执行、输入与表现输出]]
- [[ai/plan/task-0944-story-completion|0944 · 完成、奖励与后续反应]]
- [[ai/plan/task-0945-story-recovery|0945 · 重读隔离、快照与恢复]]
- [[ai/plan/task-0946-story-preview|0946 · 剧情预览、只读目录与门面收尾]]
