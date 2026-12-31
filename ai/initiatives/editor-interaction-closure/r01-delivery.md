# R01 交付记录（待负责人验收）

施工起点 `38cc12e6`。只处理 1375–1380，不进入 R02/R03，不归档，不改 Afterclass。

## 1375：真实入口与职责

| 正式入口 | 实际调用链 | 选择、写入与释放 |
| --- | --- | --- |
| Entry / 基本信息 / 关联剧情 | `authoring-view.ts` → `renderWorkingEntrySelect` → `referenceField` → `renderNavi`、`bindNavi` → `session.commit` → `storyNaviProvider.save` → `entry-actions.ts` | 单值、必填；快选与高级共享候选、搜索与 witness；浏览不写；确认不变跳过保存。provider 核对记录、修订和作者工作来源；离页释放绑定。 |
| Entry / 编排与归属 / 适用 Init | `authoring-view.ts` 的 organize 页 → `referenceField` 同上；`entry-actions.ts` 用 JSON 数组提交 | 多选追加去重，高级以现有集合为初值，草稿跨搜索保存，取消不写；空数组仍适用于全部 Init。 |
| 工作文件 / 意群 / 搜索 | `pack-working-files.ts` → `bindAuthorOrganization` → `openAuthorNavi` | 原行 ID 不是文件身份；原工作副本 snapshot 必须仍在，选中只定位 path、还原 stageFilter（含 null），不执行 group-save。 |
| 整理与检查 / Entry 引用修复 | `author-diagnostic-review.ts` → `openAuthorNavi` | 原 report/query/repair/row 与 live/busy 均须有效；report.effective 必须为唯一有效来源。选择只生成 showPlan，apply 才提交。 |
| Story 旧专用选择 | `controller.ts` 的 openContentNavi、captureLinkedStoryNavi、updateLinkedStoryInput、openWorkingEntryStoryNavi 及 linked-story-navi/combobox、事件委托 | 检查生产源码，旧 data-linked-story-query/data-reference-navi 仍有绑定，但未找到现行生产生成器；部分直接测试与搜索函数仍有消费者，保留旧专用入口及查询。不可凭字符串或 DOM 测试直接删。 |

原旧选择器仍使用 `naviResults`（组织列表、Story property-options），`storyNaviRows`（entry-actions），`linkedStoryNaviResults`（Story 专用搜索及诊断）；不替换其语义。旧 Story 专用搜索支持 NFKC、来源 ID、路径、ref: 和正文，通用字段匹配并不承诺这些专业语义。通用 Navi 快选键盘主要处理 Enter/Esc；旧独立入口方向键原行为保留，用户已裁定更广的键盘交互优先级后移。

## 1376：共享核心选择

- 既有字段共享 `session.commit`，没有新增字段命令或重复保存队列。
- 两个独立入口沿用 `openAuthorNavi` 的嵌套原生弹窗外壳（父工作文件/诊断依然打开；ModalManager.open 会替换现有弹窗），内部实际使用共享 `renderNaviChooser` / `bindNaviChooser`、目录、详情及选择确认、浮动滑条。
- 原始行映射键包含 kind/source/path/occurrence/value/stage；完全重复身份不可选。新增 displayValue 是 UI 显示用原 ID，临时选择键不写入实体。旧查询匹配与阶段滤器保留。确认重新查唯一候选、父入口有效性与各自的业务来源校验；取消、旧 snapshot 或旧报告不会触发选择业务。独立 chooser state 无字段 save 契约，因此去掉既有独立调用伪 save 参数；实际 commit 保持原服务。
- 结果选择与明确确认分离：组织仍仅定位文件；诊断仍仅生成计划。测试验证先选择未展示修复计划，明确确认之后才生成，再在正式修复操作中检查唯一来源和文件修订。

## 1377：按证据判断

未发现需改变现有写入规则的可复现丢输入/串写。保留现有 Story pending、普通实体 input、IAS 字段/snapshot、专业页及 Enhancement 的事务机制。真实 Chrome 两个隔离浏览器 profile 复核 A 成功 B 失败、切回恢复 B、重试持久化、外部修订冲突、历史只读、Entry 未确认 Navi、Init IME、退出防护和冷重载；Story 非法数值、删除保护、普通字段清空、玩法 B 非法版本原文及恢复另有定向测试。不能断言所有字段/页面的 0、false、Esc、中文合成及失焦组合都逐项通过；本轮没有为了统一提示重写输入机制。Enhancement 各字段故障注入仍留人工复核。

## 1378：来源事实与展示

通用实体、招募和 Gameplay B 的身份区接入已有 `neoDocumentSource`；Enhancement 一起消费 `entityDocumentSource`。当前版本保留 source、revision 和 path；历史仅展示被选择的同版声明 source（或明确不可用），不拿当前 path 做替代。长来源在详情中保留全值，文件与关系诊断继续可读；`renderNeoAuthorRelations` 历史缺完整同版索引仍禁止跳转。既有诊断逻辑保留，多条诊断没有合并丢弃。组件 DOM 测试及实际编辑回归覆盖长来源和历史路径差异；极窄栏视觉、所有专业页逐像素检查未完成（本轮 UI/键盘扩展延期）。

## 1379：仅清理不可达资料快捷按钮

`createNeoStoryColumns/createNeoEntryColumns` 提前返回；其余出口是首页或必有 left pane 的试播，旧 `open-story-materials` footer 要求 Story 目标且无 previewLeft，不能同时满足。源码搜索、事件委托和现有测试没有其他该 action 的生成端。通过真实工作文件/组织测试后移除此投影和 controller 处理、独占 import；保留 `workingDefinitionButton`、工作文件中的 Story/Markdown 双向资料、版本、组、Bookmark、文件写入、关系搜索与专业选择器。真浏览器的 organization 流程核验 Markdown 关联、保存、重开、跨包和文件路径保护；历史关系只读由独立测试补证。

## 1380：证据与未覆盖项

- 基于隔离作者包的真实 Chrome organization harness（`tests/engineering-modularization/author-pack-browser/organization-entry.ts`）已通过：工作文件资料关联、意群阶段预设和切换、方向键定位、Entry Story 快选携词进入高级、只浏览不写、确认实际保存；适用 Init 已有 A、快选 B、重复 B 按钮禁用、高级取消、跨搜索移除 A/添加 C、确认一次持久化、清空恢复全部。后续恢复基本页继续跑原有工作文件/收藏用例。
- `r01-navi`：5 文件 28 测试通过。`r01-fields`：6 文件 24 测试通过（包含真实 Chrome 持久化测试）。`r01-final`：8 文件 58 测试通过（包含新独立选择歧义/失效测试、现行 Entry 和历史来源测试）。源布局无重写、历史无新增当前索引、关系校验未削弱。
- 未覆盖：完整视觉截图对照、所有四个正式页逐字段注入故障、实际输入法和键盘全矩阵、所有专业页全量浏览器；无全仓回归承诺。待负责人沿上述入口实际体验，禁止自动进入下一阶段。
