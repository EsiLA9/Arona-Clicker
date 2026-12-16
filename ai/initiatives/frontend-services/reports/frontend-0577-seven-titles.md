# 0577 · 七组历史断言逐条对账

- 来源：隔离运行产物 `frontend-0577-seven-original.json` 的 `testResults[].assertionResults`，仅保留 repo 相对测试路径、完整标题与状态。七组 **103 条：38 过 / 65 红**，都属于历史 386 套件而非新增。无跳过。另称 186 条的原始逐条清单未提供，记 **未报告**，不拼接或推断标题。
- 下表「原过」只表示原件该次执行通过，不自动成为当前正式验收。「红」是原件结果，不等于产品缺陷。当前产品正控、替换路线和未验事项各组分别说明。
- **现行实证独立列记：**快速旅行组仅将旧 `success` 断言迁至当前 `status: committed` 回执后曾单跑 **6/6**；不计入 38、不覆盖其余六组。当前已有作者两文件变化仅采用后才真正可双向旅行的产品正控；这并非古老热写夹具通过。

## `tests/engine/area-map/area-map-fast-travel.test.ts`（2 过 / 4 红）

地图拓扑：独立迁移仅调整旅行回执，本组 6/6；作者两文件采用后双向旅行另有产品正控，非重跑旧七组。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | 夏莱天台经已到访主厅透传到资料室和机库，待接剧情与进入效果不自动阻断 | 红 | 旧回执；同标题迁移绿（另列） |
| 2 | real elevator links unlock unvisited halls; rooms need exploration and closed paths prevent fast return | 红 | 旧回执；同标题迁移绿（另列） |
| 3 | Story collects an explicit guide and its mapDirect marker stays anonymous until actual entry | 红 | 旧回执；同标题迁移绿（另列） |
| 4 | permit reveals the hidden branch, while its Area entry gate remains live | 红 | 旧回执；同标题迁移绿（另列） |
| 5 | Map lines are a subset of actual directed connections and Map visibility never grants travel | 过 | 保留原过证据，未单独迁移复跑 |
| 6 | removing the real traffic source removes its links, even for visited destinations | 过 | 保留原过证据，未单独迁移复跑 |

## `tests/engine/character/affection-system.test.ts`（9 过 / 8 红）

0565：阈值、排序、owner、羁绊与奖励有效；现有测试不证实八条逐项等价。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | §1 默认阶梯（DEFAULT_AFFECTION_EXP_CURVE） 默认阶梯与蔚蓝档案参考表一致（抽查 1/10/50/100 级） | 过 | 保留原过证据，未单独迁移复跑 |
| 2 | §1 默认阶梯（DEFAULT_AFFECTION_EXP_CURVE） resolveAffectionConfig：未声明用默认；部分声明缺省字段补齐 | 过 | 保留原过证据，未单独迁移复跑 |
| 3 | §1 默认阶梯（DEFAULT_AFFECTION_EXP_CURVE） 星级锁：min(星级锁(stars), maxLevel)；星级越界取表尾；per-variant 覆盖优先 | 过 | 保留原过证据，未单独迁移复跑 |
| 4 | §1 addAffectionExp 推演 acquireCharacter 初始化好感 1 级 / 0 小值；未拥有拒绝 | 过 | 保留原过证据，未单独迁移复跑 |
| 5 | §1 addAffectionExp 推演 阶梯边界：整级 / 跨级一次到位；cap 截断不保留溢出 | 过 | 保留原过证据，未单独迁移复跑 |
| 6 | §1 addAffectionExp 推演 星级锁：5 星前锁 20；突破解锁；等级高于新 cap 时只升不降 | 过 | 保留原过证据，未单独迁移复跑 |
| 7 | §1 addAffectionExp 推演 save → load 往返保留 affectionLevel/affectionExp | 过 | 保留原过证据，未单独迁移复跑 |
| 8 | §1 addAffectionExp 推演 addAffectionExp effect 生效并发 characterProgressChanged（跨级） | 过 | 保留原过证据，未单独迁移复跑 |
| 9 | §1 addAffectionExp 推演 affectionLevel 条件：达标前后翻转；未拥有 → 0 | 过 | 保留原过证据，未单独迁移复跑 |
| 10 | §2 轴 B：好感台阶剧情 好感未达标不入队；达标后推送队列顶；完结奖励入账跨级 | 红 | 行为等价尚未复证 |
| 11 | §2 轴 B：好感台阶剧情 多条同时达标按需求值升序逐条放出（并列按声明序） | 红 | 行为等价尚未复证 |
| 12 | §2 轴 B：好感台阶剧情 台阶退出随机抽取；队列空时点击发送回落日常闲聊 | 红 | 行为等价尚未复证 |
| 13 | §2 轴 B：好感台阶剧情 readyStepCount = 就绪队列条数（未拥有 → 0；消费后递减） | 红 | 行为等价尚未复证 |
| 14 | §2 轴 B：好感台阶剧情 壁垒：其他角色对话空间与全局闲聊均抽不到台阶；完成前重复推送被拒 | 红 | 行为等价尚未复证 |
| 15 | §3 羁绊尾巴（pushAfterStory） 关联剧情收尾后自动启动尾巴；正在播放与完成后的重复推送均被拒绝 | 红 | 行为等价尚未复证 |
| 16 | §3 羁绊尾巴（pushAfterStory） 尾巴强制优先于好感台阶（队列顶先尾巴，其后按需求值） | 红 | 行为等价尚未复证 |
| 17 | §3 羁绊尾巴（pushAfterStory） 尾巴退出随机抽取；owner 不匹配不触发 | 红 | 行为等价尚未复证 |

