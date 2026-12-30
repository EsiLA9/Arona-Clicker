# 1279 · 旧协议消费者与现行职责

基线：产品 bd3037a7，交接 87bde22b，计划 072d26cf。本次只调查源码、重跑既有隔离测试，不改变产品代码、数据库版本或用户存储；所有下列退出建议均须等 1280、负责人授权及正常审批。1242 的 [[ai/initiatives/author-persistence-isolation/consumer-inventory|消费者表]]、1257 的 [[ai/initiatives/editor-retirement-readiness/retirement-inventory|退役表]] 是历史详查，不代替当前调用核对。

## 启动、存储、权限

| 文件/符号 | 当前调用与效果 | 退役判断 |
| --- | --- | --- |
| ui/main.ts:156 retireLegacyAuthoring；runtime.ts:194–200 attachAdoptionStorage, 798–800 fileOnlyAuthoring | 正式启动及临时产品会话先设置 file-only；正式挂载作者库再设置。直接构造旧测试 runtime 默认 false。 | 须先拆分防护与旧协议读取；不能把布尔值全设 false。 |
| runtime-ui-host.ts:77,91–97,125 | author 端口暴露旧模式状态；采用端口要求 persistent session 或非退役且 workingCopies.available，区分 formal / session-only。 | 保留正式及临时会话边界，不为清退旧字段而无条件提供采用能力。 |
| runtime.ts:2240–2260 getEditorPackSources | 仅正式采用记录，当前 record epoch 与采用记录匹配，任一缺失/失效则全空；不把临时试播或待采用配置合并入引用范围。1716–1722 preview/open、1816 等写保护沿用该范围。 | 保留精确记录过滤、来源撤权及写保护。 |
| runtime.ts:1707–1708 openPackWorkingCopy; 3012–3032 hasFileAuthoringOwner / needsAuthoringApply / checkLegacyPackWrite / legacyRuntimeWriteBlocked | 旧整包工作副本及旧直接写入必须当前正式采用且可写；fileOnly 下拒绝旧整包写。当前作者文件和已存在的工作副本不能被旧写入口覆盖。 | 如删除旧 caller，则精确删入口；活跃保护模块不能整体删除。 |
| data-services/datapack/package-library.ts:862–869 savePack | authorFiles 或 editing 且 store legacyRetired 时拒绝聚合 savePack，防止绕过文件保存。其余合法用途如包元数据须逐项区分。 | 保留保护或让对应入口消失，不允许退役时恢复整包直写。 |
| data-services/datapack/pack-storage.ts:128–129,148–171 | 正式 openGameLibrary 唯一生产构造 true,true，版本1。非采用模式旧构造默认 false,false（v6）；retire && !adoptionEnabled 的升级才 v7，并在 upgrade transaction 删除 work: 至 work; 旧键范围。未发现产品当前执行此删除。 | 禁止为了退役制造数据库升级、清键或改构造参数。旧删除分支如确实无消费者，可以精确退出；不运行该分支证明退役。 |
| pack-storage.ts:618–626 loadWorkingCopies/saveWorkingCopy | retired 时只返回空/明确拒绝。现行 author-* stores 保存、历史、修订及回执在同模块。 | 可以退旧专属接口；保留现行事务，不删除整个 storage / contract。 |
| ui/workspace/pack-working-files.ts:20–72 openPackWorkingFiles | 当前统一作者文件路径优先；无法使用作者存储且已退休时明确报错，未退休才原始 ZIP/生成旧工作副本流程。 | 旧 fallback 可退出；现行错误、已授权恢复/导入不应退化为无条件成功。 |

## Story：调用名不等于职责

- document-session.ts:372–383 persist / loadDraftPersistence：正式模式不调用旧 envelope；旧模式则仍执行 persistence.save/load，排除被作者工作副本拥有的旧稿。旧真成功不能用作现行作者回执。
- 同文件 700–723 prepareTransition/save：正式离场先检查组合输入，再 inlineText.finish，确认未继续组合；旧 save 也先结束输入。正式手工 save 不可误走同步旧稿。selectSource(415)、browseTarget(588)、identity-actions.ts:144 要求离场通过。保留合法输入结束、无效原文保留和组合期间阻切。
- story-editor/controller.ts:1153–1154,1181–1192、editor-application/documents.ts:48、identity-actions.ts:144：现行导航入口调用 prepareAuthoringTransition；beforeLeave 处理同步阻断，后续释放才进行。不能以空函数替换。
- controller.ts:582,601,629,725,858,867,1692,1733,2367,2528,2564 仍有旧 persist 消费者；部分是 !working 分支，部分旧 UI 仍调用。旧同步保存端口必须与工作文件保存逐个分辨；不推断所有 calls 都具有实际写入。
- 现行 workingTargetSource / saveWorkingDocument (document-session.ts:222) 与 working-document-save-session.ts 的精确 lease、AuthorViewSave、ActionTicket / workingCopies 回执及失败重试继续保留。当前未受理原文不能被清空或变为旧稿恢复数据。
- 旧协议 envelope 与读取/保存可作为 1263 候选，不能整体删除 StoryDraft 模型、Controller、DocumentSession、演出/文件编辑。若兼容旧 UI 仍依赖同步接口，先分离输入职责、再退出剩余旧协议/调用者。

