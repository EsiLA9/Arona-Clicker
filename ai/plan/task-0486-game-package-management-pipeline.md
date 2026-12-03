# Task 0486 · 统一游戏内数据包管理管线

状态：基础管线已施工，待产品验收

## 1. 任务目标与范围

将 /game 的包库、领域详情、文件布局、应用和导出接成一条作者管线。0485 定立的包文件所有权继续使用。本组对应 M04 作者管线及 R02-B/C 消费者，正式浏览器结项由 0482 承接。

## 2. 当前实现

0485 已交付按 recordId 归属的作者文件、修订和待修正输入。现有 World 和 Story 使用文件视图，但创建视图依赖工作台预加载，保存冲突缺少保留输入的重读入口。文件布局规划器位于 Data Services，现有布局界面属于已弃用的 /editor。Runtime 的应用和运行导出各自准备候选。

## 3. 目标设计

包库管理来源、目录和启用选择。作者详情读取包文件的声明投影，操作定位到所属包和文件，并自动提交。回退单个声明以该包的初始基线为准。文件树是布局，索引是派生读模型，Registry 消费通过严格校验的固定组合。可编辑归档携带作者状态，运行 ZIP 携带目标包的可运行内容。

### 默认文件合同

新建包、导入验收样本、作者写入和运行导出统一采用按类型分目录、一个独立实体一个 JSON 的布局。采用下列文件形态，清单是包身份、依赖和格式版本的唯一来源。

```text
datapack.json
world/inits/main.json
world/areas/harbor.json
world/spots/lighthouse.json
story/stories/first-arrival.json
story/entries/harbor-welcome.json
story/pools/harbor-daily.json
story/directories/harbor-series.json
items/ferry-ticket.json
config/affection.json
assets/images/lighthouse.webp
```

实体文件沿用现有定义表的 JSON 形状，例如 `lighthouse.json` 只有一个 `spots` 声明。购买与升级规则留在 Spot 文件，节点与连线留在 Story 文件。拥有独立身份且可单独引用、编辑和恢复的对象各有文件。全包单例配置放在 `config/`，资产放在 `assets/`，保留相对路径。

路径由实体类型和稳定的文件名标识决定。新建时用实体 ID 派生合法文件名，有冲突时明确报出 ID 和路径。已有文件的位置在显示名和归属变化后保持稳定。引用使用实体 ID，按 Init、角色、故事系列展示的分组由文件声明派生。调整 Spot 的 `areaId` 只保存 Spot，Area 明示的默认设施由作者处理。包库按包保存修订和恢复状态，索引从文件派生。

运行 ZIP 保留实体、配置与资产路径。候选构建据根清单和实体文件形成 Registry 所需的合并定义。按文件枚举时使用确定的路径顺序，业务顺序读声明内已有顺序字段或嵌套列表。完整文件历史留在包库，可编辑归档继续携带当前文件、基线和恢复数据。默认布局适用于新工作，历史聚合包、任意目录重组和旧布局格式兼容退出本组范围。

| Task | 独立交付 | 依赖 |
| --- | --- | --- |
| [[ai/plan/task-0487-author-file-session-and-conflict|0487 · 文件会话]] | 按对象打开、保存、冲突重读与单声明恢复的共用入口 | 0485 |
| [[ai/plan/other-work/task-0484-ias-inspect-and-edit-in-place|0484 · IAS 原位编辑]] | 先验 Spot，再接 Area 和 Init | 0487 的有效保存与恢复入口 |
| [[ai/plan/task-0488-author-declaration-index|0488 · 作者索引]] | 查询摘要、按需读取、受影响文件重索引 | 文件地址合同明确后可并行 |
| [[ai/plan/task-0489-story-package-file-consumers|0489 · Story 接线]] | Story、Entry、Pool 与 Directory 使用同一作者文件服务 | Spot 首链及 0487、0488 的消费接口 |
| [[ai/plan/task-0490-game-package-file-layout|0490 · 默认文件布局]] | /game 包管理展示文件结构，新建实体自动落位 | 0487 的批次合同。与 0491 验收新文件往返 |
| [[ai/plan/task-0491-package-candidate-build|0491 · 候选构建]] | 正式应用、运行导出和普通态转换复用构建，发行包保留分片 | 可与首链并行 |

## 4. 施工方案

首批做 0487 和 0484 的 Spot 样本。用每个实体各有一个 JSON 的包，验证读取、修改、关闭重开、恢复和失败处理。然后接 Area、Init、Story，并沿用同一声明地址和诊断。0490 接通新包与新实体的默认落位，0491 验证分片发行包的运行投影。

## 5. 依赖与施工边界

沿用 0485 的源 ZIP 保存、目录 CAS、作者文件历史、停用包保存及已应用产物合同。旧 Draft 已按 0485 退出，旧 /editor 为弃用入口。历史 Task 保留各自状态。

## 6. 验收标准

从 /game 导入一份默认布局的 ZIP，进入编辑态后新增、修改并恢复 Spot。核对新增自动获得独立文件、归属变更只改该 Spot，导出的作者归档及运行 ZIP 保留实体和资产路径。并行准备含依赖启用组合和停用包。记录 recordId、保存修订、受影响路径和实际运行版本，验证重复启用同 ModId 被拒绝、保存和发布失败后可读已保存数据、独立重开恢复上次应用。完整交互及输入法证据交 0482。

## 7. 工作项

- [ ] 通过 0484 Spot 首链并确认服务合同。
- [ ] 验收领域消费者、索引、布局与候选构建切片。
- [ ] 整理跨包与失败证据并交接 0482。

## 8. 施工记录

默认文件合同已落地。`4792e3b` 接入默认格式与分片 ZIP，`65fe1d7` 接入 World 实体文件，`534650e` 收口应用与导出构建，`fade30b` 接入重读冲突处理及文件级读缓存，`de35873` 接入 Story 消费者。真实存储测试覆盖实体文件隔离、恢复、冲突与分片往返。索引复用未改文件的解析以及可重用的引用请求，按当前组合解析目标变化。正式交互结项依 [[ai/plan/other-work/task-0482-author-game-browser-acceptance|0482]]。

作者文件 Chromium、作者索引、旧写护栏、工作区栏位、模块化回归和 Schema 同步共 83 项通过。TypeScript、架构、文档和生产构建通过。真实 Chromium 用独立 IndexedDB 连接验证保存冲突与回退，并从实际文件弹窗验证新建 Init。