## `tests/engine/character/passive-pool.test.ts`（7 过 / 31 红）

0565：现有 passive-story-rng、story-arrival-follow-up 提供当前随机游标/待发业务正控，不证明下列历史标题逐一等价。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | PassivePoolSystem 树状抽取 路径权重连乘：gate 剪除的分支不参与候选 | 红 | 退役裸 pick；业务等价尚未复证 |
| 2 | PassivePoolSystem 树状抽取 gate 不过整枝剪除；reactor 反射：事件翻转条件后无需手动重算 | 红 | 退役裸 pick；业务等价尚未复证 |
| 3 | PassivePoolSystem 树状抽取 孤儿 entry 自动归入默认根池；显式引用的不重复出现 | 红 | 退役裸 pick；业务等价尚未复证 |
| 4 | PassivePoolSystem 树状抽取 环防护：池互相引用不死循环 | 红 | 退役裸 pick；业务等价尚未复证 |
| 5 | PassivePoolSystem 树状抽取 无池声明时退化为平铺模型（默认根池承载全部） | 红 | 退役裸 pick；业务等价尚未复证 |
| 6 | PassivePoolSystem 树状抽取 叶子资格谓词剪除后无候选返回 null | 红 | 退役裸 pick；业务等价尚未复证 |
| 7 | PassivePoolSystem 壁垒·冷却·阻断 壁垒：对话空间只抽 owner 命中的 entry，全局闲聊只抽 owner 为空者 | 红 | 退役裸 pick；业务等价尚未复证 |
| 8 | PassivePoolSystem 壁垒·冷却·阻断 壁垒：池级 owner 不匹配则整枝剪除（仅该学生可见专属池） | 红 | 退役裸 pick；业务等价尚未复证 |
| 9 | PassivePoolSystem 壁垒·冷却·阻断 冷却：entry 被抽取后 cooldownFrames 帧内剪除，过期后恢复 | 红 | 退役裸 pick；业务等价尚未复证 |
| 10 | PassivePoolSystem 壁垒·冷却·阻断 阻断：学生对话空间锁定后其 entry 被剪除，解除后恢复 | 红 | 退役裸 pick；业务等价尚未复证 |
| 11 | 对话空间阻断态全链路（GameInstance） block 闲聊播完后锁定对话空间，满足 block 条件后由 tick 重启 | 红 | 行为等价尚未复证 |
| 12 | 基础数据包池树（schale_office） 初始仅日常池可抽；office 设施归零关闭专题池，重开即时恢复 | 红 | 退役裸 pick；业务等价尚未复证 |
| 13 | 基础数据包池树（schale_office） night_mode flag 开启后深夜池可抽（经事件反射） | 红 | 退役裸 pick；业务等价尚未复证 |
| 14 | 基础数据包池树（schale_office） 壁垒·真实数据：星野对话空间抽取不泄漏外部闲聊 | 红 | 退役裸 pick；业务等价尚未复证 |
| 15 | 基础数据包池树（schale_office） 壁垒·沙盒：外部 active 主线播放时 Hoshino 空间抽取专属不被阻塞 | 过 | 保留原过证据，未单独迁移复跑 |
| 16 | 基础数据包池树（schale_office） 多沙盒·存档：聊天沙盒游标与全局游标并行，save/load 各自恢复 | 过 | 保留原过证据，未单独迁移复跑 |
| 17 | 基础数据包池树（schale_office） 打断控制：天台剧情 leaveArea:false 锁定移动且不被打断 | 红 | 行为等价尚未复证 |
| 18 | 基础数据包池树（schale_office） 天台 Trigger·门槛：未读邀约前进入天台不触发天台相遇 | 红 | 行为等价尚未复证 |
| 19 | 基础数据包池树（schale_office） 天台 FollowUp·完整流程：进入后投递，手动接取后开播 | 红 | 行为等价尚未复证 |
| 20 | 基础数据包池树（schale_office） FollowUp·同次进入交付所有 Active 项，并保留 Passive 直接开播行为 | 红 | 行为等价尚未复证 |
| 21 | 基础数据包池树（schale_office） 通用 triggerStory 仍直接启动，且不额外创建 Area 投递 | 红 | 待复证：启动需提交边界 |
| 22 | 基础数据包池树（schale_office） AreaStoryDelivery·条件失败保留投递，条件满足后可正式接取 | 过 | 保留原过证据，未单独迁移复跑 |
| 23 | 基础数据包池树（schale_office） AreaStoryDelivery·共享 StoryDef 完成时只标记当前 Entry，另一条记录保留 | 过 | 保留原过证据，未单独迁移复跑 |
| 24 | 基础数据包池树（schale_office） AreaStoryDelivery·新 Init 清除旧投递并生成当前 Init 可用投递 | 过 | 保留原过证据，未单独迁移复跑 |
| 25 | 基础数据包池树（schale_office） AreaStoryDelivery·非故事入口可用 Active 替换可中断的 owner PassiveStory | 红 | 行为等价尚未复证 |
| 26 | 基础数据包池树（schale_office） FollowUp·存档恢复：来源完成但尚未进入目标 Area 时重建等待监听 | 红 | 行为等价尚未复证 |
| 27 | 基础数据包池树（schale_office） AreaStoryDelivery·待接取和播放中记录均随存档恢复，正式完成后转完成回执 | 红 | 行为等价尚未复证 |
| 28 | 基础数据包池树（schale_office） FollowUp·非目标区域不消费：先进入资料室后仍可在天台兑现 | 红 | 行为等价尚未复证 |
| 29 | 基础数据包池树（schale_office） FollowUp·当前已在目标区域不 catch-up：等待下一次匹配进入事件 | 红 | 行为等价尚未复证 |
| 30 | 基础数据包池树（schale_office） FollowUp·Init 监听可重建：卸载后不响应，重新挂载后恢复等待 | 红 | 行为等价尚未复证 |
| 31 | 基础数据包池树（schale_office） FollowUp·游标占用时仍投递：重复进入不复制，接取由命令拒绝 | 红 | 行为等价尚未复证 |
| 32 | 基础数据包池树（schale_office） 天台 FollowUp·不自动接取：手动接取可替换可中断闲聊 | 红 | 行为等价尚未复证 |
| 33 | 基础数据包池树（schale_office） 天台 FollowUp·已读：先播完聊天空间邀约后进入天台可接取相遇剧情 | 红 | 行为等价尚未复证 |
| 34 | 基础数据包池树（schale_office） 壁垒·专属演出：Hoshino 专属 entry 的 owner 反查命中 Hoshino（Talklet 可被渲染） | 过 | 保留原过证据，未单独迁移复跑 |
| 35 | 基础数据包池树（schale_office） 壁垒·Area 阻塞：天台剧情锁定星野空间，到达夏莱天台区域后重启 | 红 | 行为等价尚未复证 |
| 36 | 基础数据包池树（schale_office） 壁垒·owner 隔离：外部故事进行中，角色空间按钮转 idle 且抽取只出专属 | 过 | 保留原过证据，未单独迁移复跑 |
| 37 | 基础数据包池树（schale_office） 完成「日程表攻防」后深夜模式链路全通（Talklet 效果 → flag → 池 gate） | 红 | 行为等价尚未复证 |
| 38 | 基础数据包池树（schale_office） Talklet 移动·Init 归属：移动到非本 Init 的 Area 被跳过 | 红 | 行为等价尚未复证 |

