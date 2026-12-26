# Initiative–Task 工作流

Task 是交给施工者的工程规格。它说明为什么要改、系统如何运作、改成什么、怎样迁移以及如何判定交付。需要跨会话跟踪、协作或交接时建立 Task，普通小需求可以直接处理。立项讨论与调查证据可另存，施工者从 Task 正文取得本次建设所需的设计。

## 从讨论到交付

- Initiative 记录预期体验、方向裁定和结项依据。从 [[ai/initiatives/README|Initiative 入口]] 定位相关设计。讨论时用真实场景说明玩家或作者的操作与结果，区分候选、已定要求和现有实现。
- 用户要求登记或交接时，把成熟且可独立验收的结果写成 Task，保留原型编号及依赖。未定部分留在设计中。Task 可独立存在或归属一个 Initiative。
- 施工以用户授权为准。公开 Focus 仅表示选择，除非用户要求切换或清除，保持原选择。登记分工不等于分派执行。
- 从真实入口核对相关裁定并实施。交接时写明版本、交付、证据、未验项及下一步，区分自测、自动化回归、浏览器操作与负责人体验验收。组内 Task 结束后由负责人决定是否结项。

## 创建与协作

```powershell
npm run task -- newTask <slug> "<标题>"
npm run task -- newSubtask <task-id> "<范围>" "<负责人>"
npm run task -- newInitiative <initiative-id> "<标题>"
npm run task -- addTask <initiative-id> <task-id>
npm run task -- removeTask <initiative-id> <task-id>
npm run task -- initiativeState <initiative-id> <active|deferred|completed|retired>
npm run task -- focus <initiative-id> [task-id]
npm run task -- focus - <未归组-task-id>
npm run task -- clearFocus
npm run task -- overview
npm run task -- check
npm run task -- archive <task-id> [--from <initiative-id>]
```

改组时先切换或清除指向该 Task 的 Focus，再从旧组移除并登记到新组。可手动编辑 JSON 与 Task，完成后运行 `check`。`initiative.json` 的成员顺序用于展示，可在清单中手动调整。文件规则见 [[ai/guide/galhcg-work-monitor]]。

`newTask` 从 [[ai/guide/templates/execution-task]] 生成骨架，以活动文件和 `ai/archive/history.zip` 中的最大编号递增，写入文件名、标题和 `ai/plan/00-index.md`。创建时状态为「待处理」。交付规格前，先按 [[ai/guide/task-read-set-routing]] 核对改动涉及的源码、直接调用方和测试，再填写正文并删除模板提示。已知领域直接走 [[AGENTS]] 的对应入口。

有独立分工时才用 `newSubtask`。命令登记范围、负责人和状态，实际分派由协作者负责。工具优先在「施工记录」前建立 `SubTasks` 表，兼容在旧文档的「相关文件与资料」前插入，两处都没有时追加到文末。执行者更新表中状态，交付后再用 `SubOutcomes` 记录实际结果、证据和问题。整合结论确有需要时可以另写 FinalOutline。整体状态留在 Task 头部，分工状态和各自结果各有一处权威记录。

## 编写施工规格

以 [[ai/guide/templates/execution-task]] 为默认骨架，按交付内容合并章节。局部修复写清问题、改法和可观察验收即可。需要交接的建设任务应让接手者能独立判断从哪里开工、怎样迁移、何时完成。

- **目标与现状**：用中文说明使用者、场景和范围。用源码路径、符号、直接调用关系和已有证据区分当前行为与目标。原型编号用于追踪，关键设计写入 Task。
- **目标设计**：明确职责、状态归属、真实读写入口、输入输出和失败处理。数据改造给出字段、类型或示例。界面改造说明区域、控件、状态与操作结果。共享服务说明接管与保留的职责。私有实现留给施工者。
- **执行与迁移**：写明依赖、可并行部分、实际消费者改接、数据迁移、旧职责退出及需保留的行为。兼容处理不得缩减确认的范围。调查结论转成建设动作，未决问题给出建议和依据。
- **验收**：从真实入口核对正常和失败结果。迁移要验证消费者已切换、旧职责已退出。按 [[ai/guide/conventions/testing]] 选择证据。
- **跟踪**：需要时用复选框列独立成果。施工记录保留进展、偏差、问题与验证。设计裁定变化时同步正文，注明原因，保留仍有效的要求与证据。

## 完成与归档

Task 头部的 `状态：…` 是状态的唯一登记处。使用 `待处理`、`进行中`、`受阻`、`暂缓`、`待验收`、`已完成` 或 `已取消`，将原因和证据写入阶段说明或施工记录。Task 已完成或取消，且没有待分派、进行中或受阻的 SubTask 时，先确认它已退出 Focus 和 Initiative 成员清单，再用 `npm run task -- archive <task-id>`。已结束的组内成员可以保留到组结项，之后明确移除成员再归档。已确认原归属时，加 `--from <initiative-id>` 供 Work Monitor 显示该条历史关系。配套资料另用 `npm run archive:docs -- add <路径>`，归档后核对现行引用。操作细节见 [[ai/archive/README]]。

生命周期命令按文件、索引、状态和可选的 `SubTasks` 表工作。旧格式和合并章节的小 Task 可继续登记、分工和归档。当前待施工 Task 按实际需要迁移格式，已有规格和授权仍然有效。文档检查按 [[ai/guide/conventions/doc-maintenance]] 验证可机械检查的内容，设计质量由阅读和评审判断。

整理工作区时，可以将 Task 移入 `ai/plan/` 的子目录，更新导航链接。移动后原编号和状态继续有效。新建 Task 仍登记在主索引，索引只保存导航和下一步。

已结项或退役的 Initiative 可暂留清单，方便回顾。需要整体归档时，先切换指向该 Initiative 的 Focus，并明确处理仍登记的 Task，再按资料归档流程移出 Initiative 正文与清单。已有 Task 的独立交付和历史编号沿用原记录。
