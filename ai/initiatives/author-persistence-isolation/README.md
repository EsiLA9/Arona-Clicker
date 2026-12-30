# 现行作者文件持久化独立

目标是让现行文件保存可独立证明。正式启动已调用 game.retireLegacyAuthoring()，旧 Story persist 在该条件下返回 true。先核实调用语义，不把同步返回当文件成功。本组不触碰旧协议退役操作。交付调用清单、状态归属和回执证据。

## 施工清单

- [[ai/plan/task-1242-author-persistence-isolation|1242 逐个核实保存调用与返回值]]
- [[ai/plan/task-1243-author-persistence-isolation|1243 分离视图记忆、文件保存与旧恢复职责]]
- [[ai/plan/task-1244-author-persistence-isolation|1244 核对保存受理、修订与回执归属]]
- [[ai/plan/task-1245-author-persistence-isolation|1245 收束自动保存、失败重试与冲突]]
- [[ai/plan/task-1246-author-persistence-isolation|1246 验证 Story 与 Entry 的文件保存独立性]]
- [[ai/plan/task-1247-author-persistence-isolation|1247 验证 Runtime 与世界实体的文件保存独立性]]
- [[ai/plan/task-1248-author-persistence-isolation|1248 覆盖启动、卸载与异步中断]]
- [[ai/plan/task-1249-author-persistence-isolation|1249 独立证明现行保存不依赖旧协议]]

## 交付约定

按 [[ai/plan/00-index|总施工顺序]] 核实依赖。每阶段在此汇总当前修订、场景、证据位置、缺口和下一责任项。以真实作者副本和隔离存储验证，自动化、实机、人工审美裁定分列。当前协议下的工作稿、修订、历史与失败输入必须保护。无旧 UI、旧协议或偏好迁移义务。

## 结果

1242 调用清单见 [consumer-inventory.md](./consumer-inventory.md)。1243–1249 现行文件链修订与实机专项证据见 [verification.md](./verification.md)。正式入口冷启动仍留 1261 验证；旧协议未退出，1262 独立验收和另行授权门槛仍有效。
