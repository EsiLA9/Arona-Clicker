# docs-830/07-tooling/runtime-editor-and-project-checks — 游戏内编辑器与工程检查

> 当前相关回归见 `tests/ui/workspace/neo-story.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

本文回答：游戏内 Runtime Editor、独立 Editor、开发入口和项目检查分别承担什么职责。

## 编辑器职责

游戏内 Runtime Editor 位于 `src/ui/runtime-editor/`，提供包目录、定义编辑、诊断与内容浏览。高级编辑器以文件读取结果投影表单与 Explorer，编辑命令按记录 ID 和文件路径保存。图鉴查询当前运行 Registry。

### 高级编辑器的文件保存与返回游戏

`PackWorkingCopies` 持有页面内的文件视图与编辑队列，包的作者文件、历史以及待修正输入保存在 IndexedDB。表单和 JSON 共用同一文件。普通字段改动自动保存，非法中间输入可恢复；待修正输入会阻止对应运行候选。文件「更多」可恢复原版、选中的历史版本或当前已应用版本。

「返回游戏」等待启用包的保存后固定依赖顺序、作者修订和待修正输入，再校验、重建 Registry、尝试续接测试并保存应用记录。停用包的编辑可独立保存。应用失败时恢复旧组合和测试检查点，重新启动使用上次成功应用。新组合无法续接时，可以选择开始新测试。实现见 `src/arona-clicker/runtime/runtime.ts` 和 `src/data-services/datapack/package-library.ts`，存储回归见 `tests/engineering-modularization/author-pack-indexeddb.test.ts`。

候选安装和写入应用记录期间，游戏界面暂停交互，来源查询继续读取上次成功装载的组合。保存应用记录成功后发布新的来源及装载代次。World 和 Story 可以读取已装载编辑包的最新作者工作文件。来源退出后，旧工作台实例无法通过之前的入口读取或修改该包，作者仍可从包管理显式打开文件。

包管理和文件编辑器的工作状态分别读页面内输入、IndexedDB 已提交文件和成功运行记录。恢复输入有独立的辅助版本，单独保存恢复输入不会增加文件修订。包停用后，包管理仍显示它的上次成功运行修订。应用以本次固定的作者修订为准，固定后在另一窗口保存的内容会显示为待应用。

导出运行 ZIP 或复制为普通态时，可保存当前输入后继续、采用确认时的已保存修订或取消。采用已保存修订时，构建只读取固定的已提交文件，待修正表单输入仍可在编辑器中恢复。确认后已提交文件若已更新，入口要求重新确认。可编辑归档继续保存作者恢复数据。

在编辑包的「编辑文件」入口可新建、打开、保存和删除 Markdown。只填文件名时创建到 `notes/`。双窗口冲突用现有「重新读取并核对」比较整份文档。无法解码的 UTF-8 文件显示路径和错误，编辑归档保留原字节。

「资料关联与发行」通过编辑包的工作文件入口打开。选择 Story 可打开其已关联的 Markdown，选择 Markdown 可关联已保存的 Story、修改发行标注或填写移动目标。资料地址相对于包根，编辑归档重新导入后按新包记录解析。移动会在一笔作者文件事务里更新资料路径、关联、标注和已存在的注释及意群成员，遇到另一窗口先提交时提示重新读取。

「意群」也从同一工作文件窗口打开。每组保存到 `.author/groups/<id>.json`，独立维护名称、可选阶段与有序包内成员地址。成员定位按已保存的文件与声明读取，缺失或歧义显示原地址并允许移出。写入沿用文件修订事务，编辑归档保留意群并在新包记录内解析相对地址。阶段候选从当前包的意群提取，筛选作用于意群列表，Story、其他实体和 Runtime 的数据结构沿用原合同。详见 [task-0498-authoring-content-groups（归档）](../../../ai/archive/README.md)。

### 普通态发行文件

运行 ZIP 和普通态复制从固定的目标与依赖开始。普通依赖使用包库的已有内容身份，编辑态依赖按自己固定的作者修订和标注筛选。发行报告显示目标及依赖的身份、文件决策与诊断。ZIP 只写通过普通包解析及 Registry 校验的目标文件集合。v1 保留实体分片路径，兼容聚合格式生成并重新解析根清单与 `content.json`。

首批文件规则按固定排除、作者标注、种类默认值执行。编辑归档描述、待修正记录、作者布局、`.author/` 下的发行标注、关联、注释、意群和收藏控制文件固定排除。Markdown 默认排除。已有其他兼容文件默认保留。v1 放行的非 JSON 文件仍须位于 `assets/`。例如在 `.author/release.json` 中填写 `{"files":{"assets/review.md":"allow","notes/draft.md":"exclude"}}`。标注使用实际存在的规范相对路径，格式或路径出错时报告该文件。普通运行剥离作者控制文件并沿用已有游戏文件，发行时再应用文件级标注。编辑态归档原样保留工程资料。0497 负责管理界面的标注读写与文件移动联动。

### 世界编辑器：Init／Area／Spot 目录

顶部服务按钮和高级编辑器的工作类型栏共用世界浏览入口。世界浏览用当前 Registry 的只读定义，沿 Area 的 Init 归属与 Spot 的 Area 归属建树。默认内容单独标记，缺少父项的定义仍可在目录中查看。摘要提供父子链接，跳转沿用同一个浏览实例。目录节点的 key 与实体引用各自独立，折叠和定位跟随目录路径，摘要按实体解析。

世界浏览与 Story 共用 Editor Workspace 栏位、标题、面板表面、外壳和返回位置契约，并由公共 `EditorLayoutService` 持有布局偏好。三栏的右侧为预留信息面板，专注以零宽轨道折叠已挂载侧栏。由 Story 切往世界前先保存草稿，保存失败保留当前工作区。跨业务实例切换保留各自资源目标、Story 草稿、世界目录 placement、展开和滚动；退出编辑器恢复最初的页面，但不会隐式关闭 browse instances。World Provider 持有只读资源目标、身份与摘要投影，World browse record 与 Story records 共用 `BrowseInstanceManager`。实现见 `src/ui/runtime-editor/world-browser-provider.ts`、`src/ui/runtime-editor/world-browser.ts`、`src/ui/workspace/editor-browse-instances.ts`，回归见 `0e666f00:tests/ui/runtime-editor/runtime-editor-world-browser.test.ts`。

## 工作台切换与文档接入

内置文档在 `src/ui/editor-application/documents.ts` 组装。普通文档用 `EditorWorkbench.registerDocument` 注册，已打开的工作台通过 `UIController.openWorkbenchDocument` 交给实例管理器按 Provider 和 reuseKey 复用，显式复制使用新状态。注册句柄在切换期间或仍有实例时拒绝撤出。关闭经过确认与离开检查，成功后才释放实例。退出工作台只结束会话，仍在使用的标签留给重进，宿主销毁才释放剩余实例。

`EditorWorkbench.switchView` 负责切换意图、准备、挂载确认与提交。宿主负责路由、DOM 挂载、滚动和焦点还原、游戏租约及通知。Provider 在 prepare 中登记可逆操作，准备阶段不得释放旧视图。挂载未确认时恢复实例、命令凭据及宿主快照，逆序撤销操作。确认后才持久化描述并调用 didLeave、didActivate 和实例清理。会话退出由 endSession 统一安排，最后释放宿主租约。视图失效不撤销已受理写入。

包详情的「整理与检查」按编辑包记录打开独立维护标签。在指定包的标签中选择另一包会打开或复用目标标签，原标签仍指向原包。直接从 Rail 进入的通用维护页可以原位选择。报告查询仍要校验当前实例和配置修订。

上一大版本的冻结工程按来源复用。临时缺少快照或读取文件字节失败时允许重新读取，确定的 JSON 格式错误仍显示内容诊断。主题辅助图层与主面板共用键盘归属判断，原生模态窗在前或输入法正在组合时不接管 Escape。

## 工作台空白实例与会话描述

`BrowseInstanceManager.openBlank` 维护全局唯一的 `{ view: "blank", kind }`。`openTarget` 先按 Provider 规范键查标签，再决定是否复用活动空白的 ID 和位置。Story、目录范围、World 与包记录沿用各自的解析和授权。挂载失败由工作台事务恢复注册表及活动顺序。故事左轨、布局与启用集草案仍由各自服务持有。

`EditorWorkbench` 在浏览器本地记录标签顺序、实例 ID、活动标签和资源地址。同页退出重进沿用已有实例。在同一浏览器和站点，停在高级编辑器时刷新或重启会自动回到工作台。主动退出或切回经典模式后，重启进入游戏，不记录设置等子页面。显式调试链接优先。自动恢复或从 Story、World 入口重进时，按当前数据重建业务首页、包记录、Story、Entry、剧情目录、World、实体、包级设置和 Markdown 标签。同一资源的多个标签独立保留。作者来源延迟时先保留标签位置，来源失效或工具未加载时保留原地址供重试或关闭，损坏描述单独隔离。记录不含表单输入、临时查询、选区或历史内容副本，工作稿仍由原有机制管理。Task 0502 的原文查询方式见 [[ai/archive/README#工作台历史记录]]。

### AreaMap 与世界信息

游戏内 Runtime Editor 可编辑 AreaMap 的名称、描述与收录方式，并以 JSON 集合维护节点、连线、`openCondition` 和 `reveal`；Area 也可编辑 `enterCondition`、`onVisitReveal` 与四面信息规则。每次应用仍经过内容策略、地图形状 / 引用校验与 Registry 热提交；相互引用的地图批量提交，失败会回滚。编辑地图只是作者操作，不会收录玩家地图或观察其隐藏信息。Schema 的复杂 AreaMap 与 Story 节点字段保留 JSON 编辑能力，完整约束仍由源契约和 Registry 校验。

独立 `/editor` 已弃用。包管理与内容编辑的现行入口是 `/game` 高级编辑器。旧工具的实现记录见 [[datapack-editor-and-schema]]。

### Story Editor E1

Story 新建必须在 ModalManager 中选择并确认一个已载入的编辑态 Mod；取消或没有可用包均不创建草稿。完整 ID 为 `mod:story:story_number`，按同 Mod 的已知包、Registry 和草稿中最大编号继续分配，内部 draftId 独立保持稳定。每份草稿的 targetPackId 持久化绑定具体编辑记录，切换 Story 恢复该目标；不能通过保存目标下拉隐式跨 Mod 迁移。概述的“更改 ID”仅接受同 Mod 的名称段，预览合同声明的引用；未发布内容只改草稿，包内内容经 renameStoryInPack 一次保存新身份、受影响引用与旧身份删除，不热改 Registry。正文、Extra、Flag、Node / Entry ID 不替换；真实休眠 Transfer 缓存、浏览历史、Flag 信息获取键与属性页记忆同步身份。重名、过期目标、不可同包提交的引用或未保存新增 / 删除项会阻止提交，包写失败沿用 savePack 回滚；草稿改名先验证本地保存，失败保留原身份。已完成包内改名的来源身份以 renamedFromId 保留至重新载入，避免把新内容再次应用到旧运行环境。另存为新身份仍是独立复制，删除草稿仍不删除包内容。入口 `story-editor/identity.ts`、`data-services/authoring/story-identity.ts` 与 `runtime.ts`；验证见 `tests/data/story/story-identity.test.ts`、`0e666f00:tests/ui/story/story-editor-identity.test.ts` 和 `0e666f00:tests/engine/story/story-authoring.test.ts`。

StoryDef 右侧属性提供概述 / 关系 / Flag表 / 其他工具包 Switch。概述含名称、ID、来源与起始空间；关系含调用 / 被调用及关联 Entry 管理；工具包含 Extra、复制身份、校验应用、试播与目标包保存。四页按稳定 key 常驻，以 hidden 切换，字段值仍由唯一草稿持有；切换页签和从节点属性返回时恢复相应页的滚动。在 Flag 页切换 Story 或前后浏览时继续显示 Flag 表，恢复目标 Story 的该页滚动；点击表内来源仍选中并定位节点，但不切到节点属性。完整 Flag 表不再出现在 StoryNode 属性，局部条件与 Navi 仍保留。Flag 页的关系组按 Story Transfer 双向连通，关联起始 Entry 分别作为局部作用域根；跨 Entry 的潜在调用继续经草稿的获取确认，其他 Entry 的局部名称仅展示，不视为当前可用。Flag 表项默认仅显示沿用 Choice 标记配色的名称色块，点击原生 summary 展开 / 收起提供方（写入 / 回传声明）、需求方（读取），移除操作单独列出；作用域与绑定提示位于展开内容中。展开状态属于已挂载项，局部协调保留 open，不写入草稿或触发刷新。Flag 表行收起时也接收当前 Story 的节点拖放：有合法写入 / 回传声明的局部名称绑定到 requiresFlag，冲突条件拒绝覆盖，同条件重复投放不改草稿；全局名称、私有名称、过期 / 跨草稿载荷及禁写状态拒绝绑定。投放不改变节点顺序，不推进 Runtime，不离开 Flag 页。来源按钮仍独立导航。实现入口 `flag-catalog.ts`、`flag-table-binding.ts`、`view.ts`、`controller.ts`；行为验证见 `0e666f00:tests/ui/story/story-editor-inspector-tabs.test.ts` 与 Flag / workspace 定向用例。

新建节点默认采用类型加三位序号：Talklet 为 `talk-001`，Click 为 `click-001`，其余为 `operation-001`、`transfer-001`、`move-area-001`、`move-chara-001`。每个 Story 按类型寻找未占用的正整数，超过 999 后自然扩展位数，并避开已有节点及编辑缓存身份。正文编辑、换序和类型切换保留现有节点 ID；已有内容不批量重命名，复制继续使用 `-copy-<编号>` 后缀。分配器与粘贴共享 `storyNodeIdsInUse()`；行为验证见 `0e666f00:tests/ui/story/story-editor-model.test.ts`。

StoryNode 支持右键复制，节点间与末尾插入横线支持右键粘贴。剪贴板由 StoryEditorController 持有，保存节点及其独立编辑缓存快照，可在同一编辑会话内跨 Story 使用；不写系统剪贴板或游戏状态。粘贴分配未占用的 `<基础名>-copy-<正整数>`，去除已有副本后缀并为后缀预留 64 字符上限；同时避让目标草稿内的节点与缓存身份。内部编辑行身份重建，未完成数字输入、隐藏分支与可选字段缓存独立复制；Choice 局部选项 ID、flag 名称、覆盖层 ID 与其他内容引用保持原义，跨 Story 缺失的引用由现有校验报告。空剪贴板 / 禁写状态禁用粘贴，失效插入点不退回末尾。菜单锚点受 DOM mutation 生命周期管理，粘贴经原草稿插入与区域协调更新，不启动或推进 Story。入口 `node-clipboard.ts` / `node-context-menu.ts`，验证见 `0e666f00:tests/ui/story/story-editor-node-clipboard.test.ts`。

Story 场景卡和 Entry 的关联 Story 共用 workspace/author-reference.ts 的字段约束及候选解析。场景卡双击应用主题，中键打开已索引的引用目标。历史视图沿用卡片，缺失或歧义保留原 ID。

内容引用提供与局部标记同类的搜索 Navi：覆盖 Story / Entry、起始场景、角色 / 差分、资源 / 设施 / 强化 / 物品、图片、色彩组、Funclet、全局标记与覆盖层 ID，以及 Entry 结构值中的引用和 availableInits 列表项。原字段目录是候选来源；Story / Entry 同时读取注册内容与当前草稿。搜索只过滤已挂载行，选择沿原 input / change 入口回填；查看 Story / Entry 来源才导航。固定枚举保持原控件。装配前后以字段稳定 key 协调，恢复焦点并保留滚动；切换文档 / 离开关闭选择窗，过期或禁写字段拒绝回填。入口 `story-editor/reference-navi.ts`，验证见 `0e666f00:tests/ui/story/story-editor-reference-navi.test.ts`。

Talklet 的发出方选择写入 `content.speaker`：完整 ID 指向 CharacterVariant 或公共 NPC，短键只引用所属 Story 的 `cast`；匿名对话省略发出方。双击编辑流 `.chat-name` 或修改右栏临时显示名，写入单句 `content.displayName`，不会改变身份。姓名单行编辑，Enter / 外部点击结束、Esc 恢复，清空临时名回到引用或局部人物的默认名称。“头像引用”从图片目录选择并写入 `presentation.avatar`；没有节点头像覆盖时，按本篇人物头像、实体头像或色组、名称首字顺序回退，avatarMode 继续控制显隐。姓名会话复用正文原位编辑，不写入游戏状态。验证见 `tests/engineering-modularization/story-speaker.test.ts` 与 `tests/ui/character/player-character-facts.test.ts`。

Talklet / Click 正文支持在编辑流中双击原位编辑。对话与旁白写入 content.text，Click 按钮、入口卡标题 / 按钮与接续按钮各写原字段；Choice 按选项的稳定属性 key 独立写入，不套用共用正文赋值。输入实时更新作者草稿，正文类字段复用 `editStoryNodeBody()`，属性表单随既有区域刷新同步；编辑文本子树由浏览器持有，避免刷新移动光标或打断组合输入。点击外部、保存与离开结束编辑，Esc 仅恢复本次目标字段及对应正文缓存，粘贴只写纯文本。切换目标、节点 / 分支失效或存储只读时不继续回填；活动会话不进入本地持久化、Story 定义或游戏状态。入口为 `story-editor/inline-text.ts`，回归为 `0e666f00:tests/ui/story/story-editor-inline-text.test.ts`。

一次进入到退出由 UIController 持有同一主题与原返回点。默认使用独立的组件样册 Theme（画布 #EAF1F6、白色面板、强调文本 #336C9E、选中色 #E2F3FC），而不继承游戏场景。切换实体、实例或工作类型沿用已提交主题。退出后恢复目的地的主题。下次进入时从编辑器默认 Theme 开始，并恢复本机上次显式应用的编辑器主题。高级编辑器的布局则由 `editorLayout` 单一持有并跨 Story、StoryEntry、World 共享；工作区视图由应用管理，栏宽和 Ribbon 密度统一保存，不随工作类型或实例切换。旧分工作类型偏好迁移规则见 [[workspace-columns-and-layout]]。

「需要局部标记」输入在 focus / click 时展开就地自定义下拉，保留独立 Navi 作为来源浏览入口，不触发原生 datalist。候选由 `required-flag-dropdown.ts` 沿反向 Story Transfer 查找调用上下文，再汇总同一 Entry / Story 转移链中实际写入或声明回传的名称；不列出全局标记、只读 / 仅移除名称或其他 Entry 的私有标记，循环去重。首次打开字段为空或已有文本时均视为全满足；继续输入后按名称不区分大小写筛选，满足项保持实色，未满足项稍浅且仍可选择，不隐藏或禁用。下拉行按名称 key 保留，筛选只改变样式；选择前重新核对候选，点击外部、失焦至范围外、切换文档或离开编辑器关闭。该清单仍是潜在调用范围，不保证某次运行已写入对应键。验证见 `0e666f00:tests/ui/story/story-editor-required-flag-dropdown.test.ts`。

局部标记字段旁提供独立 Navi 选择入口，覆盖 requiresFlag、Operation / Button / Choice 的局部标记名称，以及结构化 localFlag.name / returnFlags 项。`local-flag-navi.ts` 复用 ModalManager，按名称、来源 ID、节点 ID 与用途搜索；搜索只隐藏 / 显示已挂载候选，选择只填回原字段，查看来源单独进入既有 Story / Entry 导航。非回传字段禁止选择其他 Entry 内部标记，returnFlags 允许从已获取信息中挑选内部名称。取消恢复原字段焦点，字段失效时拒绝回填；切换故事或离开编辑器清理 Navi。选择写入动作的名称仅赋值，不触发手写名称时的级联重命名。名称分配、可绑定提供方与级联改名只访问合同中的局部标记字段及精确的休眠分支缓存；普通 localFlag.value / Extra JSON 不参与，Overlay EntryCard 的显式 returnFlags 则按真实回传声明处理。参考独立 Editor Navi 的候选 / 来源分离职责，不依赖其 EditorModel、表索引或事件总线。行为见 `0e666f00:tests/ui/story/story-editor-flag-navi.test.ts`。

经典顶栏与高级 Ribbon「工作区 → 主题」打开同一个浮窗，沿用 Registry 色组与编辑器自定义表单。Story 场景卡片双击、应用色组或确认自定义主题统一提交外观意图。单击场景卡片或世界目录只浏览内容。临时预览结束恢复已提交主题。变量、背景和表现宿主原位更新。浏览器本地的 `acprogram.editor-theme.v1` 记住色组 ID 或场景主题定义与名称，并单独保留已确认的自定义主题。切回「编辑器默认」会取消固定选择，保留自定义主题。预览不写入偏好，编辑器选择不改玩家主题或数据包。必需颜色缺项用浅色基础角色补齐；解析或投影失败时整份应用浅色纯色默认主题、清理旧背景并提示一次，直到下次显式应用成功。实现见 `workspace/editor-workspace-appearance.ts`、`controller-theme.ts`、`controller-actions-theme.ts` 和 `controller-modals.ts`；回归见 `tests/ui/theme/editor-theme-memory.test.ts` 与 `tests/ui/theme/header-brand-color.test.ts`。

StoryDef 的 Flag 页与 Entry 信息栏提供派生的 Flag 表，区分 Entry 局部标记与持久全局标记，逐项列出读 / 写 / 移除 / 回传声明、所属作用域与来源路径；Story 来源可定位作者节点。Story 自动沿 goto / insert 和结果转移收集所有潜在分支；跨 Entry 的信息需通过「获取 Entry flag 信息」确认，可拒绝或重新选择。确认以调用位置、目标 Entry 及稳定节点 / 动作行身份保存在草稿侧 `flagImports`，换序与重载保留，不进入 StoryDef / Registry。Entry 清单完整遍历潜在调用集，不受某个 Story 的获取选择影响。内部子 Entry 局部名称单列，不作为父 Story 的局部候选；父侧只提供本链名称与明确的 returnFlags 声明。局部 / 全局输入提供自由输入的名称候选，修改不改变运行时作用域或白名单。Extra 值与休眠编辑分支不参与收集，循环去重、缺失目标显式提示；清单不保证到达节点时标记已存在。实现为 `flag-catalog.ts` / `flag-catalog-view.ts`，测试见 `tests/ui/story/story-editor-flag-catalog.test.ts` 与 workspace 用例。

中栏的 `moveToArea` 与 `moveToCharaspace` 以 AreaHero 风格显示「前往……」卡片：Area 从目标定义的 theme 构建局部渐变，通讯录从角色对话主题或默认色组解析主色并绘制单色卡片；名称取 Registry 目标定义，预览不切换当前区域、对话或全局主题。节点点击仍只选择并编辑其属性。Story 流顶部从 `startContext` 绘制「起始于……」占位，点击进入 Story 属性配置起始场景；未配置 / 缺失引用保留提示。占位只存在于编辑器 DOM，位于首个插入点前，不增加 StoryNode 或额外持久化数据。入口为 `scene-view.ts`、`view.ts`，行为见 `0e666f00:tests/ui/story/story-editor-scene.test.ts` 与 workspace 用例。

左栏顶部提供 Story、Entry 与发出方标签；标签只切换目录，不改变中右栏当前查看对象。Entry 目录合并 Registry 的 Active / Passive Entry 与已有作者草稿，草稿同 ID 内容优先，并排除草稿显式删除项，支持独立的名称 / ID 搜索。点击 Story 或 Entry 通过同一查看目标切换中右两栏；Entry 中栏复用原有结构化 Entry 表单，配置字段、故事目录、所属 Story 共用的 PassivePool 表单及新增 / 移除操作，以及草稿保存 / 校验 / 应用操作；右栏显示调用关系。Story 右栏的关联 Entry 区域仅保留链接与新增操作。Entry 页面编辑所属 Story 的既有作者草稿，未新增独立 Entry 存储；保存后重新打开可恢复所属 Story 并再次进入 Entry。前进 / 后退共用一份 Story / Entry 浏览历史；返回已访问的 Story 可恢复节点选择、插入位置、滚动与未发送文字。查看目标与历史属于编辑器 UI 会话，不写玩家状态；既有本地草稿信封保持不变。

Story 属性右栏提供直接「调用表」与「被调用表」；Entry 右栏提供递归展开并去重的「潜在调用集」与直接「被调用表」。`relations-model.ts` 复用已声明引用收集器，从 Registry 合并当前 Story / Entry 草稿，按一次调用位置保留来源，建立双向关系；不另存关系表。调用包括独立 Transfer 的 Story 转移、Operation 的 Entry 请求与覆盖层卡片、Click 入口卡、Entry 起始 Story、独立后续、旧羁绊绑定及奖励 / 完结反应中的 triggerStory。已读条件、前置条件、分支门控与 Extra 文本不作为调用。潜在调用集包含条件分支并跨 Story / Entry 展开，循环按目标身份去重，不判断运行时条件或实际执行顺序。缺失目标保留 ID 并禁用跳转；关系项复用现有 Story / Entry 导航与浏览历史，不播放剧情。

中栏顶部提供故事浏览的后退 / 前进，左栏选故事、新建及 Transfer 目标跳转共用一份最多 50 步的会话内历史。返回恢复节点选择、插入空位和中 / 右栏滚动；未发送正文仍按草稿保留。后退后打开另一故事会截断前进记录，删除后已不存在的目标在回溯时跳过。切换前保存失败则留在当前故事。历史不进入草稿持久化、StoryDef 或玩家存档。独立 Transfer 及右栏转移属性显示 goto / insert、目标名称和 ID；节点流中的转移主体只选择 StoryNode 并查看属性，只有右侧独立目标小卡片打开作者文档，优先使用本地草稿。缺失目标保留 ID 并禁用跳转，目标小卡片与 Entry 导航共用稳定深色样式。Click 的 StoryEntry 卡片导航见下文。入口为 `transfer-view.ts`、`controller.ts`，行为见 `0e666f00:tests/ui/story/story-editor-workspace.test.ts`。

游戏顶栏右侧的“Story 编辑器”打开独立 `story-editor` Workspace，大厅未进入 Init 时也可用。左栏沿 Init 和已有目录并列显示 Story 与 Entry，保留已载入作者内容及可定位的草稿来源。包来源取加载器当前运行的准确记录，包库中的未应用版本和仅更改了选择的槽位不会进入候选。已卸载来源的草稿可继续查阅，重新载入其编辑态来源后才可恢复写入。正式左栏暂不展示搜索、筛选和来源切换控件；公共查询服务仍支持名称、完整 ID、世界线和内容类型。跨世界线适用且没有明确位置的 Entry 在默认视图中集中显示一次，具体世界线筛选继续按适用范围查询。中栏按 `nodes` 顺序呈现作者节点并在固定底部输入。右栏显示当前节点或 Story 的属性。三栏沿用共享顶部和独立滚动。

编辑器按每个 Init 下的「角色故事」和已载入角色建立自动目录，目录暂时为空也保留。左栏的目录行提供「管理」，中栏展示子目录、正文和入口，右栏展示目录资料与归档操作。资料保存写入所属编辑态 Mod，归档确认写入当前内容草稿。玩家目录仍按既有公开与阅读进度规则展示。

作者可以追加角色、老师或旁白正文，显式追加单按钮 Click，以及暂未配置的 Operation/Transfer。正文与旁白复用纯 `renderChatEntry`，不绑定游戏 `ChatStream`、发送 token 或剧情推进；老师是右侧 talklet。节点点击/右键均为选择，Click 在编辑器里不会执行剧情；entryCard 右侧独立目标小卡片显示 Entry 名称与 ID，点击只打开目标 Entry 编辑页，主体预览只选择节点。兼容 kizunaCard 在关联目标唯一时同样支持右侧目标跳转。目标缺失或未配置时保留提示并禁用小卡片，外围节点仍可选择；areaContinue 不跳转到其他 Entry。编辑器不提供播放、导出或包发布；显式写入当前 Registry 的原型入口见下文。

右栏属性面板顶部以 Switch 切换 Talklet、Click、Operation、Transfer、移动到 Area 与移动到 Chara，下面呈现当前分支基本项、可选能力、字段诊断与节点操作。节点 ID 只读，类型切换保留同一 node.id；切换类型或分支只改变启用状态，旧输入休眠在草稿，恢复时取该节点/该行最近一次输入。Talklet 与 Click 共用一个草稿“正文”：Talklet 对话/旁白使用 `content.text`，按钮和入口类 Click 使用对应文案字段。正文跨类型和子类型切换保留；切入空选项组时仅在首次创建时把正文作为第一项，已有选项保持不变。该共享缓存仅用于编辑，不进入 StoryDef。未启用可选能力时保留开关并收起子项；启用后立即渲染字段，首次进入不代填目标、空效果或首个目录项。不适用的分支不显示也不提交。现行合同不含 `stageId` / `stages`，结构校验按未知字段拒绝旧键。

字段矩阵覆盖 Talklet 的 talk/narration、呈现与节奏；Click 的 button（文案与 press）、choice（有序选项、出现条件、选择标记及后续关联）、entryCard（固定 active/card、owner 全局 null 或角色游标）与 areaContinue。编辑器不提供 kizunaCard 作者模式；已有内容仍由兼容运行时处理。入口类按钮文案为空时沿用各自运行时默认描述。Operation 的 state/travel/entryRequest/overlay/presentation 及 localFlag；Transfer 的 goto/insert。呈现字段常显，在“呈现”标题下平铺气泡位置、文字对齐、头像显示与头像引用，各有标签和用途说明，不需要先启用整个对象；未填不代写默认值，下拉框可切回默认并移除对应字段。老师回应由作者追加为 Talklet；分支回应可让 Choice 的 marks 声明选择标记，再由后续 Talklet 的 `requiresFlag` 控制。StoryAction 列表在同一编辑块内复用，行身份来自草稿稳定 rowId 而非数组索引，支持增删与上移下移。style 使用合同明确定义的字段（font/fontSize/color/background/backgroundColor），不写 CSS；theme 的 scope 是特殊切换，只休眠/恢复 area 或 student 的 entityKey，颜色组与 palette/tokens/nodes/background 覆盖保持；setEntityPresentation 先选 target，再选该实体的 optionId，缺目标时选项控件禁用并说明。

Talklet / Click 的基础设计区域由 `renderStoryNodeBasicProperties()` 独立挂载，仍读取同一节点草稿；右栏以常驻“内容｜外观｜演出”页签显隐同一节点的表单，不启停能力或复制正文。按钮基础次数和随机增量平铺显示，无启用 / 配置步骤；全部清空恢复单次按钮，只填随机增量而缺基础次数时保留草稿并拒绝发布。非右侧对话的输入 / 思考秒数在演出页直接编辑，0 明确关闭、空白采用默认；旁白和右侧下休眠，切回左侧或默认位置恢复最近输入。临时显示名不随角色选择清除，“不指定角色”移除角色 / 旧 speaker，图片、头像和入口标题清空后省略字段。Choice 出现条件与入口卡续接用一个创建 / 恢复操作，关闭后保留缓存，恢复时不覆盖旧条件、赴约地点或回传标记。无效数值仍以原文字保存，发布校验与字段定位保持原有入口。

演出页编辑节点的 `performance`：`layout` 使用随流或定位两种分支，定位基准与偏移由中栏浮层工具、拖拽和右栏输入共用。演出页另有 Talklet 的 `performance.pacing`。外观页编辑 `appearance`，Talklet 可选择正文模板和气泡 / 头像，Talklet / Click 均可覆写字型、字号、文字色和背景。样式仅接受有限声明，字号带 px / em / rem / %，颜色复用引擎解析；无效值保留在草稿、拒绝正式投影，也不作为任意 CSS 预览。外观和演出分别恢复默认。两组配置随节点 ID 保留，换型只替换基本数据；本地草稿保留休眠字段，发布和隔离预演只投影当前类型适用的配置。旧草稿导入时提升旧外观及节奏字段，冲突优先保留当前分支。定位展示的生命周期见 [[story-and-effects]]。Operation 的“清除节点展示”提供 Story / 节点候选和查看目标入口，改名与副本同步维护清理引用；旧 overlay.show 的作者入口仍由后续迁出任务处理。

定位节点仍在作者流中正常渲染。节点上的迷你“演出”按钮开启该 Node 的演出编辑态，同时选中它并显示演出属性页；旧 Operation 显示原属性页。再次点击“结束演出”只关闭该预览；多个 Node 可独立开启，不随当前属性选择改变。开启内容复用正式定位 renderer，在中栏正文视口的非滚动层持续展示。只为当前选中且开启演出的定位节点浮出一组工具。`layout.anchor` 的横纵组合对齐窗格与内容的同名点。X 向右、Y 向上为正，默认是按窗格宽高计算的 −1–1 比例，`layout.unit: px` 使用有符号 CSS 像素。切换单位按当前视口换算同一组 X/Y。没有 anchor 的旧节点仍以左下为原点。首次选择基准将所选轴的偏移置零，另一轴保留原位置。已有基准的节点切换基准时保留两轴偏移。宽度由自然尺寸、70% 上限和锚点实际可用空间共同决定，拖拽保留抓取偏移，释放时写回所属节点坐标，取消时恢复；不会改写另一个选中节点的属性输入。旧 overlay.show 使用同一入口，预览不绑定游戏推进或 Entry 启动。开关按草稿 / 节点记录在 UI 会话，不进入 StoryDef 或本地草稿存储。原有顶部小画布已移除；共享视口包装层保留原 body 滚动身份，见 [[workspace-columns-and-layout]]。


Choice 的每个选项预览左侧有局部标记绑定卡。将该 Choice 后的 StoryNode 拖入卡片，会成对维护 option 的 `marks` 名称与目标节点的 `requiresFlag`；标记名使用 Story、option ID 和递增序号组成的 `Story-choiceId-num` 风格。卡片能列出绑定节点、逐项解除并级联改名；解除只去掉目标节点条件，保留选项的选择标记声明，避免误删其他 Story 或回传仍在使用的名称；不再需要的标记通过属性栏显式移除。自动生成的类型序号 ID（及旧 `node_<32位hex>`）会收到可取消的易读 ID 更名提示。标记反查与创建受标记节点目前只提供模型接口，不增加 UI。绑定使用 Choice 专用声明字段，不生成通用动作或作者清理列表。

Choice 属性只围绕选项文案、出现条件、选择标记与后续节点关联组织；选项身份和稳定行 key 保留，不显示共同局部动作、通用结果、任意标记值或内嵌 transfer。出现条件使用 `showWhen`（持久条件组）及独立的 `requiresFlag`（Entry 局部存在条件），运行态隐藏未满足项；选择记录使用 `marks` 名称列表，成功接纳选择后由 Runtime 替换本组记录，作者不维护 remove。业务效果由后续受 requiresFlag 控制的 Operation 承担，goto / insert 使用独立 Transfer。旧草稿中的 sharedActions、option condition/result 显示原始值诊断，显式处理前拒绝正式投影；不会加载后静默删字段保存。Button 不再提供 result 编辑与执行；旧草稿中的 result 保留原值并显示显式移除入口，处理前拒绝发布。内置按钮效果已按顺序拆到后续独立节点；旧播放等待点不作存档迁移。条件与零候选推进规则见 [[story-and-effects]]。

引用目录来自当前 Registry 的完整内容表（含 `characterVariants`、`npcs` 与 `pics`），不按玩家解锁/拥有状态筛选；当前 Story 自身允许引用，其他未提交草稿不能成为有效引用。图片字段使用图片资源引用；`content.speaker` 使用完整变体 / NPC ID 或本篇 `cast` 短键，不将显示名当作身份引用。缺失引用显示原值并报错，不跳回首项。

本轮编辑能力的明确边界：条件复用现有条件树渲染，复杂只读值（palette/tokens/nodes/background、数值表达式、嵌套 ExtraValue、过深条件树）只读保留并完整参与提交；可显式清理或改选已支持分支，不提供完整可视化设计器，也不生成 `{}` 冒充已配置值。

作者内容以 `nodes` 数组作为唯一执行顺序；`extra` 继续保留，`stages` 与节点 `stageId` 不属于现行合同，校验器将旧键按未知字段拒绝。中央流在每个节点前与列表末尾呈现可点击的插入空位，编辑器只在内存中以稳定节点 ID 锚定当前位置；composer 的正文、Click、Operation 和 Transfer 都插入当前位置，连续添加时空位留在新内容之后。空位不是 StoryNode，不进入草稿、StoryDef 或 Registry。每个节点可拖动到空位或节点上下半区换序；拖放只改变 `nodes` 顺序，保留节点 ID 与节点内容，过期或跨草稿的拖拽载荷会被忽略。Talklet 后紧邻可用 Click 时，文本送达后自动衔接到该输入；没有紧邻可用 Click 时，文本送达后等待用户自由点击。连续 Click 逐个呈现。节点间不再有阶段分组或阶段推进规则。类型切到 Talklet / Click 只写入当前节点合同字段，不新增阶段元数据或额外 Click。未配置 Operation / Transfer 仅在专用草稿类型中允许缺省载荷，正式 StoryDef 合同不变。

草稿通过 `StorageAdapter` 保存到独立 `acprogram_story_editor_drafts` key，版本信封与来源 ID 独立于 PlayerState、游戏存档和 Runtime Editor 的包草稿。`editorState` 只存草稿侧元数据：分支缓存、可选开关、稳定行身份、原始数值文本与字面量类型；它不进入 StoryDef、extra、PlayerState 或 Registry。插入空位是 `StoryEditorState` 的临时节点锚点，不属于草稿，也不会持久化。打开注册来源时深拷贝，单纯浏览不保存；修改后保存、切换 Story 或离开时统一写入本地。重命名只改副本，删草稿仍保留注册来源。旧 Story 草稿含已退役的 Button / ChoiceOption `reply` 字段时，恢复失败并保留原件。未发送文字在会话内按文档保留，不自动变成节点或进入持久化文档。

不完整草稿允许保存：草稿信封只校验已填字段的基本形状，缺省 text/options/card 等载荷仍是合法草稿。保存失败保留内存内容并阻止切换/离开，重试成功才标记已保存。加载发现损坏/不支持的版本时保留原存储，暂时只读浏览，避免覆盖作者资料。

`StoryEditorController` 持有独立 UI 会话，普通更新由既有 dispatcher 的 `workspace.story-editor` region 合并，按节点 key 协调 DOM；编辑输入、滚动容器和未改节点保留。主题背景与内容包装有不同身份，主题插入背景不应替换正在输入的内容。Frame 缺失时先恢复页面内容区域，shell 缺失才恢复当前页面。返回保留进入前的 Workspace 和导航，已失效的目标回到游戏。提交失败时先选中出错节点，再由同一次 refresh 在补丁完成的 DOM 中聚焦对应字段，不假设微任务时序。

经典操作区与高级工具栏共用 `story-editor/document-actions.ts` 的 `storyDocumentActions()`。它只接收编辑器状态与 Entry 存在性／编辑态 Mod 可用性，不访问 DOM 或 Runtime；view 查询事实并分别渲染按钮。只读内容仍可试播，来源缺失时两种模式均禁用试播并说明原因；保存、应用和删除分别保留存储、权限与草稿条件。该计算用于呈现，Controller 与 Runtime 的执行校验仍是写入边界。浏览契约、快照转换和切换门控见 [[workspace-columns-and-layout]]；纯状态回归入口为 `tests/ui/story/story-editor-workspace-session.test.ts`、`story-editor-document-actions.test.ts`。

源码入口：`src/ui/story-editor/model.ts`、`property-model.ts`、`property-fields.ts`、`property-options.ts`、`persistence.ts`、`view.ts`、`dom.ts`、`controller.ts`；接线位于 `src/ui/controller/controller.ts`、`controller-actions-topbar.ts` 和 `src/ui/workspace/workspace-renderer.ts`。行为、属性表单与 DOM 连续性见 `0e666f00:tests/ui/story/story-editor-model.test.ts`、`story-editor-workspace.test.ts`、`story-editor-properties.test.ts`、`story-editor-properties-model.test.ts`。按用户要求只做代码与自动化验证，未做浏览器验收。

### Story 作者事务、结构值与投放

Story 信息右栏提供文档身份、Extra、关联 Active / Passive Entry 链接与新增、校验、隔离试播与目标包保存；Entry 与 PassivePool 详情在 Entry 中栏编辑。`hydrateStoryAuthoring()` 从只读目录复制当前文档关联数据；`compileStoryAuthoring()` 只收集当前 Story 及草稿中的引用依赖，不让无关的未完成草稿阻塞提交。重复来源的冲突修改显式拒绝。「另存为副本」复制正文，保留原 Story / 外部引用，新副本重新配置入口。

StoryEntry 的「详细门控」从摘要打开触发条件树。新建 Entry 的触发条件是空 OR，恒不成立。既有空 AND 显示为「恒为 True」，非空 AND 放在 OR 下作为完整子组，未改动时确认保留原值。添加条件或子组只在弹窗中插入待填写节点，选中后再配置；两种模式均可编辑整棵树，确认时定位首个未完成或非法的节点。True 无子项时仍保存为空 AND，有子项时用 OR 的首个恒真条件短路求值并保留子树。重新打开时首项由编辑器识别为 True 模式，切回 OR 后移除该首项。树的节点身份、展开与选中状态属于弹窗会话。入口为 `b6c1c13c:src/ui/story-editor/condition-tree-dialog.ts`（1056 清退，现为 `src/ui/components/shared/conditions/dialog.ts`），行为见 `0e666f00:tests/ui/story/story-editor-authoring.test.ts`。

单条条件按判断对象选择表单。默认数值表单用业务字段标题，当前区域的 `== 1` 和 `== 0` 分别显示为「位于」和「不在」，其他比较沿用区域状态值表单。实体引用使用同一份目录提供手输候选与搜索视图。候选优先匹配 Entry 的允许 Init，缺省时参考当前 Init，其次列出 Global，再列出其他 Init 和未标明归属的实体。确认选择只回填当前条件节点，整棵树仍由弹窗底部确认写入草稿。入口为 `b6c1c13c:src/ui/story-editor/condition-reference-navi.ts`（1056 清退，现为 `src/ui/components/shared/conditions/reference.ts`）。

被动 Entry 的解除阻塞条件、每条条件奖励、揭示规则和完结反应共用上述条件树。规则的揭示目标、事件和效果保留在原行。未设置的揭示或反应条件以恒真打开，取消保留缺省；可选条件可显式移除。旧单条条件未改动时保留原结构。每次确认按规则的稳定身份写回当前行；判断对象「链路经过 Story」可在有独立剧情链上下文的条件奖励中选用。

`structured-value.ts` 提供 JSON、全部 ValueExpression 运算及数值来源、Extra 各类型、条件 / 效果 / 反应 / 后续的构造模板。字段以平铺标题与控件编辑，可增删字段、增删换序列表；引用提供当前目录及未发布草稿候选。切换构造明确替换本项。theme 的 palette / tokens / nodes / background 和 Story Extra 不再仅供只读。`structuredInputs/structuredRows` 只随作者草稿保存，稳定行身份与原始错误输入不进入正式内容；无效数字即使保留了上一合法值，也会阻止提交。作者输入与渲染限 128 层 JSON（覆盖引擎 Extra 32 层）；超过时显式拒绝。

`GameCommands.validateStoryAuthoring/applyStoryAuthoring` 接受一组 `stories/activeStories/passiveStories/passivePools` 及显式 removed 列表。`Registry.saveStoryAuthoring()` 在候选表上完成作者形状、Story 正式投影、引用、单层子调用和池循环检查，全部通过后才更改正式表；删除被引用内容会拒绝。应用后重建 Entry 标签声明 / 收集索引，不写玩家进度。旧的单文档 `saveStoryDefinition` 入口仍保留，不能代替多内容事务。

编辑器不提供 Entry 的 kizuna 关联字段或 Click 的 kizunaCard 创建入口；已有 Entry.kizuna / kizunaCard 内容仍由底层兼容机制投影、校验与播放。新编写的跨 Entry 内容使用剧情入口卡选择目标 StoryEntry。`areaContinue` 仍编辑同一游标的续播地点。

Story 编辑器在左栏「管理」打开目录工作区。中栏列出当前层级的子目录、正文和入口，右栏编辑资料和目录归属。新建子目录继承当前上级，保存后定位新目录。移动时按名称、路径或 ID 搜索候选，显示新旧完整路径。候选限定在同一 Init 和同一 Mod，排除自身与后代，整个分支沿用原目录 ID。同级排序在中栏预览，仅调整本 Mod 的手动子目录，确认后将一组顺序一次保存。移除手动目录前检查子目录、正文、Entry、编辑器草稿和已安装包中的引用；已有引用时提供定位入口。系统层级固定，角色所属 Mod 可编辑角色目录资料或恢复默认，并可添加自己的子目录。保存核对绑定的编辑态包版本，失败时保留当前表单或排序预览。目录资料写入编辑态包，正文或入口的归档位置随作者草稿提交。玩家看到已应用的目录版本。

手动目录和角色目录共享公开资料的预览和只读样式。录入标题、简介、封面或提前公开状态时仅协调右栏预览；普通资料保存协调有变化的区域，不主动展开左栏。Story「概述」和 StoryEntry「基本信息」分别编辑公开简介，随既有草稿和包保存。玩家目录的简介及回退规则见 [[story-and-effects]]。目录移动或移除后，玩家展示按稳定目录 ID 寻找可见路径；无法定位时回退至最近可见上级。

既有 `StoryEntry.catalog` 继续保留分类、篇章、章节、顺序及旧编排工具，供旧 Mod 编辑和兼容展示；新的按 Init 位置优先。旧 `extra.v.storyCatalog` 导入时仍转为 `catalog`。运行时将各来源合入同一目录投影，见 [[story-and-effects]]。

`createStoryAuthoringPreview()` 使用选定来源、候选内容和玩家快照创建隔离 GameInstance。当前游戏来源采用正在运行的 Registry，包来源使用已载入的对应包快照及已载入依赖。试播以前述内容叠加当前草稿，并在来源或依赖缺失时提示先到数据包管理应用。保留草稿在原版本载入前仍可查阅。Story Ribbon 提供「试播」，工具包可记住试播入口。没有关联 Entry 或选择「直接试播正文」时使用临时入口，StoryEntry 页以当前入口开播。独立三栏显示路线、聊天与演出、条件记录。「从头试播」从原目标启动并清除本轮决定。关闭后恢复原编辑目标、页签、滚动及入口焦点，释放浮层、订阅、定时器与隔离运行。

试播在根／子 Entry 资格、Choice 候选筛选与重读转移守卫处等待作者确认。单个局部标记存在性由播放器直接判断。同一个 Choice 的复杂条件按候选合并显示，全部真实不可用时也能在跳过前暂停。Hover 显示暂停时的真实条件树，条件记录同时保留采用结果。作者的决定绑定本次等待点，继续从原游标执行，并在 Choice 显示与输入校验间共享已确定的候选。配置的 Choice marks 仍由实际选项输入写入。试播沿现有重读规则处理持久效果与奖励，待决状态和覆盖值只存在于隔离实例。实现入口为 `story-preview-conditions.ts`、`story-node-player.ts`、`story-service.ts` 与 `preview-view.ts`。

`AronaClickerRuntime.saveStoryAuthoringToPack()` 要求准确的编辑态包记录。Story 编辑器进一步核对目标仍是加载器当前运行的记录，查阅普通态包时保持只读。新 ID 须符合目标命名空间，删除针对该包已有记录。校验在该包及其依赖组成的内容中执行，提交只写当前包自己的 Story、Entry、抽取池和删除记录。普通态、错误记录及其它 Mod 的内容写入会被拒绝。包保存更新包库，重新应用后对玩家生效。「应用正文与关联内容」还要求对应的编辑态记录实际正在运行。

编辑器以包记录 ID 绑定草稿，用包内容摘要识别来源变化。同版本的普通态与编辑态单独查看。切换、移除或外部更新来源后，失去写入资格的改动仍保留在 `acprogram_story_editor_drafts` 的恢复草稿中。恢复快照与上次成功保存的内容及时间并存，自动保存其它草稿时保留原快照。用户可查阅、试播并打开原编辑态包恢复；有内容冲突时可校验后另存正文。实际运行来源由 PackManager 应用结果与 Runtime 临时载入的来源共同确定。

入口：`src/data-services/authoring/story-authoring.ts`、`src/arona-clicker/contracts/runtime/story-authoring.ts`、`src/ui/story-editor/authoring-model.ts`、`authoring-view.ts`、`structured-value.ts`。行为证明：`0e666f00:tests/engine/story/story-authoring.test.ts` 与 `0e666f00:tests/ui/story/story-editor-authoring.test.ts`。

### StoryDef 保存到运行内容

右栏为所有节点提供单个可选“需要局部标记”名称；留空关闭，编辑态始终显示节点。Operation 的行为类型为“局部标记”时，写入/移除、名称和值都显示在同一行为属性组内；写入开放文字、数字、布尔、null 与可编辑的 JSON 对象 / 数组；Button result 的局部标记仍提供操作、名称和值字段；Choice 仅编辑选择标记名称，不提供局部动作或任意值。命名提示推荐 StoryName-flagid，不强制。原始数字输入与值类型仍保存在同一份草稿侧状态，不另存第二份作者状态。

普通 scalar 字段的其他行为由属性面板按分支呈现，不再降级为 E0 摘要；不在当前分支的字段休眠在草稿缓存中，切换回来可恢复。

局部标记数字的原始输入与最近一次值类型以草稿侧 localFlagInputs 持久化；未完成的 `-` 等可存草稿，但显式 Runtime 保存会阻止提交，不能发布之前的合法值。移除动作不提交 value；切回写入可恢复这份输入。该元数据不进入 StoryDef/Registry，删除节点时清理。正式 requiresFlag 与 localFlag 动作由结构验证及 Registry 保存边界校验；运行作用域见 [[story-and-effects]]。

中栏的“保存到运行内容”是显式命令，与“保存草稿”分开。它经 `GameCommands.saveStoryDefinition()` → `GameInstance.saveStoryDefinition()` → `Registry.saveStoryDefinition()`，按相同 Story ID 新建或覆盖当前定义。普通文本编辑、草稿保存、切换和退出仍只保存本地草稿，不自动改 Registry；删除草稿也不删除实际定义。

生产 Runtime 执行前核对实际运行的编辑态记录与内容归属。写入仅当前运行有效，重新装载内容后以数据包为准。已有播放 Session 和 Player 继续使用各自的文档副本，下一次启动读取新的定义。

数据来源与编辑缓存分层：`GameInstance.init(datapacks)` 将本次合并后的 Story 定义保留为运行期来源快照；首次打开编辑器时，来源项从当前 Registry 深拷贝到编辑草稿。草稿及编辑器元数据独立写入 `acprogram_story_editor_drafts`，显式“保存到运行内容”才将投影写入当前 Registry。中栏「还原来源版本」确认后删除当前 Story 的本地草稿，并将 Registry 中该 Story 恢复为本次 init 加载的版本；若本次加载中没有该 Story，则移除它的运行期新增定义。它不改玩家存档和其他草稿，也不重新读磁盘；加载快照之后已经启动的 Story Session 继续使用自己的文档副本，新启动的 Entry 才读取还原后的 Registry。

`storyDefinitionFromDraft()` 先做草稿侧检查（已启用但缺必填配置的可选项、局部标记未完成输入），再把草稿复制成候选并交给 `src/data-services/authoring/story-definition-projection.ts` 的 `projectStoryDefinition()`。该投影逐层重建 talklet/click/operation/transfer、content、interaction、action、command、result、value 与兼容 stage，只输出当前分支和已启用的可选字段；缓存、UI 标志与未解析输入不进入候选，合法的 extra/tokens 等字典按合同保留。状态效果与 Click 结果动作里的完全空白占位行会被省略；无动作的空 Operation / Transfer、空状态 Operation、空结果与空按击配置也不会写入运行时 Story。仅当节点有合法 id/type 且除空载荷外不含其他字段时才会丢弃；requiresFlag、未知字段或其他部分作者输入存在时仍按合同报错。空白 Click 不省略，因为它本身是输入节点。数值文本按字段类型转换（pacing、坐标、按击、amount、条件比较值，以及作者显式选择的字面量类型），无效文本原样进入校验并报错，不转成 0。

`Registry.saveStoryDefinition()` 在写入前用同一投影对深拷贝做递归合同与引用校验：未知结构键、混合分支、编辑器元数据、畸形值与缺失引用均被拒绝，失败不修改原定义，也不做部分替换。投影是纯函数，重复执行结果一致且不改输入。

来源中的未知或非法字段留在草稿，界面按节点列出诊断路径，并提供逐项「清理该字段」入口。

成功后关联来源 ID，避免新 Story 在左栏出现“注册来源”和“草稿”两项，并尝试保存本地草稿。若此时本地存储失败，已完成的 Registry 写入保留，界面分别提示运行内容成功和草稿失败，不声称整个操作回滚。验证见 `0e666f00:tests/engine/story/story-definition-save.test.ts` 和 `0e666f00:tests/ui/story/story-editor-workspace.test.ts`。

## 应用入口与工程检查

Vite 配置将 `/game` 路由到游戏 UI。独立编辑器的 HTML、路由和构建入口已移除。项目脚本承担生成、诊断与测试：

| 命令 | 用途 |
| --- | --- |
| `npm run gen:schema` | 从 Engine 与 Datapack 契约生成现行作者 JSON 结构 |
| `npm run check:architecture` | 检查 Engine / Data Services 依赖边界 |
| `npm run check:docs` | 检查 Markdown、WikiLink 与文档结构 |
| `npm test` | 运行 Vitest；详细输出保存到 `.test-artifacts/latest.log` |
| `npm run ui:callgraph` | 分析 UI 调用链，按参数输出局部摘要或结构数据 |
| `npm run datapack:export-base` | 将默认 TypeScript 内容导出成标准 Base Datapack 目录 |

`gen-engine-schema.mjs` 的 `--write` 会更新 `src/data-services/authoring/schema/current.gen.json`；该文件是生成产物，应从契约和生成器修正。Vite 路由、Schema 生成、静态边界检查与测试分别验证不同层面，不能相互替代。

源码入口：`vite.config.ts`、`index.html`、`src/ui/main.ts`、`scripts/gen-engine-schema.mjs`、`scripts/check-architecture-boundaries.mjs`、`scripts/check-docs.mjs`、`vitest.config.ts`。

相关测试见 `tests/engineering-modularization/current-schema.test.ts`、`current-project-layout.test.ts` 和 `engine-vertical/product.test.ts`。游戏界面的读写入口见 [[read-model-and-ui]]。

### DEV 高级编辑器导航

仅在 Vite 开发模式中，游戏 UI 启动后会注册 `window.__devUI`。`ready()` 等待 API 注册完成；API 注册发生在游戏数据装载、Controller 挂载和首帧之后。`current()` 读取实际 Workspace route、当前 Story/World 资源、有效布局 mode/view/Ribbon 与左右栏宽度，并报告当前是否正在导航。它不回显最后一次请求。导航必须等待返回结果 `ok: true`；这表示正式业务入口已完成、必要 surface 样式已加载、目标资源已激活或定位，且对应宿主可交互。

开发调试优先用短链接。打开 `/game#story/base:story:abydos_daily_committee` 或 `/game#area/base:area:abydos_campus`。支持 story、entry、init、area、spot。ID 作为一个路径段编码，冒号可保留。精确指定来源可追加 `?source=pack:记录ID`，Story 与 Entry 也支持 draft 来源。仅改当前地址的井号部分即可在原页面跳转，`#game` 返回游戏。地址是一次跳转指令，手动切换标签后用 current() 获取实际位置。

