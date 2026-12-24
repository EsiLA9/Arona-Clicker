# Task 0872 · 剧情入口、演出通道与回退复现

状态：待验收

## 1. 任务目标与范围

复现羁绊链何时首次切入 Legacy，并列出本组需要覆盖的真实入口。

## 2. 当前实现

workspace/game-page-renderers.ts 的 areaPage.supports 限制带通道的 game、area 和 contacts，注册表缺 story。controller/controller-actions-story.ts 的卡片、令牌、主动启动与重读走不同分支。tests/ui/workspace/next-contacts-page-integration.test.ts 主动断言真正重读回退。

## 3. 目标设计

在施工记录保留一张路径表，列来源、触发动作、事件、上下文、工作区、实际渲染器、通道及结束去向。区分现场复现、源码推断和仍缺样本。

## 4. 施工方案

从流内 data-kizuna、data-story-card-token、故事目录、主动与被动入口追至 controller-events.ts 的 storyTriggered、storyContextMoved 和结束处理。跟踪首次进入、换景、重读、完成后返回及恢复中的选择过程。补可重复的最小用例，记录修复前结果。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。不承诺每张卡都会回退。先保留现有安全断言，按对应页面落地顺序替换。临时观察不得持久化玩家聊天或在产品留调试面板。

## 6. 验收标准

至少复现一条真实控制器触发的 Legacy 路径，同时证明普通聊天与同学生正式通道仍能走 Next。列清首次失败点、偏好前后值和对应后续 Task。

## 7. 工作项

- [x] 复现羁绊链何时首次切入 Legacy，并列出本组需要覆盖的真实入口。
- [x] 至少复现一条真实控制器触发的 Legacy 路径，同时证明普通聊天与同学生正式通道仍能走 Next。列清首次失败点、偏好前后值和对应后续 Task。

## 8. 施工记录

### 施工前实测（6b993004）

当前没有修改产品逻辑。真实 GameInstance 使用正式 Base 数据，外挂 Happy DOM 进行已挂载 UI 点击，而非手工填充 storyReplay 字段。三个基线均记录于 .test-artifacts/story-next-0872-baseline.log，专项测试 story-replay-confirmation.test.ts -t "0872 baseline" 3/3 通过（通过的是对现存问题的复现，不是 Next 迁移通过）。

| 入口 | 实际通道及去向 | 首次问题 |
| --- | --- | --- |
| 普通通讯录白子好感推送 | 获取真实 Shiroko → Next 通讯录 → 实际推进原 Base shiroko_drink_invite 至可点击 entryCard | 仍 Next；不是普通聊天整体不可用 |
| 上述羁绊卡 data-story-card-token → 正式确认 | base:activestory:shiroko_drink，owner=null，真实 replayId/runId，isReplay=false，route=game，物理位置 base:area:schale_main；正确旧 pane 已绑定该通道 | areaPage.supports 拒绝 game 的一切 replayId，Next 偏好未改变但进入 Legacy |
| 独立 Area 重播（既有正式回放测试内容） | story 目录条目 → data-replay-story → 真实接受确认，isReplay=true，owner=null，route=game | story 路由未注册；后续 game 有 replayId，仍 Legacy |
| 独立角色重播（既有正式回放测试内容） | owner=Hoshino，真实 replayId/runId，route=contacts，正确角色/通道绑定 | contacts.supports 只允许匹配 owner 且 isReplay=false 的通道，真重播仍 Legacy |

### 当前实际链路与整改去处

- controller-actions-story.ts 的正常卡片和 data-kizuna、data-story-card-token、data-replay-story 都使用原有提交；sourceRunId/sourceToken/sourceReplayId/owner 必须一致。已接受独立重播由 runConfirmedStoryReplay 接收正式结果之后再发布同步积累的真实事件，不能在 UI 中再启动一次。0876 处理确认重复、旧控件、source token/replayId 及失败回执（当前 startReplayEntry 前先改 entryId 是应核查的失败分支）。
- StoryService isolate/announceChannel 使正式父子演出拥有 replayId 与 isReplay=false；不等价于玩家重播。controller-events.ts storyTriggered/storyContextMoved 根据真实上下文调整会话 owner、通道和路由，activateStorySpace 微任务需核对当前 run；storyRunEnded 处理完成或替换。0873 统一使用实际有效 playback view，保留普通共享历史、正式隔离通道、独立重播三种语义。ChatStream.syncCurrentStory 当前有缺失 replayId 后取普通 owner playback 的回退，缺失应安全停用该显示，不应去读取并发布另一通道数据。
- 初次 createPanelUIContext 已能按 replay.context.area 构造演出地点 view，但是 retained createNextGamePageContext 没有统一这个 override；nextPlayScene 仅 contacts 保存 chatChannel，game 不记录通道。因此 0874 须区分真实位置与当前演出地点，渲染/输入使用同一有效身份，控制背景、AreaHero 与实际 gate，不能让远端演出变成真实移动、生产或地图交互；同通道普通推进不做整页涟漪，切换 scene/owner/channel 时才交换 pane。复用 renderChatContent 的现役 replayId、sendState、banner、overlay 参数。
- Next 通讯录已有独立 channel 参数，但 ownerFacts 目前要求 owned；真实演出演员可能是未拥有的角色。0875 应仅在有真实合法播放通道且 actor 确为当前 context 时许可 scene 级名称与对话展示，不能把未拥有角色塞入收藏、透露其资料/培养、把右栏选中当成会话 owner。现有普通 roster 定点更新继续使用真实已拥有事实。普通会话和重播即使同一角色也不能共用错误 stream/恢复位置。
- 现有 story-workspace.ts 有目录 navPath/directoryEntryId/selectedEntryId/overview 与真实回放按钮。当前 replay 完成时 openStoryWorkspace 只传 entryId 和 owner，目录路径/真实来源可能丢失，未为 Next 注册。0877 用原目录查询和资格/原卡片输入契约接三栏，保存并在有效 replayId 生命周期内恢复确切目录路径和来源，完成历史只读不回退普通 send；取消/失败留原目录。既有 story-replay-confirmation 测试覆盖取消、拒绝、异常先发事件等结果。
- 0878 再运行完整目录、真实 Base 羁绊正文、普通独立/正式演出、跨场景、旧按钮、输入、历史与 Legacy 人工回归。上述前测不是后续功能验收，亦未运行并发真实浏览器；在 0871 完成后才动生产文件。
