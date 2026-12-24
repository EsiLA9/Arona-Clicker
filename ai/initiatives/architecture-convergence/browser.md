# 0961 · 原生浏览器行为对照与证据边界

**最终冻结产品：** `24f720a509605b7f9f79ed13a1786d131ab843ad`（Story 保存恢复两阶段校验修复）；首次行为候选 `d047973b760148fe6bca01708d34542f9d154ee1`（G8，仅保留为历史对照）；原版 `b1796308daea81670ababd5aca2b7be8748257f6`。统一用 HeadlessChrome 158.0.8127.0、临时本地端口及全新浏览器 profile，运行实际应用页面，不使用用户桌面或用户存档。结构与运行单测、DOM integration、真实 browser 和主动故障注入分别计数；不能互相代替。首次冻结构建的 `0961-build.log` 记录 Vite build 成功（13.79s），大 bundle 警告仍保留。最终修复重建见 `0961-repaired-build.log`。

所有命令从对应源码根执行，先准备依赖与适用的构建。原版用独立 git archive 展开；其中无自己的 .git，早期 Story/Shop 脚本的 `git rev-parse HEAD` 会误读外层仓库，故历史对照 JSON 的 version **不是** 原版源码标识。直接核对原版 archive 的 controller.ts、story-service.ts、world-browser.ts 与 b179 对应 blob 的 SHA256 一致。原始报告保留不改写；本记录标注正确 provenance。原始截图 / 日志在隔离实验目录（.test-artifacts，历史 Group 6 文件另保留于 retained-group6-story）；在 Git 中保存简明的事实、对应路径和哈希，不将未跟踪的截图当作已经发布的资产。可机器读取的汇总见 [evidence/native-browser.json](evidence/native-browser.json)。

## 1. 首次冻结候选 d047 上的真实玩家入口（历史对照）

| 场景 | 实际操作与观察 | 结果 |
|---|---|---|
| 正式 /game 启动、存档、重载与退役 | 实际世界线选择、免费购买、确认进入夏莱；原生 IndexedDB 读出 save 1→2，手动保存、载入和冷重载同 adoptionId、世界进度、2 frames、paused；停车、离线 +36 credit 一次（save 3），取消退休保留原局，确认退休与新局不同 id。无未捕获异常。 | PASS，d047 复验与 G5 一致 |
| 购物 | 实际 Base 主题展示世界的两处免费设施、常规产出、咖啡店、商品详情、两种饮品各一件购物篮、确认结算；总价 105，能源饮品与高级饮品 0→1，清篮、结算回执唯一且在 Legacy/Next 来回中保留；返回原始设施、重新打开空篮，0 未捕获异常。 | PASS，d047 与 b179 同值 |
| 羁绊 | 实际 Base 免费招募白子、通讯录邀请及确认、切入隔离正式 Area 羁绊、选择冰果汁、子剧情正式结算后**手动**回到通讯录与白子，原 invite run 恢复且回应“刚才选的果汁”。邀请与羁绊正式故事各结算一次。真实目录中选择已解锁重读、确认、播放结束，正式 log 原样；显式 Legacy 后恢复 Next，世界 run 不变。 | PASS，d047/G6/b179 |
| 自动 Next ownership（同一羁绊） | 正式页面 DOM MutationObserver + rAF 采样，不把 transition 的截图伪元素当旧页面；终态显式 Legacy 单独验收。d047 1178 帧、4 次 mount、0 rendererChanges、0 transient Legacy、0 duplicate root；G6 1193 帧，b179 1211 帧，同样 0/0/0。35 次真实剧情动作，0 未捕获异常。 | PASS，仅此路径，不推广为全页面或性能结论 |

复跑：

```sh
ARONA_TEST_CHROME=/path/to/chromium ARONA_TEST_PORT=34801 node scripts/check-browser-adoption.mjs
ARONA_TEST_CHROME=/path/to/chromium ARONA_TEST_PORT=34802 ARONA_STORY_STAGE=final-product node scripts/check-browser-adoption.mjs --game-visual-runtime-proof --built-game
ARONA_TEST_CHROME=/path/to/chromium ARONA_TEST_PORT=34803 ARONA_SHOP_STAGE=final-product node scripts/check-browser-adoption.mjs --game-visual-runtime-proof --built-game
```

Shop/Story stage 文件名必须换成未使用的 tag（截图和最终 JSON 使用 wx，防止覆盖历史证据）。实测两个新进程 office=0、story=0；新日志分别为 `0961-final-office-save.log` / `0961-final-story.log`，后者完整数据 `game-story-final-product.json`，Shop 为既有 d047 `0961-native-shop.log` 与 `game-shop-final-product.json`。原版与前组报告见 evidence JSON。Office 不是全过程人工指针：大厅/停车/退役使用 CDP，设置/保存/载入使用真实 DOM click，stop/tick×2、受控 Date.now 是确定性时间 fixture；不声称真实等待离线时间。Story 与 Shop 使用 hit-test 后原生 CDP clicks，engine 观察仅用于核对，未直接调用结算 command 或写 flag。

