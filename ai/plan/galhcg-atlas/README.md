# AronaClicker 的 GALHCG 地图：先找职责，再找文件

这份地图回答两个不同的问题：**我想理解某项行为，该从谁读起？我手里的这个文件，又属于哪项职责？** 前者走概念卡片，后者走文件总账。它不是目录树换一套颜色。

- **[完整层级与概念卡片](catalog.md)**：9 个根模块，含各层在内共 42 个模块、189 个概念。每张卡有陈述句说明、文件入口和有关的上下游。
- **[架构反思与整改次序](reflection.md)**：哪些边界已经有效，最值得继续减负的是哪一处，怎样以一条真实操作验收。
- [逐文件主责](files.tsv) · [非代码及排除清单](exclusions.tsv) · [46 条可直接定位的跨层关系](flows.tsv) · [静态依赖表](module-dependencies.tsv) · [历史断链修订表](old-anchor-changes.tsv)。
- 交给 GALHCG 的差量在 [updates-r33.json](updates-r33.json)。[graph.json](graph.json) 是可以从空库重建同样结果的完整快照；两份不是先后都执行的步骤。

## 调查的是哪个项目？

项目注册 ID 是 `aronaclicker`，登记根与工作树均为 `D:\dev\AronaClicker`，分支是 `dev/editor-framework`。调查起始提交为 `3424392e`；期间本地提交 `6bb49cf2` 只更新 `ai/plan/task-0669-review-docs.md`，未改源码。图和 [覆盖回执](coverage.json) 记录后一个提交与逐文件工作树内容指纹。使用当前源码和 GALHCG 修订 33 作为输入，不用旧任务状态猜现况。

原库有 184 个实名节点、188 条关系、262 个文件映射（164 个不同路径）。候选保留了全部 184 个实名节点，在其上补了 47 个；现有 229 条语义关系、1,232 个映射。一处旧路径已消失，另有 55 处字面定位失效（不含消失文件中的定位）。本次既复核了这些定位，也重写了概念摘要。尤其不要再读到「两种钱包余额相加」「在线 SessionService 负责最多八小时离线补算」「设施经理触发生产树重建」这几种过时解释。

## 九个入口

|根模块（唯一主责文件数）|它回答哪个问题|先看哪张卡|
|---|---|---|
|Application（29）|哪些东西只在候选实例上发生？什么时候开始对玩家生效？|Application Startup、Runtime Reconstruction、实例写入授权|
|Authoring（46）|我编辑的是哪份声明、哪个文件、哪个修订？|PackWorkingCopy、声明版本选择、作者候选与有效声明|
|Authoring UI（160）|编辑器怎样找到这份声明、显示哪个版本、谁能提交？|EditorWorkbench、Editor Explorer、版本选择与写入能力、剧情引用选择|
|Content（168）|几个包如何合成有效定义？作者写的内容从哪里来？|PackSource、Registry、数据包领域合同、基础包编写与发行来源|
|Engine（83）|条件、产量、触发和效果怎样运算？|ConditionSystem、GameNumSystem、TriggerSystem、EffectEngine|
|Game Runtime（192）|哪个玩家、哪轮游戏、哪个钱包或剧情请求真的变了？|领域状态下的 Resource Balances、Story Sessions、MapRun、Operation Run|
|Game UI（64）|玩家看到了什么、点了什么？谁给出最终结果？|Area Map UI、Shop Workspace、Story Workspace、玩家提示与主题配置|
|UI Infrastructure（133）|一次刷新还能更新这个栏位吗？主题、焦点和滚动归谁？|UIUpdateDispatcher、Workspace Column Lifecycle、Focus and Scroll Preservation、Theme Projection|
|Engineering and Verification（215）|内容怎样发行、什么脚本或测试能提供反例？|发行内容同步、浏览器验收与性能探针、内容与采用回归|

文件数按主责相加为 1,090。目录名不等于根模块。例如，`src/data-services/datapack/author-last-runnable.ts` 的主责是「声明版本选择」，不是「所有 datapack 文件」；有些文件给多张卡提供证据，但总账只算它一次。

