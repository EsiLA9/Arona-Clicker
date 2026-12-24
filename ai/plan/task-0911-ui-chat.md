# Task 0911 · 聊天流、滚动与前台交互

状态：待验收

## 1. 任务目标与范围

让聊天与演出共用正确的流更新机制并保留各自独立的阅读位置。

## 2. 当前实现

refreshChatPanel、presentation/chat-stream、flow 和 next-scroll 涉及多个聊天根、发送门禁和位置。

主责索引 0911 共 10 条。基准路径样本 `src/ui/columns/chat-content.ts`、`src/ui/columns/column-scroll.ts`、`src/ui/flow/flow-entry.ts`。

## 3. 目标设计

聊天表现服务管理流、增量绘制、横幅、输入归属与跟尾策略，普通栏位继续用共用位置工具。既有正式剧情查询决定可写性。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。提取当前流同步、可见根选择和局部移交。区分用户上翻与跟尾，恢复时核对会话、通道与运行。避免把同一条消息写到两份历史。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0910，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

长流中段、底部新消息、羁绊换景、重读结束、同名新进度均保留正确位置。普通 Click 与演出提交不重复。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 提取当前流同步、可见根选择和局部移交。
- [x] 长流中段、底部新消息、羁绊换景、重读结束、同名新进度均保留正确位置。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 真实迁移与所有权

- 新增 `src/ui/presentation/chat-surface-coordinator.ts`：原 Controller 内 pending reward / travel 队列及 reward timer 现在由每个 UI 实例的 ChatSurfaceCoordinator 持有。保留旧读写队列入口供 EventBus/区域导航消费者，实际计时、逐 owner 是否正在播放、延迟重试、保存/下一 Story 前 flush、销毁取消全部归该协作者。移动通知先于输出同步，仍使用原 epoch/sequence 边界；不得重复写历史。
- 同一 sync 被全量页绘制与局部聊天更新使用；真实 refreshChatPanel 保留应用级生命周期、native scene 等时序守卫，再调用协作者。协作者取得各语义栏、Next Story、Next Area/Contacts 已连通根；依真实 owner、replay channel、run 投影选出 read-only 或正式输入状态；原先 capture/release/restore/observeChat、焦点恢复、弹层失效、原命令绑定与主题刷新顺序保持。宿主以独立回调提供查询和挂载，不传入 Controller。ChatStream 只读取 Playback/ReplayPlayback 所需方法。
- 正式 channel 复原也独立：restoreFormalStoryChannel 只接受 engine 当前正式 channel、保留隔离 replay、拒绝同 run 重复投影，先设真实 owner 再路由和 activate。最终剧情输入由 0903 的 StoryActionPort 和既有 token gate 继续裁决，经典 Click 和演出不要共用命令。
- 10 项主责文件按责任核查：chat-content、flow-render 保留原渲染，flow-entry 保留历史条目标识和局部投影数据，chat-stream 收窄查询；column-scroll、flow-scroll、interaction/scroll、workspace-scroll、next-scroll 保留原按挂载、世界与会话区分的滚动 lane；foreground-interaction 保留共用 gate。未伪造第二套滚动算法。

### 验证

- 前置对照：上一组 0902/0903 真实 DOM 回归中 content-columns 20、story-replay-confirmation 10、next-story-input-ownership 5、contacts 4 均通过；组末 integration 日志中 next-area-page 10、next-contact-targeted 1 等亦通过（大套有其他失败，不称为整体通过）。
- 迁移后 `node node_modules/vitest/vitest.mjs run --silent --maxWorkers=1` 的 8 文件/54 测试全过（57.84s）：content-columns 20（同一流两个独立阅读位置、底部才跟随异步图片、切换 tab 复原）、next-area-page 10（同名新世界不恢复旧位置、重复进入后的单一经典 Click）、story-replay-confirmation 10、next-story-input-ownership 5（同 channel 新 run、旧 gate 取消与确认、禁止普通流回退）、contacts / refresh / facility / portal 次要直接消费者。
- 新增 `tests/engineering-modularization/chat-surface-owner.test.ts` 1/1 通过，独立 ChatSurfaceCoordinator 无 UIController：global 奖励立即入流、student 正在演出则延迟，重复安排仅一个 tick，强制 flush 撤销延迟，dispose 后无幽灵奖励。
- 不变更存档格式、输出协议、随机、浏览器 scroll 算法；全组最终类型与架构检查由负责人汇总。
