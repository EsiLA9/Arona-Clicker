# 作者编辑生命周期：现行状态与规则（1234–1235）

基准 acf4bda9。这里约束现行作者工作副本，不修改游戏运行协议、不恢复旧存储，不制造额外一套完整 JSON 草稿。输入安全与数据持久化是两层不同的职责。

## 现行盘点（源码证据；下一阶段必须实机逐项复验）

| 消费者 | 原文/未确认候选 | 已受理稿 | 持久值与缺口 |
| --- | --- | --- | --- |
| Story 节点 | StoryBrowseInstanceState.neoPending、inlineText、composer；neo-fields.ts:323–374 捕获组字及非法值 | document-session.ts:192 changeWorkingDefinitions，working-node-commands；当前结构化 raw/local flags 不能凭旧类型名删除 | AuthorViewSave 精确票据；document-session.ts:223–272 的关闭计划已检查 neoPending，但 application.ts:598–609 漏该文档 |
| Entry | working-entry-fields / binding-inspector / entry-actions，已受理非法结构 fieldInputs | 现行 copy 的具体 Entry | 成功落盘只认保存票据；需实测组字、离开和复合条件候选 |
| IAS | world-browser-bindings.ts:150–168 ordinary input/change/compositionend；create-world-common-edits、spot-edits 的非法原文经 unresolved 写 fieldInputs，worldFieldValue 读回；neo-world-rules every/entryId 及部分专业字段仅 DOM，无原文持有者 | acceptedWorldViewEdits + changeWorkingDefinitions / typed member | world-browser.ts:111–121 closePlan 固定 localInput:false；需补局部原文、历史、切换、非法输入 |
| 普通实体 | EntityDraft.inputs 保存准确 declaration witness、原文与分支；neo-entity-pages.ts:205,385 售价未确认资源+金额仅 DOM，商品/分区/材料新增及专业成员 change-only | changeWorkingMember / 现行 EntityWorkbench | 已有普通字段失败重试、关闭及历史，但局部候选未纳入全局输入检查 |
| 专业地图 / Gameplay B | neo-field-trip-editor.ts:138–145 仅 change，非法会恢复旧值；靠 WeakMap 的页选中不是 raw 持有；同表地图 metadata/tip-new 也是局部候选 | validateFieldTrip / typed member | 既有合法 r20 回读、历史只读，不证明 raw 生命周期。需要按真实对象局部键及行见证捕获并防过期写 |
| Theme / Presentation / Pic | Theme/Presentation change-only，组件 / 状态图层非法值可能仅 DOM；Pic 普通字段已有 EntityDraft | 真实共享专业编辑器，编辑同一引用角色 | 不把资产本身混入主题。历史预览必须使用真实历史源，原件保留 |
| 三配置 | entity-settings invalid map，新增 gear 材料一部分仅 DOM；设置未覆盖组合中状态 | typed 单例编辑 | 现有 current/history exact；需验证合法未 blur、非法/组字、未确认材料 |
| Markdown | author-markdown-workbench.ts:223–234 input 持有 raw；需显式处理 IME 期间保存/关闭 | writeFrom 原路径，保存提交一次 | 原字节换行及版本保护已有；application.ts:598–609 漏 pack scoped Markdown |
| 集合/支付/条件/表达式 | 公共 working-list-controls rows/rawValue + tokens、子表达式独立私有候选；直接替换/释放未确认候选可能丢失 | 仅父确认才进 copy，现有稳定对象/行校验 | 子确认不应写入文件；确认时验证当前来源、行身份与候选可用，失效拒绝 |
| 全局工作台与作者采用 | application.ts:598–609 只查部分 tool；目录专有 dirty | 现行 work copies / 采用 | controller-author-adoption.ts:91–92,188 依赖全局查询；tool 被 prepareActiveLeave 排除，需查真正文档和工具状态 |

## 1235 最小规则

