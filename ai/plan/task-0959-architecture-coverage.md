# Task 0959 · 全量文件对账与外围 TS 边界

状态：待验收

## 1. 任务目标与范围

逐条说明原文件及新增文件的去向，补齐所有前组未覆盖的 TS 边界。

## 2. 当前实现

coverage.md 含产品、测试、声明、原型、脚本、工具与根配置。文件在前七组会被拆分或移动，部分任务是同一文件的不同责任片。

主责索引 0959 共 37 条。基准路径样本 `prototypes/afterclass/art.ts`、`prototypes/afterclass/atlas.ts`、`prototypes/afterclass/conversation-ui.test.ts`。关联验证样本 `tests/tooling/archive-docs.test.ts`、`tests/tooling/engine-repairs.test.ts`。

## 3. 目标设计

给出全量文件去向及新增文件归属，补上漏审的模块。产品与外围工具独立分组，原型和测试不反向进入正式装载。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。用 0889 工具和 Git 变更核对 1175 条基准路径、当前新增和未跟踪源码。标记保留、修改、迁移、拆分、合并或删除及对应任务。工具配置、声明、测试和原型按用途核实，检查生成源与输出边界。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-convergence/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0958，只以本项实际消费的既有成果为前置。检查基于全批实际最终工作树。保留原始口径与新增精确口径，注明差异。禁止凭局部抽查宣称全仓验证通过。

## 6. 验收标准

基准每条有可查决定，现存每条有归属，拆分和合并可双向追踪。报告缺失和重复数及具体原因，不能把新增文件漏在基线外。输出本目录 file-coverage.md 或等价可读索引。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 用 0889 工具和 Git 变更核对 1175 条基准路径、当前新增和未跟踪源码。
- [x] 基准每条有可查决定，现存每条有归属，拆分和合并可双向追踪。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

2026-12-25，基准 Git d645bce8 原始 TS/TSX/MTS/CTS 共1175条，对照原始 `architecture-foundation/coverage.md`：1175条唯一、无未分配/重复/非基准路径。沿各组不可变提交（b1796308、ceab8bc7、a9d3b7bd、533657ef、da80fa60、1ea99b26、b5e4e04b、9bc9a98d）及当前实际工作树复算，保留中间阶段新建后退休的源码。

- [[ai/initiatives/architecture-convergence/file-coverage|全量双向文件索引]]：每个基准路径记录原 Task、原位保留/修改/拆分/退休、实际变化组及后续路径；每个当前路径记录唯一主责、原始责任来源或新增验证、Git 实际变化组。机器可读 `file-coverage.json` 保留逐文件 SHA256、正反向关系、真实符号及源码行；`file-coverage-decisions.json` 为逐路径明确判断，不按目录/文件名猜任务。保留路径仅指相同字节，不把 Task 完成、结构核查或引用存在声明成逐文件行为测试。
- `scripts/architecture/file-coverage.mjs` 直接读取 immutable Git blobs 和 `git ls-files --cached --others --exclude-standard`∩实存，不遗漏未跟踪的 TS。独立调用0889 atlas 对齐目录扫描；两套路径集合不完全相等、重复来源/主责、退休目标缺失、无记录 Task、核心改名符号不存在、产生从产品到外围 TS 依赖时退出非零。全74个 Task 的记录存在与状态单列，状态不代替验收。已实际删除一个新 TS 决策构造隔离负例，命令退出1，准确报告 `new TS has no decision: tests/tooling/architecture-atlas.test.ts`（`.test-artifacts/0959-missing-decision.log`）。
- Base 内容文件、src声明、tests、16个 afterclass 原型（独立 main/vitest）、 scripts 源和 `.d.mts`（工具接口声明，不混入产品）、tools/node-graph-ui-demo 及根 Vite/Vitest 配置均计入；现存独立扫描与 Git 集合完全相等，src→非src TS 类型/值/动态内部连接均为0。未把非TS生成 JSON、缓存、受忽略测试快照误列为源。原始两个退役文件分别追到0915直接领域目录与0943无消费者旧工厂；G8五个中间 UI 装配退役另列，保留真实 controller 组合入口。
- 可重跑：`node scripts/architecture/file-coverage.mjs` 生成两张完整路径表及实际原/新声明符号对照；`node scripts/architecture/file-coverage.mjs --check --assert-current` 严格校验清单与当前源码指纹/归属。新增脚本本身是 `.mjs` 非TS，无需伪造一个 TS 条目；验收范围仍为原基线四种扩展。
- 独立外围检查范围只包括依赖、源/产物界限、任务记录与文件归属。真实回归、性能、原生浏览器及发布检查由对应各组或0961记录。本次最终扫描不得外推为任一业务分支的实际通过。
- **最终冻结证据（d047973b）**：`git diff d047973b -- '*.ts' '*.tsx' '*.mts' '*.cts'` 为空；重新生成后 `--check --assert-current` 退出0。最终 1422 条（249 新、2 原始退休、5 中间退休），74/74 Task 记录，1105 条声明符号证据，0 漏项/重复/产品至外围 TS 反向依赖。源清单摘要 `fdf963b461b7845eff2f78a0b4eb41216afb18e78d06b9ed469a7b5c3af2dd8f`。仅任务状态和 Git HEAD 元数据改变不使源清单失效；记录路径/施工记录段仍严格核验。两份临时报告反证：只改任务状态和 HEAD 的 `--report ... --assert-current` 退出0；改一条 TS sourceSha256 的报告退出1，提示 stale source/lineage。相关日志 `.test-artifacts/0959-final-coverage{,-check}.log`、`0959-doc-only-check.log`、`0959-stale-source-check.log`；真实 product 未修改。
