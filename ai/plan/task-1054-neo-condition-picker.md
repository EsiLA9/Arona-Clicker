# Task 1054 · NEO 条件 · 引用搜索参数与样册三栏选择器

状态：待验收

所属专题 [[ai/initiatives/neo-conditions/README|NEO 条件编辑器]]。开工先核对共同裁定与旧实现去留。以实际调用链和样册运行结果为准，禁止旧条件 UI 套皮或回退。引用搜索必须复用 NEO 搜索器 Navi，旧 UI 退出范围不包括它。

## 目标与依赖

依照 1052 的合法范围与 1053 的叶节点引用请求，交付条件工具共用的引用子流程。对照 prototypes/gallery/entry-conditions.js 的 browse、entry-selector.js 的 picker / selectDialog、entry.css 的 #search 和 .selector-grid。1055 从真实条件叶调用，1056 复核跨宿主隔离。

## 先核对现有服务

src/ui/story-editor/condition-reference-navi.ts 的 conditionReferenceChoices 合并部分草稿和 Registry。condition-tree-dialog.ts 用 availableInits 或 activeInit，按 kind 缓存。components/shared/condition-reference-picker.ts 的 createConditionReferencePicker 经 renderNaviChooser / bindNaviChooser，存在固定 owner、key、空查询与选中回调。对照 shared/navi.ts、story-editor/neo-navi.ts、neo-reference.ts 的真实候选、目录和焦点逻辑。

施工记录先列“样册行为、NEO 搜索器现有符号、实际差异、扩展参数、验证”。必须沿用 src/ui/components/shared/navi.ts 的 naviMatches、renderNaviChooser 和 bindNaviChooser 或其现行共享入口。条件适配层只提供候选与身份、用途限制、初始查询与筛选、偏好、权限和结果回调。由同一 Navi 执行检索、筛选、渲染和交互。样册差异通过共享组件的可选参数和局部样式补齐，保持其他调用默认行为。禁止另建条件专用搜索器、复制算法或三栏 DOM、仅借用数据后另画搜索界面、转跳旧 Story 窗口或挂回旧条件 UI。

## 请求与解析顺序

1. 宿主提供稳定来源、工作包/记录/字段、可用 Init 与当前 Init、目录和当前草稿视图。会话补上用途、节点身份、目标、引用类型、当前 ID、是否只读。对象类型由工具确定。区分候选来源身份与实际存储 ID。
2. 先执行类型、可见性、合法范围和引用唯一性检查。合并草稿时识别同一记录的覆盖与不同来源的冲突，禁止按 ID 取首项。缺失、禁用或歧义项可解释、不可误选。过滤后只剩一行不能消除真实歧义。确认时复核候选仍有效。
3. 初始查询、目录/Init、意群等软筛选按显式合法参数、用途默认、通用默认依次解析。区分未提供与明确空值。偏好 ID 只影响排序。失效的软默认可清除并提示，硬限制缺依据时拒绝扩大。打开时尽可能定位原选择，筛掉已选仍可在右栏核对。清除筛选同时清文本、分支和意群，保留已选与硬限制，焦点回搜索。
4. 例：奖励选择剧情链 Story，优先当前 Entry 相关正文仅在有可靠关系数据时启用，可解除默认筛选浏览其他合法正文。World 选择 areaMap 走当前来源下合法地图，不能继承 Story 意群与查询。Flag 依实际存档标记来源，不能冒用局部 Flag。打开新节点按请求重新初始化，避免跨记录、用途、Init、目标或版本复用旧结果。

## 样册交互与返回

- 宽屏以 #search 宽 min(94vw,1540px)、高 88vh、标题栏 58px、列 23% / 自适应 / 29% 为参照。左侧筛选与目录，中间搜索、清除和结果，右侧简介、来源、已选与确认。分区独立滚动。按样册对照当前、选中、不可选与空结果。
- 目录点击看简介，结果点击暂选，右侧可选择或放弃。区分浏览焦点与草稿选中。单选必需时无选择不能确认。只读仍能浏览，不提供写入。禁止点击结果即关闭或改父字段。
- 确认仅将合法 ID 交给仍存活的原叶，刷新摘要并恢复父层节点、滚动和焦点。取消、关闭与 Esc 仅退当前层，旧请求迟到不得修改新节点。父窗取消后宿主仍未写入。

