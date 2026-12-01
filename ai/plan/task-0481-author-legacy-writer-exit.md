# Task 0481 · 删除失去消费者的旧作者写路径

状态：待处理

## 1. 任务目标与范围

所有已接管编辑器的常规写操作通过文件工作副本，删除已失去消费者的旧服务与兼容入口。本切片对应 M04-B 的 M2b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

0479 提供写入矩阵。现有 `StoryDraftPersistence`／`RuntimeEditorDraftPersistence`、Runtime 直接作者操作与 `StoredPack.datapack` 编辑可能仍被旧控件或工具调用。

## 3. 目标设计

Workbench 只留实例和 UI 状态。工作副本持有原文及待修正字段。包库拥有身份、配置及发布产物。Registry 是应用结果。独立试播持有本次固定输入。

## 4. 施工方案

逐行核对当前调用方与实测，删除已迁能力对应的草稿键读写、命令、直接写包和运行写回。保留的其他产品调用逐项写明范围与后续归属，例如由 R02-C 管理的实体。移除重复测试支架，同时保留正式应用、停止/释放和独立试播回归。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0466-author-story-operations|0466]]、[[ai/plan/task-0467-author-story-travel-nodes|0467]]、[[ai/plan/task-0468-author-story-click-options|0468]]、[[ai/plan/task-0469-author-story-inspector-presentation|0469]]、[[ai/plan/task-0470-author-entry-activation|0470]]、[[ai/plan/task-0471-author-entry-outcomes|0471]]、[[ai/plan/task-0472-author-entry-passive-pools|0472]]、[[ai/plan/task-0474-author-init-business-fields|0474]]、[[ai/plan/task-0475-author-area-topology-access|0475]]、[[ai/plan/task-0476-author-spot-payment-upgrades|0476]]、[[ai/plan/task-0477-author-spot-functions|0477]]、[[ai/plan/task-0478-author-directory-commands|0478]]、[[ai/plan/task-0479-author-legacy-write-guard|0479]]、[[ai/plan/task-0480-author-current-format-only|0480]]。不执行清存储。不以移除旧版本兼容为由砍当前现用业务。更宽的 Runtime／Registry 归后续 R03/R04。

## 6. 验收标准

从 Story、Entry、Directory、World 和通用文件连续编辑与返回，监测无旧作者写入。对被删除的入口做引用与边界核查，对保留消费者保留具名运行证据。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 按消费者矩阵删除旧存储与命令路径。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。给 0482 一份覆盖实际入口的最终写入责任矩阵。
