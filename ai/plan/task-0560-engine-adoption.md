# Task 0560 · 采用版本的持久化提交与崩溃恢复

状态：待验收

## 1. 任务目标与范围

确保界面宣告采用的版本与下次启动版本一致。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0531|审查 0531]]。

## 2. 当前实现

在 before-0559 490d93f 中，applyWorkspaceConfiguration 先 installPinnedPacks 并恢复测试，再等待 publishConfiguration；失败分支尝试重装旧局。该顺序在写入明确失败时也不能保持旧对象身份，目录快照与独立存档也不能共同决定冷启动。以下为改造前定位，不是现行链路。

- `src/arona-clicker/runtime/runtime.ts`，直接引用见 `src/app/runtime-bootstrap.ts`
- `src/data-services/datapack/pack-manager.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`
- `src/data-services/datapack/pack-storage.ts`，直接引用见 `src/data-services/datapack/package-library.ts`

## 3. 目标设计

采用请求携带现行选择、保存版本向量、预期旧采用版本和继续或新局意图。先完成候选与恢复预检。进入短提交区时再次核对原局进度与包库版本，变更则重做预检或拒绝。

### 持久权威与边界

当前产品只使用新的 IndexedDB 名称空间 `arona-clicker-engine`。下表中的对象属于同一数据库。旧数据库和旧 localStorage 存档保留原件，不把旧名称打开作为正常回退，不自动迁移。作者 v2 ZIP 的显式重新导入是作者文件操作，不等于读旧格式的进度或采用。

| 数据持有方 | 当前资源 | 约束 |
| --- | --- | --- |
| PackageLibrary | 包目录和目录令牌 `directoryRevision` | 保存工作文件与采用是两次授权。主包的启用和实际覆盖顺序要和采用同事务更新。编辑根、辅助版本和不可变文件版本不能用目录令牌代替。 |
| AdoptionStore | `adoption/current`、`adoption-material/current`、`progress/current`、`adoption-receipts[operationId]` | 采用固定有效内容、完整来源位置投影、包和依赖实际顺序、图片字节、当前 v4 检查点、操作回执；四项要么一起成功要么一起中止。 |
| GameInstance | 领域事实、局内进度修订、帧驱动、播放状态 | 旧局暂停并排空后由唯一活动机纯读检查点。继续目标在隔离候选内预检和恢复；新测试目标建立 Lobby，不把原局奖励发第二次。 |
| 作者工作副本 | 同一库下独立恢复袋 `author-switch-draft[recordId,recordEpoch,sessionId]` | 封存 r3 不改变 r2 的工作根。采用只读取并核对恢复袋凭据，不把草稿写成正式采用或普通保存。 |

`AdoptionHead` 记录采用号、请求号、提交时目录修订、实际采用选择及顺序、每个来源的身份与内容四件证据。作者来源凭据包含 `recordId + recordEpoch + head + auxiliaryVersion + (path,fileRevision)[]`。内容 SHA-256 的规则版本、有效定义、素材和完整固定材料身份分别比对，粗筛摘要不能代替这组证明。每次持久进度写入使用 `{adoptionId,saveRevision}` 比较令牌，保存 v4 检查点和与之对应的完整性摘要。可恢复的展示记录单独放在进度信封，不是可执行 Story 奖励。

### 正常路径、冲突与恢复