## 六次实际阅读：从使用者的动作追到写入点

### 1. 作者将「上次可运行」切回当前；为什么两个版本不会同时被改？

[声明控件](../../../src/ui/workspace/author-declaration-controls.ts) 读取来源、提供当前显示选择与操作资格。[AuthorContentSession](../../../src/data-services/authoring/author-content-session.ts) 用包记录、纪元和声明键区分同名内容。两者保护的是一个声明选择，不是把整个编辑器变成历史界面。真正准备游戏时，[compileAuthorCandidate](../../../src/arona-clicker/runtime/runtime-author-candidate.ts) 对选中的历史声明施加覆盖；`effectiveAuthorCandidate` 再按链接结果筛掉没有成为有效来源的声明；`authorLastRunnable` 只为按 current 身份进入结果的声明产生相应记录。它不是「用户在游戏里跑到了这一幕」，也不是「用户看过这版文件」。对照 [上次可运行的存储接口](../../../src/data-services/datapack/author-last-runnable.ts)。

### 2. 点击返回游戏；游戏是就地改了几个表，还是交给新实例？

[启动入口](../../../src/ui/main.ts) 调用 `bootAdoptedSession` 后才创建 UIController。[runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) 的 `activateGame` 检查预期所有者和提交是否忙，激活候选的写入资格、撤回旧实例资格，然后替换当前所有者。[createPreparedGame](../../../src/arona-clicker/runtime/runtime-installation.ts) 只对候选绑定定义、图片和可选检查点，出错释放候选。持久采用头与进度槽在 [AdoptionStore](../../../src/data-services/datapack/adoption-store.ts)。所以「作者文件已经写好」「候选能装起来」「玩家正在使用它」是三个可分别核对的事实。

### 3. 同名资源算哪一轮？离线回来为什么不是模拟了一遍历史？

[resource-balances.ts](../../../src/arona-clicker/state/resource-balances.ts) 先查有效资源定义，得到 Global 或 InitRun，再定位唯一本轮或全局余额；陈旧的归属不能用作当前地址。[游戏装配](../../../src/arona-clicker/runtime/runtime-wiring.ts) 给条件和产出使用这条资源读取。停放后，[offline-window.ts](../../../src/arona-clicker/services/world/offline-window.ts) 划定归属、时间、余数和可选策略；[offline-production.ts](../../../src/arona-clicker/services/world/offline-production.ts) 使用冻结产率、整 tick 数、余额及容量计算结果；[applyOfflineProduction](../../../src/arona-clicker/state/state-mutation-service.ts) 校验并提交。看 [offline-compression.test.ts](../../../tests/engineering-modularization/offline-compression.test.ts) 是读算法用例，不等于这一轮重新跑过它。

### 4. 一个区域移动触发剧情；已移动是否就表示剧情已开播？

[区域命令](../../../src/arona-clicker/services/world/area-map-commands.ts) 处理移动，[CommandCommit](../../../src/arona-clicker/runtime/command-commit.ts) 组织提交；[StoryService](../../../src/arona-clicker/services/story/story-service.ts) 的 `processCommittedStarts` 另行尝试启动。已入队、等待、须显式重试与正在播放不是同一状态。要查「为什么跳过第九个请求」，看扫描预算、队列及 `explicit-only` 判定；不要先改 [Story Workspace](../../../src/ui/components/story/story-workspace.ts) 的可见状态。可从 `story-effect-pump.test.ts`、`area-travel-commit.test.ts` 分别看这两个边界的断言。

### 5. 关联剧情、Flag 和反向调用为何要跟着所选声明变化？

[故事控制器](../../../src/ui/story-editor/controller.ts) 读取会话选择、运行包代次和工作副本修订，组出分析输入；[author-story-analysis.ts](../../../src/ui/story-editor/author-story-analysis.ts) 构建实际项目索引；[关联剧情导航](../../../src/ui/story-editor/linked-story-navi.ts) 在选择窗复用目录树投影。来源、选择器和跳转显示无需合成另一个三栏编辑器。要排查「同 ID 但提示错了」，先查来源和修订，再查树投影，不要先改灰色样式。

