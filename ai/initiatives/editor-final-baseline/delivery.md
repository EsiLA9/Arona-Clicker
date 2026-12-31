# R03 · 编辑器最终维护基线（1388–1391，待负责人验收）

## 1. 结论、修订与权限边界

**建议本批验收通过并结束集中架构治理。** 这是约定范围的基线，不是全平台、全部操作矩阵或性能专项的认证。未发现应阻断正式作者工作的未解释失败；后续真实功能若暴露缺口，再以具体用户行为立项，不因目录名称、LOC 或既有抽象继续改造。

- 已验产品内容：R02 实施 9e80c290，R02 交付 85b6ada5，以实际隔离检出 434294fe4cc44e6e67508f5919bf765131708f09 为最终验证修订。三者之间没有进一步产品或测试变更；R03 未修改正式源码、测试、锁文件、Schema 或开发包。后继本报告/Task 文档提交与验证修订有相同产品内容。
- R01 详见 [[ai/initiatives/editor-interaction-closure/r01-delivery|R01 交付]]（fd60ab9a、8be1a00a）。R02 详见 [[ai/initiatives/editor-structure-closure/r02-first-audit|职责与所有权调查]]、[[ai/initiatives/editor-structure-closure/r02-delivery|R02 交付]]（d0668641、9e80c290、85b6ada5）。本批复验这些成果，不重复施工。
- 施工前工作树已有 Planner 历史封存和 Afterclass 规划混杂。Git 旧 ZIP 1521 条目全部保留；除 membership 外原条目字节未变；219 个新增条目与被删除的源路径全部对应。独立准备提交 434294fe 仅纳入明确编辑器归属的 150 个条目（87 个历史 Task、63 份资料）、对应删除及其原 membership；校验 ZIP CRC、原有成员和新增资料字节。另纳入 R02/R03 README、清单、1388–1391 正文和活动索引 R01–R03 导航。该提交记录 Planner 已经做的封存，不执行新的归档或签收。
- 共享 history.zip 与索引采用可复核的条目/分段分割生成暂存对象：原工作区 ZIP 与索引 SHA-256 前后完全相同；提交内 Afterclass 历史/索引段保留上一提交事实。69 个 Afterclass 新归档条目及对应原路径删除、C01/C02 和后续规划未纳入，均原样留在原来的工作树。本机混合工作树不虚报干净；其余未暂存。实际混合工作树的 Task/文档检查也通过。
- 未推送、未创建产品分支/worktree、未创建后续 Initiative/Task、未代负责人归档、签收或打 checkpoint tag。隔离测试及实验使用本机独立 clone，不访问用户日常浏览器资料、游戏存档或工作副本。

## 2. 1388 · 干净检出及复现

环境：Windows 11 10.0.26300，Git core.autocrlf=true，Node v26.7.0，npm 11.19.0，Vitest 2.1.9。package-lock.json 未改，本机检出 SHA-256 a57189e11d96419630fe5426d905d03e07f348a3bb39645aa5d7530c608feb9f。

本机仓库通过 git clone --local --no-hardlinks --branch main --single-branch 建独立 clone，2528 个跟踪路径，HEAD 为上述验证哈希。空 npm cache 在线 npm ci --cache <新缓存目录> --no-audit --no-fund，成功安装 68 包。安装后将仅该 clone 新建 cache 移到 clone 外，确认 checkout 干净，无未跟踪夹具、原本 node_modules、缓存、历史任务解压或临时脚本补档。npm 提醒 esbuild@0.21.5 postinstall 未纳入 install-script allowlist；未改变审批策略，实际静态检查、构建、测试通过。

| 命令（同一干净检出） | 结果 |
|---|---|
| node node_modules/typescript/bin/tsc --noEmit | 通过，0 错误 |
| npm run check:schema | 通过，43 合同字段 / 1025 图节点 |
| npm run check:architecture | 通过，Engine、Data Services、Workbench、Shared UI、Map、UI game ports 边界检查；历史 review-only 混合依赖圈和大文件提示仍在 |
| npm run check:development-packs | 通过，addition-test@0.1.0 8 entries，area-achievement-demo@1.0.0 4 entries |
| npm run check:regression-assets | 通过，334 套均跟踪并被发现 |
| npm run task -- check | 通过，Initiative、Task、Focus 一致 |
| npm run check:docs | 通过，212 份 Markdown，0 错误（该提交保留旧已跟踪 Afterclass 活动资料；非混合工作树的 174 份） |
| npm run build | 通过，8.59s；Vite 提示 controller 2547.02 kB/gzip 840.53 kB、runtime-bootstrap 1214.90 kB/gzip 322.50 kB 较大，不扩大拆包改造 |
| git diff --check 85b6ada5..434294fe；git status --porcelain | 通过；构建、默认全仓和原生专项后均无源/跟踪变更 |

