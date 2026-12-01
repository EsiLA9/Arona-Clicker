# Task 0456 · M04-B 作者内容与运行应用交付索引

状态：进行中

本页跟踪派生 Task。施工者领取一个独立编号并在其正文登记进展。全部子项的交付证据以各 Task 和 [[ai/plan/m04-b-authoring-delivery-ledger|按消费者交付台账]] 为准。拆分前的完整规格、原裁定及实际施工记录保存在 [[ai/plan/record-0456-before-split|0456 拆分前记录]]。其中的旧版兼容、历史导入和待裁定口径已由下面的裁定更新。

## 仍有效的交付合同

- 作者操作统一从 `/game` 高级编辑器开始。包的原始留档、唯一可写工作副本与最近成功的运行快照承担独立职责。候选只是本次固定输入，Workbench 标签保存地址和视图状态。
- 文件可以保存语法错误和无法形成类型值的中间输入。结构化视图只编辑可定位的声明，应用只接收通过校验的固定组合。作者建议及目录由文件派生，游戏 Registry 由明确应用生成。
- 关闭时等待已固定修订的保存，按需全量重建并恢复页面内检查点。运行组合的持久化以整套成功应用快照为单位。部分继续沿用已实现规则。
- 现行交付只支持当前数据格式。历史草稿统一导入、三方合并、旧字段自动迁移和历史空 Click 豁免退出范围。仓库中的内容与夹具改成当前结构，错误来源给出位置和恢复入口。原始留档、当前工作副本恢复、当前格式运行回退和当前有效的旧 UI 消费者仍各自按合同处理。拆分不执行清档或删除本机资料。
- 已用工作副本的包只从文件写入。尚有当前消费方的旧控件按归属逐项接管，无法安全接管时使用只读或已有通用文件入口。局部热写、运行回填和增量构建暂停扩展。独立试播继续使用固定输入。

## 已有交付

0450–0455 已结项。0456 已经交付文件定位与修订写入、基础表单、防冲突的待修正输入、固定组合应用、应用失败整套回退、重启回读与未启用包保存失败的显式继续。最近的应用切片为 `6e6788a`，当时 6 个文件、128 项定向测试通过。这里登记已完成的成果，各子 Task 只承接可验证的剩余缺口。

## 施工顺序

1. **先交付公共读写样本。** [0457](task-0457-author-working-project-read.md) 用现有定义弹窗读取工作包和物理声明，[0461](task-0461-author-field-autosave.md) Step 1 用原地址编辑健康分片并回读。通过后迁作者资源入口。[0480](task-0480-author-current-format-only.md) Step 1 同批清理公共解析，当前格式验证在公共写入合入前对齐。[0464](task-0464-author-apply-finish.md) 返回游戏与 [0479](task-0479-author-legacy-write-guard.md) 写资格可分别推进。
2. **接资源和共用控件。** 0458、0459 先交按来源打开和失效，0460 再接搜索、引用和诊断。0461 完成已有消费者自动保存后，0462 收口集合、字段冲突和撤销，0463 验证真实跨文件命令。0473 的条件与引用 Step 优先接 Entry 和 Area，效果及资源选择 Step 随后交给奖励、费用和升级。领域逻辑按实际数据结构保留。
3. **按实际 Step 迁控件。** Story、Entry、IAS 和 Directory 各自沿已可用的公共能力交付。单声明编辑可以先验收。确实要联动多个文件的 Story 改 ID、Entry 跨表、Area 双向邻接和 Directory 同级排序按 0463 组织。上线前用 0479 验证该包的旧写入口已隔离。
4. **清理与集成。** 0481 按调用关系清掉失去消费者的旧写口。0482 在真实 `/game` 汇总端到端证据，缺口交回有归属的 Task。

## 资源操作归属

| 操作 | 源码入口与归属 |
| --- | --- |
| 通用新增、删定义、改 ID 和选择目标文件 | `pack-working-definitions.ts` 的 `data-working-new-path/new-table/add/remove` 与 ID 输入，由 0463 核对唯一性、引用边界和同包写入 |
| Story 新建、内容复制、改 ID | `createStoryInMod()`、`copyStoryIdentity()`、`changeStoryId()` 归 0459 Step 2。删除草稿仍是旧草稿操作，作品删除用通用定义入口 |
| Entry 的现有创建、跨表转换、ID 与删除 | `authoring-view.ts`、`entry-activation.ts` 和 Story 控制器的 `data-authoring-add` 归 0470，池反查与成员变更归 0472 |
| IAS 的现有创建、删除 | `data-runtime-editor-new-definition/new-spot/delete-definition/delete-spot` 分别归 0474、0475、0477。现用只读 ID 遵循原边界，文件级 ID 操作走通用路径或已有明确领域规则 |
| Directory 创建、移动、移除和归档 | `data-directory-create/action` 归 0478，选择包、已有文件和定义后才提交 |
| 标签复制与声明失效 | `duplicateActiveResource()`、`duplicateWorldResource()` 是打开另一视图。0458／0459 核对同来源删除、改名、失效及其他来源仍可打开 |

