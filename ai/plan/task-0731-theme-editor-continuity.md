# Task 0731 · 接续玩家主题、作者预览与编辑器独立主题

状态：待验收

## 1. 任务目标与范围

确保玩家和作者在两条管线下都能完成既有编辑流程，保留独立编辑器外观。

归属 [[ai/initiatives/theme-proof/README|Theme V · 现有主题转写与手动验收]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/arona-clicker/services/presentation/user-theme-service.ts 管理会话与 revision，theme-content-editor-service.ts 管理包内定义。src/ui/workspace/editor-workspace-appearance.ts 独立记忆编辑器主题。tests/engine/theme/user-theme-service.test.ts 与 tests/ui/theme/editor-theme-memory.test.ts 覆盖冲突、安全和预览恢复。

editor-workspace-appearance.ts 的 resolveLayer 和 project 仍调用旧运行时与树。现有 user-theme-service 测试只覆盖部分保存行为。

## 3. 目标设计

玩家、工作包和编辑器外观分别持有 sessionId、owner、baseRevision、原声明、草稿、dirty 与 previewId。预览只发布隔离 ThemeInput，切换只重绘。共享既有授权与写入服务，玩家写 Global，作者写指定工作文件，编辑器记忆只存已应用选择。

三类会话共用只读草稿投影，提交分别归玩家命令、ThemeContentEditorService 和 EditorWorkspaceTheme。记录切换前后的 sessionId、dirty、baseRevision、预览 owner 及草稿内容摘要。用户旧记录保留至显式成功提交，失败不触发包应用或更改 current selection。改字段先读 schema-sync 并生成、核验 Schema，禁止手改生成文件。

## 4. 施工方案

接通 UserThemeService 和 ThemeContentEditorService 的 beginEdit、preview、保存和 cancel。工作版本冲突保留草稿，不覆盖新内容。关闭或销毁仅清除自身预览。无法无损保存时拒绝写入并指出具体路径。

## 5. 依赖与施工边界

依赖 0728、0729。持久化只存输入、稳定身份与人工覆盖，按需生成 Schema。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

三个入口分别验证未保存切换、取消、成功保存、重开和失败恢复。双会话冲突、缺权限和非法值均核对目标及非目标数据前后快照。旧解析被阻断时仍能进入编辑器并预览。

双会话冲突、危险输入及缺权限不能覆盖已存值。编辑中切换后草稿仍在，取消恢复原主题。玩家保存不写包，工作包保存不改变玩家选择，编辑器重开不记住预览。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 玩家及作者入口接线
- [x] 冲突、安全和恢复回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 沿用现有玩家与工作包的编辑、校验和保存服务，编辑器保留原始输入供 Next 解析。真实浏览器完成编辑器换色、退出、重进及刷新恢复。编辑中切换未保存草稿与工作包冲突场景尚未逐项在浏览器验证。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-23 · 云端返工：EditorWorkspaceTheme 单独保有进入时原声明、已应用声明、预览原声明和 revision；另保留 scopes、图层排序与启用信息，持久化只保存应用选择与自定草稿。Next 只读 rawTheme/rawOptions/rawPreviewGroup，切回 Legacy 时才允许从原声明求值。包内色组/ThemeDef 编辑的预览先由 ThemeContentEditorService 原始来源登记，故事编辑器只借用该会话；试播引擎 getProjection('next') 返回隔离 sandbox 的 ThemeInput 而不调用旧 resolve。玩家主题编辑从原始输入及独立求值结果获取起始色板，不写工作文件；工作包保存和取消仍走既有命令，不改玩家主题。

目标回归 3 套（next-surface、editor-theme-memory、user-theme-service）第一轮运行 15/15 通过；经过守卫入口修复后独立重跑仍 15/15。新增用例阻断 Legacy 初始加载，检查已应用场景、未保存预览、重新打开、切回 Legacy 后再取消的值。持久化 V2 与工作包保存测试由 0720/0729 同步补齐；实际浏览器三类入口最终证据见 0734 与 0732，尚未据本条宣布人工验收。

最终消费者专项 3 套 16/16：增加旧编辑会话不能覆盖新修订、旧会话撤销不能清除新会话预览的回归，完整输出 theme-consumer-unit.log。真 Chromium 专项第八轮退出 0，真实玩家主题编辑输入 #a64d81 后预览、不提交；取消恢复 #3b9eff；重新输入 #3a8d74 后点击保存，PlayerState 用户主题 revision 1。另实测 sandbox 的 Next 投影旧 token 数为 0、Legacy 13，未改原玩家状态，真实聊天节点切换前后无重播。证据 theme-consumer-proof.json 及 screenshots theme-consumer-{player-preview,player-saved,chat}.png。

编辑器独立主题的真 Chromium `--next-theme` 已验证原黄色 #eab308 → 预览 #a32267（已应用选择不变）→ 取消回黄色 → 保存 #4f8d75 → 再预览 #9456a4 → 取消回 #4f8d75 → 恢复打开时 #3b9eff，保留自定内容，重选黄色退出与重开后组选择保留，玩家主题仍为原值。证据 theme-editor-rollback.json 及 theme-editor-{preview,saved,default}.png。实际工作数据包独立写回仍以专项 theme-author-proof 和 0729 的验证为准，不把此两项浏览器实验错认成工作包保存验证。

### 真实工作文件：发现的缺陷与修复

原生游戏的包内编辑并非简单替换包对象。真实作者包最初会拒绝这种写法，单独构造的内存包却能“通过”。现在以当前工作文件修订找到表、定义 ID 与其文件内位置；仅替换目标字段，走原本的作者保存服务。保存失败或原会话已经过期，保留草稿、报告原因，不替换整包，也不自动采用游戏内容。独立测试以两个 IndexedDB 客户端读同一个包：只改目标色组、同文件的另一个定义不动；保存头仅加一、重开读回、并发后拒绝覆盖。保持正常的实例所有权检查。

真实 Chromium 的 `--theme-author` 使用 Base 的可编辑副本（隔离新档），先用正式游戏命令购买玩家主题能力，再用已有采用服务启用作者包。之后实际打开故事编辑器，通过剧情“夏莱主厅·主题演出压力测试”的色组打开按钮进入包内编辑。记录原珊瑚色 `#ff7a59`，改为 `#427db9`；尚未保存时新旧管线往返不丢草稿、不改玩家记录或工作文件，保存后工作文件从 r0 到 r1。重开能读出已存色；再次改色后取消，工作文件和玩家选择均不变。玩家自己的 `#4b8b71` 从预览到保存、重开和取消的过程单列。命令准备测试进度与模拟原生指针操作在报告里区分记录。技术报告 `theme-author.json`、原始截图、工作文件专项测试与完整回归一起交付；不等于本人已批准观感。
