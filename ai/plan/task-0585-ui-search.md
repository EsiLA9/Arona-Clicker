# Task 0585 · 剧情全文、引用命中与循环定位

状态：待验收

## 1. 任务目标与范围

各入口进入同一份有序命中结果。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

基线 7a650938 中，Story 工作台由 `sidebar-tree.ts` 提供名称、ID 与文件位置，公共 `projectEditorExplorerTree` 只做字符串筛选；正文和按声明类型识别的引用不在命中服务里。Navi 另按名称、ID、来源与路径筛选；没有独立的正文游标。0584 已负责结构和 DOM 复用，本任务不重写它。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-directory.ts`，直接引用见 `src/ui/story-editor/controller.ts`
- `src/ui/workspace/author-navi.ts`，直接引用见 `src/ui/story-editor/controller.ts`

## 3. 目标设计

Story 目录提供当前来源已读取的 Story／Entry 数据引用。公共 `story-search.ts` 根据作品声明及有序节点生成结果，不持久化索引、不拷贝作者工程。普通查询匹配标题、ID、物理位置、公开简介及正式正文／交互文案；`ref:完整ID` 或 `引用:完整ID` 走 0561 同一声明引用提取规则，精确匹配语义字段，正文写了相同 ID 并不构成引用。目录筛选与 Story Navi 都使用这一查询语义；目录分支依各自展示顺序排列，Navi 可用性继续由实际依赖关系和多解规则裁定。

资源键、树位置键和命中键各自独立。命中带节点 ID、字段与出现处；重复点击当前故事时，从该视图保存的游标依次选择节点。目录作用域、查询条件、记录修订或命中集合之一变化，下一次使用当前声明重算并回到首项。点击时若只剩旧路径，不得依循旧节点索引；标题或简介命中转到该文档的属性／基本视图。循环只在越过末项回到第一项时调用统一 Toast。

搜索命中视图默认全展开；全部故事沿用章节展开，根和命中行提示。目录命中按钮保留占位，悬停浅黄，点击才聚合。搜索历史与章节组织在原有流内切换。

## 4. 施工方案

保留搜索、来源条件及最近项在现有列流内；最近项由确认查询或打开结果写入，最多八条，不在每次击键记录。“仅命中”沿原树保留必要祖先并默认展开，查询折叠与正常折叠分开；“全部故事”不裁剪，沿正常展开，为命中及祖先加淡黄标识。目录计数占用固定位置、按源资源而非展示次数去重，点计数只聚合这个分支，全部遵从同一个 0584 投影。已有 Navi 候选权限、复制新标签与恢复草稿均不被搜索改变。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0584-ui-projection|0584]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

重复点击当前故事按序循环，回绕只提示一次。切换范围后不沿用旧游标，清空恢复普通展开。结果空、同名异包和换版后均不误跳。

基线未跟踪旧规格的两套测试。运行 `npm test -- tests/ui/workspace/story-search-behavior.test.ts tests/ui/workspace/editor-explorer-structure.test.ts tests/ui/workspace/editor-explorer-loading.test.ts tests/engineering-modularization/author-navi.test.ts`。

## 7. 工作项

- [x] 统一结果身份与跳转次序。
- [x] 验证两种树模式、计数和循环。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

实际入口覆盖普通与引用查询、同 ID 不同源、同资源多位置计数/聚合、同故事两次选择不同正文、回绕 Toast、作者修订使旧候选失效、连续清空及从最近项恢复。结构复用测试仍保留 100/1000 位置，路径要扫描且只把现有可见行补到 DOM；本轮不承诺整体搜索帧耗时。作者来源读取/取消仍复用 0583；同步查询没有另启后台索引任务。真实浏览器和跨工具来源返回在依赖汇合后重跑。
