# 0576 · 夜间档案室：产品纵向证据矩阵

这份记录区分 **组合线**（真实产品宿主和正式采用槽里的同一夹具）、**专项证据**（同一产品责任入口，但独立故障/数据样本）、**缺口**（未经组合验证）。通过断言并不等于浏览器 UI 已验收。Node 使用独立的 fake-indexeddb 工厂和真实存储 adapter；带浏览器环境的事务另计。正式存档是 4.0.0 世界检查点，不是工作文件快照或兼容 SaveData。

## 复演入口与独立裁判

```sh
git rev-parse HEAD
NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/engine-vertical --maxWorkers=1 --minWorkers=1
NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/adoption-atomicity.test.ts tests/engineering-modularization/engine-0567-product-checkpoint.test.ts tests/engineering-modularization/operation-step.test.ts tests/engineering-modularization/map-step.test.ts --maxWorkers=1 --minWorkers=1
NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/content-incremental.test.ts tests/engineering-modularization/content-project-input.test.ts tests/engineering-modularization/working-content-query.test.ts tests/engineering-modularization/engine-profile.test.ts tests/engine/effects --maxWorkers=1 --minWorkers=1
ARONA_TEST_CHROME=/实际可执行的/chromium NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/adoption-indexeddb.test.ts tests/engineering-modularization/author-receipt-native.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts --maxWorkers=1 --minWorkers=1
```

受控输入在 tests/engineering-modularization/engine-vertical/fixture.ts，会构造 formatVersion 2 的 M/O/V 实体、两种 V 规则来源与实字节 SVG，走 ZIP 导入。输出包由真实读包器重开，而不是对编辑输入的 JSON 副本做自我比较。脚本在 product.test.ts 用写入前固定的 EXPECTED、独立算术和明确来源作裁判：在同一测试中同时检查名称/图像来源、有效声明、实际生产和持久状态。覆盖版别 10/13/17 与 U 窗口总值 65 不用同一段累计数假装通过。

## V · 声明、发行、采用、撤回

| 场景 | 已经证实 | 没有代签的范围 |
| --- | --- | --- |
| V00 | 组合线以正式 ZIP 登记；A、B 的采用槽、包库和实例独立。预热地图查询；B 固定采用 M，A 以 M+O(r1) 开局。 | 组合线不包含 OS 目录扫描；M 独立读值由 B 和 A 撤回后的正式帧共同证明。 |
| V01 | O(r1) 的数值仍是 10 但设施名、地图名、内容查询和活动声明的物理位置确实变成 O；B 仍为 M。 | 不把数值相等解释为没换来源。 |
| V02 | 工作 writeFrom→flush→readPackWorkStates 后取得新保存戳，运行还是 r1；保存 r2 不自动采用。 | 按动作的已提交回执由 author-action-receipt.test.ts、实浏览器 receipts 套件另测；组合线用保存戳，不冒称直接核对每个 actionId。 |
| V03 | 按旧视图写入已移动实体会被拒绝；r3 工作清单和物理新地址一致。另由工作查询和增量对照检验删除、移动、重复键不沿用旧边。 | 当前组合夹具删除旧路径，未在此步骤又放置同名不同键的新实体。 |
| V04 | 一次操作中从当前工作读 17、新路径，按精确已保存 r2 发行 ZIP 重开读 13，已应用报告仍 10，B 仍 M 10。确实没有偷偷保存 r3。 | 该动作在产品 API、无 DOM；后续交给 0600 的是同一输入和结果。 |
| V05 | 失效的 Area 强引用使严格采用拒绝，同一 v4 持久头与运行实例都不被新稿污染；冷启动实际回到上一有效 r3。 | 三种坏输入（Area/清单排除/坏图片）不是同一个组合重放；文件矩阵和图像完整性另测，不能写成逐一通过故障注入。 |
| V06 | 作者票据单测/真实 Chromium 覆盖重试、事务竞争及失败票；adoption-atomicity 的失败采用与不保存工作 r3 独立。 | 未在同一组合动作内注入作者保存 abort 后又逐步证明后继票包含集合。 |
| V07 | 保存 r3 后发行，以真实 ZIP 解包，核对清单旧径消失、新径有效、设施 17、SVG 数据字节存在；内置编辑草稿没有进入输出。 | ZIP 再变为另一个正式采用计划并和同记录比较完整有效结构/源位置仍是专项扩充点。 |
| V08 | 组合线实际采用、产 17、持久化、关闭重开、继续正当读；旧报告游标与运行浏览器句柄失效。0572 跟踪候选原料一次、正式 bind 不加载原料。 | 不用测试内部活动报告计数器代替 0572 的真实加载钩子。 |
| V09 | 有效 17 采用后，又保存坏新作者稿；冷开不用最新稿、仍回读 17。正式撤 O 后回 M，下一帧 +10，旧 Q 不重发。 | 负稿代替原提案 r4=23，覆盖事实是“最新保存不等于已采用”，不是验证 23。 |
| V10 | P5 确有 V 移除/复位、O 移除；旧报告失效，A 不借 B 账，B 实际再运行。局部逆依赖三次构建/卸源及即时状态有专项证据。 | 本夹具没逐一投递每种旧代图片/轮询/UI 回调或对所有权做长期计数。 |
| V11 | 在独立实例/存储连接中关闭，再用另一命名空间查询推进；最终均关闭，重复 dispose 入口走同一代码。 | 未跑浏览器内存趋势，未把关闭 API 成功当作“所有 owner 无残留”的通用证据。 |