## Runtime：旧恢复路由、存储及离场

- runtime-editor/actions.ts:65–91 runtimeRecoverySessions/runtimeEditorRecoveryItems/prepareRuntimeEditorRecovery：投影由 current panel 与 suspendedDrafts 合并；正式态直接返回空。prepare 按实际 recovery item 匹配 sourceKey、resourceKey、kind/id，找不到即阻断；不是仅凭旧 URL 就打开旧表单。
- editor-application/documents.ts:154 仍注册 runtime-draft；application.ts:460 openRecoveryResource 通过 platform.prepareRecovery 后才创建 World recovery seed。world-browser.ts:319 有该 provider 的旧按钮；recovery-tree.ts:24,33 生成旧 sourceKey/resource。结论：正式模式旧入口被拒绝，但 provider/旧 UI 仍存在；直接构造未退役测试宿主仍可能抵达。1263 协议退出后 1266 路由若继续在中间版本存在，必须仍显式拒绝旧资源，而非失效路由误开当前文档。
- runtime-editor/host.ts:37 创建 persistence，enabled = !legacyAuthoringRetired。persistence.ts:94 schedule 只在启用时挂起，106 flush 当前旧协议会取消 timer / pending 再判断 enabled/canWrite；129 load 在 disabled 时直接返回 empty。旧 envelope 返回 true/ok 不等同于作者文件成功。
- actions.ts:136–151 flushRuntimeEditorDraft：当前 panel 无则成功；作者副本拥有同记录则不走旧草稿；否则先读取 mod 字段、stash spot/definition form，再调用旧 persistence.flush。真实消费者有 actions.ts:86 recovery switch、221 模式切换、699 chrome action；controller.ts:1153–1154 preserveRuntimeDraftBeforeWorkingCopy 仍可能调用。旧表单输入与切换应在其 UI 退出时同步处理，不能把任意 flush 变空。
- controller.ts:641–663 pagehide / beforeunload / visibility hidden：只条件调用旧 flush，但是始终执行现行 Story prepareTransition、flushWorkingFiles；beforeunload 同时检查未提交输入及未保存工作并提示。保持共享生命周期，不能承诺浏览器强制终止也能等待 IDB 异步提交。
- ui/utilities/legacy-authoring.ts discardLegacyAuthoringDrafts 专门删旧键；本次查产品调用未发现启动调用。旧键原文不访问、不清除；退出 helper 不代表允许执行 helper。

## 1279 证据与剩余

1277 独立 Edge 已验证 adopted A/B 拒绝与采用后打开、原生 IDB abort 原件不变、失败重试/回执、历史只读、试播同实例、ZIP 往返，两旧键隔离；仍以 verification.md 真实原记录为准，不声称重新实测整套旅程。

本次针对性命令：

    npm exec -- vitest run tests/engineering-modularization/author-persistence-isolation.test.ts tests/engineering-modularization/neo-story-pending-input.test.ts tests/engineering-modularization/author-unadopted-source.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts

退出 0；2 文件 5 测试通过，另 2 文件各 1 条浏览器条件跳过（未指定 ARONA_TEST_CHROME）。包含无效 Story 原文留在本实例、明确放弃才移除、未采用 Entry 禁止、正式 A/B 切换及运行不变。

退役边界：保留作者 IDB、当前精确来源、工作回执、权限与离场；旧协议专属读写可列候选，但混合职责的开关、输入结束与导航、整包保护、旧路由中间态须先明确承接。尚未执行 1263 的删减后验证，无任何物理退出许可。强制关闭、非正式旧库升级及旧 UI 全部条件分支不做本轮实际操作。具体 1278 可写结果由其独立证据决定，不用本表替代。

追加测试（exit 0）：

    npm exec -- vitest run tests/ui/workspace/neo-story.test.ts tests/engineering-modularization/r1-regressions-file-persistence.test.ts tests/engineering-modularization/author-version-provider-targets.test.ts tests/engineering-modularization/author-linked-story-navi.test.ts

4 文件 18 测试通过。在隔离测试宿主补证真实 World/Story 字段自动保存、明确采用、冷恢复、版本来源及 Story Navi/IME 流程；两轮合计 23 通过、2 条条件跳过，0失败。未重跑整套 1277 实机证据。
