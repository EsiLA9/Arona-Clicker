# context-packs/datapack-schema — Datapack、Registry 与 Schema

> 本文回答：数据内容、引用验证与编辑器协议任务应从哪里进入。

包管理与内容编辑使用 `/game` 高级编辑器。旧独立编辑器已经退出。复用布局、归档或定义读取能力时，先查 `src/data-services/` 的现有实现。涉及 Schema 生成与同步时沿用现行工程流程。

| 任务 | 入口 |
| --- | --- |
| 包结构、解析与导入 | [[package-io-and-source-layers]] |
| Registry 装载与内容解析 | [[datapack-and-registry]] |
| 类型、字段或枚举的 Schema 同步 | [[ai/guide/conventions/schema-sync]] |
| 现行结构与生成 | [[ai/guide/conventions/schema-sync]] |
| 游戏内 Runtime Editor | [[runtime-editor-and-project-checks]]、[[runtime-content-coordination]] |
| 编辑态包的文件、修订与正式应用 | [[package-io-and-source-layers]]、[task-0485-authoring-pack-owns-files（归档）](../../archive/README.md) |

先按任务读取对应契约、Registry 实现与测试。改作者字段时同步源类型、生成 Schema、编辑器补充元数据和相关验证；不手改生成文件。
