# 0485 / P01 · 包所属的文件与修订事务

状态：P01 服务已交付，等待后续判定。

## 目标行为

以两个目录记录建立各自的 r0 → 读出 A 文件字节 → 比较当前头、辅助版本和文件版本 → 同事务写一份 Blob、r1 清单与头 → complete 后回读。先建不清理旧数据的 IDB 升级能力；删除旧键由 P10 切换。

## 当前实现

施工前，pack-storage.ts 的 IndexedDbPackSnapshotStore 从 pack-snapshots/current 恢复包库，saveWorkingCopy 按原始包写完整对象。PackageLibrary 的快照队列只串行化当前实例。文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

按设计增加 author-pack、author-revision、author-file、author-recovery 及来源附件存储。文件版本不可变；author-pack 是唯一作者头。修订清单直接读旧版，Blob 可按路径取出。目录提交令牌用于所有包库快照写路径。

### 目录提交合同

```ts
type PackageDirectorySnapshot = PackManagerSnapshot & {
  readonly directoryRevision: number;
};
```

- 保留现有 `packs`、`enabledIds`、`order`、可选 `selectedSlots` 和可选 `lastApplied`。空库和无令牌的 v1 快照以 r0 为初值，非法修订报错。
- 调用方持有最近读取或成功写入的修订。修改目录、启用配置或发布正式应用记录时，在同一个 IndexedDB readwrite 事务内读取当前修订、比较期望、写入下一修订。只在事务完成后返回新版本并更新调用方令牌。过期写拒绝并要求重新读取；失败不自动用新令牌重试旧内容。清空目录也消耗一个版本，避免旧调用方重新写入。
- 包记录与作者文件的创建、删除、manifest 元信息更新使用同一事务覆盖目录和 `author-pack`，以及涉及的历史、文件、恢复和来源附件。已拥有文件的目录项不能用旧普通路径删除或改 manifest。P01 交付存储入口，原界面仍使用旧工作文件；后续切片接管打开、导入与领域操作。
- 普通文件写入只提交作者记录、清单、文件字节和辅助项。独立的作者头与辅助版本负责检测过期写。普通提交不得单独改 manifest，也不会增加 `directoryRevision`。历史清单和文件字节可直接按明确版本读取。

修改 pack-storage.ts 的升级、原子读写和快照令牌，接入 package-library.ts 现有快照写；同步存储接口保留固定包既有语义，作者入口在无 IDB 时报告不可写。测试用独立 IDB 连接。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

无。现有 UI 仍按原入口运行，底层能力由真实数据库读写验收。

## 失败与重试

模拟 quota／事务 abort 及旧连接阻塞升级，保证旧数据可读或提示重开。两个连接提交相同期望版本只有一个成功。

## 独立验收

重开读回 A 的 r0/r1、B 的 r0、原始 Blob；断言单文件只增一个 Blob，资产版本不重写。并发目录写拒绝旧令牌；坏文件内容可作为字节取回。

## 工作项

- [x] 实现版本化目录保存与文件存储服务，接入现有包库快照写入。
- [x] 验证真实 IndexedDB 事务、升级、关闭重开、包间隔离与过期冲突。

## 施工记录

P01 已实现。新增 IDB schema v2，升级保留 v1 包库快照和旧 `work:`。目录写从 `PackageLibrary` 传期望版本，作者文件事务以 recordId 定位并保存独立修订。实际 Chromium 测过两连接竞争、占用升级、事务中止、注入配额错误、重读、包间隔离、元信息同事务以及删除范围。复测时将 `ARONA_TEST_CHROME` 设为 Chromium 或 Chrome 的可执行路径，再运行 `npm test -- tests/engineering-modularization/author-pack-indexeddb.test.ts`。此处停工等待后续判定。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。

P01 已通过下游开工复审。证据集中在 [Chromium IndexedDB 用例](../../tests/engineering-modularization/author-pack-indexeddb.test.ts) 的 `exerciseStorage`。

| 检查 | 对应用例 |
| --- | --- |
| A r0/r1、B r0 | 重开后按路径分别读取 A 的初始和当前字节，并检查 B 的头仍为 0。 |
| 单文件只增一个 Blob、资产版本保留 | 用独立连接对 `author-file` 按包计数，A 从 3 条增至 4 条，B 始终 3 条。r1 清单的资产仍指向 r0。 |
| 坏文件字节 | 独立重开读到 `{broken` 原文，失败提交的 r2 字节和清单均缺席。 |
| v1 升级 | 先用原 schema 写目录和 `work:legacy`，随后验证阻塞提示、v2 重开、目录 r0 及旧键留存。 |
| 目录令牌隔离 | 目录到 r3 后提交 A 的单文件更新，另一连接仍读到目录 r3。 |
