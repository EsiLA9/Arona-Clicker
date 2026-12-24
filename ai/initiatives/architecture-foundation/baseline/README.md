# TS 架构审计基准 · b1796308

基准由 b1796308daea81670ababd5aca2b7be8748257f6 的 Git archive 在隔离目录中生成；未读施工中的工作树源码。原始 917 口径完全复现：产品 TS 非声明文件 917，全仓 TS 家族（含声明）1175，值 SCC 2、混合 SCC 21，最大 UI 102、Engine 32。按基准物理行定义，第九/第十名为 runtime-game-instance 与 registry；map-effect-receipt-validator 1705 行，列为下一优先对象。这与用户早先网页按行/规模排名的顺序不同，不更换口径强行追齐。

- report.md：简单可读摘录、十个最大文件、可定位环路、跨模块边数量。
- atlas.json.gz：完整机器可比审计，包含每文件行数、直接扇入/扇出、函数/方法与类规模、整对象转交候选、逐边来源行、导入类别、符号绑定、目标模块和 SCC 成员/内部边指纹/一条证据环路径。
- doc-errors.txt：基准 check:docs 的 193 条实际错误原样记录；全部 R3 源码路径失效（docs 142、ui-style 51），包含重复项，按原输出逐条保留。

## 复跑

在仓库根执行：

    npm run report:architecture
    npm run report:architecture -- --compare ai/initiatives/architecture-foundation/baseline/atlas.json.gz
    npm run check:architecture
    npm test -- tests/tooling/architecture-atlas.test.ts --maxWorkers=1

默认审计输出在 .test-artifacts/architecture/atlas.json 与 report.md；--out 可切换到隔离目录。复算旧提交时将 Git archive 解压到 .test-artifacts 下独立目录，链接现有 node_modules，再使用当前审计工具的 --root 指向快照，--revision 填原提交，--out 指向独立输出。JSON 可用 gzip 解压；--compare 同时接受 JSON 或 .json.gz，两边模块身份均为相对路径而非工作机绝对路径。基准文件应保持不变，不用新的工作树数据覆盖它。

## 统计定义及排除

- 文件扫描涵盖 .ts、.tsx、.mts、.cts（含 .d.*），排除 node_modules、dist、web-dist、coverage、.test-artifacts、.git 及符号链接目录；统计物理行，不计文件结尾额外的空行。类按具名/匿名 class 节点统计，方法包括构造、普通方法、getter/setter；有函数体的 AST 源码跨度包含箭头函数、回调及嵌套函数，因此函数数量并不等于顶级业务入口。产品、测试、原型、其他工具独立分图，并保留全仓图；分图不含声明，all 包含声明。跨分区调用仍在完整边和扇入/出中。
- 使用就近仓库 tsconfig 与同一份 TypeScript 解析器解析模块（包括路径 alias、目录 index 和扩展名）。显式 import/export type、逐成员 type 标记和 import type 节点算作类型；未标 type 的 import/re-export 即使编译器可能消去也保守算值。混合语句同时参与值和混合图；声明文件中的边只算类型。动态 import 单列，不混入静态值图；包含动态的完整 SCC 另列。带 query 的实际资源文件及其他非 TS 模块单列。未解析相对路径/已知 alias 显式报告，不把它当库。计算表达式形式的动态加载无法静态解析，报告 nonliteral，不猜目标。外部包/平台模块不入内部 SCC。
- legacy917 图只含 src 非声明文件、相对路径静态 import/export；产品全图还含 alias、import type 表达式、require、动态边（按各自类别）。扇入扇出按不同目标文件去重，不按语句数；包含动态边，valueFanIn/valueFanOut 单列静态值边。SCC 内边指纹按源文件、目标文件、依赖种类和导入语法记录，不以易变化的行号为身份；来源行始终另存以供核实。
- 整对象转交是审查线索：调用中裸传 this 或 controller/game/runtime/context/services/state/registry 等命名对象均记录，并不等于判定信息泄漏，不自动作为失败条件。跨层规则是已知目录职责的显式约束，不能从文件名推断任意模块的全部职责。高扇入或高扇出只提示复核，不一刀切限制合法基础类型和装配工厂。

## 增量保护

现有 check:architecture 继续执行原静态边界与 UI rawGame AST 检查，并叠加真实 TS 解析：静态值环一律失败，契约反向引用、基础层向高层实现、旧既定跨层边界的新边失败，输出具体源文件和来源行；合法纯类型 SCC 只作审查提示。旧已不存在的 engine/image 两个入口豁免已删除。历史混合环指纹、既存反向依赖仅留在 scripts/architecture/ratchet-baseline.json（与不可变的完整审计分开）。

每组完成后可运行：

    npm run report:architecture -- --compare ai/initiatives/architecture-foundation/baseline/atlas.json.gz --prune-ratchet

只有这条显式维护命令会收缩当前豁免，且只取原豁免与实际残余的交集；它绝不自动接受新增边，若存在新阻断则拒绝写回。提交中必须审查该 JSON diff。混合环新增边、超 1000 行产品文件只报警。更细的函数 100/200 行、类方法数、扇入扇出等可从完整审计筛选。最终仍需领域行为回归与实际入口验收，静态结构报告无法证明事务或调用顺序正确。
