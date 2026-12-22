# Task 0719 · Gallery Story 与 Talklet 两级模拟编辑

状态：待处理

## 1. 任务目标与范围

作者从「零预算筹备」进入「桃井的清单」，在一块大型演出占位区旁切换整篇和单句，修改文字、查看人物，再原位返回。

[立项与分组](../initiatives/gallery-workspaces/README.md) · [实例片段](../initiatives/gallery-workspaces/fixtures.json) · [打开样册](../initiatives/authoring-components/gallery/index.html)。下文 Gallery 路径相对 ai/initiatives/authoring-components/gallery，契约相对 src/data-services/contracts。

## 2. 当前实现

catalog-sample.js 的演出和入口分别建实例，entry-samples.js 的 prepare 指 list，borrow 指 borrow.story。catalog.js 的 render 目前让演出走通用详情，entry.js 服务 Entry。story.ts 的 StoryDef 继承 story-node.ts 的 StoryNodeDocument。Talklet 接口只用于展示，作者节点是 StoryTalkletNode，正文位于 content。

## 3. 目标设计

- 保留左侧剧情树与统一实例栏。整篇 Story 中栏上部用样册的浅底、细边与统一圆角留一块占正文约一半高度的演出占位区，明确标注“演出预览占位”，只显示当前人物和一句话。下部按 nodes 原顺序列旁白和发言，非 talklet 仅展示类型和位置。顶栏保留篇名和返回整篇入口。
- 整篇模式允许模拟更名、简介和起始场景选择。右栏显示被哪些入口使用、归档世界及起始场景。initId 只作归档。startContext 为 area 时选区域，为 chara 时 characterId 指向变体。切换类型先暂存，取消整组恢复。
- 单击句子在同一 Story 实例中进入节点级，保留整篇占位区与上下句。右栏切换至局部 ID、旁白或发言、文本和适用的发言人。talk 的 content.characterId 指原型，displayName 仅覆盖显示名。旁白不出现发言人。选中句子时可追到人物档案，反查精确回到所属 Story 与节点。保留原舞台标识，不生成场次。
- 整篇和单句共用一个会话副本。草稿预览只影响当前对象，应用后同步列表、摘要和索引，取消还原。切换文稿保留未应用草稿，重新选择同一句不丢输入。重置释放草稿。复杂节点、未知属性原样保留。不能创建、复制、删除 Story 或节点，不提供播放、分支执行、编译、导出。

## 4. 施工方案

在 0716 的实例分派中为演出注册专用视图。按 Story 稳定键和 node.id 记选择、草稿与滚动。接入 list 的 n1、n2 和 borrow.story 的 n1。其余无节点的旧演出保留已有描述、跳转和反查，显示空占位，不生成假正文。检查内容索引、目录新增、成员新增和快捷命令全部遵守能力限制。

## 5. 依赖与施工边界

依赖 0716。与 0717 共用 Entry 引用，与 0718 共用角色。不得替换原 StoryEntry 中右栏，不创建独立的 Talklet 全局表。 保持离线、内存编辑与样册视觉语言。产品源码、实际包、引擎与 Gameplay B（MapRun、Operation）均不接入。

## 6. 验收标准

从 prepare 进入 list，起始角色选普通变体，n2 发言人为桃井原型。改一句先取消再应用，预览与列表分别还原、更新。跨人物文稿返回仍选中 n2。两篇的 n1 不互相覆盖。空演出和未知节点可退出。各路径均无真实创建，原 Entry 和历史依然可用。

用本地浏览器操作并记录入口、结果与未验项。登记和文档分别运行 npm run task -- check、npm run check:docs，检查 git diff --check。项目测试统一经 npm test。

## 7. 工作项

- [ ] 建立演出占位区与两级查看器
- [ ] 接通草稿、取消、人物定位和返回
- [ ] 核对局部身份、能力限制和旧演出保留

## 8. 施工记录

待施工。
