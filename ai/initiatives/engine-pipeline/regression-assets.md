# 0545 / 0576 · 历史回归资产接收入库（H1）

H1 只建立可对账的输入和干净检出门禁；H2/H3 才判定每一项历史行为该保留、迁移、修复还是退役。门禁通过不能证明未交付的历史测试都被审理，也不能证明业务专项验收通过。正式回归沿现行产品入口表达，不恢复旧编辑器、旧存档写口或退役合同。

## H1.1：可观察集合和目前的源树边界

| 来源 | Git 跟踪普通文件 | Git 跟踪套件（.test.ts） | 干净检出物理套件 | Vitest 实际发现 | 运行证据 |
|---|---:|---:|---:|---:|---|
| 490d93f0 · tests/ | 36 | 33 | 33 | 33 | 已收集；整套复演曾被工作进程中止 |
| 490d93f0 · tools/ | 39 | 12 | 12 | 12 | 实际执行；其计数不并入本地额外 386 |
| c2a105e2 · tests/ | 88 | 81 | 81 | 81 | 原生故障定向复跑 3/3；全量首次因环境未完成 |
| c2a105e2 · tools/ | 5 | 0 | 0 | 0 | 无独立套件 |

计数范围是这两个检出，不是使用者原有开发目录。基线的 Vitest 配置纳入 tools/**/*.test.ts，交付只纳入 tests/**/*.test.ts。Git 差分显示，原来 tests/ 下 33 套件路径保留、新增 48；tools/ 下受版本控制的 12 份旧工具套件已退出运行入口。后者不属于报告里未入库的 386 份。迁入现行工具链的行为另对照显式合同，不推定 12 组全部已被等价覆盖。

### 已跟踪而退役的 12 条旧工具路径（不混入 H2/H3 未到原件）

以下按实际旧断言分组，只建立入口映射，不冒充逐案等价验收：

| 原套件（旧 tools/datapack-editor 下） | 已看见的当下验证与仍未知处 |
|---|---|
| schema/engine-schema.sync、schema/datapack.schema、schema/tags-dump、schema/tags-field-kinds、schema/tags-model、validate/extra | 当下生成与严格内容边界落在 current-schema 及 Schema 演进约定；tags-dump 无断言，仅打印；tags-field-kinds 的第一例也只是打印字段种类，另一例验证旧模型新增空 ID。旧 UI 默认字段、动态引用和 Extra 诊断的逐条替代未证明；保留真实合法/非法内容目的，不恢复旧表模型。 |
| model/editor-model、ui/io、ui/project-layout | 当前作者区的包往返和文件布局由 author-roundtrip、current-project-layout、authoring-current-format 等验证。有实际拆合和旧输出模式拒绝；旧模型通用 CRUD/元资料撤销，以及目录、JSON、ZIP 原先共用的入口意图，要在当前格式与允许的直接产品操作中再判。 |
| ui/author-definition-query、ui/navi | 当前 content-query、working-content-query、author-navi 验证实际声明、出入边、游标、保留依赖闭合与写回目标；旧导航事件对象、枚举和候选展示存在不同 UI 合同，未把新测试数当成逐项等价。 |
| validate/operation-authoring | current-operation-authoring 已验证现行 ZIP 的六张表及嵌套引用、错误字段、场景推进条件；map-step/operation-step 验证实际动作，但旧代码编辑器 CRUD/导航择取并不自动证明保留。 |
交付树的 10 个 tests/engine/effects/ 套件已经被 Git 跟踪并被 Vitest 发现，但按目前忽略规则，一个**新增**同目录文件可能被挡在 Git 外。两条事实同时成立。不要据此把已跟踪套件从清单排除，也不要用 git add -f 批量吸收入库。清单的 tracked 字段来自 Git 索引；ignoredByRule 来自 git check-ignore --no-index（忽略规则是否匹配，不是跟踪状态）；physical 来自读取实际测试目录；discovered 来自锁定 Vitest 的 list --filesOnly --json；executed 只来自实际运行的 JSON 报告。物理存在、跑过文件的收集、跑过某项断言也不能相互替代。

本地独立验收正文报告：原 before-0559 的 tests/ 有 419 份（33 + 386），和交付合看为 467（81 + 386）；额外 386 套件按本地盘点为 233 过、153 失败，个案为 2,796 过、1,128 失败、8 跳过。七组是这 386 的子集，不另加 7；报告记旧基线 103/103，新版失败 54。未收到原件与逐项清单，**尚不可逐文件核实算术中的无重合假设、同名异版、辅助文件或个案归因**。这不是 1,128 个已确认缺陷，且不把旧基线 45 组中的 tools/ 12 个混入 419/467 的口径。

