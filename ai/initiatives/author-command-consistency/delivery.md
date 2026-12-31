# 1349–1357 交付｜等待负责人验收

**结论：值得修的是反馈归属和一条真实的输入保护差异，不是重写编辑器。** Story 的迟到保存错误不会改写正在编辑的 Entry；原问题是提示不告诉作者哪份工作失败，以及回到 Story 主流后找不到重试入口。资源类声明则确实可以绕开同字段待修正原文；现在会像普通实体一样拒绝覆盖。均保留原有输入节奏、采用范围、独立寻址、撤销单位及正式运行语义。

| Task | 实际工作及可复核依据 |
|---|---|
| 1349 | [[ai/initiatives/author-command-consistency/command-paths|六个实际入口]] 从作者动作追至工作副本与落盘。 |
| 1350–1352 | [[ai/initiatives/author-command-consistency/receipts|回执反例与合法对照]]：同包 Story→Entry 焦点、原值、恢复；双包独立；旧世代、已关实例和同票重查。公共错误通知写原包和实体，失败时才提供 Story 恢复动作；不叠加队列，不吞掉原票据的失败。 |
| 1353–1355 | [[ai/initiatives/author-command-consistency/members|字段与寻址对照]]：普通与资源共享 set/clear、同字段待修正原文、类型及业务限制。保留独立定位、CAS 与恢复边界；Pic 字节、集合及多声明事务不走普通字段路径。 |
| 1356 | [[runtime-editor-and-project-checks#编辑命令与文件操作：开发约定|常驻开发约定]] 覆盖七类操作；给出新增字段、改 ID、替换 Pic 的实际走读。 |
| 1357 | 正式产品 5a0341eb；隔离实验从包含长期约定的干净提交 93c11140 用 git archive 重建，不在用户数据上操作。下表为实测。 |

## 1357：给两个不同页面各加一个可选字段

| 隔离页与真实操作 | 实际修改面 | 实机观察 |
|---|---|---|
| NPC（通用实体），绫音的可选文本 | `contracts/datapack.ts`、`neo-entity-pages.ts`；无需改事务/控制器 | 初始无键 → 写文本后故意中断保存，工作修订 1 原样保留 → 点击重试，仍是修订 1、磁盘 head 只到 1 → 冷读得文本 → 清除后修订 2，再冷读确实无键 |
| Init（IAS），夏莱办公室的可选布尔 | `contracts/world.ts`、`content-policies.ts`（字段限制与生成声明）、`neo-world-pages.ts`；无需改事务/控制器 | 初始无键 → 写 **false**，不是清除 → 同样中断，修订 3 保留 → 同修订重试，head 3 → 冷读仍是 false → 清除后修订 4，冷读无键 |

共五个源码文件及一个自动生成的 `current.gen.json`，符合两种页面的不同维护成本。没有为压缩文件数增加抽象。两例都在临时 Edge 资料与真实本地 IndexedDB 运行：让回执写入请求成功后中止其所属事务，磁盘 head、原文字节、回执数、邻近版本均未抢跑；重试仅增加一次回执与版本。历史态不能写，游戏正式 Registry 不变。八张状态截图、JSON、差异和精确修订留在本机 `.test-artifacts/task-1357/experiment-93c11140/.test-artifacts/task-1357/`；实验字段不进正式仓库。

## 可重复验证

- 主要针对性 Vitest：19 文件，128/128。包括工作成员、原始回执与原生回执、两包和修订隔离、Story/Entry 实际控件、采用原子性与冲突、当前/历史/未采用来源、普通 Entity 和 IAS。参见本机 `.test-artifacts/1357-final-regression.log`。
- 单独指定本机 Edge 跑 `neo-markdown-preview`：1/1；真实选择器、输入法组字拒绝保存、编辑保存、模拟失败、切换返回、历史保护、剧情试播返回。上述 19 文件中的 `author-integrated-buttons` 亦启用 Edge，未因无浏览器而跳过。
- `tsc --noEmit`、`check:schema`、`check:architecture`、`task -- check`、`check:docs` 均通过。架构对已有超长文件给出 review 提示，不是新错误；测试进程有 Node localStorage 环境提示。隔离字段实验另行生成 Schema、检查 Schema 并重新类型检查，零浏览器 pageerror。
- 追加重跑上专题的 Navi、历史候选、导入导出及 IndexedDB 对照：五个文件中 **14 项通过、1 项失败**。旧综合浏览器用例 `author-pack-indexeddb.test.ts:1916` 仍调用已退役的 `browserController.openStoryEditor(true)`，而当前入口是 `browserController.editor.openStoryEditor(true)`。在本轮开工前的独立 `cb78ddd9` 快照启用同一 Edge，复现完全相同的失败；没有跳过用例、恢复旧 API 或将其余步骤冒称通过。其未走到的旧工作区恢复、采用范围、预设等后续串联仍未由这条旧流程验证，建议单独迁移夹具。日志：`.test-artifacts/1357-source-controls.log`、`.test-artifacts/1357-source-before.log`。**最终修订三组不重叠的定向运行合计 143 通过、1 项既有失败、0 跳过**，另有两例隔离字段实机成功。
- 更早的基线不当成本次结果：1348 的授权来源/历史引用/依赖复用仅作对照；本轮不报告新的性能提速或全仓验证结论。未跑全仓套件、未做多设备/全浏览器兼容测试、未写真实用户资料。返回后每种输入法/每个私有编辑器的全部联动不在本次证明范围。

## 手工看什么

1. 在 NEO 的可写采用包打开「夏莱欢迎剧情」，选 Click 节点改数值，再切另一个 Entry。正常保存不应带走当前焦点；若真实存储失败，可从消息认出原包与节点，返回 Story 可点「重试保存」，无需重新输入。不要故意填满自己的磁盘，故障场景已有隔离证据。
2. 编辑有可选字段的普通实体；清除再保存，切到同文件的历史只读或重新打开。缺省、显式 false 和数字 0 不应彼此替换；带未修正原文的同一字段不得被另一入口覆盖。
3. Markdown 输入法组字时保留本地输入；切历史只能读，切回当前原文仍可继续。上述操作都不应自动采用到正在运行的游戏。

Git：c2ed519c 保存任务，d5dac75e 六路径调查，3b1aedb6 资源成员保护，5a0341eb 修复反馈及 Story 恢复，93c11140 常驻约定，bdf3a9a2 回执证据。本次未改 Afterclass、未推远程；**停止于 1357，等待人工验收，不建议仅为形式统一启动后续两个候选专题。**