## 2. 作者三态、隔离预览及回放返回角落

- d047 `--content-versions-proof --proof-preview-source` 操作真实 Entry 试播，观察工作文件 B2、结束关闭后采用 registry 保持 B1 且原 adoption receipt 未变，0 未捕获异常。G6 同入口结果一致。不是单独虚构播放器。
- d047 `--content-versions-proof-dev --proof-readiness` 真实 Story 编辑器在 baseline→trial、trial→baseline 两种交换顺序分别挂起 1 次真实读取，0 未捕获异常；核对版本等待、后选择与过期响应防护。这个专项含受控读挂起，不等于手工切换的穷举。G4 完整 `--content-versions-proof` 与 b179 独立原版均走实际工作文件、当前/历史/上次可运行的混合预览，初次 B2、冻结候选以及未采用正式存档的断言通过，却均在历史第 757 行未找到 `[data-modal-action="undo"]`（0 uncaught）。故全链 **partial**，undo 未验，不能把专项成功称为全三态历史恢复成功。
- G6 与原版 `--proof-story-replay-route`：拒绝及取消停留在原深层目录，接受只路由一次并在结束回归。是正式真实目录、按钮、modal 与故障路径，前置深层 hierarchy/回放资格由开发 fixture 构造，不是普通玩家自然获取。与上节普通 Base 玩家羁绊 / 真正获得的重读分开。
- G5 与原版 `ARONA_TEST_CHROME=/path/to/chromium npx vitest run tests/engineering-modularization/adoption-indexeddb.test.ts` 各 5/5，真实 IndexedDB 原子采用、checkpoint 关闭并重开；H07 write committed true/false × first receipt available/unavailable 四组合。是 native integration（主动故障矩阵），不是游戏用户按钮流程。
- 0939 特制 cold theme guard 在本组与 b179 均由 Legacy selector 背景调用触发拒绝；`--theme-control` CDP internal error。普通场景显式 renderer 切换已验，**不可**据此宣称所有 selector 冷启动/调色均正常。

## 3. Gameplay B 原生指针与未通过项

使用 `--gameplay-b-input-proof` 在稳定 G7 `9bc9a98d` 的独立归档与 b179 独立原版各起开发 catalog。正式通过试玩台提供临时角色和已有 minimal-battle 遭遇；手势本身使用真实 CDP pointerdown/move/up/keyboard 和 hit-test 的实际卡片，不调用领域选择或正式提交命令替代拖动。并行开发 HMR 会重载页面，故无此污染的归档对照才是有效证据；原生 CDP 移动保持 left button、首段 12px，核对同一个 realm。

新旧两边都明确打印：

```
GAMEPLAY B POINTER STAGES {"cancel":true,"wrong":true,"drop":true,"oneDraft":1,"commitDelta":0}
GAMEPLAY B RESIZE STAGE {"selectionRetained":true,"decorationsReleased":true}
```

随后历史脚本在两边的同一返回断言失败：`actual map back did not leave route`。这两条原始结果保留；不能把失败当成产品回归。

**24f720a5 冻结产品追加诊断：** 独立 archive、实际 Chromium 与同一 bundled battle，未修改任何产品 TS。旧输入序列 `rawKeyDown` / `keyUp` 聚焦后确实送达 Enter keydown/up，但在按住 pointer 时没有产生 button click；按钮实际可见、enabled、无 inert。pointerup/lostpointercapture/尾随 click 发生在捕获根 #app，释放 ghost/drop；释放后普通真实 CDP 点击返回按钮能够离开地图。此反例将旧失败定位在输入 harness（未激活真实按钮），而不是返回命令不生效。

第二轮仅在隔离测试 harness 将 Enter 改为 CDP `keyDown`（key/code=Enter、virtual key 13、text/unmodifiedText=CR）及 `keyUp`，确实触发原生 click，在 pointer 仍按住时 route 从 map→game、捕获释放、ghost/drop 归零。随后松开 pointer，原 map runId、step=1、draft=1、所选目标及 formal commit=0 完全保持；真实获取免费地图终端（Gameplay B 已随附），通过普通开场剧情推进并等待 gate 解除，点击极简战斗地图入口进入准备，再点击继续地图，实测 `REAL REENTRY {"sameRun":true,"commit":0,"draft":1,"ghosts":0,"drop":0}`。同一 run 和 draft/选择复核断言通过；core 取消、错目标、正确目标与 resize checkpoint 也全过。日志 `/tmp/ac-night-map-return-final.log`（旧键输入反例及真实普通点击），`/tmp/ac-night-map-return-final2.log`（修正输入与真实重入），第二轮隔离 harness 完成，未专门断言 uncaught 数量，不能套用其他 proof 的 0 uncaught。生产文件未改。已将正确 Enter 字符、实际地图终端获取/开场 gate 和返回保存断言同步入正式 JS proof harness；最终冻结源再执行原命令，退出 0，并输出 `GAMEPLAY B INPUT PROOF {drag:true,cancel:true,wrong:true,resize:true,leaveAndReturn:true,oneDraft:1,commitDelta:0,uncaught:0}`。完整小型原生原始输出存档 [evidence/gameplay-b-final-native.txt](evidence/gameplay-b-final-native.txt)；命令：`ARONA_TEST_CHROME=/path/to/chromium ARONA_TEST_PORT=34835 node scripts/check-browser-adoption.mjs --gameplay-b-input-proof`。