## H1.2：怎样接收和归并

在与开发目录分离的基线、候选副本中，只放入经确认可用的原件、其直接依赖和脱敏清单。若只有文本报告，按报告建立范围和待补记录，不伪造文件名或个案。先保存原文件 SHA-256 和原始报告，再改输入适配器或行为断言。输出根目录、实际存档、浏览器配置、截图、作者未公开资产和个人绝对路径均不纳入仓库或交付。原始 Vitest JSON 含完整文件路径和可包含测试输出，默认只保留在本地；分享前单独审查。

机读元数据一行对应 **一个版本的一条断言/行为**。保留输入原始归属；同名不同摘要当不同版本，相同摘要改名只是待复核的同内容，不能直接断言行为等同。重复参数用同一行为下的多个原始 caseOrdinal 对账，不能覆盖原始结果。有共同前置夹具失败时以一个阻断原因关联多个套件，不替未运行用例猜测结论。

| 字段 | 形式与归属 |
|---|---|
| cohort, sourceCommit, sourceTree, suitePath, fileDigest | cohort 取 before／delivered／local-history／replacement；Git 来源记提交与树，非 Git 原件必须提供稳定输入编号和摘要；路径统一用项目相对路径和 /，摘要对实际字节。 |
| caseName, caseOrdinal, fixtureDeps | 收集到的完整用例名和套件内序号；fixtureDeps 是相对路径与文件摘要列表，区分普通文件、合成夹具、运行器/浏览器要求；无法收集时记套件级，不枚举猜测。 |
| beforeResult, candidateResult | 值可为 passed、failed、skipped、not-discovered、collection-blocked、not-run、unknown；各记录输入编号、配置/锁文件、运行编号。没有报告不写 skipped。 |
| firstFailure | 脱敏后的最早失败点（加载、断言、环境、故障、未知之一），实际与预期、相对文件和代码定位；后续级联失败不算独立原因。 |
| currentEntry, behavior, class, owner | 现行用户入口与调用者；行为要能说出写入、首次资格及观察结果；分类为 still-valid、product-regression、fixture-migration、contract-retired、blocked 或 unknown；owner 指责任领域与 Task。 |
| replacementTest, evidence, decision | 现行路径、用例和原案覆盖映射；原证据与新证据分别有参考编号及运行快照；decision 附裁定依据、尚缺条件、下一步。证据不足不能填已退役。 |

若一个原文件依赖五处 helper，可在 fixtureDeps 记录必要五处，不因它们不是 .test.ts 而把它们当作套件或忽略。辅助依赖重建为小型可复现夹具时，记录适配前后的输入及不变量，必须保持同等或更强的可观察结果。H2/H3 统计分别保留“原资产条目”和“合并去重后的根因／现行行为断言”，不设保留原文件数的目标。

## H1.3：干净检出检查和交付

对准备用于交付的**已提交**候选，建立新的独立检出，不复制工作区额外测试、旧夹具和个人数据。按 package-lock.json 安装依赖，并要求真实需要的浏览器环境显式可用，再运行：

~~~sh
npm run check:regression-assets
# 保存 JSON：不用 npm 命令的头部消息污染输出
node scripts/regression-assets.mjs --inventory
# 执行通常的项目测试入口；这里同时要求清单中的每个套件至少有一条实际执行的断言
npm run check:regression-assets -- --run
~~~

默认检查发现与跟踪，不执行用例；已被忽略的本机套件、未跟踪文件、找不到源文件、未被 Vitest 收集的套件都属于阻断。--run 在发现一致的前提下，要求干净已提交的工作树及 tests/ 下无未纳管辅助文件，再通过现有 run-tests.mjs 执行测试。每次生成独立目录 .test-artifacts/regression-assets-*/，inventory.json 汇总相对路径、文件摘要和实际执行情况，vitest.json 是未经脱敏的原始报告；既有 latest.log / latest-summary.json 仍会被下一轮运行覆盖。连接退出失败、报告缺失、已发现但完全未执行、Vitest 留下 pending（未完成/未裁定）断言、清单外有执行结果或工作树被测试改写均不通过。部分平台条件跳过保留为 nonExecuted 供 Q3 对账，**不会**被当作已覆盖；是否允许须由专项验收裁定。这个门禁不能替代干净检出，尤其不能证明当前脏目录不会隐含读取其他路径的资源。

原版或已有历史运行可用当前脚本的清单导入选项，只读对账：

~~~sh
node scripts/regression-assets.mjs --inventory --root /path/to/checkout --report .test-artifacts/local-vitest.json
~~~