| 状态 | 页内切换 / 换实例 | 历史查看 / 替换 | 关闭 / 离开 / 采用 |
| --- | --- | --- | --- |
| 纯视图（滚动、选中、页签） | 记忆，不写文件 | 可保留但不改变数据 | 放弃视图不等于丢数据 |
| 普通原文/非法值 | 由准确实例+源+局部对象+字段保留，切换可以恢复；若没有安全保存位置就拒绝隐式切走，不能丢弃 | 普通只读历史可显示以前的声明，回当前恢复原文；历史替换/来源重绑需阻止当前未处理输入 | 真关闭仅经明确放弃，或修正并真实保存；采用不得把未提交当成干净 |
| IME 组字 | 当前输入仍由浏览器持有，结束或明确拒绝会销毁输入的切换；不在 input/change 重复提交 | 组字期间拒绝切历史/替换 | 保存/关闭在 composition 时不得提交半成品；可阻止或明确取消 |
| 未确认复合候选 | 父拥有局部候选；可安全保留就保留，否则提示先完成/取消。子确认只回父，子取消不丢父 | 历史不接纳候选，源/成员过期则拒绝写 | 明确取消/放弃才销毁该候选；未确认不进入文件、不能伪造文件成功。无跨重启恢复承诺 |
| 已受理修订 | 当前 copy/票据继续保存，即便视图失去观察者 | 不覆盖新 copy；证据精确到 owner/attempt/revision | 允许明示保留工作稿并关闭，不承诺已落盘；成功旧回执不清新输入、失败不覆盖原文件 |
| 真实已保存 | 从原 source 的成功修订读回 | 原件与工作稿分开 | 只有足够证据才显示已保存，强制浏览器退出不能保证异步落盘 |

补充：同一文件内另一声明的历史替换必须保护原声明未提交输入和兄弟声明。默认不把未确认候选写入 Datapack 或旧协议。局部结构删除/重排保持真实局部 ID 或行见证：有待处理原文则拒绝不安全动作，不能按新索引套用旧输入。普通未受理原文的保留不是复合候选的自动确认。失效后旧回调不能提交，明确放弃仅清本范围。使用现有 provider 生命周期、实体 draft、Story browse owner、fieldInputs、ModalManager；不新增全能管理器。

执行 1236–1241 逐项验收前，不宣称矩阵已经实现。未发现正式“关闭全部”操作，不为测试新增产品功能；以真实工作台退出、多实例关闭及否决路径验证。
## 1236–1240 第一可靠施工单元（前置专业页仍在补）

- 作者输入不再由页面硬编码筛选：Workbench provider 查询文档/工具的真实 pending/组字并可按精确 recordId 过滤，包采用、回游戏、替换来源、关闭、历史共用。Story 原文和候选与普通工具同等；目录仍拥有自身草稿。
- 普通实体的已有 EntityDraft.inputs 继续保存类型化原文。局部售价/新增商品分区/引用/参数与嵌套实际成员用小的 AuthorLocalInput 仅保留候选、组字和来源见证，领域 commit 不变。不同待处理组不得互相覆盖；明确放弃只清本标签的未受理输入。配置候选复用；Markdown保留原有raw，补组字保护。
- 一次真实 Edge 发现落盘后的同 binding DOM patch 会替换已注册控件，第二次售价输入未登记；修复由明确控件身份重新读取模板原值、afterContentUpdate 恢复 raw，不额外整页刷新。配置真实作者索引已到但当前 setting 投影未刷新，接回原 refreshWorkbenchData，不伪造候选。
- Story NL 输入与内联组字中不提交、不销毁；普通 Entry 字段真实 region 组字标记，组字结束才进入现行 writer。Story 原字段已变更时旧 pending witness不得覆盖。现行页签与离开阶段守卫使用真实状态。
- 现有 ModalManager 实际作者候选栈可查询，未确认的条件、支付列表、表达式只能确认/明确取消，阻止程序化导航或替换。子表达式确认需父行 token 与原分支/值一致，仅回父，不落盘；不影响游戏普通弹窗。

证据：真实 Edge neo1236-pending-fixed-result.json，首次合法售价仅 r1=saved1，兄弟字段不变；切页/历史当前恢复、Story pack/global pending、组字拒绝关闭、第二次321输入可再登记，明确放弃后恢复98765不新增revision，reload精确、运行不变，0 pageerrors。此证据复现并修正了前轮第二次输入丢失。测试 neo-lifecycle-core 8文件28/29（唯一旧候选刷新失败已修）；neo-lifecycle-local-rebind 3文件3/3，最新 tsc exit0。尚未宣称全部 World/Gameplay B/Theme 专业字段原文保留、复合表达式局部全链或1241最终通过。
## 第二可靠单元（83361ea5）与 1241 实机差异记录

