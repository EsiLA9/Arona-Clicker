# Task 1050 · 剧情结构 · 开发 Base 更新与 NPC 来源解析

状态：待验收

## 目标与边界

开发启动沿用 main.ts 注入的 TS Base 和 development-bundle-refresh.ts 的内容比较。仅刷新内置来源。包管理允许从内置 Base 新建独立编辑副本并选择替换启用槽，保留旧副本与工作稿，不自动合并。通过正式导出工具同步发行物。

## 实现与验收

核实作者文件副本、工作稿与 source-session.ts 的局部索引。当前作者定义优先，依赖只读，不能混入其他版本或用全局同 ID 补缺。核对老师、其他 NPC、变体、匿名、旁白和真实缺失引用。用 NEO Navi 选择老师，检查气泡、回显和正文。核验 Base 产物、开发刷新和同名副本隔离。

## 施工记录

归属 [[ai/initiatives/story-structure/README|剧情结构重构]]。

已重新生成 Base 发行物并核对 TS 源与分发目录。开发环境继续按内置来源内容比较，未对旧工作稿执行合并。高级编辑器包管理选择 Base 编辑副本后可从本次启动源码新建独立副本，可选替换启用集草案中的 Base，应用前保持运行版本不变。版本重复或草案已变时保留原选择。

修复工作稿单独建表遗漏依赖人物和图片的问题。发言者仅取本稿与已解析依赖，不允许将运行态中本稿已删定义重新补回。文件型编辑副本、老师气泡与 Navi、彩奈候选、跨包依赖与同名版本隔离、创建并交换草案均有自动化覆盖。未取得报告者旧副本，无法断定它是否缺少 NPC 声明，未替它补写数据。

验收入口为 tests/ui/workspace/neo-entry.test.ts、neo-story.test.ts、tests/engineering-modularization/story-source-session.test.ts、development-bundle-refresh.test.ts。使用隔离 IndexedDB 与 DOM。真实浏览器旧副本待人工对照。
