# AronaClicker 工作约定

按用户授权的范围直接推进。讨论、审查和公开 Focus 不授予施工权限。普通改动无需先建 Task。当前行为以工作树源码和相关测试核实，机制说明见 [[docs/docs-830/00-INDEX|00-INDEX]]。

## 仓库边界

- 唯一常驻分支为 `main`，默认在主工作目录分阶段提交，不新建分支或 worktree。保留无关改动。本机和云端同一时间只有一方写入，双向 Bundle 接力与阶段验收标签见 [[ai/guide/git-handoff]]。
- 不改 `dist/`、`web-dist/`、`src/ui/dist/`、`node_modules/` 和只读历史快照。禁止手改生成的 Schema。改作者输入字段或枚举按 [[ai/guide/conventions/schema-sync]] 同步和验证。
- 改状态写入、跨层依赖或世界线归属时，核对 [[ai/guide/conventions/architecture-discipline]] 和相关状态页。
- 游戏内 UI 默认面向宽屏鼠标，竖屏与键盘支持按任务要求扩展。新增圆角矩形四角等半径。设计或重塑界面遵循 [[ai/guide/frontend-design-project-overlay]]。
- 按 [[ai/guide/conventions/testing]] 选择验证。局部样式或文案核对使用处与差异即可。重要结构变化和已报告缺陷优先验证关键行为、边界和回归。用户指定的验收照做。
- 测试通过 `npm test` 运行，完整日志在 `.test-artifacts/latest.log`。临时测试报告和日志放在 `.test-artifacts/`，不写仓库根目录。

## 按需定位

- [[ai/guide/context-packs/production|生产与事件]] · [[ai/guide/context-packs/character|角色与培养]] · [[ai/guide/context-packs/datapack-schema|数据包与 /game 高级编辑器]] · [[ai/guide/context-packs/world-lifecycle|世界线与存档]] · [[ai/guide/context-packs/ui-presentation|界面与表现]]
- 未知实现或文件关系用 [[ai/guide/galhcg-project-map]] 定位，跨领域或地图不可用时见 [[ai/guide/task-read-set-routing]]。写图或登记复核须获对应明确授权，见 [[ai/guide/galhcg-writing-guide]]。
- 查 Focus、Initiative 或 Task 用 [[ai/guide/galhcg-work-monitor|work_monitor]]。立项与裁定见 [[ai/initiatives/README|Initiative 入口]]，施工规格与交接见 [[ai/guide/task-workflow]]。待审及历史材料仅在明确调查时读取。
- 文档维护见 [[ai/guide/conventions/doc-maintenance]]。