1. UI 或工具先区分采用保存完成的作者版本与本次明确保存后采用。前者从选定 SavedStamp 固定 r2，后者只接纳本次完整的作者保存回执。同名、同数字、更新记录和较新的工作稿均不能代替请求来源。
2. 严格构建、有效素材固定、候选绑定和来源规则指纹先在旧局可读时完成。进入短保护期停止帧、旧 Story 播放和新命令，排空已经开始的保存，再捕获原活动机进度。候选如果不接受恢复计划，退出且让仍有权的旧局保持之前的运行/暂停状态。
3. 目录队列仅持有短发布区域，不能在里面等待作者保存。事务重新核对正式进度令牌、目录修订、每个选定作者根和文件向量、已封存恢复袋；全部符合后写入新记录与回执。以事务 complete 而非某个 put success 作为接受。成功后同步交换候选，随后才通知外部。
4. 明确未写入时只丢候选。确认已提交但未接管时停用旧局并报告需重开。不能确认时按原操作号与请求摘要核对；不可核对的窗口保持禁止写入。别的窗口可能在通知到达前暂时模拟，但所有写入仍必须使用旧采用号和进度令牌，不可把旧动作报告为已保存。
5. 重开只看正式指针、固定材料和同版进度。确需离线推进时在隔离候选消费时间，并以同版进度令牌提交新的时间边界。有效短窗口即便只得到零帧也消费；暂停、手动读取和临时局不补算。坏材料不得用当前编辑稿、开发目录或当前网络图片取代。清空存档写新的 Lobby 检查点，继续保有本次采用权威。

## 4. 施工方案

合并启用、应用、恢复的版本选择。移除按最新工作稿补缺、先对外暴露新局再写盘及旧局整包重装式补救。无持久化能力明确返回未采用。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0559-engine-install|0559]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0590-ui-adoption|0590]]。

## 6. 验收标准

r1 在用、r2 已存、r3 编辑中，分别在写前、写失败、写后未切换和切换后中断重开。前两者回 r1，后两者回 r2，r3 不丢。两个窗口争用同一旧版本只允许一个提交。

