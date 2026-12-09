# 压缩归档

退役正文统一存入 `history.zip`；此处只保留本说明和压缩包，避免 Obsidian 索引大量历史 Markdown。旧归档正文已于 2026-10-30 删除，本压缩包不会补回已删除内容，首次投入时创建。

在项目根目录运行：

```powershell
npm run task -- archive task-编号
npm run task -- archive task-编号 --from initiative-id
npm run archive:docs -- add ai/archive/inbox/批次
npm run archive:docs -- list
npm run archive:docs -- read ai/plan/task-编号-主题.md
```

活动 Task 用 `npm run task -- archive task-编号`。将状态登记为已完成或已取消，核对各 SubTask 已结束，先切换或清除指向它的 Focus，再从所属 Initiative 明确移除该成员。命令归档 Task 并同步移出导航索引。其他资料先放入 `ai/archive/inbox/<批次>/`，再用 `archive:docs -- add`。底层 `add` 保留项目相对路径、校验压缩字节后移除原文件。同名条目拒绝覆盖，已有包损坏或并发锁占用时保留源文件。异常退出可能留下 `history.zip.lock` 或 `history.zip.tmp`，确认没有归档进程后才清理并重试。

`list` 可附包内路径前缀；`read` 接收完整包内路径并输出原文，两者均不解压。需要导出时写到 Vault 之外，不把历史正文重新展开到此处。归档后同步移除活动索引，并修正指向原文件的链接；包内条目不是 WikiLink 目标。历史仅用于追溯，当前机制仍以源码、测试与 `docs/docs-830/` 为准。

归档前确认原归属，移除组成员后用 `--from` 将它写进和正文同一个 ZIP 的 `task-membership.json`。独立 Task 或归属不明时省略该参数。命令按 Task ID 拒绝新的同号归档，即便文件已改名。查正式 Task 用 Work Monitor 的归档视图；旧包里若有同号条目，用本地 `list` 和精确包内路径 `read` 分别查看。详见 [[ai/guide/galhcg-work-monitor]]。

2026-12-09 从根目录移出的早期 GALHCG 建图稿、旧界面快照 `demo-initial.yaml` 和无限画板原型，可用 `npm run archive:docs -- list ai/archive/inbox/root-cleanup-2026-12-09/` 查询。
