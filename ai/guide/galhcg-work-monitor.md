# GALHCG Work Monitor 读取合同

先用 `graph_project(workspace_path=...)` 核对登记根，再用实际 `project_id` 查询。本页结合 GALHCG 的 `docs/agent-reading.md` 与 `docs/tool-reference.md`，说明 AronaClicker 的读取与写入边界。

## 查询与续读

| 想查看 | 调用 |
| --- | --- |
| 公开 Focus 与工作概览 | `work_monitor(project_id="aronaclicker", view="overview")` |
| Initiative 正文及清单成员 | `view="initiative", id="game-package-pipeline"` |
| Task 的当前位置、状态、归属及正文 | `view="task", id="task-0484"` |
| 活动工作文件的问题 | `view="diagnostics"` |
| 历史 Task 目录和正文 | 按需用 `view="archive"`，按返回 ID 用 `view="archive_task"` |

同一查询续页时带上 `next_offset` 对应的 `offset` 和上页 `snapshot`。正文按 Markdown 字符位置续读，以 `next_offset` 为准。活动视图和归档视图分别从首屏取各自的快照，收到 `snapshot_changed` 后从该视图首屏重读。`configured`、`partial` 及诊断说明实际可读范围。`anchor_task` 是服务按成员编号给出的浏览入口，当前选择以 `focus` 为准。使用 `root` 和 `read_at` 标明读取位置和时间。Git HEAD、工作快照和工程图修订各自独立。

连接不可用时，可从项目根运行 `npm run task -- overview` 和 `npm run task -- check`，正文直接按路径读取。正式工作文件由本地命令维护。Work Monitor 只读，公开 Focus 仅表达选择，施工以用户授权为准。

## 本项目文件合同

以下都是相对于本工作树根的路径，文件使用 UTF-8。

| 数据 | 权威来源与解析方式 |
| --- | --- |
| Initiative | 枚举 `ai/initiatives/` 下直接子目录，跳过 `temp` 和符号链接。目录名匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`，即 Initiative ID。候选目录需要普通文件 `initiative.json` 和 `README.md`。JSON 必须有非空字符串 `title`、状态 `state`、数组 `tasks`。状态仅有 `active`（有效）、`deferred`（暂缓）、`completed`（已结项）、`retired`（已退役）。`tasks` 是有序 Task ID 列表，顺序用于展示。正文路径是同目录的 `README.md`。 |
| Task | 递归枚举 `ai/plan/` 内匹配 `^(task-\d{4,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$` 的普通文件，跳过符号链接。第一个捕获组是 ID，保留前导零。开头至首个 `## ` 或 `##` 加制表符的二级标题之前，须有且仅有一行 `状态：<值>`。接受 LF 和 CRLF。状态仅有 `待处理`、`进行中`、`受阻`、`暂缓`、`待验收`、`已完成`、`已取消`。整行精确匹配。返回匹配文件的实际相对路径。 |
| 归属 | 用 `tasks` 中的 ID 查找唯一活动 Task。每个 ID 在所有清单中最多出现一次。空列表有效。未登记的 Task 以未归组项列出。文件移动到 `ai/plan/` 内另一目录或改名时，沿用原编号和合法文件名即可。 |
| Focus | 读取 `ai/initiatives/focus.json`，包含 `initiative` 和 `task` 两个字段，值为 ID 字符串或 `null`。两者均空表示无焦点。只填 Initiative 表示聚焦整个 Initiative。只填 Task 时该 Task 必须未归组。两者都填时 Task 必须是该 Initiative 的正式成员。已结束项允许仍在焦点中，状态照常返回。 |

AronaClicker 的写入规则是一个 Task 至多属于一个 Initiative，本地 `check` 会报告跨清单重复。GALHCG 的通用读取端允许跨 Initiative 收录，Task 详情通过 `item.initiatives` 和 `owners` 暴露全部收录组。本项目排查重复归属时，以本地 `check` 为准。

`ai/initiatives/temp/`、`ai/archive/`、其它设计目录、活动导航索引和 SubTask 表均在此合同的扫描范围之外。可把 `active` 和 `deferred` 列入当前工作视图，标明暂缓状态。仍留在工作文件里的 `completed` 和 `retired` 应另列，保留显式焦点的解析和成员完整性诊断。结项由人明确登记。Focus 表达公开选择，施工授权与会话运行情况由各自入口取得。外部读取端无需分析正文、依赖或游戏内容。

## 归档

GALHCG 本机审阅台在活动 Task 和 Initiative 正文顶部提供一键归档，点击立即执行。单项会退出原清单，全组会收纳该目录下的资料和全部在册 Task。未结束 Task 按已取消封存并记录原状态，已完成和已取消状态保留。未结项的组按 retired 封存。同步维护历史归属、活动索引及受影响的 Focus。此入口用于手动停止工作，不代表验收通过。MCP 读取接口不写入。

本项目的归档由 `ai/archive/history.zip` 提供。GALHCG 通用读取端优先选择同目录的 `tasks.zip`，本项目日常归档继续维护 `history.zip`。正式 Task 保留原 `ai/plan/` 包内路径。用 `npm run task -- archive <task-id> --from <initiative-id>` 可把确认过的历史归属写入 ZIP 根部 `task-membership.json`，和正文一起保存。如需读通用历史资料或按包内完整路径区分旧的同号条目，用 `npm run archive:docs -- list` / `read`。操作见 [[ai/archive/README]]。