## 验收

- [ ] 同类型不同来源、不同默认、同名不同 ID、同 ID 多来源、缺失当前值、被过滤当前值、空结果及清筛均可复现。
- [ ] 自动化验证搜索和筛选组合、只读、取消、确认后父层取消、目标变化及失效候选。真实浏览器对照左右栏和键鼠返回，补上 1055 联调证据。
- [ ] 用条件与普通 NEO 引用各打开一次，记录两者进入同一 Navi 的调用链，验证同源同参数时检索结果一致，条件专属默认值不污染普通入口。无旧条件选择器回退路径。

## 施工记录

基线：`7c073035`（本机 main），未改 Runtime 或样册。

| 样册行为 | 现有共享符号与此次差异 | 验证 |
| --- | --- | --- |
| 左目录、中搜索与右侧详情/暂选，目录点击只预览 | 仍调用 `renderNaviChooser`、`bindNaviChooser`、`naviMatches` 与 `mountNaviDirectory`；沿用原有 23% / 自适应 / 29% 和 88vh 样式。共享层增加 `initialBranch`、`initialFilter` 和可选的选中校验 | 普通 NEO Navi 原有测试 4 条 |
| 条件来源、查询、意群与偏好互相独立 | `conditions/reference.ts` 根据宿主记录与现行 author index 解析声明身份，候选硬限制、重复 ID 与缺失先判断；偏好只影响排序，软筛选只影响结果；清筛保留暂选 | 新测试覆盖查询+目录+意群、清筛和重复来源 |
| 选择旧值、不可选、取消、确认 | `createConditionReferenceChooser` 持有当前请求，交给 Navi 维护暂选，确认前重新取候选并核对身份及叶请求有效期；仅回传 ID、未保存文件；只读无确认 | 新测试覆盖失效来源/请求、缺失现值、只读与取消 |
| 本地工作稿与历史声明 | 同记录按 `authoringProjectIndex.resolveReference` 决定有效声明，已索引命名空间的删除不会被运行 Registry 补回来；未索引草稿保留独立身份 | 真实 author index fixture 含同记录版本、依赖来源歧义、过期 Registry |

定向回归：`npm test -- tests/ui/workspace/neo-navi.test.ts tests/ui/workspace/neo-condition-reference.test.ts`，2 文件、9 测试通过。实际条件入口与浏览器视觉联调由 1055/1057 核验，不将共享组件测试视作端到端通过。普通旧 Story/Entry 引用仍经 `story-editor/reference-navi.ts` 和 `components/shared/condition-reference-picker.ts` 使用共享 Navi；`runtime-editor/collection-actions.ts` 也仍消费其嵌入形式。不能因本专题误删；迁移只清退条件入口对该包装的依赖。

### 负责人试用后的补充（2026-12-28）

条件叶不再通过独立的选择对象按钮启动专用 chooser。现在直接使用正式 `renderNavi` + `bindNavi`，由 `createConditionNaviProvider` 配置候选、用途、来源和写入父草稿端口；同普通 Navi 共用名称/ID 输入、模糊快选、高级目录搜索和确认。Story/角色等类型卡片提取为 `src/ui/components/shared/navi-entity-presentation.ts`，普通引用和条件引用共用；无已有类型卡片的对象保留普通名称/ID 和详情，不造占位。来源可唯一定位时复用编辑器打开原声明；跳转不写宿主，不能解析或来源变化时拒绝跳转。Flag 键在 Navi 中保留显式输入能力，其他引用只能在合法候选中确认。旧 `createConditionReferenceChooser` 已清退。

定向回归 3 文件 13/13 通过，TypeScript 类型检查通过。隔离临时作者包真实 Chrome 159 / 1440×900：从 Entry 触发条件输入“信用”，快选信用点；高级窗改青辉石；好感角色在右侧高级详情及内联展示使用同一类型卡；父层取消均 revision 0；点击信用点来源卡确实关闭原条件窗并打开资源声明，revision 仍 0。浏览器异常 0。证据在 `.test-artifacts/neo-condition-navi/`，neo.json 及实际截图；未逐类型穷举。