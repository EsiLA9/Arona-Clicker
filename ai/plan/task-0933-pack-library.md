# Task 0933 · 包库、来源与持久化适配

状态：待验收

## 1. 任务目标与范围

分开内容记录管理与文件操作，使更换适配器不会改写业务规则。

## 2. 当前实现

package-library、pack-manager、pack-storage、adoption-store、author-save-queue、归档与资产文件共同管理来源。

主责索引 0933 共 28 条。基准路径样本 `src/data-services/archive/archive-writer.ts`、`src/data-services/assets/image-store.ts`、`src/data-services/assets/pic-resolver.ts`。关联验证样本 `tests/engineering-modularization/author-pack-indexeddb.test.ts`、`tests/engineering-modularization/r1-regressions-file-persistence.test.ts`。

## 3. 目标设计

包记录、作者文件、采用快照和图片资产各有清楚所有者。持久化与归档实现只在边缘接入，产品服务读取明确结果。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追导入、工作副本、保存排队、导出和移除。将文件操作、记录索引与业务裁决分开，保持内容身份、版本冲突和失败清理。量化 Datapack 的混合环。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0932，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

同名不同版本、取消导入、并发修订、写入失败、重新打开与导出再导入保持一致。核对 IndexedDB 及文件持久化回归。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追导入、工作副本、保存排队、导出和移除。
- [ ] 同名不同版本、取消导入、并发修订、写入失败、重新打开与导出再导入保持一致。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前 da80fa60。基准覆盖索引 28 条逐角色核查：归档/图像/图片解析仍在 IO 边缘；adoption-store 保留已采用事务、作者保存队列/回执/重放、目录修订 CAS 与文件事务保留原实现，source-snapshot 仍为不可变来源字节读者。不是将整个库挪到另一文件。

实际变更：
- `pack-record.ts` 拥有 StoredPack、身份、slot、pane、配置/应用快照及原始稳定 digest；manager 仅维护集合、顺序、配置和冲突。record-only 的 storage、作者 pin、编译、working consumers 直接引用叶模块；不再反向依赖 manager。
- `pack-storage-contract.ts` 提供同步/异步目录与显式 AuthorFileStore capability。PackageLibrary 不再 import/instanceof IndexedDb；IndexedDb 仍同一个事务实现并返回自身 capability。保存、发布、失败和重开模型不变；原 store identity 与 capability identity 都参与过期 read/last-runnable 防护。non-author store 仍不能发布作者文件。新增 `tests/engineering-modularization/package-storage-capability.test.ts` 直接通过不继承 IndexedDb class 的适配对象调用真实库，双独立 IDB 连接确认 stale CAS 不成功，重开只读已提交 owner epoch、manifest。
- `author-pack-preview.ts` 仅声明真实 pinned 文件与 root；organization/control 不再引用生成/导入服务；`working-copy-contract.ts` 分开 working file/input/storage，消除 switch draft 反向依赖。工作稿生命周期、版本队列、撤销与回执仍归 WorkingCopies；独立 `working-source.ts` 拥有不可变工作 revision 的读取/解析缓存，并由作者 query/编译真实消费。导出所用 `runtime-author-files.ts` 共享原作者元数据过滤；未改变编辑归档和发行文件规则。

验证：预读基线 7 files/45 passed（533657ef 组四工作树，非宣称 da80fa60 完整冷基线）；第一轮后测 `.test-artifacts/0933-0935-final.log` 13 files/76 passed，另 native Chromium 1 skipped（未配置 ARONA_TEST_CHROME）；真实作者 r1 文件持久化 4、包恢复 9、roundtrip 2 均通过（精确 r2/r3 ZIP 重导入，保存目录跨文件一修订/撤销，失败配置保留旧运行及新 draft）。第二轮 adoption-atomicity 26、author-action-receipt 19 通过：CAS、末请求失败不替换、失去 ACK 后冷恢复、旧 scope fencing。Fake IndexedDB 隔离，不使用仓库/用户真实数据。Atlas 同口径 `legacy917.mixed.filter(x=>x.modules.includes('Data Services'))` 后测 []；之前 9 节点 Datapack 混合环（adoption→ContentInput→manager→storage→adoption）已断且 residual preview/draft 两个 SCC2 清零。保留浏览器原生测试缺口，不将 fake IDB 等同浏览器验证。

最终第二轮直接 Vitest（\`.test-artifacts/0933-0935-final2.log\`）：17 files / 128 passed，exit 0，69.43s；新增 capability adapter 1、working-content-query 5、authoring-project-index 6、declared-project 8 均通过。