回归资产实际执行以 1389 默认 JSON 和专项 JSON 对照全部 334 个跟踪文件及用例，不把跳过算为已执行。没有重复跑 check:regression-assets -- --run；后者在默认条件下会把整文件条件跳过列为无执行断言的欠账，本次按两组结果逐身份对账。

## 3. 1389 · 全仓及真实浏览器专项

默认完整执行（追加 JSON reporter 以保留用例身份，不改变 Vitest 默认 discovery/worker，未设置 ARONA_TEST_CHROME/ARONA_VERSION_PROBE）：

    $env:AC_TEST_ARTIFACT='r03-default'
    npm test -- --reporter=default --reporter=json --outputFile.json=.test-artifacts/r03-default-result.json

| 指标 | 1361（05837db5，交付原 17764f33） | 434294fe |
|---|---:|---:|
| 跟踪、发现、报告的测试文件 | 334 | 334 |
| 默认文件通过 / 失败 / 整文件条件跳过 | 324 / 0 / 10 | 324 / 0 / 10 |
| 默认用例有效总数 | 1634 | 1637 |
| 默认通过 / 失败 / 条件跳过 / 未归类 | 1604 / 0 / 30 / 0 | 1607 / 0 / 30 / 0 |
| worker / 未捕获错误，堆耗尽 | 0，否 | 0，否 |

增加的 3 个用例与 Git 测试差异吻合：host-owned-portals 的公共弹窗关闭、焦点和滑条释放；editor-explorer-structure 的长来源和历史路径区分；neo-navi 的独立选择身份、重复/失效拒绝。无删减旧断言。JSON reporter 的 numTotalTestSuites 423 包含嵌套 suite，不是文件数；逐 testResults 路径与 git ls-files 完全相等，assertionResults 共 1637 条（1607 passed、30 skipped）。退出码 0；无 worker 异常。

同一修订另用真实 Edge 159.0.4402.78 运行九个显式浏览器套件（各场景隔离数据、临时 profile 和本地 HTTP 端口，从正式组件/Runtime 入口执行，不读取日常浏览器配置）：

| 文件/实际场景（tests/engineering-modularization/ 下） | 通过 |
|---|---:|
| author-pack-indexeddb：workbench reload、bundled Base、作用范围、设备预设、scoped rename、durable deletion、organization（Entry Navi 单/多选、取消、去重、明确确认、清空）、Markdown、发行、真实 IndexedDB、两个合成历史库、ZIP 导入、容量 | 14 |
| adoption-indexeddb：正式采用、写入成功但回执丢失/失败、重开 | 5 |
| author-integrated-buttons：实际按钮、原字节、采用范围、试播隔离 | 1 |
| author-persistence-isolation：精确回执、跨包失败、冷重载、旧键不干扰 | 1 |
| author-receipt-native：隔离同源作者回执及 abort | 1 |
| neo-markdown-preview：未采用拒绝、编辑 Markdown、实际 Story 试播返回 | 1 |
| neo-management-boundaries：Entry/IAS 保存失败、历史、维护导航 | 1 |
| neo-specialized-entity-pages：Gacha/Gameplay B 专业编辑 | 1 |
| neo-spot-tags：无效中间输入、同文件修复 | 1 |
| 合计 | 26 / 26 |

专项 26 条按文件及 fullName 与默认 30 条 skipped 一一对应，无交叉重复计数。默认 1607 + 专项 26 为 **1633 个不同用例实际通过**。四条未执行：

- author-version-readiness-probe：version interaction probe (+0 Story declarations)、(+160 Story declarations)。ARONA_VERSION_PROBE 未启用，不强开独立性能专项。
- current-base-export：X1 POSIX does not conflate distinct sibling case spellings。Windows 非 POSIX，须 Linux 另验。
- current-base-export：X1 rejects a linked Base image source。日志明确 Windows 实文件符号链接需要 Developer Mode 或 SeCreateSymbolicLinkPrivilege；未修改系统权限。不是 X1 Windows 大小写或 junction 测试失败。

