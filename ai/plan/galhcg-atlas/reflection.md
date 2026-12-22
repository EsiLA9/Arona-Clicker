# 架构反思：下一次改动应该少碰哪些地方？

**最值得改的不是模块命名，而是把「解释当前来源」从具体页面里拿出来。** 引擎正确性已经有实在的归属与提交边界；目前编辑器仍要自己判断几个包、几个修订和几个视图能否代表同一份内容。先让这一件事只解释一次，比再做一个万能表单更有收益。下面是建议，不是新增 Initiative、已证实缺陷或本轮已施工结果。

## 证据是什么，不是什么

这次读的是 `dev/editor-framework` 的实际源码与正式测试断言。图谱基线是 `6bb49cf2`。[可重跑的 TypeScript AST 分析](inspect-imports.cjs) 使用仓库装好的 TypeScript，按工程配置解析 TS/JS 的导入/重导出；它没有把文件名的相似当依赖。全清单共记录 **6,005 次内部引用出现**：2,993 个静态导入、2,743 个显式类型边、219 个重导出和 50 个字面动态导入。两个未被此工具解析的相对说明符是 [实体图标](../../../src/ui/components/shared/editor-entity-icon.ts) 的 `book.svg?raw` 和 `clapperboard.svg?raw`，属于 Vite 图形资源语法，不是发现两份丢失的业务模块。统计不囊括容器注入、事件订阅、字符串命令与 CSS；非显式 type-only 边也不等于打包后的运行时边。

从 832 个纳入生产分析的 TS 源文件看，[UIController](../../../src/ui/controller/controller.ts) 直接引用 101 个不同的非纯类型内部文件，[GameInstance](../../../src/arona-clicker/runtime/runtime-game-instance.ts) 86 个，[StoryEditorController](../../../src/ui/story-editor/controller.ts) 80 个，[runtime-wiring](../../../src/arona-clicker/runtime/runtime-wiring.ts) 58 个，[AronaClickerRuntime](../../../src/arona-clicker/runtime/runtime.ts) 40 个。这里包含字面动态导入与重导出，但不含显式类型边。数字用于找入口，而不是判罪：`content/index.ts` 仅数十行便有 38 个出口，它和拥有可变业务状态的控制器不能按同一指标评价。[完整测量及循环成员](dependency-evidence.json) 可供独立复算。

本轮实际执行了知识图的独立重建和旧图增量更新，没有跑游戏功能全量回归、浏览器手势或性能基准。以下的“用例”是下一步可采用的验收方法，不是顺手宣称已经通过的测试。

## 第一优先：让编辑域拥有来源和失效条件，页面只负责解释给人看

**现场。** [Story 控制器](../../../src/ui/story-editor/controller.ts) 的 `authorAnalysis` 路径在 735–786 行订阅会话变化、取得运行包与工作项目、为可编辑项目追依赖，又把无工作文件的运行包适配成 synthetic declarations。它最后逐项比对代次、修订、project 引用及 selections，再调用 [buildAuthorStoryAnalysis](../../../src/ui/story-editor/author-story-analysis.ts)。同一个控制器还处理焦点、弹窗和节点编辑。例如「为什么历史 Entry 的关联提醒不同」需要同时穿过包来源、历史选择、查询缓存与右栏渲染；改一个展示字段不该要求作者理解这四段。

**建议。** 先把这条已经存在的“为故事分析取得有效来源”操作归回作者查询边界，复用 `AuthorContentSession`、`AuthoringProjectIndex` 和当前修订标记。让调用者拿到“当前可读、正在装入、来源无效、结果已过期”及明确的数据，不返回某个控制器或 DOM。不要先建跨所有领域的通用仓库；第一批只迁移 Story 分析、关联剧情和失效提醒共同读取的事实。若实际调用者不共享一段语义，就保留两个小接口。