在开发者控制台运行以下命令。instances() 按标签顺序列出当前实例，recent 从 1 开始表示最近激活次序。资源 URL 可重新定位仍存在的来源。实例片段可区分同资源的多个标签。恢复后的标签沿用原实例 ID，主动关闭的标签不再恢复。

```js
console.table(__devUI.instances())
const here = __devUI.instances().find(row => row.active)
await __devUI.navigate('#area/base:area:abydos_campus')
await __devUI.navigate(here.url)
__devUI.current().url
```

脚本与 URL 共用同一导航协调器：

```js
await window.__devUI.ready();
await window.__devUI.navigate({ page: 'story-editor', target: { kind: 'story', id: 'base:story:schale_welcome' } });
window.__devUI.current();
```

`navigate()` 接受 `{ page: 'game' }`、`{ page: 'story-editor', target?, source? }`、`{ page: 'world-editor', target? }`。导航到 Game 是明确切换到普通游戏页；高级编辑器的“退出编辑器”则执行正式退出门禁并恢复进入编辑器前的返回位置。二者不共用新建历史栈。忙碌时新请求以 `busy` 拒绝，不并发切换。目标无效、样式准备失败、业务门禁拒绝或宿主未就绪时返回结构化失败码；协调器恢复此前路由，Story/World 目标自身失败时保留既有会话。已通过门禁完成的合法持久化写入不回滚。正常浏览导航不显式保存存档或草稿。