定向回归从 `npm test -- tests/data/datapack/pack-storage.test.ts tests/engineering-modularization/r1-regressions.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [x] 建立唯一持久化提交点与并发检查。
- [x] 用真实 IndexedDB 断开重开并在存储与内存间注入故障。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

`src/data-services/datapack/adoption-store.ts` 提供原子 `adopt`、当前 `read`、按请求核对 `settle` 和同一指针下的 `saveProgress`；`pack-storage.ts/openGameLibrary` 提供这次安装的完整事务库。 `package-library.ts/publishAdoption` 只在事务确认成功后反映配置并交换活动局；Runtime 的 `applySavedConfiguration / applyWorkspaceConfiguration` 在同一运行入口选择作者保存方式。`runtime-adoption.ts` 负责来源与素材证明，不访问编辑中的 r3 作为恢复源。 `src/ui/main.ts/boot` 当前从 `bootAdoptedSession` 构造界面，`controller-save.ts` 的手动保存、读取及清空与启动后的定时保存共享唯一当前进度，不读写旧 localStorage 存档。

实际证据（桌面 Chromium 131 受控独立实验资料，无用户数据）：

- `adoption-indexeddb.test.ts` 在同源两条真实原生连接复演，在最后一个采用头请求成功后、事务 complete 前中止，验证各表未出现半边写入；故意在落盘成功后阻断局接管，原窗口停写，整页重开恢复新版本的第 1 帧和进度修订 2。旧连接再次尝试保存必拒绝，新页面直接解析已固定的 PNG，不去取实时图片。资产 SHA-256 为 `acbee41e8dbf618dc8ec1dad1a0e9d6924e6f48e0aef0a426ced3053325a838a`。
- `adoption-atomicity.test.ts` 使用独立 fake-indexeddb 工厂测试 r2/r3 恢复袋、清空 Lobby、窗口争用、不同存储命名空间隔离、短暂停留前的未存帧与时间边界。活动存档启动按 7 帧推进并更新边界，随后不足 5 秒的窗口推进 0 帧仍更新边界；暂停局不补帧。
- 0567 的真实候选恢复、Story 结算身份和领域规则绑定在 `engine-0567-product-checkpoint.test.ts` 与 `engine-0567-session-bindings.test.ts` 核对。合并后 4 个针对套件共 15 项通过（启用上述 Chromium 路径），`tsc --noEmit` 在首次 v4 接线通过，跨任务最后集成另见 0576。Android、Windows Edge、人工停用浏览器存储后的体验尚不在此证据范围内。

- 使用 Vite 生产构建及预览打开实际 `/game`（不是 esbuild 专项夹具）。干净 Chrome 配置下首次启动建立 v4 Lobby，再进入夏莱办公室；从实际「设置 → 存档管理」点击保存和读取；同一存档号复载保持第 2 帧、暂停、采用号、世界进度标识和封存头像。浏览器整页重开仍保持以上数据，Chrome 无未捕获例外。使用浏览器脚本推进两帧，未把它记作真实鼠标操作已经覆盖所有游戏按钮。

- 同一完整有效内容、图片、来源和选序，经只读事务和完整现行检查点复验后可以报告「不变」；不写回执、不触碰计时或对象、不使旧查询失效。来源重排或未保存进度不能走此路径，显式新测试始终新局。另一个连接只推进进度令牌也能拒绝当前退化的「不变」及直接保存，并停止旧窗口写入。旧 SaveSystem 的存档写类、导出以及失效的测试桩已删除；保留编辑器仍使用的通用 StorageAdapter。

- 原生 Chromium 切换验证另外使用了合成旧值：浏览器旧 IDB 版本 2 和旧 localStorage 各放一个标记，拒绝新版本时引导界面停在明确报错且无活动机；同意后只建立独立的新权威。实际保存、加载及冷启动后，旧库版本和两个原值逐一比较仍相同。
- 主事务成功且已交出活动局后再注入帧/Story 驱动异常时，API 保留已提交状态、明确提示重开并封锁写入，不退回旧局。可完整保留但无法在新内容执行的地图或行动记录写入已发布局的警告日志，标明原内容缺失或规则来源变化；不执行旧内容，也不回滚本次采用。

复演实际产品入口（Node.js 24、可运行的 Chrome/Chromium，使用新临时浏览器目录）：

```sh
npm ci
npm run build
ARONA_TEST_CHROME=/path/to/chromium node scripts/check-browser-adoption.mjs
ARONA_TEST_CHROME=/path/to/chromium node scripts/check-browser-adoption.mjs --legacy
```

脚本在本机回环地址启动单独 Vite 预览，浏览器不使用现有用户配置。默认端口占用时指定 `ARONA_TEST_PORT`；Windows PowerShell 使用 `$env:ARONA_TEST_CHROME = 'C:\path\to\chrome.exe'` 后运行两条 node 命令。JSON 记录中的采用 ID 与世界进度 ID 来自本次合成夹具，比较重开前后位置而不需要固定字符串。企业配置或系统沙箱若需要特别的 Chrome 启动器，请通过这个环境变量传入自己的启动器，仓库没有绑死浏览器路径及沙箱政策。

- 正式宿主现在也拒绝从公开 Runtime 或通用命令调用旧格式的保存、加载和重装。实测拒绝后仍保留相同的运行对象、目录、已采用凭据与帧，随后同一局的正式推进与保存仍成功。最终集成总验收及源包版本以 [[ai/plan/task-0576-engine-accept|0576]] 为准。

### 外部复审修订 Q1：保存或清档返回丢失

采用写入已有独立回执；正式存档、清档和离线结算使用的进度槽另外携带本次 operationId 和内容摘要。此前如果清档实际完成、但调用方未收到返回，旧世界可能在错误后重新开放。现在对 Generic 写入异常只读权威槽、绝不再写一次：若是同一采用、恰好下一修订、同操作号及相同摘要，按已提交继续；若仍是完整原头，确认未替换，按原失败返回；无法读回或遇到不能证明是自己的后继版本，则停掉旧代写入并要求重开。

在真实产品入口与 fake-indexeddb 转接测试中重现三例：clear 已完成但回复丢失，以及实际写入/未写入分别遇到首个读回失败。旧候选三例均红；本次 20 项采用/恢复测试通过。已证实的清档切到 Lobby，另两例均不能继续写旧局，独立重开按实际持久头选择。此处证据不是原生浏览器进程中断；原生 H07 单独登记。