### 6. 切换标签后，异步响应还可以画到哪里？

[EditorWorkbench](../../../src/ui/workspace/editor-workbench.ts) 维护工具、文档提供器和放置，目录位置由 [editor-directory.ts](../../../src/ui/workspace/editor-directory.ts) 投影。[UIUpdateDispatcher](../../../src/ui/update/ui-update-dispatcher.ts) 检查请求的页面和目标；[栏位宿主](../../../src/ui/workspace/workspace-columns.ts) 处理栏位实例、重用、焦点和滚动。文件是同一个不代表刚才那块 DOM 仍是当前目的地。`editor-theme-proof.mjs`、`ui-ownership-proof.mjs` 在图中属于**验证工具**，不是生产控制器。

## 覆盖分母与例外

清单读取 Git 的受版本控制文件和未忽略的新文件，核对磁盘当前字节。排除本次图谱交付子目录本身。在 1,507 条路径中，1,090 个代码或工程配置文件有且仅有一个主责。按用途切分：游戏与编辑器源码 791、内置内容/定义工厂 63、开发/作者源/诊断入口 30、工程工具和配置 32、浏览器探针或夹具 12、自动化测试或夹具 162。这个统计不把测试及演示冒充可从产品入口直接运行的功能。像 `src/arona-clicker/content/gameplay-b` 这样的可编写示例明确保留其用途；独立、不进入现行产品的旧 `tools/node-graph-ui-demo` 则列名排除。

其余 417 条在 [exclusions.tsv](exclusions.tsv)：文档 323，封存历史 2，发行资料/内容数据/资源 51，生成 Schema 1，旧原型 5，其他非代码资料 35。未跟踪且被忽略的历史私有测试、构建输出、第三方依赖和缓存不属分母；没有打开旧档案冒充现行内容。

**有一处覆盖不能报成 100% 原生直达。** GALHCG 对已跟踪文件也会检查项目忽略规则，17 个真实测试返回 `path_excluded`。它们都在 [native-exceptions.tsv](native-exceptions.tsv) 中，分别挂到「作者与工作台回归」「引擎与跨域回归」两张卡。1,073 个其余代码/配置路径有直接原生映射；另外一个不是代码的清单路径承接这 17 个例外。概念主责总账没有孤儿、重复主责或悬空边；这不是声称 1,090 个文件的运行行为都被逐个验收。

## 如何复核与维护

在项目根运行下列命令。原生验证使用本机已安装的 GALHCG，其临时数据库只包含本项目，不联网、不改正式登记库；它会把验证回执写回本目录。

```powershell
D:\dev\GALHCG\.venv\Scripts\python.exe ai/plan/galhcg-atlas/atlas.py check
D:\dev\GALHCG\.venv\Scripts\python.exe ai/plan/galhcg-atlas/atlas.py verify
node ai/plan/galhcg-atlas/inspect-imports.cjs
```

[原生回执](native-verification.json) 包含两种验证：从空库执行 1,692 项操作；另在修订 33 的隔离副本执行 1,308 项增量。分批操作后，节点、来源映射和有向关系逐项相同，外键检查为空；项目识别、关键词搜索、概念查文件、关系查询、文件反查和按符号读代码也都实际调用。临时库的修订号是试演结果，不是正式服务的新修订号。**正式库仍是修订 33。** 已有库如需采用，应使用增量并在第一批先确认仍是修订 33，各批传上批回执的 revision；不能把从空库创建节点的整图投向已有库。若版本已变，先鲜读差异，不重置库。

增补时，先确认是稳定业务概念还是现有概念的一个文件。在 `specific-rules.txt` / `semantic-rules.txt` 中声明主责；关键关系放进 `verified-edges.txt` 并给出真实路径和符号。对照登记库 r33 时可用 `atlas.py build` 重建候选；基线已变时它故意停止。用 `render-catalog.py` 重建人读版。这个目录的工具不接管正式游戏构建、不更改业务测试。