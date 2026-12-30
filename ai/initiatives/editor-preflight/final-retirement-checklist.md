# 1280 · 集中退役候选与最后门槛

## 基线和决策边界

产品修订 `bd3037a7`，`87bde22b` 为前轮证据，`072d26cf` 为本轮计划。至本轮仅计划及审计文档变化，无产品代码改动。保留 Afterclass 的并行开发。先看 [[ai/initiatives/editor-preflight/verification|1277]]、[[ai/initiatives/editor-preflight/protocol-consumers|1279 逐符号消费者]]，原 [[ai/initiatives/editor-retirement-readiness/retirement-decision|1262]] 的放行建议以本文件为准。旧协议的弃用不授权写/删用户磁盘、旧浏览器原文或现行工作稿。

## 精确候选表（均未执行）

| Task | 路径/符号 | 去向与必须保护的真实行为 | 执行依赖及复验 |
| --- | --- | --- | --- |
| 1263 | `ui/story-editor/persistence.ts` 旧 envelope 与 `load/save`、`ui/runtime-editor/persistence.ts` 旧 draft `load/schedule/flush`、`ui/utilities/legacy-authoring.ts` 旧键 helper | **可退出专属协议**（需授权）。不得调用 discard helper，不以删除原文或清空挂起为退役。保留 `document-session.ts` `prepareTransition` / `inlineText.finish` / composing 检查、当前 `AuthorViewSave` / 文件回执；旧 save 若被旧面板调用，先确认现行输入收集已独立或与纯旧面板一起处置。 | 1279 控制流核实；每一步重跑 `neo-story-pending-input`、`author-persistence-isolation`、`r1-regressions-file-persistence` 及隔离浏览器旧键哨兵/真实保存失败重试。 |
| 1263 | `runtime.ts` `retireLegacyAuthoring` / `fileOnlyAuthoring` / `checkLegacyPackWrite` / `legacyRuntimeWriteBlocked`；`runtime-ui-host.ts` adoption formal/session-only；`package-library.ts` `savePack`，`pack-working-files.ts` | **先拆分/保留** 正式采用的精确记录范围、authorFiles owner、拒绝整包覆盖、临时会话权限、作者库不可用时明确失败。不能简单删掉或恒置开关。旧直接写入口跟消费者一并退。 | 独立写/历史/未采用反例及临时态；核查 `getEditorPackSources` 当前、epoch、撤权；复跑 `author-unadopted-source` + 1277 正式 A/B 旅程。 |
| 1263 | `pack-storage.ts` `openGameLibrary`、旧 `loadWorkingCopies/saveWorkingCopy`、非正式 v7 upgrade `work:` 范围删除 | **旧专属协议候选，现行存储保留**。正式 `(true,true)`、v1 不进入旧删除分支；不可更改构造或 DB 版本触发历史清理。作者 revision/file/root/receipt/recovery stores、事务和失败重试不动。 | `author-pack-indexeddb` 实机条件打开 + IDB 原生失败/重试与冷读；不操作历史数据库。 |
| 1264 | 所有声明/配置 Provider、`openAuthorDeclaration`、`settingDocumentSeed` | **保留并核签**。打开≠可写，严格按正式采用 packRecordId/table/key/source revision；只读和不可用不能混作成功。 | 1278 证据补齐后才核签；实写与冷读、历史只读、采用切换、删除保护、Story 试播、ZIP 导入/导出；缺项只补受影响工具。 |
| 1265 | `EditorLayoutState.neo`、`setNeo`、NEO按钮、`supportsNeo`/旧模式白名单 | **拟退出视觉分派**。保留实际栏宽、实例恢复、viewChoice、网络/文件来源、玩家 Next 与编辑器视觉无关设置；不清整键，不影响未确认输入。 | 1264 核签以后；验证游戏→工作台→编辑→返回/冷重载及专业页，独立提交。 |
| 1266 | `editor-application/documents.ts:154` runtime-draft Provider；`runtime-editor/actions.ts` `runtimeRecoverySessions/runtimeEditorRecoveryItems/prepareRuntimeEditorRecovery/flushRuntimeEditorDraft`；`recovery-tree.ts`、`world-browser.ts:319`、旧 Classic Story/World 投影/路由 | **先拆现行职责，再退纯旧 UI**。正式 `runtimeEditorRecoveryItems` 已明确返回空，仍有注册和非正式宿主；1263 退出协议后、1266 移除路由前保持明确拒绝。若不能证明中间提交，调整同批退出范围须另行确认。当前 Story/Entry/目录/演出、工作副本/Map/Pic/World、条件和 DSL、删除保护继续使用。绝不能按 controller/actions/view 文件整体删除。 | 1265 后验证真实入口、旧路由不误开其他版本、导航/关闭/未确认输入/回执保留；用 `author-version-provider-targets`、`author-linked-story-navi` + 1278。 |
| 1267 | 旧专属动态 class、入口和 CSS | **仅无消费者候选，逐项缺证审查**。保留 `neo-document-shared.css`、当前 Story/Entry、游戏 Codex/图片/Map/主题及通用组件；不能把共享类按名字剔除。 | 1266 完成后 grep 静态/动态选择器、1265–1266 浏览器截图对照。 |
| 1268 | 仅已废弃协议的测试/指引/类型 | **精确退出**，现行保护的测试换真实当前入口，不能跳过或弱化跨版本、引用、旧键或回执断言。 | 检查剩余 `legacyAuthoringRetired/fileOnlyAuthoring/runtime-draft` 及 `save/persist/flush` 消费者；测试日志实记。 |
| 1269 | 正式入口与综合验收 | **保留并验证**。跑独立全仓静态/回归，恢复、旧键零读写删除、真实 /game 回执/ZIP、页面状态与视觉结果。 | 1263–68 逐门槛之后执行；人工验收仍归负责人。 |

