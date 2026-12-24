# Task 0865 · 核实存档来源与可用行为

状态：待验收

## 1. 任务目标与范围

确认可列举、可读写的进度来源，把结果落实到存档页数据入口。

## 2. 当前实现

controller/controller-save.ts 明示手动和自动共用一个槽。main.ts 调用 persistProgress。src/data-services/datapack/adoption-store.ts 的 ProgressSlot 绑定 adoptionId 和 saveRevision。

## 3. 目标设计

分别描述运行中、已保存、无正式进度、临时会话、检查失败。为各状态列出可显示字段、可执行动作和刷新时机。

## 4. 施工方案

沿 ctrl.host.progress 到 src/arona-clicker/runtime/runtime.ts 核实读取边界。优先复用已有查询，必要时提供最小只读摘要。记录哪些字段只属于现场，核对是否有其他正式可列举来源并在施工记录列明。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-saves/README]]。读取摘要不得调用 restoreProgress、提交保存或直接访问 IndexedDB。不引入新槽协议。

## 6. 验收标准

用正式与临时会话、缺失和失败样本验证摘要。连续保存两次仍只有真实可读条目，旧修订不被列为备份。

## 7. 工作项

- [x] 确认可列举、可读写的进度来源，把结果落实到存档页数据入口。
- [x] 用正式与临时会话、缺失和失败样本验证摘要。连续保存两次仍只有真实可读条目，旧修订不被列为备份。

## 8. 施工记录

新增正式运行宿主 inspectSavedProgress/onSavedProgressChange：仅只读打开真实 adoption 当前快照，使用既有校验和 checkpoint 解码；只返回独立的世界线、位置、帧数、保存时钟、轮次数、正式包组合和身份，不向 UI 暴露完整 checkpoint 或直读 IDB。唯一槽在手动/自动保存时递增修订。覆盖临时、未建立槽、已有正式进度、检查失败和其他窗口修订冲突。验证：adoption-atomicity 新隔离测试，查看不暂停/恢复/写入，现场推进不改变已保存摘要，连续保存不产生第二条记录，失败时保留旧可靠结果，冷重启可认同同一槽。

本组实际 Controller 与隔离存储自动化已完成；真实 /game 浏览器联合验收由负责人统一记录，待人工复看。


实际浏览器正常运行时只显示一正式进度槽，现场推进与尚未读取的最初快照区分，保存 r1→r2 仍同采用ID。正式持久化专项26/26（含2条新只读/冲突测试）。