**验收。** 在两个标签打开相同 Entry；只让其中一个视图切到历史内容，导航至仍存在的 Story，再返回。查询必须按该声明/包的有效选择解释，其他标签保留自己的节点选区与展开；目标不存在时显示 ID，不可跳转但仍可读；方案不得新建历史版 DOM/CSS。对照 [有效关系 UI 断言](../../../tests/engineering-modularization/author-story-effective-relations-ui.test.ts) 和 [声明会话断言](../../../tests/engineering-modularization/author-content-session.test.ts)。成本中等，优先级最高；若迁移导致整个项目索引每次重建，应从窄路径测试退回，不扩大施工范围。

## 第二优先：在宿主交接处划一条真正可守的线

**已有好结构。** [Runtime 安装器](../../../src/arona-clicker/runtime/runtime-installation.ts) 只造候选，失败时释放它；[GameWriteGate](../../../src/arona-clicker/runtime/game-write-gate.ts) 约束游戏实例寿命；[activateGame](../../../src/arona-clicker/runtime/runtime.ts) 在接管前检查候选是否消费、预期实例是否仍在、事务是否忙，然后激活新写权并撤旧权。持久采用资料与游戏侧检查点也已经分开。这些不是过度设计：旧实例在已发布替换后拖尾写入，会造成玩家可观测的数据错误。

**风险与建议。** `runtime.ts` 同时接作者选择、候选编译、游戏交换、持久进度、离线记录和 UI 端口。更值得移动的是自带数据和准入规则的操作，不是把类按行号切成五份：优先把准备候选/丢弃候选/接管候选作为一个仍受宿主所有权约束的流程，保留单一交换点；把来源不足、已过期、可重试与已提交后的告警明确返回。不要复制一个用于编辑器的采用器，也不要让准备函数偷偷修改采用头。

**反例和成本。** 候选绑定图片失败；持久提交时旧窗口发来迟到保存；提交前旧实例已有进行中的命令；存储成功而 UI 随后释放。前三种不能提前给出成功后的写权，最后一种不能因为反馈丢失而把持久成功解释为失败。选取已有 [adoption-atomicity](../../../tests/engineering-modularization/adoption-atomicity.test.ts)、[instance-handover](../../../tests/engineering-modularization/instance-handover.test.ts) 以及真实浏览器依据。成本中高；在第一条查询线识别清楚后再切。**建议保留现有 `wireGameInstance` 的集中装配**：58 个依赖在 composition root 是预期行为，不能为了消除数字而引入全局服务定位器。

## 第三优先：收住界面的刷新和恢复，不做新一套布局引擎

[UIUpdateDispatcher](../../../src/ui/update/ui-update-dispatcher.ts) 已有表面、宿主、目标栏和代次检查；[WorkspaceColumns](../../../src/ui/workspace/workspace-columns.ts) 已有列生命周期与 input/滚动恢复；[EditorWorkbench](../../../src/ui/workspace/editor-workbench.ts) 的 provider 也有注册和释放约束。另一方面，`UIController` 多处显式调用 `restoreFocusWithin`（例如 1306、1338、1986、2011、2039 行），又兼顾宿主级和局部级更新。这说明更新的“目标识别”已经集中，但“这次替换该恢复什么”还分散；不等于每处恢复都是重复代码。

建议挑一条流：编辑字段 → 异步结果返回 → 同一栏位更新。让已存在的栏位更新操作有一处捕获/恢复，并只在栏位身份仍相同时恢复。聊天流、弹窗、跨页定位不强迫走同一滚动策略。真实浏览器对照输入法组合、左树展开、焦点、滚动与关闭旧标签后的迟到回执，并记录每次实际替换的行数。若新封装只把原来的五处逻辑换成五种开关，就撤回。成本中，优先级次于来源和采用；不据此提前批准任何既存性能任务。

## 第四优先：保留已经分开的产品概念，让测试贴着边界走

**经济和世界。** [资源地址](../../../src/arona-clicker/state/resource-balances.ts) 在 Global/InitRun 中二选一；`readResourceAt` 会拒绝错误 owner。在线 [TickSystem](../../../src/engine/system/tick-system.ts) 逐项求值；离线 [compressOfflineProduction](../../../src/arona-clicker/services/world/offline-production.ts) 按冻结速率压缩并检查重复地址，不消费按帧随机数来模拟历史。这里值得统一的是到账/容量/统计口径，不是把两种时间模型揉成一个。建议用两条世界线、同名但不同所有者的钱包、容量截断、重启轮次和重复领取作为同组验收；时间窗是否资格、可获得的理论收益和实际到账要分别断言。角色/差分全局经历延续同一思路，保持 [角色历史](../../../src/arona-clicker/state/character-history.ts) 与当前世界独立。无需复活设施经理或恢复旧钱包装饰接口。

