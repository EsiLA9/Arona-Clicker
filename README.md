# AronaClicker

由 Datapack 驱动的校园题材放置游戏。玩家在世界线中探索地点、经营设施、培养角色并推进剧情。作者从 `/game` 的高级编辑器管理数据包，修改工作文件并将选定版本应用到游戏。

```powershell
npm ci
npm run dev
```

开发服务启动后，从本地工具台进入 `/game`。常用检查为 `npm test` 和 `npm run check:docs`，测试日志见 `.test-artifacts/latest.log`。

| 想了解 | 入口 |
| --- | --- |
| 游戏机制、数据和运行流程 | [机制 Wiki](docs/docs-830/00-INDEX.md) |
| 当前工作与原型讨论 | [Initiative](ai/initiatives/README.md)，或运行 `npm run task -- overview` |
| Agent 协作和施工边界 | [AGENTS.md](AGENTS.md) |
| UI 风格与组件约定 | [UI 风格指引](ui-style/00-index.md) |

应用在 `src/`，正式数据包与开发样本分别在 `datapack/`、`datapack-dev/`，项目维护命令在 `scripts/`。验收日志和本地试验输出写入 `.test-artifacts/`。历史材料按[归档说明](ai/archive/README.md)查询。
