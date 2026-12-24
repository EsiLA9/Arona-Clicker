# Task 0918 · 文档身份、版本、历史与保存

状态：待验收

## 1. 任务目标与范围

让编辑、版本查阅和迟到的保存结果都指向正确文档。

## 2. 当前实现

author-file-versions、author-view-save、author-editor-history、author-save-conflicts 与 pack-working-files 共同参与文档操作。

主责索引 0918 共 31 条。基准路径样本 `src/ui/controller/controller-author-adoption.ts`、`src/ui/workspace/author-declaration-controls.ts`、`src/ui/workspace/author-diagnostic-review.ts`。关联验证样本 `tests/engineering-modularization/author-action-receipt.test.ts`、`tests/engineering-modularization/author-editor-history.test.ts`。

## 3. 目标设计

用原文档身份统一来源版本、查看位置和改动归属。展示版本与可写工作稿分离，保存结果落在发起文档，切走后仍可接收。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追一条加载、修改、撤销、异步保存、关闭和冲突恢复路径。把控制器散落的版本判断和回执处理迁回现有文档服务，保留历史和失败恢复。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0917，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

三态切换重进仍记忆，历史态不写。切换中保存、冲突、失败重试、关闭脏文档逐项核对，旧回执不覆盖新工作稿。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追一条加载、修改、撤销、异步保存、关闭和冲突恢复路径。
- [x] 三态切换重进仍记忆，历史态不写。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成原文件/诊断/采用工具端口与回执改接，待负责人验收。

- 原 pack-working-files、pack-working-definitions、author-diagnostic-review、controller-author-adoption 直接导入与转发 UIController 的链路退出。新增 workspace/author-file-actions.ts 显式文件打开/Modal、反馈、保持 Runtime 未提交稿及精确导航能力，诊断只持有 openExact 与 Modal；controller/author-file-actions.ts 负责组合真实端口与绑定 this。源 copy 和 revision 仍由 RuntimeWorkbenchPort 提供，不从 UIController 或整份 game 查询。Story 以构造注入 authorFiles 接入，实体工具与维护页以各自宿主能力接入；旧历史草稿查看只收 Modal。开发诊断仍懒加载。作者采用端口单独保留选中版本、目录/运行 revision、配置 CAS ticket、保存锁、持久采用成功/失败、恢复和反馈，不持有完整 workbench；维护工具按 record/configuration revision + 当前 view 门控 mountReport。
- 原原始文件/定义字段显式 save 与修改后触发保存 → 既有 AuthorViewSave：exact ActionTicket 与来源 copy，当前 observer 同时核对 dialog、可写状态、路径/选中地址、copy identity、record；拒绝历史版与过期视图通知。读取状态查询与 subscribePersistence 也以此身份重新核对，避免迟到结果写入关闭/历史视图。关闭仍把已受理 copy 交存储序列，不取消工作稿；已有 saving/checking 不重复提交，需重试时用同一 action retry。既有 author-editor-history 的 undo/redo exact ticket、author-save-conflicts 的 compare +明确选择、新旧副本隔离和 author-workbench-close 的 close plan 保留，不另建写队列，不把关闭视图当应用到游戏。
- 三种声明版本的选择身份仍由现有 AuthorContentSession + contentId 和 AuthorDeclarationControls（view generation、session 与 active provider）持有；原始文件工具只支持同路径原版和 current，没有虚构 trial，历史 textarea 仍只读且阻断冲突/撤销/保存入口。AuthorFileVersionSelection 仍按原 incoming request/version/record/path/current input 判定并经确认后才替换当前整文件，读取不是写入；不改变原生保存方案和工作稿路径归属。相关 provider 迁出由 0919–0924/0926 实际消费，不把宽对象简单改名。
- 533657ef 隔离 baseline 6 文件 48/48 通过。施工后 native diagnostic-review 14/14（含实际保存两次并核实持久 head 单次增加、准确诊断位置、过期拒绝、取消不写、真实撤销）、working-declarations 8/8（含错误 autosave 可重试、文本编辑不等 blur），document lifecycle 6/6。在隔离工作树完整回归中 file-persistence 最初 3/4，World+Story 自动保存／采用／重启大用例在并发负载下 30 秒超时，非断言；不宣称全量通过，待单独复跑。浏览器专项 author-integrated-buttons/author-pack-indexeddb 的所有调用点已改最小端口或实际适配器，但未在真实 Chrome 运行。
- 未验项：全仓类型检查曾只剩并行 StoryEditor preview 迁移临时错误，本片无报错；最终组末统一重查。UI 负责人三态实际体验、持久重启与冲突场景仍须看独立测试与负责人验收。

组末独立工作树快照实际结果：13 文件选中，11 通过／1 失败／1 环境门控跳过；96 个用例通过、1 超时失败、1 跳过。author-view-save 7/7、author-editor-history 9/9、author-action-receipt 19/19、author-file-version-selection 7/7、author-diagnostic-review 14/14、author-save-conflict-choice 1/1、r1-regressions-document-lifecycle 6/6、working-declarations 8/8，含真实 IndexedDB 持久回执与失败重试。sole failed 为 r1-regressions-file-persistence 中 30s 的 World+Story autosave/adopt/restart 超时，不改变时间阈值掩盖问题；其余 3/4 通过。author-receipt-native 由自身浏览器环境门控跳过。证据以 .test-artifacts/0917-0918-after-isolated-summary.json 的独立执行为准，不用并发公共 latest.log 的互相覆盖结果。

同一独立快照单独重跑此前超时用例：npm test -- tests/engineering-modularization/r1-regressions-file-persistence.test.ts -t 'auto-saves real World and Story fields' --maxWorkers=1，1/1 通过（同文件另外 3 个用例按名称过滤跳过，原联合执行已通过）；原 30s 阈值未修改。合并证据为列出的 97 个执行用例均曾在该快照通过，1 个浏览器原生回执用例环境跳过；首次并行负载超时如实保留，不表述为单次 97/97 全绿。