**故事和战斗。** [StoryService](../../../src/arona-clicker/services/story/story-service.ts) 用不同条件限制自动扫描和显式重试；`processCommittedStarts` 不等同于播放器的 `resume`。地图局和作战局分别拥有局内状态、版本及结算语义。不要为“都是 Run”添加一层统一存档继承树。优先保留真实业务反例：前八个请求都暂时不可运行，后面独立请求仍有机会；普通恢复不应解除显式重试；地图局结束不应重置整次 InitRun。成本低至中，宜作为其他改动的保护栏，不建议主动全面重写。

**作者文件和数据包。** [ContentBuildLane](../../../src/data-services/datapack/content-build-lane.ts) 区分真正带文件版本证明的输入与普通来源；少读一次和“凭旧修订错用一次内容”风险不同。发行分册、作者原始字节、有效声明、已采用资料应继续分开。建议用“一文件含多声明、同 ID 跨包覆盖、只改非目标文件、恢复后再次发布”验证来源和复用。不为每份中间表示新建一个服务或通用消息总线。内容示例、运行包和生成 Schema 已分别入清单；变更生成物应走正式命令，别编辑两份互为镜像的文件。

## 能指出一处真实的循环，但不必因此重构全部引擎

在本次声明的 832 个文件范围内，去掉显式类型边后只有一个大于单节点的强连通组：[game-num-build.ts](../../../src/engine/expression/game-num-build.ts) 从 `game-num-tag` 导入 `markDirty`/`syncAffectorProjection`；[game-num-tag.ts](../../../src/engine/expression/game-num-tag.ts) 又从 `game-num-build` 导入 `attachAffectorFlow`/`exprResourceDepsOf`。它表明「建图」与「标脏/投影」双向知道彼此，不证明实际存在循环调用或性能故障。

如果下一轮改产出依赖正好触碰这里，可以从不需要实例寿命的表达式依赖提取开始：先把一条方向改成单向，再对照已有生产失效与帧顺序测试。不要引入第三套缓存，也不要为了零环提取一个什么都有的 utils。若没有独立可解释的函数簇，保留这个局部环并在图中标明即可。成本低，收益取决于真实变更频率。

## 关于知识图自身：不要轻易宣布“全覆盖”

旧图的 184 个正式名值得保留，读者能沿熟悉名称继续找代码；旧的源码签名和业务文字却不能因为节点还在就被视为现行事实。这次既有物理路径不存在的问题，也有文件仍在、但意义已变的问题（钱包、离线、设施经理）。只有后者能真正误导下一位编辑者。

建议把校验分成三个问题，**不增加一条每次跑游戏都要执行的新管线**：

1. 图是否仍可读？新代码能否找到唯一主责，旧路径和符号是否仍存在，关系两端是否可定位。这可手动运行本目录检查；如果后续有自然的版本交接点再接 CI。
2. 文字还成立吗？每次采用、钱包与读写权变化时，从一次实际操作回溯到调用者、写入点和结果，再更新相关概念。符号仍存在并不能验证业务文字。
3. 服务是否真能反查？本轮 17 个正式测试被 GALHCG 的项目忽略规则拦住。先保留清单桥接，日后如要修改 GALHCG 的跟踪/忽略策略，另行在那个项目验证默认规则及隐私边界；不该为漂亮的覆盖率去关闭整个项目过滤。

**这轮不建议做的事**：新建全能字段 DSL、为每个文件造一个“概念”、用 Graph 边生成完整运行调用栈、以减少 UIController 行数为验收目标、为了文档先改生产代码。先沿「一份声明、一个有效来源、一个消费者」完成一次小而可证明的收束；其他问题按实测收益排队。