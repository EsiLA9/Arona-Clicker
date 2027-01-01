# Play 表现管理 U01–U04 阶段交付与验收缺口

## Git 与边界
从 Planner 规划基线 02cb2d7a 开始，单 main、单工作树。独立规划提交 fffaf6b0，稀疏声明与颜色/图片生产实现 6b3f231a、NEO 与预览组件 efda7747、引用、主题和验收补充 820ee0f5；本报告所属最后提交包含剩余专项证明与文档。未推远端、未动 Afterclass 或用户作者资料。未自行归档。

## 实际工作与任务状态

| 编号 | 状态 | 真实证据/剩余范围 |
|---|---|---|
|1432|待验收|新旧字段分离，View 持久化、引用索引、同包双宿主改 ID、Schema、编辑/发行 ZIP 往返；旧 EntityPresentation 独立实证。|
|1433|部分|Area/Init 纯清单及只读来源已接；隔离路程可往返中断；缺正式漫游事件/活动端口，未扩建事件服务。|
|1434|部分|正式 Area 标题实证，Hero、流 DOM 严格保留；其他目前没有能安全替换的正式槽，Story 独立工作区和输入归属沿现有接口。未宣称既有显式 center 重刷全部消失。|
|1435|部分|已有正式 Story 输入所有权、导航回归通过；隔离卡面只读，无幽灵提交。尚无真实漫游长按端口与全旅程实际 Click 验证。|
|1436|待验收|ColorGroup 唯一身份、Theme 单继承、最终实际启用顺序环校验、Theme 与衍生/共享 View 真实事务改名。|
|1437|部分|纯换色、局部语义色、旧 slots 与 paletteV2 的显式语义映射；游戏与 NEO 复用此决策/既有 scheme 推导。主题实验室的额外派生路径及逐表面完整视觉比对未独立实证。|
|1438|部分|实际 StoryNodePresentationHost 的 theme 动作、两 run、owner 隔离、间中玩家选色、幂等关闭和最新偏好恢复通过；真实多节点播放、快照/回放完整联验待补。|
|1439|待验收|FieldTrip 与隔离对峙共享资源条、六维权重与中性回退；实际没有权重的资源不猜测，不改计算。|
|1440|待验收|八组 Area 图像用途矩阵、独立关闭/继承、焦点、目的地图标；旧图层路径保留；正式与作者共用投影。|
|1441|待验收|隔离预览剪影清理与异步失效、未知对手不泄露；真实 Edge 交互及 DOM 同一。|
|1442|待验收|隔离漫游/道中/对峙/通讯录/中断/返回，空满队与离队，服务无写入口；明确欠正式读模型和命令。|
|1443|部分|Area、Init、View 共用编辑字段、Navi 与来源投影、图片焦点、本地关/恢复；历史版本全路径、每一 role 的语义来源与选择和完整 L0–L4 联验仍不充分。|
|1444|待验收|实际彩图双次稳定采样、手工回退、派生资源原子创建/引用；重复 ID/旧工作副本防护专项。|
|1445|待验收|真实只复制勾选本地项、提取、引用、改名、保存 ZIP；纯计算双宿主观察共同变更与局部差分；未宣称正式热采用可跨未加载包。|
|1446|部分|完成下述检查、旧包/新字段/作者及发布 ZIP 专项；最终完整默认回归不是固定修订（详见证据），仍有上述正式端口及历史状态欠项。|

## 职责与真实读取点

- 旧实体表现：EntityPresentationService.resolve / next-area-model 保留 name、description、theme 及选择状态；Story setPresentation 原 Host 保留。
- Theme.presentation：compileContentTheme、next-surfaces 与 Next visual runtime 保留表面与图层。ThemeDeclaration 的 baseThemeId/colorId 于 Registry 的最终采用图产生只读有效主题；原声明不填充解析结果。
- PlayPresentation / View：新合同稀疏声明，resolvePlayView 纯合成及记录槽/图片/颜色来源；业务页面仍由 NextPageHost 所有，游戏/编辑器不建立第二个 UI 栈；界面仅在实际消费者已接通后开放。HUD 含必要操控，当前仅允许隐藏 center.header，不偷偷禁用必需入口。
- 图像：buildNextVisualStacks 在真实揭示、世界线和播放器语境中选源，再交 projectNextVisualStacks；NEO 使用相同纯输入投影，不用运行玩家图冒充作者版本。图片明确关闭终止该用途，不改另一个用途。
- 编辑事务：原作者状态与选择服务、现有 Navi scope 与 CAS；createAndAttachPlayResource 同一版本一次写入资源与所有者引用；改名复用正式审查窗及 ContentChangePlan，不通过批量替换文本或跨版本写入。
- 预览：只读 narrow model + 现有卡面/杆体样式。待真实漫游/地点/对峙端口才能连接路线选择、入退队、行动/结算/撤销等业务命令。禁止为本轮预览发明正式身份、数据包类型、运行时快照或假命令。