## 中间版本约束

每次只提交完整、可验证的职责。1263 不以空实现骗过旧路由；保留明确拒绝行为直到 1266 退出，或者先因依赖未解除停下再提调整。进入下一阶段先记录本轮提交为回退点；阶段出现回归，只修当前变更，不重置主工作树。任何此前审批拒绝仍然有效，不能改道重试。现行草稿恢复不可通过删除数据或清空挂起来证明成功。1279 两轮定向测试 23 通过、2 条件跳过、0 失败；1277 的 337 文件、1590 通过、17 条件跳过属于未退役版本，不能代替退役完成后的复查。

## 最终放行判断

1278 最终 Edge 复验：36 声明 + 3 配置均按实际 owner/目标/Provider/当前 revision 打开且具有真实编辑控件；6 个缺证分类均完成实际写入、原生 IDB 回执、关实例重开和冷读；1 个普通内置包只读对照，1 个未采用同 Mod 副本明确拒绝。正式采用来源、原运行地图、世界进度身份未变。见 [[ai/initiatives/editor-preflight/writable-entry-verification]]。1279 已核对各现行职责所有者与关键调用链；两轮 23 通过、2 条件跳过。未重跑未变化的完整 1277，也不宣称退役后通过。

**建议仅申请 1263 的精确旧协议退出授权**，严禁整模块删除。混合职责有已知保留位置和具体的复验方式，但不得把“已有拒绝行为”当成删除之后必然仍拒绝。仍存在使退役延期的条件：不能保证 1263–1266 中间提交的安全时先暂缓相关符号；不能保持谨慎的 DB 构造和原文不受影响时暂缓该动作；任何拒绝仍有效，不可重试旧方案。1264 核签之前不实施 1265–1269。未对全部嵌套字段实写、条件跳过项未执行、未开展退役后物理退出验收；此为前置证据而非负责人的手工验收。

本文件的任何候选不是删除许可，1280 交付硬停止，1263–1269 未实施。