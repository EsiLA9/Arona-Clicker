# Task 0574 · 增量构建与删除传播

状态：待验收

## 1. 任务目标与范围

编辑一句对白无需重新解析全包，结果始终与完整构建等价。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

## 2. 当前实现

Story 与 Spot 已有局部热改，直接修改 Registry 不能证明作者引用、覆盖链和诊断同步。

- `src/data-services/authoring/authoring-project-index.ts`，直接引用见 `src/data-services/datapack/pack-release.ts`
- `src/data-services/registry/registry-story-mutation.ts`，直接引用见 `src/data-services/registry/registry.ts`
- `src/data-services/registry/registry-spot-mutation.ts`

## 3. 目标设计

按阶段区分缓存输入。解码看文档内容，局部分析还看规则版本，链接还看依赖集合与顺序。删除必须沿旧边传播，新增定义要唤醒以前未解析的引用。

编辑、移动、删除和覆盖反转生成受影响集合。先在隔离结果中计算，再按请求身份一次发布。无法界定影响时走唯一完整入口，禁止另写一套简化校验。

## 4. 施工方案

以 0558 同一处理函数替换平行热改解释。测试环境逐次对照全量，生产只提交一份结果。缓存按工程和修订释放，禁止旧结果迟到覆盖。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0572-engine-measure|0572]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

千文件改一句只重解必要正文；补回缺目标、移除顶层、改变顺序和改坏再修复后，对照定义、顺序、来源、边和诊断。给出冷热成本及峰值。

定向回归从 `npm test -- tests/engineering-modularization/content-incremental.test.ts tests/engineering-modularization/authoring-project-index.test.ts` 开始。

## 7. 工作项

- [x] 实现正向变更和删除失效闭包。
- [x] 提供逐步差分及关闭后缓存引用释放的对象计数；不当作浏览器堆测量。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15，先完成可独立验证的解码、局部分析和发布边界。相对声明模板只记表、键、相对指针和局部问题，重新绑定本代来源；连用同一正文不会沿用旧路径。验证固定来源与完整文件向量后，`content-build-lane.ts` 缓存当前发布所需的 JSON 文档。证明键由记录、不可复用记录代次、规范路径和文件版本组成。缺版本、清单不全、重复来源或可变目录退回现有读法。任何时候至多一个构建在处理、一个最新请求待处理；中间请求不再消费正文，关闭后也不发布。发行和工作视角分别持有各自的槽。

用 1000 份含可见对白的合法 Story 证明：冷读/解码 1001 份含清单；重建所有文件对象、只改一句且文件版本前提成立时，实读及解码都只有 1，结果与完整构建逐项一致，另从真实 Base 加载严格验证。当前链接阶段仍以同一函数重算完整选择与绑定；已测上层撤回、未命中补回、坏文件恢复、改变启用顺序和相关位置。未用旧图补边。七个新增测试覆盖迟到、发布检查重入、无证据、I/O 恢复、关闭和租约，不把上下文不明的链接失效假报成局部重算。

这不是整个 0574 的交付。下一步由工作会话提供有证明的文件向量与规范字节入口，再接到 0561 的当前报告；正式候选与发行路径待 0559/0560 装配和保存凭据稳定后验证。真实存储是否仍需枚举或取回所有 Blob 句柄与本地只解码一份正文分开统计。

### 真实接线与优化止点