## 派生 Task

| Task | 路线 | 交付切片 | 依赖概览 |
| --- | --- | --- | --- |
| [0457](task-0457-author-working-project-read.md) | P1a | 用工作文件读取物理声明与分片诊断 | 可直接开工，与 0480 Step 1 协调 |
| [0458](task-0458-author-world-resource-open.md) | P1b-W | 从作者文件打开未启用的 IAS 资源 | 0461 Step 1 |
| [0459](task-0459-author-story-directory-resource-open.md) | P1b-S | 从作者文件打开 Story、Entry 和 Directory | 0461 Step 1。Story 改 ID 使用 0463 |
| [0460](task-0460-author-search-reference-diagnostics.md) | P1c | 让作者搜索、引用及诊断定位到源文件 | 0458、0459 的打开 Step |
| [0461](task-0461-author-field-autosave.md) | P2a | 统一普通字段与 JSON 文件的自动保存 | 0457，合入前核对 0480 Step 1 |
| [0462](task-0462-author-structured-field-conflicts.md) | P2b | 统一集合编辑、待修正输入与跨标签撤销 | 0461 |
| [0463](task-0463-author-multi-file-commit.md) | P2c | 验收同包跨文件的复合提交与撤销 | 0462 |
| [0464](task-0464-author-apply-finish.md) | R1 | 收口返回游戏的修订展示与失败处理 | 可直接开工 |
| [0465](task-0465-author-click-validation.md) | R2 | 统一普通 Click 文案的作者诊断和应用校验 | 0457、0464 |
| [0466](task-0466-author-story-operations.md) | E1a | 迁移 Story Operation 节点及动作列表 | 0459、0460、0462 |
| [0467](task-0467-author-story-travel-nodes.md) | E1b | 迁移 Story Transfer 与移动节点 | 0459、0460、0462 |
| [0468](task-0468-author-story-click-options.md) | E1c | 迁移 Story Click 的选项及入口交互 | 0459、0460、0462、0465。条件使用 0473 Step 1 |
| [0469](task-0469-author-story-inspector-presentation.md) | E1d | 迁移 Story Inspector 的表现与演出 | 0459、0460、0462 |
| [0470](task-0470-author-entry-activation.md) | E2a | 迁移 Entry 接取、重读与触发条件 | 0459、0460、0462。条件等 0473 Step 1，跨表跨文件等 0463 |
| [0471](task-0471-author-entry-outcomes.md) | E2b | 迁移 Entry 奖励、限制与后续动作 | 0470 文件绑定、0473 效果 |
| [0472](task-0472-author-entry-passive-pools.md) | E2c | 迁移 Entry 抽取池成员管理 | 0459、0460、0470。仅实际跨分片命令使用 0463 |
| [0473](task-0473-author-ias-shared-controls.md) | E3 | 复用作者引用、条件、效果与资源量控件 | 0458/0459 的打开、0460、0462 |
| [0474](task-0474-author-init-business-fields.md) | E4a | 迁移 Init 的费用、起始剧情与揭示 | 0458、0460、0473 |
| [0475](task-0475-author-area-topology-access.md) | E4b | 迁移 Area 的拓扑、进入条件与揭示 | 0458、0460、0473。双向跨分片等 0463 |
| [0476](task-0476-author-spot-payment-upgrades.md) | E4c | 迁移 Spot 的支付和等级升级 | 0458、0462、0473 |
| [0477](task-0477-author-spot-functions.md) | E4d | 迁移 Spot 的功能、揭示和卡池 | 0458、0460、0462、0473 |
| [0478](task-0478-author-directory-commands.md) | E5 | 完成 Directory 资料与可恢复结构命令 | 0459、0460、0463 |
| [0479](task-0479-author-legacy-write-guard.md) | M2a | 封住已接管包的草稿、包库和热改写口 | 可直接开工 |
| [0480](task-0480-author-current-format-only.md) | M1 | 移除旧作者格式解析与自动迁移 | Step 1 可并行，Step 2 使用 0479 的证据 |
| [0481](task-0481-author-legacy-writer-exit.md) | M2b | 删除失去消费者的旧作者写路径 | 领域控件交付、0479、0480 |
| [0482](task-0482-author-game-browser-acceptance.md) | M3 | 验收高级编辑器的真实浏览器全链路 | 0460、0463、0464、0465、0481 |

编号只表示登记顺序。每项在对应 Task 记录提交、真实消费者、采用的数据地址、验证、旧入口的去向及下一消费者。行为回归按读写、领域与应用就近组织，使用 `npm test -- <测试文件> --maxWorkers=1` 做定向验证。换人时从单个任务正文开始，蓝图用于定位相邻职责。最终验收完成后再关闭本索引。


逐 Step 提交允许各自结项和复测。本次补强后直接从 0457 的定义弹窗施工，按 0461 Step 1 移交写入证明。