- World 的普通输入/触发器、Gameplay B 的场景/卡牌/单位及地图帮助文字，由现有作者持有者用稳定局部 ID + 文件会话/修订見证保留候选。在同 binding 内容更新后重新恢复原文；历史不采用原文，对显式放弃只销毁对应候选。对匿名有序项同时保留行见证。textarea DOM patch 同步 defaultValue，防止连续合法提交被误记为旧候选；IME 中仅保留正确字段的实际控件，局部切页保护。
- `.test-artifacts/neo-local-world-trip-close-1241-result.json`：真实隔离 Edge 的 World Trigger 非法原文跨页/实例/历史，合法 r1→2；组字历史/关闭拒绝，保存并关闭拒非法、取消恢复、明确放弃 r2 不变。GameplayB cardCost 跨页/卡片/历史、合法 r0→1；tip-new 跨页，连续两次 textarea 提交准确，非法关闭拒绝及明确放弃均无额外文件修订。零 pageerror。
- 4 项测试文件中 3 通过、1 环境 skip，12/13 项通过、无失败（`.test-artifacts/neo-local-world-trip-1241-summary.json`），当时 tsc exit0。
- 同一阶段另三项实际隔离 Edge 复验：`neo1241-entry-settings-result.json` （Entry 标题与说明 IME 安全、每次仅一次写入，gearConfig 未确认材料/数量跨实例保留，当前/历史/重新加载一致，r3=saved3）；`neo1241-expression-result.json`（Spot 父/子表达式、非法引用拒绝、明确取消、真实导航返回 false、父仅一次保存，r2=saved2）；`neo1241-markdown-v2-result.json`（实际管理文件→工作台，IME 期间阻止保存/切换/关闭，组字完成跨实例恢复；独立新建文件无历史原件时只读历史按钮不借当前，实际保存仅+1，r2=saved2，冷加载回读）。三项均零 pageerror。未宣称所有专业页均已接通：Theme/Presentation/角色成长/培养曲线仍是当前前置施工范围。
- Story 的节点类型、破坏性子分支、删除、改名不销毁持有的非法原文；保留原受理值和节点/作者文件会话见证，同键但已换来源或不同节点内容不得写入，Esc 能撤回。真实 Edge `neo143-story-destructive-guard-result.json`：有 bad-numeric-proof 时删除、节点类型、button→choice 和 layout 均拒绝并提示，整行/r0 不变；Esc 后合法切换只一次提交，其他节点和游戏状态不变，零 pageerror。已有 Story pending/save 定向 2/2，tsc exit0；增加旧测试对节点删除与类型操作的实际断言。
## 第三可靠单元与联合实机结论（41dfcde2）

- Theme/Presentation/角色成长/培养曲线现有专业页已共享现行 AuthorLocalInput 的明确字段与局部组合 ID。不是第二套表单或作者工作副本。技能双字段、装备槽及新增候选按组确认；颜色、层、宿主、组件、表现、曲线以及真实 IAS 和 Enhancement 的作者文件 owners 共用。保留原有效源见证；未知/错误字段不进入文件。
- 实际未采用作者包的 Theme/Presentation 浏览器 `neo1241-theme-presentation-result.json`：Enhancement opacity=2 跨页保留，全局/包 pending=true，合法0.42一次修订；-1 明确放弃无写。表现项空名称跨效果页再返回保留，合法一次保存，再非法放弃无写。历史只读，未采用B/游戏不动，兄弟字段严格相同，r6=saved6、零 pageerror。
- 实际工作台回归 neo-theme-fields（第二轮加入 Variant 双输入/放弃、IAS Area 非法 opacity/放弃/合法写、Enhancement非法表现），neo-cultivate-curve、neo-entity-member-page 分两轮均通过；最终 tsc exit0。Story 新删除/类型拒绝断言重新单测 1/1 通过。
- 1236–1241 当前施工与直接证据达到可提交负责人验收的阶段：普通原文、组字、各文档拥有者、复杂候选/父子确认、精确导航与明确放弃均有实机或真实工作台回归。仍有专题外风险：未确认候选不承诺跨强制浏览器刷新恢复；真正写盘冲突/中断补到1243–1249；共享候选的依赖变更与全入口冷启动补1252–1261。人工视觉/最终验收尚未代签。