- 工作报告：宿主 openWorkingContentQuery 按调用冻结选择序与工作来源，由 WorkingContentQueries 独占 ContentBuildLane。工作键由记录 ID、持久记录代次、工作会话和逐文件变更版本提供；它不是以工作对象地址、同名包或整个目录时间戳作为读缓存键。权限不足、关闭或新发布不让旧游标改指新稿。
- 正式采用：PackageLibrary 签发实际目录对象对应的只读文件 pin。savedAuthorProjectInput 只接受从该 owners 读回且冻结的精确证明；同名、拼装头、调用者克隆、另记录、另快照不共享解析。adoptedBuildLane 与工作读取分属不同缓存。拦住旧候选后仍由 buildContent 产生唯一严格链接结果；原已安装报告不受工作变化影响。
- 产品纵向已见：r2 只改一个正文时正式报告记录解码 1，r3 移址并改单一清单时记录解码 2；此前旧工作票被拒绝。工作从新位置读 17、发行固定 r2 得 13、运行 r1 得 10，可以同时成立。采用 r2 不暗存 r3。测试中直接读取活动报告只为测数，不新增任何公共原始报告访问口。
- 不将这组计数解释为只访问一个 IndexedDB 记录。pinAuthorFiles 会列修订清单并取得对应 Blob 句柄；命中仅避免重读正文并重复 JSON 解码/建立相对模板。正式发行是其自己的固定源读与构建，未验证可使用热工作缓存。关闭单个 lane 会放弃其缓存与待发布结果，实际堆峰值/留存需另做对照。
- D3–D5 暂时保留完整链接/严格校验：遮蔽角、次序变化、负依赖、跨源绑定与来源证明都沿正式函数生成，未启用依边裁剪的局部链接器。差分断言全量真值；它并不证明局部跨源链接已交付。状态保持进行中，不以可复验的解码收益替剩余算法工作签收。

### D3–D5 决策证据：允许按原语义整段重算

固定种子 574 的 100 步比较在每步用新文件对象重建固定源；暖支由同一 ContentBuildLane 保留精确证明，冷支完全不用该缓存。每一步先按独立期望核验：名称与数值相同但获胜来源换了、下层被遮蔽的键删除后首插槽位仍发生移动、有效目标完整消失且未命中需求留下可诊断的位置、坏文件不拿旧版本修补、移动与恢复到了真实路径、同记录 ID 新代次清空旧证明。然后逐项比较声明/来源/顺序、候选、出入边、诊断、严格结果和 PreparedContent 的真实物化表。没有为比较而开第二套产品解释器。

本批的 **真实正文+清单读取/解码 910 对 3880**，暖支仍做了 100 次规范链接、70 次严格物化，30 次无可安装结果。活动 lane 单槽、最多保留 41 份可证明已解码文档，关闭后 0、没有当前报告、再发请求不执行构建。这是持有对象计数，不是堆持有字节或浏览器中的全部所有者证据。采样开关 ENGINE_INCREMENTAL_PROFILE=1 输出同一进程按暖后冷顺序的统计。一次目标命令实测在同一云进程，暖 P50/P95 约 1.704/6.618ms，冷 2.753/7.358ms；活动时进程 RSS 305786880 字节、heapUsed 152675792 字节（生产源以 ed241f6a 为准）。数据只是此合成夹具的数目、不是 GC 后内存、生产延迟或同机交错八格对照。

```sh
ENGINE_INCREMENTAL_PROFILE=1 NODE_OPTIONS=--max-old-space-size=5120 npm test -- tests/engineering-modularization/content-incremental.test.ts tests/engineering-modularization/content-project-input.test.ts tests/engineering-modularization/working-content-query.test.ts --maxWorkers=1 --minWorkers=1
```

若后续测量证明整段链接是实际瓶颈，先做**唯一规范链接器的读取证据**，而不是接一个新旁路：

1. D3 的编辑点是 content-link.ts 的 orderProjects/selectDefinitions 以及 definition-catalog.ts 的本代地址装配。证据要同时含参与贡献、表策略、首插槽与最后有效行、依赖排序和新旧完整性；同值同键不能替代赢家、顺序或来源。
2. D4 的编辑点是 reference-index.ts 的 definitionRequests 与 createReferenceIndex：目前只把没有外部查找的请求模板放入弱缓存。要进一步省事，必须将实际 find(table/key) 的所有调用和零结果读入按作用域保存的私有 watcher，同时追踪外部上下文和值版本。runtime-content-operation-references.ts 收到的上下文集合、AreaMap/Map 的局部上下文、选择链和覆盖的位置是实输入，不得只按引用字符串签名。旧边不是读取集，不能用于下代报告补洞。
3. D5 的编辑点是 content-build.ts 的 validateDatapacks/Registry 末段检查；按错误是否依赖其他表、资产/用途和完整性拆出签名，再评估是否值得复用。如果无法证明读取闭包，使用目前已验的全量路径。不可把旧安装句柄、运行索引、玩家状态或较宽松的检查结果放进优化缓存。

该轮交付的是可复验的来源复用和完整删除传播；未实现按跨源键细粒度再链接，也没有给这个尚未发生的优化提前计算收益。
