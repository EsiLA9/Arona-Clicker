# 控制器和实际页面/文档归属复核（0997）

## 核对口径

- 原轮交付 b037535d；实际开工 3e88efb78237ef545324e246b913ce2912895009。两者在 src、tests、scripts 无差异，新增的是本轮任务文档等。因此以开工归档重算；并非重用上轮旧报告的数字。
- 收束产品代码 3d5c62791cecdcb224d42c0d564c91668c08c040。以同一 `scripts/architecture-atlas.mjs` 的 AST 路径解析，以及 `scripts/architecture/controller-consumers.mjs` 的 TypeScript symbol 解析核对；AST 文件行数以换行计数口径，和 wc 可能相差一行。
- AST 依赖包括类型引用及传递 import/export。**声明数量不是去重目标数量，也不是实际运行时依赖**。函数数包含匿名回调、getter；下表另列类方法数及最长函数。没有机械按行数拆分。

| 范围 | TS 文件前→后 | 内部引用声明前→后 | 值环前→后 | 混合环前→后 | 最大混合环 |
|---|---:|---:|---:|---:|---:|
| product | 1129→1168 | 7282→7784 | 0→0 | 15→14 | 9→9 |
| legacy917 | 1129→1168 | 7083→7584 | 0→0 | 13→12 | 8→8 |
| all | 1422→1463 | 8813→9342 | 0→0 | 16→15 | 9→9 |


本轮开工时已无值环，保留这一结果；原更早两处值环不复现。**真正消除的是一个六文件控制器混合环**：UIController、controller-events、controller-panels、workbench-documents、Runtime Editor actions、StoryEditorController。其他混合环集合没有新增或替换，最大环尺寸没有下降。剩余如 Story 标记/模型/结构化输入/导航的 8 文件环，以及 Next theme host/forest/relations 的 7 文件环，属于后续可单独治理的类型耦合。

## 真实实例传递

| TypeScript symbol 分析 | 开工 | 收束 |
|---|---:|---:|
| 导入 UIController 类型的产品消费文件 | 4 | 0 |
| 实际引用 UIController symbol 的外部文件 | 6 | 2 |
| 类型消费文件仍转交完整控制器 | 3 | 0 |
| 组合根传递完整控制器的位置 | 45 | 13 |


外部两个剩余引用为正常主应用与 AreaMap Demo 的构造、挂载和调试入口，不是页面业务调用。整控交接位置从 45 降至 13；剩余主要是 CSS 外壳/样式工具以及全局接线必要调用（symbol 审计不等于证明所有闭包都已消失）。0997 发现事件订阅仍接收完整控制器、背包/抽卡/存档页面 Tick 规则仍在总控分支：改为显式 UiObservationPort；NextGamePage 登记真实事实和 Tick 局部刷新需求，NextPageHost 由当前挂载身份判定。事件订阅、页面、商店、背包、Gacha、Area 复验 6 套件 59/59。保留共享通知、揭示、正式运行读服务。

## 主要文件同口径对照

| 文件 | 行数 | import 语句（值/混合/类型） | 去重扇入/扇出 | 类方法 | 最长函数 |
|---|---:|---:|---:|---:|---|
| src/ui/controller/controller.ts | 5477 → 1602 | 127/38/42 → 58/14/13 | 70/174 → 66/79 | 306 → 179 | (anonymous) 131 → (anonymous) 93 |
| src/ui/story-editor/controller.ts | 4691 → 2091 | 69/27/21 → 45/16/14 | 3/116 → 6/75 | 232 → 142 | authoringClick 148 → refresh 106 |
| src/ui/runtime-editor/actions.ts | 1682 → 748 | 18/5/6 → 13/5/3 | 6/30 → 6/22 | 0 → 0 | applyRuntimeEditorDraft 146 → syncRuntimeEditorPanel 75 |


接手模块并非“零行”。下列为新增或实质迁入实际消费者的所有者，按同样口径列出主要文件；较大的页面算法保留在自己的领域（不是把它们认作容器职责）。

