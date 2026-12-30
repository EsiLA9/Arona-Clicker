# 1264 · 正式作者工作台单一路径核签清单

## 核签对象

基线：`aa7849c8`（1263 精确退出旧浏览器草稿协议），当前 1264 仅做现行入口审查和复验。比对上一轮 [[ai/initiatives/editor-preflight/writable-entry-verification|1278 入口实写证据]]、[[ai/initiatives/editor-unified-retirement/protocol-exit|1263 实际删除及事务证据]] 和本轮实际产品。源码未改动；开关、旧注册、过渡行为均仍在。浏览器全部为本机单独的 Edge 新资料及独立 Vite /game，使用临时测试包，不访问或处理用户旧数据。首次注册能打开不是核签依据，实际挂载、owner 和操作分别核对。

## 1. 39 类正式入口

本轮再次从正式采用样本 B（Base 编辑副本）、A（area-achievement-demo 编辑副本）、T（addition-test 编辑副本）打开全部声明根和单例配置。每个单元都核实实际浏览实例 provider、目标 ID 和记录 owner，无退回其他同名记录，非空内容，且作者可写控件数量与 1278 一致。对于空缺声明仍使用隔离的同一合成库补齐样本；不增改项目正式数据。逐项 ID、路径和控件计数见 `.test-artifacts/task-1264/final-result.json` 的 entries。

| 正式入口 / 声明类 | 个数 | 现行提供者 | 本轮结论 |
| --- | ---: | --- | --- |
| inits、areas、spots | 3 | world | 已支持 |
| maps、areaMaps、enhancements | 3 | entity-document | 已支持 |
| activeStories、passiveStories、stories | 3 | story | 已支持 |
| storyDirectories | 1 | entity-document | 已支持；另有专业目录工作区，不能与旧编辑器误一起删除 |
| items、dropTables、triggerDefs | 3 | entity-document | 已支持 |
| milestones、milestoneListeners、achievements、funcletDefs | 4 | entity-document | 已支持 |
| characters、resourceDefinitions、pics、charaProfiles | 4 | entity-document | 已支持 |
| passivePools、npcs、characterVariants、cultivateCurves | 4 | entity-document | 已支持 |
| colorGroups、colorEquipments、themeDesigns、themes | 4 | entity-document | 已支持 |
| favoriteItems、uniqueWeapons、traits、gears | 4 | entity-document | 已支持 |
| gachaPools、shops、tags | 3 | entity-document | 已支持 |
| gearConfig、characterPersistConfig、affectionConfig | 3 | entity-settings | 已支持 |

这里 39 是入口种类，绝不是对全部嵌套字段逐个修改的数量。六笔缺证实写样本独立重跑通过：maps.name、milestones.condition、milestoneListeners.milestoneId、achievements.title、themeDesigns.name、tags.name。每笔都有真实控件输入、工作文件保存回执、关闭后重开、冷读，修订依次对应正确记录。原正式采用向量、运行地图、worldProgressId 和 activeInit 不变。

普通内置包 gameplay-b@1.0.1 的 maps 实例能打开、名称禁写；未采用的新同 Mod 编辑副本拒绝工作稿、索引和打开入口。不是用新旧 UI 开关绕过权限。

## 2. 可见功能、菜单、快捷键

| 功能 | 核对的实际路径、证据 | 判定 |
| --- | --- | --- |
| 进入工作台、工具栏 | /game 登录后设置入口→高级编辑器→NEO。实际出现 数据包、剧情、IAS、物资、角色、规则、表现、整理与检查、数据包管理 九类工作区工具；前七者共享树与实例，后两者是独立工具。 | 已支持 |
| 包管理、源文件、诊断 | 真实包卡片→工作文件对话窗、诊断整理工具，能再次进入精确记录的文件；管理器采用/切换在实机生效。 | 已支持 |
| 搜索、定位、引用 | 标签图标定位树；实际高级选择器搜索、取消、精确关系跳转及原实例返回，不写新数据。 | 已支持 |
| 版本、历史与未确认输入 | 1263 同一产品基线的双 profile 原生 IDB 事务证明及本轮重跑；失败保存、冲突、撤销、历史只读、IME/Navi 输入保护、冷读。 | 已支持 |
| Story 演出、首页、专业目录 | 真试播→退出回原实例；冷重开 Story 首页，目录管理齿轮打开专业双栏，来回同实例；派生目录无同版本独立文件，正确没有历史写入口。 | 已支持 |
| Story 节点菜单 | 悬停节点后真实行操作按钮复制，新的节点进入现行文件，数量+1 并持久化。切到历史版无这些写按钮。普通右键旧剪贴板不是当前作者文件保存入口。 | 已支持现行节点操作 |
| 关闭菜单和键盘 | 真实中键关闭非活动标签，现行活动 Area 不变；最近关闭列表 Enter 重开，复制后的 Story 文件一致；左右栏宽度键盘调节及 Ribbon 键盘切换。 | 已支持 |
| NEO Map / 地图 | 普通浏览拖动不写节点；选单节点并开始拖动，Esc 撤销临时位移，保存修订不变；拖动单节点、全图节点及新增节点后 r0→r3，实际保存完成。 | 已支持 |
| Theme 与 Pic | 在正式采用 Base 编辑副本实际建立 Area Theme，选择色组和指定角色色；Pic 真上传 SVG 替换资产，预览色切换；基线显示原图且无替换写控件、当前显示新图；不改运行游戏。 | 已支持 |
| 发行、编辑归档 | 1263 实机导出的 ZIP，在另一个独立 profile 导入后未采用先拒绝；显式采用再打开，Init 和 Area 的字节与归档完全相同，冷读后不变；旧键操作 0。 | 已支持 |
| 作者 Markdown | 真实工作文件入口打开；组字中禁止保存、切换、关闭，修正后跨实例继续输入；无历史原件的基线正确不可用；显式保存新增一修订，刷新精确恢复。独立实测最终 head2。 | 已支持 |
| 源不可用、重试 | 只在测试资料构造缺失来源记录，实际恢复后出现 workbench-unavailable；重试仍保持原身份，可明确关闭。 | 正常拒绝，不是失效按钮 |

