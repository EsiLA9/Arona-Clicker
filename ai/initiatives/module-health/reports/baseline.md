# 0530 · 模块与文件关系基线

2026-12-14（北京时间），HEAD 为 e4e3276400dafc6a68fd2c1dc695cae747d6304b，GALHCG 修订 33。Node 26.7.0，TypeScript 5.9.3，Vite 5.4.21。观察对象为当前工作树，含已有导航改动（13 个 src 文件、2 个测试目录文件）及新增的 src/ui/workspace/single-tree.ts。每份输入以 inventory.tsv 的 SHA-256 为准。未修改产品、原有测试或地图。

## 主要发现

**0530-01 · 开发包入口未匹配资源，优先交 0531、0532 复核。** src/ui/main.ts 第 100、146、158 行动态加载读取器、发现开发包并把结果交给包库。src/ui/development/development-datapack-loader.ts 第 3–4 行的根前缀和 glob 从文件所在目录上溯两级，指向不存在的 src/datapack-dev。第 158 行将资源表传给发现函数。实际文件位于仓库根下 datapack-dev。probe-glob.mjs 对同一个入口使用 Vite 内存构建，外置数据服务，不加载项目配置。原样得到空对象，同时把两处前缀上溯三级后得到 16 个资源键，包括 README、ZIP 和展开目录内容。只改 glob 会留下解析前缀差异。此对照验证资源发现，未测整站启动、有效包数或重协调空列表对旧包的影响。后续用同一目录的 ZIP 与展开包在 /game 启动复验，并检查移除文件后旧包去向。

**0530-02 · 文件级静态运行依赖无环，类型耦合集中在 UI。** src 下 733 个非声明代码文件，去重后 1,799 条静态运行文件边，强连通分量中多节点环和自环均为零。加入 type 与 erased 后出现 16 组、136 个文件，最大组的 66 个文件均在 src/ui。交 0539 对照列、组件、控制器与宿主上下文的接口边界。真实反例为 src/engine/types/expression.ts 第 169、171 行内联引用 theme，theme.ts 第 1 行反向导入 Condition，两端均是类型，与运行初始化无关。采集时另用内存中相互引用的接口对及人工双向值图校验环算法。动态导入、事件反馈、调用递归及构建器优化不在静态环结论内。

**0530-03 · 现有架构检查无法替代消费者反查。** npm run check:architecture 已通过。它匹配相对路径，检查 Engine、数据服务、四个工作台文件和地图投影的指定禁区。deep.tsv 有 305 行跨 src 一级目录、落到子目录非 index.ts 的运行引用，包含合法装配和契约使用。它们是候选，不能直接算违规。fan.tsv 的最高入度是 src/arona-clicker/types/ids.ts（33），其中 Resource 是运行枚举，不能按目录名剔除。其次是 src/engine/core/tag.ts（28）及内容 def-factory/index.ts（25）。121 个文件无产品静态值入边，需查 HTML、按需加载、类型、测试和注册入口。例如 src/ui/main.ts 由 HTML 加载。新增 single-tree.ts 已被 controller.ts 与 entity-workbench.ts 直接引用，单看 HEAD 会漏掉它。

**0530-04 · 本地测试覆盖与受控文件存在差异。** tests 下 23 个跟踪文件，另有 401 个受忽略规则影响的本地 TS 文件。后者保留为 ignored-test，单独计数，不能据此断言干净检出具备相同回归能力。交 0543 核对测试来源与可复现性。旧工具还有四处类型路径未解析，分布在 tools/datapack-editor/ui/components 的 enum-options.ts、field-editor.ts，指向 ui 下不存在的 model 和 schema 目录。另外旧工具 io.ts 的 AronaClickerCore 模式无匹配，实际包目录为 base@1.0.3。engine-schema.sync.test.ts 的无扩展名导入在根 TS 配置下未解，scripts 中有同名 .mjs，需以实际测试解析器复核。

## 记录与取数

