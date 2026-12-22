# AGENTS.md — 任务入口

> 本页只负责分流。当前机制以源码、测试和 `docs/docs-830/` 核实；按任务选一条路径，不顺序通读链接。

## 选择入口

- Git 日常施工、阶段验收和本机与云端接力：[[ai/guide/git-handoff]]。唯一常驻分支为 `main`。默认在主工作目录直接提交，不新建分支或 worktree。本机与云端单方施工，双向 Bundle 接力，阶段验收用标签记录。

- 生产、GameNum、Effect、Trigger：[[ai/guide/context-packs/production]]。
- 角色、招募、培养、好感：[[ai/guide/context-packs/character]]。
- Datapack、Registry、Schema、游戏内作者入口：[[ai/guide/context-packs/datapack-schema]]。
- 世界线、Init、Spot、Lobby、存档：[[ai/guide/context-packs/world-lifecycle]]。
- 游戏内 UI、主题、表现：[[ai/guide/context-packs/ui-presentation]]。
- 其他机制、模块或状态：[[docs/docs-830/00-INDEX|00-INDEX]]；领域未知或跨领域时用 [[ai/guide/task-read-set-routing]]。
- 文档维护：[[ai/guide/conventions/doc-maintenance]]。
- 立项、原型讨论和方向裁定：[[ai/initiatives/README|Initiative 入口]]；登记、施工或交接 Task：[[ai/guide/task-workflow]]。

包管理与内容编辑统一从 `/game` 高级编辑器进入，产品源码在 `src/ui/`。旧独立编辑器已退出。现行 Schema 生成、包的布局和归档由 Datapack 领域指引分流。

## 工作边界

- Initiative 保留目标与裁定，Task 保存交付规格。公开 Focus 只表达选择，施工以用户授权为准。讨论与审阅按请求取用对应资料，待审与历史材料只在明确调查时读取。
- 普通小需求直接实施，按影响验证；重要结构设计和已报告 bug 按 [[ai/guide/conventions/testing]] 优先行为 / 回归测试与严格审查。
- 局部 CSS 调整直接看相关选择器和使用处，修改后核对差异即可。跨区域布局或交互受影响时按 [[ai/guide/conventions/testing]] 选检查，用户明确要求的验证照做。新做的圆角矩形四角必须使用同一圆角半径，不允许只把一侧或单个角做成圆角。
- 改状态写入、跨层依赖或世界线归属时读 [[ai/guide/conventions/architecture-discipline]] 与命中的状态页；改字段 / 枚举时读 [[ai/guide/conventions/schema-sync]]。设计或重塑 UI 时使用 `frontend-design` skill，并按 UI 领域包读项目视觉约定。
- 游戏内 UI 默认只考虑宽屏鼠标操作，不考虑竖屏布局与键盘行为；具体任务明确要求时再扩展。
- 测试统一通过 `npm test` 运行；完整输出写入 `.test-artifacts/latest.log`，临时测试报告和日志归入 `.test-artifacts/`，不要写到仓库根目录。
- 不修改 `dist/`、`web-dist/`、`src/ui/dist/`、`node_modules/` 或只读历史快照；生成 Schema 禁止手工编辑，按 Schema 同步流程生成。

## 项目地图

遇到未知实现、新内容或文件关系时，用 `graph_project(workspace_path="<任务绝对目录>")` 核对 AronaClicker 的登记根，后续显式传返回的 `project_id`。按 [[ai/guide/galhcg-project-map]] 查询，并回到当前源码核实。工具缺失、项目未登记或图尚无覆盖时，沿领域包、Wiki 和源码继续调查。

查公开 Focus、Initiative 或 Task 时用 `work_monitor`，按 [[ai/guide/galhcg-work-monitor]] 续读。获得图维护或显式复核授权后，再按 [[ai/guide/galhcg-writing-guide]] 操作。
