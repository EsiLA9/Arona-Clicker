# Task 0910 · 页面渲染、区域挂载与原生过渡

状态：待验收

## 1. 任务目标与范围

保证页面构造失败和快速切换时仍只有一套有效交互与绘制资源。

## 2. 当前实现

renderApp、NextPageHost、next-play-scene、next-play-motion 与 next-region-patch 同时参与页面构造和保留。

主责索引 0910 共 11 条。基准路径样本 `src/ui/components/shared/workspace-frame.ts`、`src/ui/controller/next-pipeline.ts`、`src/ui/workspace/next-page-host.ts`。关联验证样本 `tests/ui/interaction/host-owned-portals.test.ts`、`tests/ui/workspace/next-game-page-handoff.test.ts`。

## 3. 目标设计

页面准备、提交、局部修补、过渡及释放通过已有宿主协调。Controller 只发起一次有效渲染请求，不分派业务控件。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。梳理 detached 准备及失败回滚，收回宿主层仍残留在 renderApp 的逻辑。核对 Portal、事件、旧快照与最新导航覆盖，清退重复挂载。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0909，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

next-game-page-handoff、next-play-motion 与真实快速返回验证单一有效 DOM。无动画路径等价，失败仍可操作，重复进入无事件倍增。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 梳理 detached 准备及失败回滚，收回宿主层仍残留在 renderApp 的逻辑。
- [x] next-game-page-handoff、next-play-motion 与真实快速返回验证单一有效 DOM。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 实际入口仍为 UIController.render()（及工作台事务、偏好切换的 renderApp 调用），保持相同应用预检、游戏事实同步、已挂载页选择与应用级提交后通知。通用 DOM 生命周期从 renderApp 迁到 `src/ui/workspace/page-mount-transaction.ts`：在 detached template 中生成/验证唯一 Next 根并绘制；生成失败恢复之前的列映射与已接受导航，原根未被释放；工作台继续调用原 WorkspaceColumns.prepareFrame 组织候选与精确可保留 explorer，先验证真实来源再提交；失败 discard 候选并保留旧帧。成功后原顺序执行 prepare/release/replace/commit，原 WorkspaceColumns 接管新帧；没有第二个实际 workspace 或第二套列绑定。保持 workbenchCommit、verifyWorkbenchSource、retainStoryExplorer、chrome 发布、旧 explorer 刷新与候选清理等明确挂钩供后续作者工作台阶段接手。
- 现有 `next-page-host.ts` 直接接管 accepted navigation checkpoint、失败时恢复旧导航并重新挂载（失败候选已释放，旧 Next 再失败仅该帧 Legacy，不写浏览器 preference）、离开 Play 的物理 owner/scene scroll 恢复、Next HUD、真实 NextAreaVisualRuntime/NextPlayMotion 创建与释放、visual-only wave 的 commit 条件。原宿主 mounted record、disposer 逆序回收和 selector identity 保持唯一。Controller 只提供主题交接、Chat owner 切换、具体 binder 装配、runtime scene 事实和导航 trail commit 等窄挂钩；没有把 Controller 传回新模块。Selector mount 仍调用同一宿主；正式页面记录后才更新 navigation checkpoint。
- `src/ui/workspace/retained-page-projection.ts` 实现原 refreshMountedNextGamePage / projectMountedNextPage 的真实保留刷新，使用当前宿主 scope 并通过稳定窄端口请求事实、滚动/聊天与颜色/浮层操作。保留旧 scene 的滚动捕获、nativeAppearance pending 取消、物理 owner/current root 检查、匹配受信 pointer intent 才建 wave、较新目标覆盖待提交 scene、dirty chat 同步/替换先后、针对性 region parts/factsOnly、单一 model 更新/paint、portal reconcile 和原有无动画贴底恢复。旧 retained projection 失败后 retire 宿主并重新调度当前事实（不重发游戏命令）；不是通过复制 state/DOM 隐藏失败。端口表只组装一次，避免 tick 热路径新建一组闭包。`preparePageState(page, reason)` 仍由 0915 系统服务入口一次准备，局部说明不触发 catalog 重算。
- 主责 11 路径：`workspace-frame.ts` 与 `workspace-renderer.ts` 继续负责帧/静态 markup，`next-pipeline.ts` 继续现有主题兼容管线（0912 同组调整），`next-page-host.ts` 为单一 mounted 生命周期。`next-play-motion.ts`、`next-play-scene.ts`、`next-region-patch.ts` 保留各自成熟的动画、scene 对比、局部修补职责，真实调用转移至接受的 host/retained projection；不重写稳定单元。四个既有验证入口全部实际执行；增加 host checkpoint 和失败 mount 释放/恢复再 Legacy 的实验性最小 case 到已跟踪 handoff 测试。
- 开工基线在并行施工树运行 5 文件，共 30/32 通过；host-owned-portals 的两条 observe/observeAny 注册失败测试受同组未完成 fixture 接线影响，完成接线后 10/10 通过。迁移后实际运行：`next-game-page-handoff`, `next-play-motion`, `next-play-scene`, `next-area-page-integration`, `lobby-selector-mount`, `host-owned-portals`, `next-inventory-integration`, `next-settings-page`, `editor-frame-geometry`, `entity-document-close` 共 10 文件 57 项全部通过。覆盖 Next 准备与部分 bind 失败、回 Legacy、选择页释放、Play 重入/Travel/Contacts/设施保留、原生 ripple 最新 scene、实际 portal 解绑、恢复正确滚动、冷 lobby 的服务页、编辑器独立 Story tabs 与延迟关闭。最终增加独立 checkpoint 部分绑定清退与 fallback case，handoff 2/2 通过。
- 并行施工快照 0889 atlas：静态值 SCC 0，UI 最大混合 SCC 40；原宿主 222 行，新增 mount transaction 118 行、retained projection 164 行；两个新执行模块只由实际 Controller 接入，各自 fan-in=1，无 UIController 类型依赖。组末统一架构/类型/全量门禁；未进行实际浏览器拍摄，行为证据来自真实挂载 happy-dom 集成与 native motion 测试。
