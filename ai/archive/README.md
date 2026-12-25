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

## 2026-12-18 阶段归档

基线 d63479d3。85 项中原已完成 33 项，原待验收 52 项按本阶段施工结束归档，未代签验收。原状态、所属专题、未勾选项与文件路径见批次清单。52 份待验收原文另按批次目录下的 pending/ 加原路径逐字保留。0485 配套资料随原路径入包。module-health、authoring-package 整组退役，另存四个继续推进专题的原始说明与成员表。

0484 仍待施工，0520–0528 接续导航复验，0576 保留 Windows junction，0598 保留筛选扩展与同步布局复核，0600 承接联合验收。0577 的 103 项归属记录不代表旧套件全部通过。

history.zip 已由 Git 跟踪，跨机器交接随提交传递。按编号查清单，再用原路径读取正文。

```powershell
npm run archive:docs -- read ai/archive/inbox/2026-12-18/inventory.json
npm run archive:docs -- read ai/archive/inbox/2026-12-18/ai/initiatives/module-health/README.md
npm run archive:docs -- read ai/plan/task-0577-ui-fixtures.md
```

## 2026-12-24 重构前全量封存

基线 `6f8884d9`。本批按负责人授权一次性封存 33 个专题、205 个 Task 及配套资料，共 452 个文件。原有 31 个有效专题、2 个暂缓专题，Task 中 68 个待处理、16 个进行中、2 个暂缓、119 个待验收。202 个 Task 保留所属专题，3 个未归组。待审材料仍属待审，未代签验收或取消任务。此前各批遗留计划停止沿用，后续按新授权立项。

正式 Task 沿用包内原路径。其他文件在批次目录下保留原目录结构，包括原始索引、Focus、专题清单和 temp。批次清单按原路径记录包内位置、字节数与 SHA-256。0746 展厅的可用副本见 [独立样例](../../tools/examples/0746-gallery/README.md)。

```powershell
npm run archive:docs -- read ai/archive/inbox/2026-12-24-refactor/inventory.json
npm run archive:docs -- read ai/archive/inbox/2026-12-24-refactor/ai/initiatives/README.md
npm run archive:docs -- read ai/plan/task-0776-demo-art-review.md
```

## 工作台历史记录

旧索引提及的 0502 和 0517 正文未收录在现存 ZIP 中。可从移除这两个文件之前的 Git 版本读取。

```powershell
git show ed64c401:ai/plan/task-0502-workbench-blank-instance.md
git show ed64c401:ai/plan/task-0517-workbench-interaction-reflection.md
```

## 2026-12-25 UI 与控制器阶段封存

基准 22f08fc0。0777～0997 共 221 项按原待验收状态保存，不代签验收。正式正文沿用 ai/plan 原路径，task-membership.json 保留所属专题。33 组退役，留存原位的设计说明、测试基准及脚本依赖继续可读。0998、0999 保持活动，先执行 1000～1002。批次含旧索引、34 组原始说明及清单、导航总纲与逐文件 SHA-256。

运行 `npm run archive:docs -- read ai/archive/inbox/2026-12-25-ui/inventory.json` 查询包内位置。