## H · 断点与失败裁判

H 场景不把普通旧/新头相等当成故障注入成功。下表只把已命中分支列为已证。

| 场景 | 证据等级、观察和缺口 |
| --- | --- |
| H01 发现失败/不完整/明确失踪 | 当前组合未跑开发目录扫描；content-source.test.ts 的文件改动/完整性并非同一生产发现故障序列。 |
| H02 候选构建时权威变了 | 组合在旧工作票和旧 savedStamp 被拒绝处命中；正式同槽 CAS 与重建来源标记另测。没有一条夹具逐一并发改变所有辅助项、向量和顺序。 |
| H03 图片/跟踪/世界装配/候选检查失败 | 坏 Area 与未付款 Operation 的恢复拒绝直接在组合线命中。未分别注入四种组装步骤的异常，也未证明每种部分分配均只释放一次。 |
| H04 请求成功、事务未 complete | adoption-atomicity.test.ts 和实际 Chromium adoption-indexeddb.test.ts 在正式头最后 put success 后中止；原权威、进度和实例仍可用。在同样位置注入 quota 并非这批组合验收的一项。 |
| H05 complete→激活前断点 | adoption 产品测试在已确认提交后阻断激活，另外新宿主按整份已提交材料读取，不从新草稿猜。 |
| H06 内存接管抛错/观察抛错 | 前者由 adoption 故障专项；组合线有确实写入后观察者抛错与同一 operationId 的无重复重试。两种结果不同。 |
| H07 丢失事务结果/权威介质也读不到 | adoption-atomicity.test.ts 分别使实际事务中止、实际提交但应答丢失，并使首次权威回查也失败。真实宿主不宣称提交、不换局、不重试写，旧局禁止写；冷开分别按实际旧/新头继续，核对回执有无。本专项使用 fake-indexeddb；真实浏览器另覆盖已知提交与原子关闭重开，不声称模拟了浏览器进程或磁盘故障。 |
| H08 同槽两连接/独立不同槽 | adoption 两连接测试用实际独立 connection 证明 stale writer 拒绝；A/B 组合只证明互不干扰，不冒充同槽同时确认。 |
| H09 旧代回调和租约 | 组合验证旧游标/旧图查询/旧追踪句柄失效；特定产品代次/规则回调另测。不以断开这三类证明所有计时队列都被驱逐。 |
| H10 不兼容/损坏/同名替换 | 4.0.0 解码和世界预检专项针对旧版、坏世界和事实；组合验证实际相同 ID 不同来源的 V′ Map 是 held、原 V 能运行，未支付 Operation 撤源整局拒绝。 |

## P · 实际行为和资源账

