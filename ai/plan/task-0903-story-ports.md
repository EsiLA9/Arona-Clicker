# Task 0903 · 剧情、聊天、通讯录动作契约

状态：待验收

## 1. 任务目标与范围

让会话输入与资料浏览各自持有正确身份，避免一次局部替换触发错误命令。

## 2. 当前实现

controller-actions-story、controller-actions-contacts 与 story-presentation-session.ts 读取普通及隔离会话。

主责索引 0903 共 5 条。基准路径样本 `src/ui/controller/controller-actions-contacts.ts`、`src/ui/controller/controller-actions-story.ts`、`src/ui/workspace/story-presentation-session.ts`。关联验证样本 `tests/engineering-modularization/story-presentation-session.test.ts`、`tests/ui/workspace/next-story-input-ownership.test.ts`。

## 3. 目标设计

分出当前会话事实、输入提交、会话导航与展示反馈。运行身份从同一权威投影取得，聊天组件不拥有全局导航状态。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。逐个改接卡片、重读、快速推进、选项与切换学生。将非通讯录交易动作交还所属领域。复用已实现的事件与令牌保护。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0902，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

同通道更换 run、跨学生、重读、旧按钮与取消均不串线。next-story-input-ownership 和 story-replay-confirmation 覆盖真实绑定。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 逐个改接卡片、重读、快速推进、选项与切换学生。
- [x] 同通道更换 run、跨学生、重读、旧按钮与取消均不串线。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 真实接线与身份所有权

- `controller-actions-story.ts` 不再导入 UIController，StoryActionPort 只有 owner/query、StoryGate 读写、StoryWorkspace 导航、具体剧情输入/诊断/启动命令、页面与 world generation 以及反馈。点击从实际 data-chat-owner / replay channel 取得 owner，不能借当前物理面板；bindPlayback 以 epoch/runId/phase/token 检查旧按钮，同 channel 后继 run 不接受前驱；正在播放普通与隔离空间的输入仍严格分派。故事卡片 gate 保留来源 owner/runId/token/replayId，取消与确认检查对象身份。确认 Replay 仍延迟同步事件至成功接受回执，避免重复导航。
- `workspace/story-presentation-session.ts` 的 StoryPresentationReadPort 只声明四种 Story query，State 只取对应会话字段。无效/已过期 channel 返回 unavailable/readOnly，不会回到普通输入。仍保留正式 channel 与独立 replay 两种展示及同一权威投影。
- `controller/story-replay-delivery.ts` 收拢原 controller-events 内启动重读时同步投递的私有队列，按具体 UI owner 保存，失败只丢当前暂存，成功只投递接受的 channel；原 accepts(event) 与 disposed 检查在真正投递处执行。控制器适配层用真实 commands.replayStory，不在 leaf 导入事件模块或 Controller。
- `controller-actions-contacts.ts` 保留选学生、返回、标记未读、待推队列触发及聊天路由，ContactActionPort 取得通讯录/剧情工作区及所需标签、准入检查、具体会话命令。角色装备/经验/好感/突破移交 GrowthActionPort，招募/商店入口移交 CommerceEntryPort，Legacy shop 结算移交 ShopActionPort（0902）。同一个真实组合层在原绑定点按各能力分别绑定，不向叶子传入完整游戏命令、读模型或 PanelState。
- controller.ts 真实的聊天替换、工作区刷新、全界面绑定入口全部改接 `createStoryActions`、`bindCharacterCommerceActions`；controller-events.ts 培养事件改接 GrowthActionPort。原 tests/ui/workspace/content-columns / next-contacts-page-integration 的直接调用同样改接真实适配器；不留旧兼容整对象重载。

### 5 项主责路径去向

| 路径 | 结果 |
| --- | --- |
| controller-actions-contacts.ts | 收窄通讯录会话；成长、交易入口与 Legacy Shop 逻辑已真实迁出。 |
| controller-actions-story.ts | 独立输入/确认/目录动作端口，重读队列经独立 delivery leaf，绑定检查保持。 |
| workspace/story-presentation-session.ts | 使用最小 Story Query 与会话事实契约；保持时序与投影结果。 |
| story-presentation-session.test.ts、next-story-input-ownership.test.ts | 原断言保持并全通过。 |

### 验收证据

- 与 0902 联动实际 UI 回归 8 文件/60 tests 全通过（52.82s）：story-presentation-session 8、next-story-input-ownership 5、story-replay-confirmation 10、next-contacts-page-integration 4、content-columns 20，另 shop/gacha/inventory 13。覆盖同 channel 变更 run、跨学生、重读拒绝/缺 ID/同步 event 先于失败/取消、失效 gate 与旧按钮、已接受 channel 不向普通输入串线、真实局部替换选择学生只绑定一次。
- `tests/ui/controller/session-recovery.test.ts` 的旧按钮复现改为真实窄 StoryActionPort 替身（没有 UIController 或完整 GameReadModel）：继续按钮正确提交，同一个旧按钮遇 phase/epoch/world 改变不会触发新 start 或重复奖励。直接 Vitest 2/2 通过。
- 本阶段未重设计 Story 运行规则或目录/会话管理器内部职责，其他 controller 内导航优化留给后续任务。未做浏览器独立验收；有真实 DOM 与正式命令回归证据。