## 3. 明确退出/后置的差异清单

按真实调用核对，不因类名或名称含 save、legacy 就删除。

| 位置和调用 | 当前结果与去向 | 分类 |
| --- | --- | --- |
| `src/ui/editor-application/documents.ts` 的 runtime-draft provider、`src/ui/runtime-editor/actions.ts` 的 runtimeEditorRecoveryItems/prepareRuntimeEditorRecovery | 正式启动 retireLegacyAuthoring，列表为空，直接请求 false；实际测试保持原活动 Story。旧内存恢复仅旧宿主还保留注册。1266 再退路由，不在 1264 删除。 | 明确取消旧恢复 |
| `src/ui/story-editor/view.ts` 的 sourceStatus、editorDocumentCommands（reset-draft/delete-draft/review-recovery/recover-source/copy-recovery、保存草稿） | 1263 已退出草稿协议；NEO 实机无可见这些旧草稿操作。旧-only 渲染和拒绝分支仍需 1266 清退；不提供恢复历史 envelope 的承诺。 | 明确取消旧协议 |
| `src/ui/story-editor/binding-node-interactions.ts` 的旧 contextMenu/nodeKeydown/内存 Clipboard、`node-context-menu.ts` | 旧投影 `data-editor-node`/插入位绑定，不是 NEO 文件写入入口。NEO 的行菜单、节点移动、回执使用 `neo-collection.ts` 和 Story 文件节点命令。旧 Clipboard 跨篇粘贴没有复刻义务；不能据此删除尚共享的 Story 节点业务、输入处理及预演。 | 旧仅 UI 独占行为，1266 再处理 |
| 旧 save-to-runtime / apply / save-to-pack | 不再把完整 Story 或 Runtime 对象直接写为现行作者文件，以 fileOnlyAuthoring、authorFiles owner 和包写保护阻断旧整包覆盖；实际业务仍做作者文件保存、试播、明确采用。不能把这些保护误删成恒真。 | 明确取消旧直写，保留保护 |
| `src/ui/workspace/editor-workbench.ts` supportsNeo、`src/ui/workspace/editor-workspace.ts` neo / mode | 39 类实体及工具已支持；保留当前开关和兼容投影，1265 必须获得另行核签。 | 后置未移除 |
| `src/ui/main.ts` 旧存档检测；DB 兼容存储边界 | 玩家世界进度的旧库识别、明确建立新游戏及保护原文不是旧 UI 工具；本轮不执行旧数据库升级、不清 work:。 | 正式安全保护，保留 |
| DEV 临时预览、诊断快捷键 | 临时预览独立开发资料（不存真实作者工作）；Ctrl+Shift+D 是游戏开发诊断、非作者保存。共用功能、样式、注册和测试保留。此次未专门重跑临时预览及该诊断快捷键。 | 后置专项复核 |

源码查入口：workbench 注册由 EditorApplication 持有，正式工作台 document provider 为 Story、World、目录，entity-document、entity-settings、author-maintenance、pack-management、author-markdown 等 tool provider 分工；`editor-workbench-host.ts` 处理标签、访问、最近关闭等统一操作；`editor-workspace.ts` 管理实际布局及键盘动作。已核对支持集合与真实挂载结果。不能把专业 Story 目录、作者 Markdown、现行文件工具、状态保护、游戏和其公共服务仅因某块界面看起来较旧而算作待删。

## 4. 证据、失败和放行范围

本轮重新跑了 1259 风险组及高级入口、地图、颜色组/主题测试，指定真实 Edge：**12 文件、69 项通过，0 失败、0 跳过**。两独立 profile 各最终 head6，旧键访问为零。覆盖读取、写入、事务回执、外部修订冲突、失败重试、撤销、跨记录身份、历史及无效输入。1263 同一产品源码上的 35 项结果和正式 /game 事务中止后重试仍是有效补充证据；不再重复计入 69。日志 `.test-artifacts/task-1264-regression.log` 及 summary.json。

真实浏览器证据统一在 `.test-artifacts/task-1264/`：entries-result.json、final-result.json、tools-result.json、map-result.json、theme-pic-result.json、import-readback-result.json、menus-result.json、markdown-result.json，各有同名日志及实际截图；全部有对应可复跑脚本。39 类各一个代表样本，不包括每个节点所有嵌套组合。脚本初次菜单操作未先 Hover，隐藏菜单不能直接点，重跑按用户真实动作成功；没有用 force 或程序回调伪造按键。中途另一次复跑端口仍占用，改用新端口成功。没有因此改产品代码。

**本项只做核签前的技术证据；不代替负责人最终人工核签。** 未发现已验证的正式作者能力需要切回 Classic 才能工作。没有重跑全仓 337 文件、所有系统分支/字段、真实旧用户原库升级和物理进程崩溃。若有未裁定需求仍依赖旧版本专属动作，必须先补证，不得以本清单宣称全部删除获准。1265–1269 不启动。