从 1,184 个跟踪路径排除 231 个过程、历史及说明文件（ai、docs、根 AGENTS.md 与 README.md）。保留 953 个，加入 1 个未忽略新源码和 401 个本机测试，共 1,355 个不同路径，缺失 0。依赖安装目录、构建输出和其他被忽略内容不进入基线。每个文件分配一个审查主责，按目录、文件名及入口职责初分。模块标签与主责可不同，例如 runtime-wiring.ts 属 Game Runtime，装配交 0531。混合职责的符号级调整由分项回填。scan 仅代表进入清单，非代码资产只采指纹和可见引用。

| 主责 | 跟踪 | 新增 | 本机补充 |
| --- | ---: | ---: | ---: |
| 0531 | 11 | 0 | 17 |
| 0532 | 209 | 0 | 24 |
| 0533 | 32 | 0 | 7 |
| 0534 | 90 | 0 | 60 |
| 0535 | 53 | 0 | 16 |
| 0536 | 35 | 0 | 27 |
| 0537 | 21 | 0 | 39 |
| 0538 | 62 | 0 | 70 |
| 0539 | 69 | 0 | 36 |
| 0540 | 126 | 0 | 61 |
| 0541 | 41 | 1 | 2 |
| 0542 | 103 | 0 | 39 |
| 0543 | 101 | 0 | 3 |

edges.tsv 共 7,769 行，其中 7,129 条指向清单文件，567 条指向外部模块，66 条指向事件名，7 条路径或模式未解。unresolved.tsv 另收 5 条事件名需运行输入才能确定的记录，共 12 行。模块引用按源码位置记录，symbol 为发起位置或模块，binding 为绑定文本或目标符号。外部包未展开。根 tsconfig 的 Bundler 解析配合 TS 单文件转译判断导入是否消除，显式类型单记，混合导入可同时记两种关系；同一文件多次导入同一来源时保留性按来源判断。HTML 和 CSS 只取字面引用，裸包、动态拼接、插件别名、运行期文件读写没有全面追踪。模块与任务矩阵分别见 modules.tsv、matrix.tsv，按来源角色、方向和关系去重文件对。测试、工具与产品可独立过滤。components.tsv 只有表头，mixed.tsv 提供含类型的对照组。

注入样本为 runtime-wiring.ts 第 216 行 wireGameInstance 把 eventBus、conditionSystem 和 effectEngine 传给 TriggerSystem，构造器把总线交给父类，再按 ON_KIND_TO_EVENT 分桶订阅。事件样本为 services/world/init-service.ts 第 241 行发布 initEntered，runtime/runtime-game-instance.ts 第 253 行订阅后使预览失效、重置训练并替换地图会话所有者。engine/core/event-bus.ts 第 75–80 行按类型派发并通知通配监听者。AST-name 记录字面调用，未证明所有同名事件都共用同一总线；动态订阅和别名仍需各模块补证。

node scripts/ui-callgraph.mjs --summary 扫描 262 个 UI 文件，输出 6,782 个定义、11,670 条可靠调用、8,988 条弱调用和 739 个 DOM 写入点。其统计单位是函数和调用点。本表记录文件关系，无法从高扇入推导运行耗时或刷新频率。效率与规则一致性留给行为审查。

## 重算与反查

在项目根执行以下 PowerShell。第一条覆盖本目录九张 TSV，第二条只在内存比较开发包路径。相同工作树连续执行两次采集，九张表逐个 SHA-256 相同。工作树改变时先按 path、origin 和 sha256 对齐输入，再按 source、relation、target 与 binding 比较关系，区分纯行号移动。归档或提交后注意 new 转 tracked，换机器时单独比对 ignored-test。

```powershell
$d = 'ai/initiatives/module-health/reports'
node "$d/collect.mjs"
node "$d/probe-glob.mjs"
$files = Import-Csv "$d/inventory.tsv" -Delimiter "`t" | Where-Object owner -eq 'task-0541'
$files | Select-Object path, origin, consumers
Import-Csv "$d/edges.tsv" -Delimiter "`t" | Where-Object { $_.target -in $files.path -and $_.source -notin $files.path }
```

反查时可替换任一主责编号。consumers 只汇总直接来源的任务号，取具体调用方需看 edges.tsv。跨模块复审以行级证据和当前源码为准。