--inventory 无论发现多少历史差异都只列数据，不执行其中任何测试用例（Vitest 正常解析指定 checkout 的配置）；--report 的结果只是导入、并未证明与当前文件字节相绑定，不能用来代替 --run。若过滤了一部分用例，未执行的文件应留下缺席；不得归为已退休。

测试资产新登记只增加已审查的具体文件或专用目录下受限的源和最小夹具，不无条件解禁 tests/ 和 .test-artifacts/。正式纳管需在干净检出有正反夹具、能复演且无本机额外文件。H1 附带的定向测试用临时 Git 仓库真实运行文件发现，负对照含一份 Git 忽略而 Vitest 发现的测试，以及一份已跟踪、Vitest 未收集的测试；另独立验证报告缺助手与部分跳过不会误记为实际覆盖。

## 复演结果

- Linux x64、Node 24.24.0、Vitest 2.1.9；基线与交付分别从已检出的精确提交全新复制，按各自锁文件安装。旧镜像缓存缺失时 npm 临时改用官方 registry，锁文件、版本和完整性边界不改。可用浏览器是 Chromium 131.0.6778.0。
- 基线 490d93f0：39 个 tools/ 受控文件中有 12 份可执行套件，15 日前一轮独立交付证据也区分了 45 与 33。本轮 45 组真实收集。首次全量 43 组通过、1 组失败、1 组未完整报告，303 用例过、1 失败、30 未报告；系统默认 Chromium 包装器找不到真实可执行文件（127），旧 r1-regressions 测试进程触及默认堆上限。换有效 Chromium 后原生作者文件 IndexedDB 测试实际通过，旧 r1-regressions 另行提高堆上限仍只完成 14 例，30 例待执行，运行器报 worker 意外退出（本次没有可靠的进一步原因）。其 JSON 顶层 success 为真，但现行 H1 检查仍能识别 30 个 pending；不能合并两次结果冒充一次全绿。
- 原交付 c2a105e2：81 组真实收集。默认环境整套 77 组通过、3 组失败、1 组未完整报告，426 用例过、3 失败、30 未报告；三个失败均为上文错误 Chromium 包装器，另有同一旧回归套件的 30 个未完成（OOM）。在同一干净原交付改用实际 Chromium 131 单独重跑三个原生套件，3/3 通过。没有把两轮合并宣称一次全量通过；原交付先前报告的 459/459 属于它指定的环境与运行。
- H1 门禁负对照 2/2，TypeScript 无诊断，Task 一致性通过，文档检查与 c2a105e2 逐行相同 203 条历史路径诊断，没有新增。全量推荐在有足够内存的机器按正式接受环境单 worker 运行；当前云先核实浏览器可执行实际版本，并参考原试验为 Node 明确提供 5120 MiB 堆上限，而不是把环境错误混作产品回归。
- H1 第一份干净检出 b971d97f：82 组跟踪、存在、发现一致；真实 Chromium 明确完成原生检查，但默认堆和云侧并行条件下运行器报告实体树界面一例超时，旧 r1-regressions 35 个断言未完成，门禁以非零退出，记录 425 用例通过、1 失败、35 未报告。它是「文件都发现仍不可放行」的真负对照，不报作 35 个行为回归。
- 最新 H1 源码 561c6eeb（树 b06d3446）的干净克隆按 5120 MiB、单 worker、真实 Chromium 重跑，82 组跟踪、存在、发现一致；81 组完整通过，426 例通过、0 失败、35 未报告。上次实体树示例的超时未复现；仍有一份旧 r1-regressions 的 worker 意外退出，门禁逐一归为 35 个 pending 后非零退出。本轮没有可靠证据认定 5120 MiB 再跑的退出原因；不能以诊断为由把这次结果写成全绿。分段定向复跑用于缩小影响面，不替代最终 Q3 的整体运行。

## H1 / Q3 共同修订：旧 R1 单文件改为独立收集

此处 R1 是既有作者工作台测试组名，并非本次验收报告的「首次区域旅行」反例。原 r1-regressions.test.ts 有 42 条 Vitest 注册语句，其中两处 it.each 各生成两例，共 **44 个用例**。原文件摘要为 e6aa5d0cded4ed47f68e1f2438cb269ca31c22ae986e4a630c6b966bd073857f（SHA-256）。在同一机器两份干净候选中单文件 worker 分别留下 35 个未完成；5120 MiB 环境仅能证实进程意外退出，不能据此断言产品泄漏，或把曾完成的 9 例当成整组成功。

