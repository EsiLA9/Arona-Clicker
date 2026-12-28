# Task 1046 · 剧情结构 · 入口完成、正文阅读与结局分离

状态：待处理

## 目标与交接

依赖 1043 的入口身份。向 1048 提供现有剧情条件、奖励与完成记录的逐类改写规则。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/arona-clicker/services/story/story-completion.ts 的 storyEnding 通过 rootStoryId、terminalStoryId 选择 settlementStoryId。story-entry-eligibility.ts 与 story-entry-selection.ts 使用正文完成事实。story-rewards.ts、completion-effect-plan.ts、story-follow-up-mount.ts 和 story-entry-reaction-mount.ts 消费结算结果。

## 施工要求

1. 盘点每个读写方，列出入口完成、正文阅读位置、最后抵达正文或分支三类事实。按 Entry 判定首次与重复资格、奖励和冷却；按 Story 保留访问与阅读证据。明确指定的结局条件仍读取结局。逐一核实当前以正文为目标的解锁、后续投放和条件，不能机械替换所有 storyId。
2. insert、goto 不创建新的结算身份。transfer 共享局部 Flag。带 continuation 的子入口独立完成，只回传显式指定的 Flag。处理子会话完成后父会话失败、重开及重试，复用现有提交身份避免重复发奖。
3. 同步作用域查询和 UI 所读事实，多入口共用正文时保留各自上下文。重读、编辑试播、取消及失败不能冒充正式完成。状态写入遵循 [[ai/guide/conventions/architecture-discipline]]，注明跨 Init 保留规则。

### 条件事实的迁移

src/engine/expression/condition-system.ts 的 hasReadStory 当前通过 storyLog 中的 settlementStoryId 判定。逐项区分正文已读、指定 Entry 已完成和抵达指定结局。记录阅读成立的时点、跨 Init 可见性、重读影响、条件依赖刷新及查询来源。不得仅按字段名替换 ID，也不能用目录发现或播放刚启动代替已读。未裁定的跨 Init 阅读语义列为待定，不能借共享正文默认共享结算。

核对饮料邀请的阅读条件与前篇完成型推送使用的事实；用插入、转移和共享正文证明差异。两个 schale_tea 入口的首次资格、重复资格、奖励及冷却按入口隔离，正文阅读事实按核定的范围查询。

## 验收与证据

- 修改合法子目录、目录说明、排序或显示名不重置入口完成、奖励和阅读记录。调整唤起门槛只影响对应资格判断，不以目录或等级作为奖励身份。

- 两个入口共享同篇正文，完成其一不消耗另一入口首次资格；同一入口重复播放遵循明确规则。分支汇合不串领。
- 子入口完成后模拟父提交失败再恢复，核对奖励、通知、阅读位置、回传 Flag 与后续投放各自次数。

通过 npm test 运行 story-completion.test.ts、story-entry-eligibility.test.ts、story-effect-handoff.test.ts、story-effect-pump.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

### 0576 与新结算口径同步

复核 tests/engineering-modularization/engine-vertical/product.test.ts 两个 trace 分支。E1、E2 共用 H，各有首次奖励 7，顺序完成累计 7 → 14，两条 wasFirst 均为真。更新独立预期、后续重开与定时恢复断言，保留报价、扣款、解锁和通知验证。另测反序、同入口重复及重读，不能用实际结果自动覆盖期望。此样本与 Base 茶会的无奖励主题入口分开测试。禁止改回按 settlementStoryId 判首奖。

## 施工记录

已完成独立的 Entry 完成、首次/重复奖励、正常启动、随机候选、好感候选、显式请求、区域待接入口、Init 首篇及玩家确认窗改接。复用现有 completedEntry、Entry 冷却键、每轮 Init 归属和提交回执；没有增加状态表。共享正文时保留终篇和正文条件旧含义，奖励不依赖 settlementStoryId。

验证：现有 GameInstance 测试用同 Init 两入口共享正文，普通启动 A 已完成被拒、B 正常进入且独立首次奖励、隔离重读不发奖、保存恢复后 A 的显式重复奖励正确；原父子会话失败与重试照常通过。7 个目标套件 37 项通过；两个 Next 玩家 DOM 套件 20 项通过；npx tsc --noEmit 通过。

尚缺：正文已读事实的精确定义、结局与统计/触发条件的逐项迁移需随 1043 新契约及 1045 真实场景切换核定。同 InitRun 保留现有语义，不擅自把 hasReadStory 改为访问或任一 talklet。作者编辑、条件写入与 1048-B 尚未联切。任务整体暂不结项。