URL 形式为 `/game?devPage=story-editor&kind=story&id=base%3Astory%3Aschale_welcome`，Entry 使用 `kind=entry`，World 使用 `devPage=world-editor&kind=init|area|spot&id=...`；`/game` 重定向保留 query。`devPage=game` 明确导航到普通游戏页面。重复、缺失或不匹配参数会作为无效请求处理。开发 Mode/View 覆盖当前返回 `unsupported-layout-override`，不写入 `EditorLayoutService` 的基础偏好；保留程序化视图调整及分隔线交互，Ribbon 不再承载布局预设。

实现入口为 `src/ui/development/dev-navigation.ts` 与 `src/ui/main.ts`，路由 query 保留见 `vite.config.ts`，定向回归见本地 `tests/ui/workspace/dev-navigation-routing.test.ts`。生产构建不注册该 API；本接口只服务本地开发导航，不是通用 RPC 或平行 Router。

## 选择正确的检查

修改源类型时，Schema 生成与同步测试检查编辑器字段契约；Registry 校验与领域测试检查内容能否装载及其行为。`check:architecture` 检查静态依赖边界，`check:docs` 检查文档机械规则，都不能证明运行时功能正确。独立编辑器字段的生成和覆盖过程见 [[editor-schema-to-form]]。

## StoryEntry 基础分类