必须保持这 44 项可执行，而不是增大所有测试的超时、屏蔽断言或引回旧接口。按原始测试职责改为独立文件，保持同一目录深度、Happy DOM 配置与每条测试原有注册名称、参数、执行输入及断言。生成前后以 TypeScript AST 逐条比较注册语句整个源码，42/42 字节逐一一致，未重写测试正文。所有文件共用原有四个帮助函数、服务接线和原 afterEach，不创建通用新框架。每个文件由 Vitest 独立收集，每个收集文件持有各自的 DOM 和测试寿命，避免一次持续累积阻断其他职责的用例；用 Q2 另证产品实例资源有无泄漏。

| 路径前缀后的文件 | 用例数 | 保存的原行为 |
|---|---:|---|
| working-declarations.test.ts | 8 | 文件定位与冲突、自动保存、原物理 ID、未切换 Registry、无效 Click 诊断 |
| entry-pool.test.ts | 4 | Area/Entry 条件、激活回放和身份、后续和奖励、具体被动池及附件 |
| world-forms.test.ts | 3 | Init、Area 双向边与揭示、Spot 费用与升级 |
| story-forms.test.ts | 5 | 效果列表、选择、演出、旅行和 Operation 作者工作文件 |
| adoption-failures.test.ts | 4 | 候选续接失败、双包固定、禁用包失败确认、工作台端口缺失 |
| file-persistence.test.ts | 4 | 实际编辑保存并应用、分片、Directory 跨文件撤销、字段归属 |
| document-lifecycle.test.ts | 6 | World 标签与恢复、关闭后台目录两种方式、文档及 Explorer 切换 |
| layout-recovery.test.ts | 4 | 草稿恢复、标签位置、失败时还原顺序、扫描器占位恢复 |
| pack-recovery.test.ts | 6 | 继承元资料、迟到保存分支、覆盖失败、库同步和空工作台入口 |

~~~sh
npm test -- tests/engineering-modularization/r1-regressions- --maxWorkers=1 --minWorkers=1
~~~

当前允许入库的旧用例数量保持 44；只改变套件文件边界，H1 的全量发现由 82 增为 90（-1 +9）。历史报告的旧路径及计数仍指当时版本，不作为当前发现断言。重新合验必须运行上述全组与同 SHA 的干净全量，而不是把此前的分段诊断拼成一轮全绿。

### 分组后的实跑及一个仍待复核的限时用例

- 固定源码 4e9cf2da、树 870cefad。全新独立检出按锁安装后，90/90 受控套件存在、跟踪、被 Vitest 收集；TypeScript 与原文档诊断差分检查通过（无新增）。首次全组定向执行 8 文件 40 例通过，file-persistence 的 worker 离开，4 例未报告。把该文件单独重跑后其他三例完整通过，剩下的「auto-saves real World and Story fields, applies on Workbench exit and boots the exact applied version」在原 20 秒上限超时，且无其他断言失败。此前对 35 个未完成原用例分段执行也是 34 例通过、仅此一例超时。以上不是同一轮 44/44 或同一轮全量通过。
- 在未提交的副本只提前释放测试中的首次冷开夹具，原计时仍超时。再在临时诊断副本记录各阶段耗时并允许该单例完整跑完，23.623 秒下所有断言通过：首次采用 4.038 秒、首个冷开完成 5.742 秒、创建目录 10.746 秒、下半程编辑前 12.443 秒、最终冷重开前 23.361 秒、重开断言结束 23.518 秒。记录证明这次确实继续前进，而非某个挂死等到上限。诊断文件已删除，提前清理试验亦已撤回；正式分组仍保留原 20 秒、断言和测试输入，不能把这条诊断当作常规门禁放行。
- 若综合候选在低并发、足够资源且同一 fixture 下仍只剩这个 timeout，考虑对这一条跨多个工作台周期的集成观察给出有证据的单例预算，或按已明确的生命周期节点完善试验夹具。不得关闭测试、放宽具体动作的断言或统一提高其他所有测试上限。最终通过状态仍由综合候选的常规记录决定。

### 可独立取用的一条预算修订

该增量只把「auto-saves real World and Story fields, applies on Workbench exit and boots the exact applied version」的一条 Vitest 总等待预算由 20 秒改到 30 秒。原 20 秒在未改断言的正常运行中实际触发；另外一次刻意放开诊断上限的隔离执行完整走完、23.623 秒，所有断言通过。这个场景连跑工作台输入、保存失败、采用、跨文件写入、再次采用与冷重开；它是生命周期集成测试，不是 20 秒的产品性能基准。

这一行不更改命名、运行入口、夹具、输入、任何断言、各阶段 vi.waitFor、故障注入或其他测试的预算。超出 30 秒仍失败，套件失踪、跳过及部分执行仍由原 H1 门禁报告。单例诊断只支持此增量的理由，不替代综合候选重跑；如综合树在原 20 秒可靠通过，可不取这项可选增量。
