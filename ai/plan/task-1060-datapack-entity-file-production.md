# Task 1060 · 统一主动生成的实体文件规范

状态：待验收

## 1. 建设目标与范围

Base 与缺失作者源的合法记录仍聚合分表；同尾名 Pic 会互相覆盖。

## 2. 当前实现

基线 209003f2。依据正式源码、实际 base@1.0.3 产物及 Datapack 审查（2026-12-28），以当前源码核实为准。

## 3. 目标设计

标准包以单实体文件组织，同类 ID 包含完整可逆的身份，大小写及平台合法性处理；manifest 声明物理路径和顺序，包级配置独立。保留外部原文件与资产原字节。

## 4. 施工方案

Base 文件夹、Bundle、无源作者文件、新建、主动 layout CLI 共用同一个文件规划器；统一检测声明与资产路径冲突，逐步清退重复生产方式，保留运行聚合。

## 5. 依赖与施工边界

依赖：1059。保留单 main 工作树、不推送、不修改用户存档；不将运行期聚合强制文件化；不维护无价值历史兼容。

## 6. 验收标准

Base 354 实体（随有意新定义调整）全部有唯一文件；声明 ID、顺序、资产、有效解析和构建等价；Hoshino 两身份安全共享同素材；真正原文件不可悄然重建。

## 7. 检查点

- [x] 实际消费者迁移
- [x] 针对性验证
- [x] 回写结果与待人工验收事项

## 8. 施工记录

2026-12-28：负责人正式授权开始。基线 209003f2，工作树干净；用户要求单一图像资源管理及独立实体设计。
Implementation: planEntityFragments now owns one declared entity per file and canonical full identity (percent encoded type, owner, key and uppercase); active/passive Entry folders separate, singleton/extras independent config, collision checks fail closed. Base managed distribution, source-less author creation, explicit CLI entity splitting, new Story/Entry/world/Item/Resource creation and the reachable legacy draft exporter use these paths. Existing source files and imported original bytes are not normalized. The legacy runtime draft exporter removed 31 hard-coded table entries, includes pinned catalog image bytes, and rejects absent zip Pic assets; author-file-owned packs use formal export instead. Static Base bundle stays an aggregate compilation carrier; its existing check still passes.

Migration: emitted a staged fresh Base distribution through the real exporter, verifying strict prepared content equivalence. Compared old actual inventory (33 files) with clean Git-tracked paths; rejected reparse points/empty unexpected directories, verified the three image bytes unchanged, retained the old tree as a rollback copy until post-install verification. New distribution contains 360 files total, 354 entity JSON files + 2 config files + manifest + 3 images. Both Hoshino avatar/background keep unique file paths and source assets. Managed exporter protection for unknown files was not relaxed or altered.

Validation: tsc --noEmit, schema, development packs, architecture (review-only existing notices), bundle --check and distributed --check all pass. Targeted six files 60/60; expanded entity/declared/roundtrip 51/51 after adding explicit missing-asset validation; isolated r1 file persistence 4/4 after updating the synthetic malformed-manifest fixture, real persistence UI scenario passed within 24s; 3 further UI/adoption files in combined run passed. Base exporter filesystem safety suite 9 passed / 2 platform-dependent skipped, actual one-file-per-entity test separately passed. Browser-only IndexedDB/integrated-button suites default-skipped (ARONA_TEST_CHROME not configured); independent browser acceptance remains 1062. Git baseline permits exact rollback. No save files or user checkpoints touched.

1062 联合验收：新 Base（包含 1061 的 17 个主题声明）共 377 文件，其中 371 独立实体、2 配置、3 图片、清单。三个原图与 209003f2 的字节完全相同，373 Manifest 定义路径，17 表/266 顺序项。实际内置生成副本亦带原图；生成检查通过。详见 result.md。