专业工具 DOM/源级生命周期仍包括 neo-area-map、pic-gallery、story-directory-mount、story-preview-inspector-ownership、overlay-scrollbar、workbench-registration、entity-document-close、author-content-session 等已实际执行的断言。原生用例验证正式 Story、Gacha、Gameplay B、Markdown 等入口；未额外宣称 Map/Pic 全部拖拽、Observer/Timer 数量、长期压力或视觉、键盘矩阵已在真实浏览器逐条穷尽。未跑独立原型 Afterclass 全套测试，本批范围与其分开。

## 4. 1390 · 两个真实增量的维护成本复测

按负责人最新裁定替代 Task 原候选，独立 clone 尝试普通实体可选多引用、专业工具候选过滤。另以 R02 前、R01 后的 8be1a00a818563645ee9b9e45be207e2a550ec9f 独立 clone 应用完全相同的七文件改动与测试：修改前七个 Git 源 blob 逐一相等，两次 2/2 真实入口实验均通过。各隔离副本按锁文件安装依赖。无实验进入正式产品，不宣称人工理解时长、执行耗时、LOC 或文件数单独足以评价架构。

### A. NPC 可选附加图片引用集合

实验 NpcDef.alternateAvatarIds?: string[]，为作者保存备用肖像/立绘候选，不改变运行时选定主头像；空集合代表字段不存在。使用实际作者 fork 的 NEO NPC 页、现成 Navi 快选加入两个实际 Pic ID，工作文件变数组；尝试重复、新增不存在的 ID 均拒绝且 copy 不变。两个引用被同一 declared-reference collector 收录。点击 chip 依次移除到字段清除。使用独立 fake IndexedDB 资料、实际 UIController 宿主、authoring index、文件命令；无假 save 替代成员提交。验证工作文件受理，不另称实验字段完成全套发行、真浏览器或重启恢复，正式产品真实保存由 1389 已验证。

| 改动落点 | 理解并改变的事实 |
|---|---|
| data-services/contracts/datapack.ts | 可选数组、空集含义 |
| data-services/authoring/schema/current.gen.json | gen:schema 生成 |
| data-services/registry/registry-validate.ts | NPC 现有严格白名单，允许新字段并校验合法数组、ID、去重；属于声明合同而非 Controller 扩散 |
| data-services/registry/runtime-content-reference-rules.ts | 各成员加入已有 declared reference 关系；同一 collector 被索引/引用保护消费 |
| data-services/datapack/content-build.ts | 扩展既有 Pic 内容存在性检查，防止构建忽略新字段的坏引用；确实须涉及构建校验，而非运行执行或存储协议 |
| data-services/datapack/working-members.ts | 形状沿现有 Schema 检查，领域校验新增有效引用且防重复 |
| ui/workspace/neo-entity-pages.ts | 现有普通字段描述补 multiple，按基数渲染、提交单值/数组/可选清除，原 changeWorkingMember、source/revision 守卫不变 |

七个文件含生成文件与第二实验共用的页面文件，合计 23 行增、8 行删。未改 UIController、EditorApplication、Workbench、PackWorkingCopies、存储协议、Navi 核心、玩家状态。普通实体 documentFields 的键决定路由支持，值并非该实际 NEO 成员命令的字段白名单，所以实验无需改它的字符串值；真正许可来自 Schema 和现有命令。

**发现的维护陷阱**：第一版对整个新数组全部检查当前临时候选集合，导致保存、重新建立作者索引期间点击移除某已有 chip 被误拒；trace 确认 mounted=true、copy r2 正确，返回 Invalid alternate portrait reference。调整为核实新增引用，已有格式合法的原 ID 可保留/移除；重复和新增不存在仍拒绝。参考既有主题图片 beforeRefs 思路。此为实验字段本身的设计陷阱，未发现正式产品多选提交回归，不将实验补丁传播到共用组件。未来添加引用列表须裁定新增与保留/移除的语义，历史索引不能借当前值。

### B. 专业表达式编辑候选过滤

实际作者 fork 新建两条 Funclet (A、B)，从 NEO 打开 A 的「参数与计算」真实表达式编辑，切换函数来源。仅在 A 的 openNeoValueExpression 调用端通过原 choices port 对 funcletDefs 加“排除 A”过滤，资源、区域、设施及培养曲线调用不改变；展示与保存前核实均读取该 port。实际测试检验无 A、有 B，确认后 A 工作文件表达式引用 B、B 原字段不变。只需 neo-entity-pages.ts 的一行候选回调，不改专业工具语法、公共弹窗、控制器、合同、持久化。仅候选过滤，不宣称新增完整传递性递归检测或引擎规则。

### 与 R02 前同场景比较