## `tests/engine/character/variant-training-main-runtime.test.ts`（3 过 / 5 红）

0566/0567：保留正式 MapRun、保存恢复和 binding 隔离，旧 SaveData 接口不恢复。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | formal Variant training uses the primary MapRun requires the exact owned Variant, validates Spot, and cannot be started by mapId | 过 | 保留原过证据，未单独迁移复跑 |
| 2 | formal Variant training uses the primary MapRun blocks another active map without replacing either run | 过 | 保留原过证据，未单独迁移复跑 |
| 3 | formal Variant training uses the primary MapRun a completed training scenario does not attach its binding to the next ordinary map save | 红 | 待复证：真实 MapRun 行为 |
| 4 | formal Variant training uses the primary MapRun uses one run in fixed order, with fresh normal and advanced HP/agility and real cards | 红 | 待复证：真实 MapRun 行为 |
| 5 | formal Variant training uses the primary MapRun main SaveData round-trip resumes battle-normal without reinitialization | 红 | 旧 SaveData 退役；正式恢复等价尚未复证 |
| 6 | formal Variant training uses the primary MapRun main SaveData round-trip resumes battle-enhanced without reinitialization | 红 | 旧 SaveData 退役；正式恢复等价尚未复证 |
| 7 | formal Variant training uses the primary MapRun restart keeps frozen builds and abandonment permits a newly cultivated build | 过 | 保留原过证据，未单独迁移复跑 |
| 8 | formal Variant training uses the primary MapRun rejects damaged scene bindings without installing a partial training run; Init changes clear it | 红 | 待复证：真实 MapRun 行为 |