| 实际所有者 | 行数 | import 值/混合/类型 | 扇入/扇出 | 类方法 | 最长函数 |
|---|---:|---:|---:|---:|---|
| src/ui/editor-application/application.ts | 962 | 31/7/27 | 3/56 | 77 | openAuthorContent 48 |
| src/ui/editor-application/navigation.ts | 490 | 8/1/19 | 1/26 | 24 | transitionWorkbench 84 |
| src/ui/editor-application/workbench-view.ts | 432 | 11/3/18 | 2/30 | 15 | bindEditorWorkbench 113 |
| src/ui/editor-application/author-sources.ts | 206 | 1/3/6 | 2/10 | 8 | worldAuthoringSources 100 |
| src/ui/editor-application/documents.ts | 138 | 2/3/9 | 1/13 | 0 | registerWorkbenchDocuments 121 |
| src/ui/editor-application/visit.ts | 238 | 9/0/14 | 1/23 | 13 | closeEditorWorkspace 56 |
| src/ui/workspace/application-navigation.ts | 224 | 1/3/8 | 2/12 | 25 | createWorkspaceReturnContext 22 |
| src/ui/workspace/render-host.ts | 258 | 9/0/17 | 1/23 | 21 | renderApp 83 |
| src/ui/workspace/column-host.ts | 197 | 5/1/11 | 1/17 | 14 | refreshColumnInstances 62 |
| src/ui/workspace/next-page-host.ts | 229 | 7/1/8 | 9/16 | 25 | commitWorkspaceMount 46 |
| src/ui/workspace/appearance-runtime.ts | 298 | 13/2/14 | 2/26 | 31 | nextThemeHost 29 |
| src/ui/workspace/screen-transition-host.ts | 48 | 1/0/1 | 1/2 | 6 | projectNextNavigation 17 |
| src/ui/update/ui-update-runtime.ts | 80 | 1/2/2 | 2/5 | 10 | getExecutor 11 |
| src/ui/navigation/selector-application.ts | 252 | 5/0/11 | 1/14 | 0 | bindDetailActions 78 |
| src/ui/pages/assembly.ts | 57 | 0/1/13 | 1/14 | 0 | createNextPageMounts 14 |
| src/ui/pages/area.ts | 465 | 19/4/15 | 4/29 | 24 | refreshEntityPresentation 57 |
| src/ui/pages/contacts.ts | 177 | 3/2/7 | 2/11 | 18 | open 18 |
| src/ui/pages/shop.ts | 176 | 5/1/10 | 3/16 | 14 | openSpotShopModal 37 |
| src/ui/pages/inventory.ts | 47 | 1/1/5 | 2/7 | 4 | actions 17 |
| src/ui/pages/gacha.ts | 90 | 3/1/8 | 2/12 | 10 | open 21 |
| src/ui/pages/records.ts | 29 | 2/1/4 | 3/7 | 5 | refreshAchievementRows 7 |
| src/ui/pages/saves.ts | 75 | 1/2/6 | 2/9 | 7 | saveActionPorts 30 |
| src/ui/pages/datapack.ts | 115 | 4/4/6 | 2/14 | 11 | datapackBindingPorts 38 |
| src/ui/pages/gameplay-b.ts | 668 | 15/0/17 | 2/28 | 29 | refreshOperationWorkspaceRegion 55 |
| src/ui/pages/story.ts | 293 | 5/2/9 | 4/16 | 16 | bindLifecycle 126 |
| src/ui/pages/system-navigation.ts | 103 | 1/2/6 | 2/9 | 9 | restoreNextReturn 29 |
| src/ui/story-editor/document-session.ts | 821 | 12/5/8 | 8/25 | 60 | restoreBrowseInstance 92 |
| src/ui/story-editor/source-session.ts | 302 | 5/2/3 | 2/10 | 15 | sync 138 |
| src/ui/story-editor/document-projection.ts | 348 | 12/3/9 | 1/23 | 12 | businessProjection 104 |
| src/ui/story-editor/directory-tools.ts | 623 | 17/7/12 | 1/35 | 21 | buildDirectoryManagement 111 |
| src/ui/story-editor/identity-actions.ts | 351 | 6/3/6 | 4/14 | 9 | changeStoryId 100 |
| src/ui/story-editor/entry-actions.ts | 596 | 16/7/7 | 2/29 | 23 | editEntryCondition 67 |
| src/ui/story-editor/authoring-fields.ts | 305 | 8/3/7 | 3/17 | 8 | authoringInput 57 |
| src/ui/story-editor/preview-preparation.ts | 30 | 0/0/4 | 1/4 | 0 | prepareStoryWorkingPreview 20 |
| src/ui/runtime-editor/host.ts | 65 | 3/0/12 | 5/15 | 23 | restoreDraft 6 |
| src/ui/runtime-editor/apply-actions.ts | 296 | 3/1/2 | 1/6 | 0 | applyRuntimeEditorDraft 146 |
| src/ui/runtime-editor/collection-actions.ts | 302 | 7/1/2 | 1/10 | 0 | bindItemDialogActions 115 |
| src/ui/runtime-editor/form-drafts.ts | 302 | 4/2/1 | 1/7 | 0 | saveRuntimeDefinitionDraft 98 |


