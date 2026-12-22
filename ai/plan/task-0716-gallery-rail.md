# Task 0716 · Gallery 多工作区导航与统一实例

状态：待验收

## 1. 任务目标与范围

把最左侧图标栏变成七种资源的浏览入口。先交付所有组可用的目录、通用查看和关联跳转，专项编辑逐步增强。

[立项与分组](../initiatives/gallery-workspaces/README.md) · [实例片段](../initiatives/gallery-workspaces/fixtures.json) · [打开样册](../initiatives/authoring-components/gallery/index.html)。下文 Gallery 路径相对 ai/initiatives/authoring-components/gallery，契约相对 src/data-services/contracts。

## 2. 当前实现

entry-chrome.js 的 demoRail 只有故事可用。catalog.js 的 drawTree、select、render 与内容索引围绕 sampleCatalog 的四类节点和裸 id 运作。entryDocs、panelTop、目录焦点与滚动已可复用。entry-samples.js 带包信息。datapack.ts 同时包含单例与数组，common.ts 的 ResourceDefinition 用 resourceId。产品包解析边界可由 tests/data/datapack/pack-parser.test.ts 核对。

## 3. 目标设计

- 按立项表顺序注册图标、中文名、表清单、根节点和默认查看器。每项一个可聚焦按钮，悬停有文字，选中有底色，收窄时允许纵滚。故事默认打开。工作区内不再增设一级切换器。
- 点图标只换左栏，保留中右栏及文稿。分别记忆世界、入口下的展开路径、active 和滚动。点实例或引用才定位对应工作区，优先还原该实例上次出现的位置。左栏收起时记下定位，恢复后执行。禁止抢走表单焦点。
- 用包、表和稳定键定位记录。单例以配置名定位，资源定义取 resourceId，其他取 id。世界是可见范围，目录位置另记。内嵌节点由所属记录与局部键定位。别名、反向引用和内容索引共享同一对象。切换 Init 沿用现有隔离，不复制跨世界共享定义。
- 对象只维护正向字段，反查由明确字段生成，带来源路径。目录标签和引用各走各的，不能扫描任意字符串建边。缺失项显示原键，可撤销或改选。单例和复杂样例按能力隐藏无效命令。普通可编辑资源共用原 CRUD，删除前列出影响，存在必需引用则拒绝，取消保持原状。

## 4. 施工方案

把样例随离线脚本打包，file 协议下不依赖 fetch。装载时把剧情片段合并到原节点，保留未列成员和 Entry 表单。按表登记名称回退、字段关系和权限。先用同 ID 的 characters 与 charaProfiles 贯通文稿、选择器、反查和重置，再接七组。将 drawTree 的缓存键扩到范围与工作区，保留现有展开性能。沿用项目浮动滚动条、51px 顶栏、折叠把手、树内 F2、叶单击和层级双击。

## 5. 依赖与施工边界

先行任务。0717–0719 复用此处的实例与索引。通用查看器只需标题、类型、摘要、少量字段和关联。Story 与节点从首次接入就禁止真创建、复制和删除。 保持离线、内存编辑与样册视觉语言。产品源码、实际包、引擎与 Gameplay B（MapRun、Operation）均不接入。

## 6. 验收标准

七项均能打开样例。桃井原型和档案可同时存在，反复打开同一资源不增页签。展开目录后切换两次，恢复原位置。编辑框内 F2 无作用。更名后索引同步，取消删除无变化。跨栏跳转和重置不遗留旧引用。原 #entry、编排与经历、试走及历史可继续使用。

用本地浏览器操作并记录入口、结果与未验项。登记和文档分别运行 npm run task -- check、npm run check:docs，检查 git diff --check。项目测试统一经 npm test。

## 7. 工作项

- [x] 装载并验证各表身份与别名
- [x] 贯通七组目录和既有实例、索引与权限
- [x] 检查焦点、回跳、重置及原剧情路径

## 8. 施工记录

接手版本 2b7c0840。用户明确 Gameplay B 整体排除，取消行动入口与相关样例。Gallery 的 workspace-data.js 负责七组登记、包级记录与字段引用，workspace-view.js 负责目录投影和通用详情。原剧情索引与试走、历史拆到 catalog-index.js 和 catalog-preview.js。build-directory.mjs 将 38 张表与配置的片段打入离线脚本。每次重置清空全部世界，避免共享资源沿用旧引用。

Edge 本地打开 index.html。逐一从内容索引打开 Kivotos-R 的 39 个通用资源和千禧 IF 的 34 个通用资源，均定位到唯一文稿和可见目录行。验证图标只切目录、桃井原型与演出档案同 ID 共存、第一仓库到零件反查、目录滚动与折叠恢复、F2、跨世界改名、取消删除、保护被引用资源与重置。原 #entry、编排与经历、试走、历史、等高顶栏和浮动滚动条回归通过。索引回归已按跨表同词搜索与 Story 禁删更新预期。

本次只交付通用查看与基本编辑。专项表单、演出占位和句子编辑由后续任务承担。未接引擎，未做负责人体验验收。
