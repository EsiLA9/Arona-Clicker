# 地图、作战、校验与交互分片

## 预期结构与结项依据

本轮明确包含此前 UI 审计排除的 Gameplay B，只调整软件结构。普通区域地图仍归 0914。MapRunService 负责运行所有权与对外协调，遭遇算法、输入解析、快照恢复、回执验证、商店和只读投影分别具备可验证边界。OperationRuntimeService 负责合法状态转移，参与者准入、战术规划、结算、恢复和显示分别消费必要事实。输入手势只产生意图。

先按现有算法完整迁出并对照，再拆算法内部阶段。AG-1 与 E1-GROUPED-1 可用显式策略表或封闭穷举，保留规则差异。冻结输入 → 校验 → 行动解析 → 效果推演 → 提交计划 → 原有正式提交。禁止复算时偷偷推进正式随机流，禁止让回执验证仅调用生产者重新证明自己。快照解析先构造候选，验证完整后接管。

测试基准必须覆盖两种规则、实际命令、冲突拒绝与存档恢复。比较的不仅是成功与否，还有结果顺序、变更范围、数值、RNG 游标、回执和错误分类。无需新玩法、平衡调整或界面改版。

## 施工边界

算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/story-domain-decomposition/README|剧情领域、演出会话与恢复]]。完成后继续 [[ai/initiatives/architecture-convergence/README|全仓收口、独立性验证与长期治理]]。

## 模块切片

- [[ai/plan/task-0947-map-boundary|0947 · 地图定义、运行所有权与快照契约]]
- [[ai/plan/task-0948-map-resolvers|0948 · 拆出两种遭遇算法与显式分派]]
- [[ai/plan/task-0949-map-planning|0949 · 遭遇解析、效果推演与提交计划]]
- [[ai/plan/task-0950-map-restore|0950 · 遭遇、回执和地图快照恢复]]
- [[ai/plan/task-0951-map-validation|0951 · 回执校验阶段与独立复核]]
- [[ai/plan/task-0952-map-progress|0952 · 地图商店、进度、投影与门面]]
- [[ai/plan/task-0953-operation-boundary|0953 · 作战内容、准入与准备]]
- [[ai/plan/task-0954-operation-transition|0954 · 作战阶段、决策与路线提交]]
- [[ai/plan/task-0955-operation-restore|0955 · 作战恢复校验与只读表现]]
- [[ai/plan/task-0956-operation-actions|0956 · 地图和作战点击命令分派]]
- [[ai/plan/task-0957-operation-gestures|0957 · 手势、卡片布局与作战 UI 归属]]
