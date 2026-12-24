# Task 0940 · 入口资格、选择与内容绑定

状态：待验收

## 1. 任务目标与范围

使每一条剧情入口资格和候选来源都能在启动演出前独立解释。

## 2. 当前实现

story-entry-selection、story-entry-reaction-mount、story-availability-delivery-mount 与 content/story 的 Entry、池和目录相连。

主责索引 0940 共 22 条。基准路径样本 `src/arona-clicker/content/story/authored-story-catalog.ts`、`src/arona-clicker/content/story/stories.ts`、`src/arona-clicker/content/story/story-abydos-main.ts`。关联验证样本 `tests/engineering-modularization/passive-story-rng.test.ts`、`tests/engineering-modularization/r1-regressions-entry-pool.test.ts`。

## 3. 目标设计

资格判定、候选收集与实际抽取有明确界线。纯查询不会推进随机流或消费资格，入口可在无 UI 条件下测试。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追主动、被动池、区域到达和羁绊卡入口。提取共享过滤与权重规则，保留合法跳过条件的特定入口和递归保护。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0939，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

passive-story-rng、r1-regressions-entry-pool 与典型跨目录样本验证顺序、资格、权重和同种子结果。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追主动、被动池、区域到达和羁绊卡入口。
- [x] passive-story-rng、r1-regressions-entry-pool 与典型跨目录样本验证顺序、资格、权重和同种子结果。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前基线 1ea99b26（组五工作树早期预检 da80fa60，未将其冒充冷基线）。覆盖 22 条：`content/story` 的具体故事、Entry、池、目录/层级/链/墙定义保留原数据，不重排静态来源；passive-pool-system 已独立拥有池路径、权重、递归保护，保留原抽取算法；其上层资格与命令入口分开。

- `story-entry-eligibility.ts` 真实接入 StoryService.resolveStartDocument/prepareEntry：文档存在/type/flags/结构与可到达文档验证先于启动，再按 Init→trigger→settlement completion→nested/kizuna→occupied owner/continuation→handoff limit 的原顺序判决，成功返回 contextOwner、handoffCount。传递确切事实与占用投影而非 StoryService；创建/安装/初始化 session 不属于资格判决。Card 的 force/skipConditions/replaceAny 和 replay 只绕过原允许的门，仍拒绝禁止的 nested／正在等待 continuation；普通 repeatable random 仍允许重复。
- `story-entry-facts.ts` 对 Init 与完成事实提供独立共享谓词；按 Entry 完成和按 settlementStory 完成刻意保持不同身份。story-entry-selection、reaction mount、availability delivery、follow-up mount、preview 条件和实际普通 Area/正式请求入口调用共享规则。Affection selection 仅取 passive iterable 而非全 Registry；纯读候选函数仅接受 query facts＋必要的池读取，不接受 startStory。触发仍以真实 startStory command；保留 tail-first、required level 稳定排序、student block、cooldown 与权重判定。随机用 seed/world/cursor，只有 `story.passive.draw` 的 commit 安装后消费一次。Area active 可交付 offer，接受时仍原校验和唯一 pending identity；optional passive follow-up 仍以独立已接受事务提交 once。剧情 author-preview 只共享 Init 谓词、不把试播决定变为正式授权。
- 新检查 `story-entry-eligibility.test.ts` 3：失配 Init 不触及 trigger/completion、WrongStoryType 优先、card/重读绕过与 nested/wait 管控、repeatable 完成及 65 次 handoff 拒绝。不是取代真实 runtime 用例。

预检 `.test-artifacts/0940-0941-preflight.log` 6 files/26 passed（含 pump 12、handoff 4、passive RNG 2、arrival 2、relations 3）；r1 Entry Pool 旧 40s 超时与 worker exit，不当成通过。中间后测 `.test-artifacts/0940-0941-final-core2.log` 7 files/26 passed，exit0，含新 3 个资格测试和真实同 seed 冷恢复、拒绝不消费、正式请求与关系 UI。最终扩展后测 `.test-artifacts/0940-0941-final-all.log`：9 files，8 passed / 1 failed，36 passed / 1 timeout，148.74s；唯一失败仍为同一 Entry Pool 40s 超时（实际50.386s），其余 4 UI 断言通过；含最新正式请求、尾请求、handoff、completion 6 和 3 新资格测试，均通过。该超时不是断言失败，但不可算作全绿，已另起隔离重跑。

最终隔离重跑原超时项 `.test-artifacts/0940-entry-pool-isolated.log`：仅筛选原 `writes Entry activation, replay and identity commands to the owned declaration across files`，未改变 timeout 或断言，1 passed / 4 skipped（筛选），总67.57s，方法实际43.050s；此前同套其他4项均通过。整批仍记36/37+超时，但37项各自拥有实际通过证据。