| 分枝 | 断言与作用界限 |
| --- | --- |
| P1 购买 | 两笔同类费用合计 20；C=15 时不足 5，C=20 购买后为 0。结果已提交、观察者报错可见、同凭据不重扣；否决时没有业务效果。 |
| P2 Story | 两不同入口都到 H，P 只增加 7，实际历史显示 E1 首次/E2 非首次；4.0.0 成功后冷接续、Story 呈现暂停修复、必要规则失败及播放随机状态各有独立产品回归。没有把 Story 历史和 UI 动画时间当作服务完成的同一事实。 |
| P3 Map / Operation | 组合包含实际 Map/Operation 冷继续、同基同输入同回执、异输入冲突、旧窗 StepExpired；Map 的 V 移除、V′ 错源保持挂起、V 恢复原位置。Operation 成功且奖励未领取时禁用 V 整次拒绝；冷开按原回执重放，终奖 +7 只发一次，新基点 AlreadyClaimed。原生故障和地图合同的更多动作见 map-step.test.ts、operation-step.test.ts。 |
| P4 U/时间 | 两次启动方式 + 0571 off/on 同金值；真实 Trigger 来自 E3 后 C=20。前两帧 15/15，保存时余 1；重开后三帧 15/10/10，总 65，Q=1，只过期一次。分段与一次推进、离线门槛、世界内顺序等由 tests/engine/effects 和 adoption 时钟专项控制；本组合不把“关闭了几秒”等同于能结算。 |
| P5 连续组合 | 同一 v4 世界中，支付前拒绝、领取 H/补 C/购买、两帧到 30；V 有一步正式回执后撤回为 held，三帧 advance 后 [F,X,P,Q,C]=[5,65,7,1,0]。恢复 V 原 run/随机位置和步收据，结局独立奖励不改四账；O +17→82，撤 O +10→92，B 在 A 整条时间线中保留 C=15、未领首奖、首帧自己的 +10。 |

源数据复用不等于存在两套可切换业务解释器。增量与完整 readDeclaredProject → canonical linker 做已测结构/来源/诊断差分；产品只有一个链接与运行入口。0571 在相同受控数据两次运行中验证相同的账、实际事件顺序与持久状态，开启时额外验证设施、限时源和 Q 的同一事件证据；关闭时不提供分录。没有为凑 full×incremental×trace 四格而在产品增加第二条入口。

扩展与撤回数据见下节；本验收不替代 [[ai/plan/task-0600-ui-accept|0600]] 的真实页面、浏览器交互和视觉验收。

## E · 扩展、禁用、源码撤回

**E1：数据扩展不改生产引擎源码。** 同一正式宿主可读新增 O/V 的包与声明，试过遮蔽设施与地图、作者自定义有时限的 P4/Story/Operation，均由真实输入声明。O 的 10→13→17→撤回，V 的活动/奖励、前置证据与是否可撤具体由 V/P 矩阵验证。这个样本扩展的生产源改动为 0；测试/夹具是新增文件，不能把施工期同时推进的引擎职责变更计为新增玩法所需的改动。并没有穷举将 P5 的每个声明单独撤掉的所有依赖组合。

**E2：用源码试一次不同的语义，而不是给原规则改名。** 固定已接入 0575 的实验基线 1f24e8baab3e460552bc93523026ad7debdba631，依赖锁不变。在独立副本把实验 selector resourceCrossedUp 加到既有 resourceChanged 桶，前值小于阈值且后值达到阈值才命中。原 selector 加上读实时余额的条件依旧存在，不与穿越语义合并。实测行的意义依次为 [X,确切跨线奖,普通条件奖]：

| 所有名义操作 | 真实结果 |
| --- | --- |
| X 连续设 29,30,30,31,25,34 | [29,0,0]、[30,1,1]、[30,1,1]、[31,1,2]、[25,1,2]、[34,2,3] |
| 实际账户事实 | 0→29、29→30、30→31、31→25、25→34；30→30 不制造事实。另一账户虽和 X 同显示名，设为 40 也不发 X 的奖。 |
| 先行规则改写余额 | 0→40 后先被同步规则改回 25；本次跨线奖仍 +1，普通条件读到 25 不发。真实 Story 回执的 0571 记录明确保留原 0→40 事实和一次 award 的同源关系。 |
| 必要结果阶段失效 | 以公开 Story 动作提交，在实例内部必要规则入口注入一次明确异常；故事结算拒绝，X=0、跨线奖=0，没有发布余额事实或写入 Story 历史，原采用头/持久材料不变。这里不把宿主的显示观察者当作必要规则。 |
| 正式禁用实验包再启用 | 禁用后用同样真实消耗品将 X 重新穿到 34，两个计数仍 2/3；启用不补发，下一次新跨线才到 3/4。 |
| 无效字段和强引用 | 缺 threshold 前置结构拒绝；负阈值和超过六小数的阈值阻断；不存在的 resource 由正式强引用链接拒绝，原头无变化。 |