## `tests/engine/core/achievement-view.test.ts`（2 过 / 1 红）

0593：从当前只读投影复验访问/统计/结算，不把旧夹具结果作真缺陷。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | Achievement view hides unvisited Areas, then shows current and historical discoveries with completion and progress | 过 | 保留原过证据，未单独迁移复跑 |
| 2 | Achievement view orders current Area before other current Init Areas and historical Inits without sharing writable definitions | 过 | 保留原过证据，未单独迁移复跑 |
| 3 | Achievement view GameReadModel derives current visit, statistic, and completion values on each call | 红 | 行为等价尚未复证 |

## `tests/engine/core/chat-flow-service.test.ts`（8 过 / 8 红）

0565/0594：改从已提交 Story 表现 owner 观测；卡片探索与奖励去重保留复验。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） clearAllChatFlow → chatFlowCleared 事件，状态零写入 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 2 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） showChatText → chatTextShown（id/text/x/y/align 透传），状态零写入 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 3 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） clearIdChatFlow → chatTextCleared（id 透传） | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 4 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） clearAllChatText → chatTextClearedAll，状态零写入 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 5 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） showOpeningTitle → openingTitleShown（value 标题透传；空值省略 title），状态零写入 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 6 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） ChatFlowService.showOpeningTitle 直接调用即发 openingTitleShown | 过 | 保留原过证据，未单独迁移复跑 |
| 7 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） 端到端：Talklet 播放推进时按序转发三种事件 | 过 | 保留原过证据，未单独迁移复跑 |
| 8 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） 首页 showOpeningTitle 开始即呼出，展示结束后自动衔接正文且不重复 | 过 | 保留原过证据，未单独迁移复跑 |
| 9 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） 卡片入口对已完结剧情 = goto 重开：成功、分支可探索、不重复发放奖励 | 红 | 行为等价尚未复证 |
| 10 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） ChatFlowService 方法直接调用即发对应事件 | 过 | 保留原过证据，未单独迁移复跑 |
| 11 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） showChatText 可嵌入标准 Talklet（talklet 优先于 text），事件透传完整字段 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 12 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） showChatText 样式覆写（font/color/background/backgroundColor）经事件透传 | 红 | 旧裸演出路径不恢复；现行表现待复证 |
| 13 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） kizuna 演出浮窗可实际导航：startCardStory 清空当前游标（goto 语义）后启动目标剧情 | 过 | 保留原过证据，未单独迁移复跑 |
| 14 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） Story 完结默认触发 storyCompleted（UI 据此自动删除全部演出文本） | 过 | 保留原过证据，未单独迁移复跑 |
| 15 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） 重读（replay）不触发 storyCompleted → 不默认清场 | 过 | 保留原过证据，未单独迁移复跑 |
| 16 | 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow） base 主线「流剧场预演」：showChatText（含嵌入 talklet）/ clearIdChatFlow / clearAllChatFlow 按序触发 | 过 | 保留原过证据，未单独迁移复跑 |