Entry 中栏分别编辑激活方式、故事目录位置与普通公共字段。激活方式明确选择主动接取、随机抽取或好感／角色阶段；地区兜底、权重／重复／冷却、等级／前置 Story 只在适用分支出现。好感入口新建时要求选择有效角色。切换配置先展示当前与目标含义，取消或候选草稿保存失败保留原分支；池仍关联该 Entry、错误输入尚未修正或配置在确认期间变化时拒绝切换。身份和 ModId 不随分类变更。

故事目录位置在「基本信息」显示路径摘要，通过工作区的目录管理修改。旧编排入口仍打开原有目录弹窗。来源聚合内置层级、已载入 Entry 与当前草稿；左侧树和全目录搜索支持定位，右侧显示同级条目、可用 Init 和顺序。Init 筛选包含所选 Init 与全 Init 条目，只影响浏览。弹窗可新建分类、篇章或章节。仅编辑态 Mod 所属条目可改位置或顺序，其他条目为只读参照。顺序留空时按原始同级次序每隔 100 生成自动值，可用有限数字覆写。无 Init 筛选时可拖动插入，按相邻顺序值给被移动条目计算新值，其他条目保留原值。确认后将改动写入各自的 Story 草稿，按所属 Mod 分别发布；更改位置或排序均不改 `availableInits`。重开优先显示当前路径，未设置位置时可恢复本次编辑器会话最近一次确认的路径；取消不保存临时目录。抽取池以当前 Entry 的反查关系展示，点开才编辑唯一 children；本次列出的关联池解除关联后仍留到离开 Entry，避免编辑中途丢失控件。常用内容引用沿用 Navi，关系与 Flag 导航保留。分片解析、作者引用、包库快照和 Story 草稿恢复都按现行 Entry 字段读取。旧顶层触发字段和 Extra.storyCatalog 会定位到声明及字段并拒绝读取。包库与草稿读取失败时保留原始存储记录，提示用当前格式重新导入或重建；工作文件继续保留原文及待修正字段。当前格式的已应用快照仍可恢复。入口为 story-editor/entry-activation.ts、authoring-view.ts、controller.ts；回归见 tests/ui/story/story-editor-entry-activation.test.ts 和 story-editor-authoring.test.ts。
