# 0552–0554 · 内容构建输入边界

## 已接入的读取与写入

- Story 目标、作者导航和实体引用面板通过 authoring-project-index.resolve 按记录、真实表和自然键定位。storyEntries 仅供查询，主动和被动同键时返回歧义。同包重复与跨包候选分开。项目读取号只供当前查询的引用定位。
- 同一编辑记录可以跨文件重新定位。打开实体时保存观察修订，提交时检查目标文件此后是否被改写，再核对路径、自然键和原值。另一个文件的保存不会使本文件过期。撤销、重新载入或合并产生新工作视图，要求重新取证。旧标签没有权限把同 ID 重建推断成原对象。
- 现有 Story 改名继续由 planStoryIdentityChange 负责引用补丁。这里只处理选中目标，跨工具的统一提交与逆操作由 0562 接手。

## 快照寿命和成本

每次调用 snapshotSource 都在读取正文前核对原路径、可移植名称和大小写冲突。ZIP 使用已打开的归档，作者 Blob 和工作修订声明为固定输入。无固定凭据的目录重新枚举并逐字节复核已读文件。复核本身需要第二次 I/O，不能把这种来源记成只读一次。没有读过的资产不允许在这种快照发布后补入。带版本回调的来源在枚举前后与发布前检查同一版本。

同一快照共享字节和解码 Promise，错误也共享。原值冻结，业务转换在副本上进行。索引不要求资产正文。损坏 JSON 保留原字节，其他可读文件仍可定位。发行输入未重组时沿用同一份快照，另行重读输出是独立请求。常规包、作者单文件和历史无清单 ZIP 工具的准入条件仍有差异。

## 0555–0558 切换清册

正式清单版本定为 **formatVersion 2**，与当前单实体布局的 1 区分。根文件 datapack.json 保留 modName、name、version、dependencies、author、icon、color。新增 definitions 为参与构建的相对路径数组，order 为有序表到完整自然键序列的映射。清单外的 JSON 不自动参与。资产从实际发行选择中取得。编辑归档自身的版本号独立。0555–0556 已在读取、工作副本检查及发行选择中接通显式版本 2。下表由 0558 完成切换，见[[ai/initiatives/engine-pipeline/link-build-stage|构建实测]]。

| 对象 | 同步切换位置 | 复核 |
| --- | --- | --- |
| 内置 Base | src/arona-clicker/content/base-pack 的清单与 content.json、scripts/sync-base-datapack-bundle.mjs | 与默认 Datapack 逐表比较，重放默认开局 |
| 文件夹 Base | datapack/base@1.0.3、scripts/base-datapack-export.mjs | 从导出文件生成清单，重复生成文件与业务顺序一致 |
| 开发目录与 ZIP | datapack-dev 下 addition_test、area-achievement-demo 和三个 ZIP，src/ui/development/area-map-demo | 逐个核对目录与 ZIP 身份，不能凭近似文件名覆盖不同版本 |
| 作者创建、复制与发行 | package-library、pack-authoring-source、working-copy、pack-release、project-layout | 新建、移动和删除同步维护参与文件，旧布局只供受控转换，实物重读核对图片 |
| 受控样本 | tests/data/datapack、tests/engineering-modularization、tools/datapack-editor/ui | 清单生成器与正例一次切换，仅保留明确的旧输入拒绝测试 |

## 复测记录

2026-12-15，main a2157774 加已有工作树。Chrome 子进程未能启动，改用本机 Edge，经独立浏览器配置执行原 IndexedDB 用例。浏览器输出改用管道持续排空，保留原超时、测试步骤和断言。测试暴露的剧情原文写入、意群版本切换和未改文件对象复用问题均已修复。两次成功实测的容量样本冷读分别为 611 和 741 ms，单文件保存各为 13 ms。仅用于回归复演，不作为性能承诺。

联合回归共 23 个文件、175 项通过，无跳过。没有运行全仓测试。以下为本次 PowerShell 命令。

```powershell
$env:ARONA_TEST_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'; npm.cmd test -- tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/entity-document.test.ts tests/engineering-modularization/entity-files.test.ts tests/data/datapack tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/content-source.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/tooling/engine-repairs.test.ts tests/tooling/startup-assets.test.ts tests/data/runtime-content/runtime-content-reference-rules.test.ts tests/ui/runtime-editor/runtime-editor-definition-diagnostics.test.ts
```