## `tests/ui/area-map/area-map-controller.test.ts`（7 过 / 8 红）

0579/0594：需在真实命令边界验证选择、旧返回与提示顺序；不能在冻结命令上替换方法。

| # | 原完整标题 | 原件判定 | 处置 |
|---|---|---|---|
| 1 | AreaMap real Controller flow mall halls unlock without visits, rooms require exploration and visited rooms offer fast return | 过 | 保留原过证据，未单独迁移复跑 |
| 2 | AreaMap real Controller flow Enter selects inspect nodes and Space opens referenced maps without travel | 过 | 保留原过证据，未单独迁移复跑 |
| 3 | AreaMap real Controller flow 图册按收录顺序切图，并在当前 Area 没有入口图时仍可打开 | 红 | 待复证：图册计数 |
| 4 | AreaMap real Controller flow 匿名地图直达在未到访时显示安全名称与来源，并在提交后记录真实到访 | 红 | 旧回执；业务等价尚未复证 |
| 5 | AreaMap real Controller flow Hero/map entry admission updates in place when Story ends or the Map association changes | 过 | 保留原过证据，未单独迁移复跑 |
| 6 | AreaMap real Controller flow closing restores the prior chat reading position and explicit Hero navigation discards map history | 过 | 保留原过证据，未单独迁移复跑 |
| 7 | AreaMap real Controller flow real passive leaveArea:false permits browsing but blocks travel, and a protected owner blocks entry | 过 | 保留原过证据，未单独迁移复跑 |
| 8 | AreaMap real Controller flow browse/select/cycle/back/current/close collects opened maps without moving and preserves DOM | 红 | 失效夹具；真实行为待复证 |
| 9 | AreaMap real Controller flow command failure retains selection/camera/history and feedback without full render | 红 | 失效夹具；真实行为待复证 |
| 10 | AreaMap real Controller flow success resists nested duplicate submission, exits once and queues one notice before arrival Story | 红 | 失效夹具；真实行为待复证 |
| 11 | AreaMap real Controller flow travel preserves prior output and precedes immediate arrival output with a 0 ms command delay | 红 | 失效夹具；真实行为待复证 |
| 12 | AreaMap real Controller flow travel preserves prior output and precedes immediate arrival output with a 20 ms command delay | 红 | 失效夹具；真实行为待复证 |
| 13 | AreaMap real Controller flow stale/changed node action refuses travel and clears obsolete selection; Tick reconciles locally | 红 | 失效夹具；真实行为待复证 |
| 14 | AreaMap real Controller flow external travel, protected Story and runtime load release the map session | 过 | 保留原过证据，未单独迁移复跑 |
| 15 | AreaMap real Controller flow confirmation blocks entry; map removal falls back to current entry or closes | 过 | 保留原过证据，未单独迁移复跑 |