两次实验均 2/2 通过，相同修改位置和规模。七个原文件完全相同。差别在 neo-value-expression.ts 的两个 import/call：R02 前专业工具依赖 Story 专属位置、名称，R02 后依赖 shared 的 openEditorDialog，不必理解 Story 业务。NaviQuery 与装配已分开，但两个增量分别复用字段 Navi 或表达式 choices，不触碰 query。**无法证明 R02 降低这两个增量的修改文件数**；实际收益为职责发现和非 Story 工具公共能力归属更准确、指南指向直接入口。R01 已提供共享多选，普通实体基数适配仍是首个真实多引用需求应做的小改动。未发现须重拆控制器、引入表单框架的证据。

完成实验后，当前修订的隔离副本 tsc --noEmit、check:schema、git diff --check 亦通过（未执行实验全仓/完整发行验证）；patch 和测试只保存在本机忽略证据目录与隔离副本。

## 5. 1391 · 遗留、风险、停止理由

| 风险/保留事项 | 级别与处置 |
|---|---|
| 正式采用来源权限、历史只读、失败写入保留、文件修订和回执 | 高价值边界；默认全仓与原生专项通过，无本轮发现需修的高风险问题。不能外推全部数据和竞态，真实丢失/越权优先立项。 |
| 旧 Story 特殊选择器、非文件和结构化 fallback | 中。R02 不能证实无消费者，保留查询/特殊分支，不作无依据删除；不复造旧 UI。 |
| 全套 Map/Pic/Story 专业交互长期资源压力、完整键盘/视觉 | 中。DOM/来源生命周期通过，未做全部原生逐手势/长期 stress；未来按实际功能或故障挑具体复验。 |
| 两个 X1 与两个性能 opt-in | 中低条件欠账。Linux 与已授权符号链接能力的 Windows 可补 X1；性能专项按需单独启用，不修改系统权限。 |
| 架构 review-only 提示、Vite 大块警告 | 低（未见新故障）。既存 Navi/directory、Map layers/workspace、Affector/effect、Story 引用关系、Map inspector 的混合 SCC 和较长文件没有额外重构。 |
| Afterclass 未提交规划、共享 ZIP/索引 | 并行项目状态，非产品基线缺陷；原工作区字节保留，负责人单独处理。 |

R01/R02 已明确服务与来源边界；本轮真实增量没有暴露须扩大重构的依赖、新保存职责。不存在符合本轮条件的正式产品修复必要性。建议结束集中架构治理，下一次开发优先使用 [[runtime-editor-and-project-checks|长期开发指南]]，不依赖历史正文或临时实验。

## 6. 证据、复验与回退

- 本机证据目录 .test-artifacts/r03-final-434294fe/：r03-static/results.txt 和各日志、r03-default-summary.json/log/result.json、r03-native-summary.json/log/result.json、r03-reconciliation.json、实验 final/trace2/old 记录、experiment-only.diff、r03-maintenance-experiment.test.ts（非产品）。忽略文件，不是干净检出依赖。
- 隔离检出 D:/dev/AronaClicker-r03-baseline-20261231-225134；实验 D:/dev/AronaClicker-r03-experiment-20261231-225134、D:/dev/AronaClicker-r03-before-experiment-20261231-225134（仅实验变更，未提交，不得合并到正式产品）。
- 复验：独立 clone，checkout 434294fe，npm ci，执行上文检查与默认测试。显式专项在单独 PowerShell 设置 $env:ARONA_TEST_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'（按实际路径）、$env:AC_TEST_ARTIFACT='r03-native'，然后 npm test -- 接 §3 九个文件的 tests/engineering-modularization/ 路径（均 .test.ts），再接 --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=.test-artifacts/r03-native-result.json。默认与专项环境切勿混计。
- 实验复盘可在独立副本应用证据 patch 和测试文件（禁止在当前产品树应用），npm test -- tests/ui/workspace/r03-maintenance-experiment.test.ts --maxWorkers=1 --reporter=verbose。patch SHA-256 bdd2c85812f284b0f7248fdfcbca80118881be6e8e23ba4fe9db1e6211831d6e，测试 4aa6297fdd61fa94b92f143fe4ef0f74543b0a55f861d967780d9625b1057e3f。
- 回退位：434294fe 可复现正式基线；85b6ada5 是准备提交前同产品源码；8be1a00a 为 R02 前。若后续须撤销特定实现，评估按逆序 revert 对应产品提交并复验，不重置仍存并行 Planner/Afterclass 的工作树。本报告与 1388–1391 记录作为后继范围化文档提交。**1391 后硬停止，待负责人验收。**