## 验证记录
- 类型、Schema（44 合同字段、1050 节点）、任务/文档、开发数据包、架构、正式 Vite 构建均已成功；架构仍有基线 review-only 混合 SCC/大文件告警、构建有既有 chunk size 警示。
- 第一轮完整默认（施工进行中）：326 文件通过、1 文件失败，1616 通过/1 失败/30 跳过，View 通用文件测试夹具缺新样本；补样本后该文件专项通过。
- 第二轮完整默认（施工进行中，缓存非固定修订）：326 文件通过、1 失败、10 文件条件跳过，共 337 文件；1621 通过/2 失败/30 跳过，共 1653。两失败集中于 play-theme.test.ts 新增组合测试及旧 slots 语义测试，运行使用该次开始前的 Registry/Theme 源缓存，堆栈显示旧逐包校验和旧 remap 行；当前修订的独立 11 文件 131 项全部通过，包括该文件 4 项。绝不将此记为最终纯修订全仓零失败，也不将重复专项累加为全仓通过。
- 当前修订额外专项：真实 Theme 改名 1/1、同版本冲突/重复资源原子证明 1/1、资源条与剪影 4/4、双宿主 View 纯计算。真实 GameInstance Story 动作、8 个图像用途对照均通过。
- 真实 Edge 1440×900：使用脚本 scripts/browser/play-view-proof.mjs 和两隔离 browser fixtures。真实 Area 标题/flow/Hero；真实 NEO 编辑原样本、复制、恢复、实际取色、取消、派生、提取、重命名、保存回执和发行/编辑 ZIP 往返；预览卡面、对峙、失踪队、通讯录、未知对手、中断。未发生 pageerror，游戏及既有表现字段未变化。
- 验证证据处于本机 .test-artifacts/play-view-proof（01–06 PNG、result.json）、play-1432-1446-focused-final.log、play-1432-1446-full-first.log 和 play-1432-1446-full-second.log，保留原始日志，不纳入用户生产资源。
- Edge 脚本：设置 ARONA_TEST_PLAYWRIGHT 指向可用 playwright-core 的入口（本机 D:/dev/BlueSignatureArchive/node_modules/playwright-core/index.mjs），node scripts/browser/play-view-proof.mjs。
- 下游验收前按固定 HEAD 再运行默认全仓（此前两次启动时仍在施工，不能作为最终洁净证据）。其余不以扩大框架解决，需优先补正式端口与上述缺验。

## 续工闭环（固定产品修订前）

- 1433–1435：旧 33f144dc 的缺项是显式 center 刷新重建整个 Chat，已由真实流/输入双身份处理修正。原 Flow Scroll wrapper、stream、历史条目及同一输入节点保留，run/token/gate 改变才拆旧交互。Edge 验证实际选择文本、同一 send、stream、pane、Hero；已有 Story/Contacts/导航回归通过。隔离预览无玩法命令是既定边界，不列为未施工。
- 1437：NEO 的图片候选不再另造根 palette，使用与实际临时及派生相同的 replaceThemeColor；映射错误禁确认。新增真实 compileContentTheme、resolveScheme、RecipeDraft.compare 全角色/所有交互态等值验证。ThemeLab 既有局部 recipe 修改仍保持其原行为。
- 1438：实际作者 StoryNode 连续 A→Talklet→B→Talklet→结束通过；真实 host 的两 run 清理、snapshot restore 至隔离 replay、显式 Area 持久槽与最新玩家选色通过。
- 1443：逐色角色值与来源、合法色槽选择、角色微调与恢复；历史只读版本不借当前索引，保持原始引用文本、禁写/禁跳。保留已有 NEO 真实工作事务。
- 当前 1432–1445 已标记待验收；1446 等待固定产品修订全仓和最终交付检查。未引入任何正式漫游/对抗类型或模拟游戏端口。
- 追加专项：四文件 65/65、五文件 61/61、真实 Story 2/2、Theme 5/5（有重叠，不累计成全仓）；真实 Edge 更新成功，默认测试固定产品修订尚待执行。上述早期阶段列表为真实历史，不代表续工后剩余状态。

## 固定产品修订最终核验（1446）

产品修订：c7595bd2。测试启动前及结束后工作树干净、HEAD 一致，本次没有在测试运行过程中修改任何文件。

- 完整默认 npm test：337 个发现的文件，327 通过、0 失败、10 条件跳过；1667 项，1637 通过、0 失败、30 条件跳过。退出 0，错误 0，无未报告项、无 heapOutOfMemory。总时长 441.57 秒。
- 原始固定修订报告：.test-artifacts/play-1432-1446-fixed-final-summary.json、play-1432-1446-fixed-final.log。上述早期两个默认测试是施工历史，最终结果以本次为准。
- 固定修订类型、文档、开发数据包、Task、Git diff 检查通过；本轮最终生产源码 Schema、架构与正式构建成功。真实 Edge 专项包括独立隔离预览及实际正式 Area 与 NEO 作者保存/发行，截图及 result.json 保留。
- 1432–1446 全部完成本次授权施工，待负责人手工验收，不自行归档。
- 正式漫游/对抗等未具备的真实业务端口仍明示为后续功能接入（非本轮未完成工作）。保留 30 个默认条件跳过项，未改跳过逻辑。历史态无同版关系索引时只显示自己的原文引用、不给出伪造当前关系。完整的长期压力、所有正式 Story 组合的视觉手工验收不为本轮自动检查所替代。