同一更新后的正式 harness 在独立 b179 原版（端口 34836）复跑，核心 pointer/resize 与真实 active-pointer exit checkpoint 均通过，exit 同 run、commit0、draft1、ghost/drop0；但后来准备页未提供继续按钮，`real map preparation did not offer continue`，exit 1。原版完整重入仍未证实，不据此直接归因某次结构迁移。原始输出存档 [evidence/gameplay-b-original-corrected.txt](evidence/gameplay-b-original-corrected.txt)。

因此最终产品 **Map 实际持指针离页、重入、选择和提交不变化已验**，不再列为产品未验项；正式随附内容仍无可供原生玩家 Operation 卡牌/OperationEntry 的独立可玩场景，本轮仅领域和 DOM/布局测试，**Operation 原生未验**。其余装备、复杂跨 Init/多布局/替换/持指针失捕获的所有组合亦不是上述实测覆盖范围。

## 4. 最终冻结 24f720a5 修复后五项复验（正式交付证据）

运行中的文档/证据 HEAD 为 `6db167f55b4d221edf5267523436f77cb615769a`（因此 Story/Shop JSON 的 version 记录它），而 `git diff 24f720a5..6db167f5 -- src tests` 输出为空；实际受测产品及测试即 24f720a5，不把文档 HEAD 当作另外一次产品变化。沿用独立临时 profile、端口和上述输入方法，新 tag `final-recovery-review` 不覆盖 d047/b179。

| 正式复验项 | 实际结果 | 日志/数据 |
|---|---|---|
| Office 保存、冷重开、世界停车和退休 | save 1→2→冷2→离线3；同 adoption、2 frames、paused，离线 +36 一次，新局换 id，0 uncaught。 | `0961-repaired-office.log` |
| 白子邀请、正式羁绊与目录重读，Legacy/Next | 35 次真实动作，原 invite run 恢复，果汁选项回应匹配，两条正式结算各一次，重读日志不变，world run 不变；1220 rAF 帧、4 mounts、0 renderer changes、0 transient Legacy、0 duplicate root、0 uncaught。d047 对照 1178 帧、原版 1211 帧，不作为性能因果证据。 | `0961-repaired-story.log`、`game-story-final-recovery-review.json` |
| 实际两行购物篮 | 总价 105，两种饮品各 0→1，行库存剩余 2/0，checkout 后购物篮清空；同 receipt 保持经过 Legacy、Next、返回原设施并重开，0 uncaught。 | `0961-repaired-shop.log`、`game-shop-final-recovery-review.json` |
| 真实工作文件 Entry 隔离试播 | B2 试播关闭，不替换已采用 B1 或 receipt，0 uncaught。 | `0961-repaired-preview.log` |
| Story 声明版本 readiness | baseline→trial 与 trial→baseline，各持有一次延迟读，确认当前选择防护，0 uncaught。 | `0961-repaired-versions.log` |

五项正式复验全部 PASS；历史完整作者脚本的 undo 未通过与 Operation 原生未验仍保留，不由五项成功推及它们；Map active-pointer 的旧输入失败已由上节追加独立 native 诊断消歧并取得最终产品正例。

**独立 native IDB 修复复验：** [evidence/recovery-native.md](evidence/recovery-native.md) 为 d047 隔离归档加同一修复后的实际 Chromium 数据库证据。独立第二连接验证权限及页面冷重开，5/5 通过、0 跳过、11.79s。首次 commit + cold reopen 保持 head revision 2/frames 1；H07 readwrite abort 两种首回执状态（读得出/读不出）均保留 head revision 2、directory rev 1、frames 1，commit 两种状态均得到 head revision 3、directory rev 2、frames 2；材料与资源 digest 分别一致。独立故障注入 integration 不是普通玩家按钮流程。原首次候选被引擎回归发现两处公开恢复校验只调用一次，同一修复在独立归档恢复 58/58 定向测试，native IDB 另计，不把这一隔离测试误标为最终 product browser 操作。

## 5. 结论

最终冻结修复版 24f720a5 的 office/save+reload/world switch、正常 Shop、正式白子羁绊+重读及两 renderer、作者 B2 隔离和版本读 readiness 五项均已通过独立真实 Chromium 复验；同一修复在隔离 native IDB 中 5/5 通过。相同样本的原版反例保留（完整作者 undo、旧键盘输入未激活 map route、cold theme guard）；最终产品 Map 持指针真实离页/重入已补验，Operation 原生仍未验。不修玩法以迁就测试，不声称新增或消除未知回归。可复跑命令、源身份及关键数字均在本页和 evidence JSON，余项交正式验收。