## 沿实际入口查所有权

| 入口 | 谁创建/持有 | 谁批准并提交 | 谁释放；失败保留什么 |
|---|---|---|---|
| HUD 背包，筛选、使用 | GamePageRegistry 声明页面；InventoryPageOwner 管背包浏览及动作；inventory-view 负责投影，NextPageHost 持有这一挂载 | 筛选局部状态不进入游戏路由；使用通过 GameCommands.useItem，确认时验证挂载、世界代次、选中物品及可用性 | NextPageHost 释放委托监听与滚动记录；陈旧确认不能消耗物品，局部筛选不影响路由 |
| Area 设施的商店 | ShopPageOwner 建立并持有真实购物选择/篮子；临时设置页由 SystemNavigation 保存路由和商店会话 | checkoutShop 真实回执；确认与交易身份受领域命令约束，UI 不二次支付 | 显式离开在导航提交后清空篮子；挂载退役后仍妥善接收业务回执，停止旧 DOM 提示；返回失败保留原源 |
| 顶部栏离开编辑器/进入游戏 | TopbarActionPort 仅解释入口；ApplicationNavigation 与 NavigationCommit 持有唯一导航尝试；EditorVisit 持有编辑授权和进入/离开 | editor.mayLeave 与工作文件保存/正式采用分别裁定；拒绝不会走 Legacy 兜底。正式采用成功后不因候选页面挂载失败回退已提交的游戏实例 | Mount 接受后才释放作者租约、关闭旧页面；失败恢复可用源/Surface；旧世界代次不可恢复 |
| 工作台切换文档 | EditorApplication 组合，EditorNavigation 持有切换尝试、历史和可复位光标；Workbench 文档/工具登记各自负责 prepare、beforeLeave、投影 | Workbench transition 核验当前来源与待挂接目标；作者会话写入权独立，不因点击树直接改变正式运行 | EditorWorkbenchView 负责区域和订阅；目标准备失败撤销候选及选区，保留原 DOM 和授权；保存回执跟随文档而非当前面板 |
| Story 属性写入 | StoryDocumentSession 持有目标、版本/访问代次、草稿及来源；AuthoringFields、IdentityActions、EntryActions 持有属性族行为；Projection 仅读有效声明 | authorViewGuard 和作者工作副本单一写路径、身份/修订核验；历史页组件可读，不拥有写入口 | 切离文档撤销面板监听、过期输入/试播不重画；工作文件写入/保存仍属于该来源；失败保留草稿和有效前次运行 |

### 例外与尚未达目标

- UIController 仍为装配根并保留外壳/浏览器生命周期、Theme、局部刷新衔接，StoryEditorController 仍负责旧文档入口及较多属性操作装配（并非只有生命周期）。**没有达到期望的 300–600 / 400–800 行**；实际减负显著但不能宣称全部治理完毕。EditorApplication 962 行、StoryDocumentSession 821 行、StoryDirectoryTools 623 行值得后续按真实消费者复查；尚未形成单个原尺寸等价巨型宿主。
- 整体引用声明增加：更多真实边界和窄端口产生了必要依赖，仍有对完整读取模型和 PanelState 的借用。不能把环减少解释成全仓复杂度按比例降低。现阶段不会为进一步压行硬造微型接口。
- 页面注册是静态组合；少数跨功能返回语义（例如从商店点背包等于明确离开）和正式导航需由协调层维护。区分这些共享产品语义与页面筛选/刷新细节。0998 用真实扩展、相邻页删除实验检验归属。
- Windows 以及负责人真实连续体验尚待最终回写。下一步 0998 与 0999。原始 AST/symbol JSON 和实验差异随验收证据另附，报告以实际产品源码为准。