| 手写层 | 增减行 | 入口/消费者/撤出原因 |
| --- | --- | --- |
| src/engine/types/trigger.ts | +2/-0 | 当前 TriggerEventDef 唯一可序列化入口，生成结构和运行类型共同消费。 |
| src/engine/core/resource-crossing.ts | +6/-0 | 校验认单位、有限性与精度，Registry 预检和运行注册都用同一判断。 |
| src/engine/effect/trigger-system.ts | +8/-1 | 只增加一条现有分桶的比较和校验；复用事件、候选身份、顺序、真实前后值、追踪及事务。 |
| src/data-services/registry/registry-validate.ts | +9/-0 | 候选不能等到上线才发现规则领域值不合法，预检 global/Init/Story 的同一种选择器。 |
| src/data-services/registry/runtime-content-reference-rules.ts | +1/-1 | 现有强引用提取需知道额外结构分支，从已声明资源按本来域规则链接。 |
| src/data-services/datapack/content-build.ts | +1/-1 | 改变可接受输入/解释能力，因此实验 build 规则身份不同；不能借旧同名指纹。 |
| 手写源合计 | **+27/-3（6 个文件）** | 没动存档和序列化、运行宿主、支付、作者队列、地图、业务 UI 或功能开关。 |
| 测试原料 | +257/-0（1 个文件） | 实装真实包和受控消费、变更前后事实、Story 回执、结构及故障原料。 |
| 确定性生成物 | +1341/-1319（1 个文件） | 只新增两个图节点（1210→1212）；大量行是后续节点索引变化，不是上千行手写。测到且必须保留该区别。 |

实验复演 8 项 + 0575 结构 6 项全部通过；该次实际墙钟 17.611 秒、命令子进程最大 RSS 526296 KiB，不是持久对象内存。TypeScript、架构、生成一致性另过。生成中的试验图 SHA-256 为 2ed7db05e895a8e42a2ff6345dd42ecdb4765ff7c9f6f6966875ec88ff64c1d6。两个早期现象不算撤回证据：旧生成器只留下 TriggerEventDef 字符串，该实验建立在 0575 的新结构上重跑；宿主 EventBus 是显示观察转发，故意抛错要放在实例的必要规则端才会证实回滚。

**E3：保留可逆试验，不在正式版偷偷登记它。** [可逆手写补丁](experiments/0576-resource-crossing.patch) SHA-256 3e3d8af89a8443312e5ddc82454f5ae5133b0330b7657cbb6345eb488513589f，仅保留手写差分与夹具，位于文档目录，不被生产脚本导入。为了重放，请先复制补丁到实验检出以外的路径，再对固定基线的独立检出执行：

```sh
git worktree add --detach /path/to/e2-worktree 1f24e8baab3e460552bc93523026ad7debdba631
cd /path/to/e2-worktree
npm ci
git apply --unidiff-zero /path/to/0576-resource-crossing.patch
npm run gen:schema
npm run check:schema
npm run check:architecture
node node_modules/typescript/bin/tsc --noEmit
NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/engine-vertical/e2-experiment.test.ts tests/engineering-modularization/current-schema.test.ts --maxWorkers=1 --minWorkers=1
# 仅去掉扩展源；暂留实验输入，证明当前结构不会吞掉已经退役的选择器。
git apply --unidiff-zero -R --exclude=tests/engineering-modularization/engine-vertical/e2-experiment.test.ts /path/to/0576-resource-crossing.patch
npm run gen:schema
git diff --exit-code HEAD -- src
ENGINE_E2_REMOVED=1 NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/engine-vertical/e2-experiment.test.ts tests/engineering-modularization/engine-vertical/product.test.ts tests/engineering-modularization/current-schema.test.ts --maxWorkers=1 --minWorkers=1
```

撤出后现行结构在 experiment.json#/triggerDefs/0/on/kind 以 shape.variant 拒绝旧实验 ZIP，既有采用头与原字节不变。撤回轮 **14 通过**（基础纵向 7、结构 6、明确拒绝旧实验声明 1）；另外 7 个仅适用于“扩展已启用”的正向用例刻意不在该轮运行，不能计成通过。重新生成后的结构和独立 E0 检出逐字节相同，删除临时样本后 git diff 无差异；活动源里没有试验 selector。

最后才从实验副本删除那一个已留档的 e2-experiment.test.ts 临时样本。基线的实际玩法回归不依赖它；这一撤回不是用 git reset 倒回整棵树。实验没有把任何作者素材或用户进度带出其存储命名空间。
