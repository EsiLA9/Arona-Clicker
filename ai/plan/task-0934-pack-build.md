# Task 0934 · 内容构建、增量更新与装载

状态：待验收

## 1. 任务目标与范围

使内容构建每个阶段的输入、失效与错误都能单独定位。

## 2. 当前实现

pack-parser、manifest、dependency-order、content-project-input、content-build-lane 和 content-build 形成输入到候选内容的链路。

主责索引 0934 共 27 条。基准路径样本 `src/data-services/datapack/content-build-lane.ts`、`src/data-services/datapack/content-build.ts`、`src/data-services/datapack/content-project-input.ts`。关联验证样本 `tests/data/datapack/pack-parser.test.ts`、`tests/engineering-modularization/content-incremental.test.ts`。

## 3. 目标设计

读取、定义解析、依赖排序、链接构建、结果发布分段明确。增量构建与全量构建共享真实语义，输入源和错误路径可追溯。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按包入口比较当前编辑、已保存、运行与基础包。拆开变换和 IO，去除构建到工作台的反向边，复用原增量判定和诊断。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0933，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

content-incremental、prepared-content、current-project-layout 和 current-schema 对照通过。无关修改不误重建，失败不替换可用结果。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按包入口比较当前编辑、已保存、运行与基础包。
- [x] content-incremental、prepared-content、current-project-layout 和 current-schema 对照通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前 da80fa60。覆盖 27 条；仍以原 pack parser→source snapshot→声明/fragment→依赖顺序→catalog/link→strict validation→PreparedContent/Registry 为唯一构建机制，不添加替代 parse 或第二份 effective registry。

- `project-contract.ts` 独立 physical source/diagnostic/DefinitionRecord/ProjectRead/order DTO；`project-value.ts` 纯 record/key/order fingerprint；declared-project、declarations、reference-index/catalog 直接使用合同，原 project-source 只读实际源，声明与解析混合 SCC4 被消除。
- `content-input.ts` 只描述 record+可选 exact project、revision/files；adoption-store 和 source compile 直接使用，不再引用严格构建服务。 `compiled-project.ts` 是已编译 bundle 的合成来源投影（原 <record> 路径、row ordinal/pointer 不变）；working query、pack-release 和 build 直接消费。
- `working-pack-build.ts` 所有原工作快照编译/记录投影移出工作编辑会话，共享原 identity/dependency 检查与 digest；saved/working compiler 使用原 `parsePackWithProject`。 `runtime-author-files.ts` 只是作者-only file 过滤，不再让内容编译依赖 release 编排。workingProjectInput 仅依赖带精确 per-file revision proof 的 WorkingFileVectorReader；不会预加载工作台/编辑会话。
- content-build-lane 的版本证明、增量 memo、失败清理、最终 publication guard 是同一协议，保留理由是无重复路径，无需再构造缓存所有者。严格 build 的 brand 与 WeakMap 仍封闭，顺序/链接/资产诊断/最终 validation 保持原顺序。

后测第一轮 `.test-artifacts/0933-0935-final.log` 增量 9（seed574 100 次与冷构建、canonical link、strict materialization 比较；只读有证明的变化字节、过期发布 guard）、prepared 2（同一 pinned material 多实例、伪造拒绝）、project layout 4、schema 7（含 deterministic 所有 root）、parser 5、input 1 全过。第二轮增强 declared-project 8、adoption-atomicity 26 通过；current-base-export 及真实 native browser 仍由组末 gate 补验。Atlas Data Services mixed SCC 后测 []。

最终第二轮直接 Vitest（\`.test-artifacts/0933-0935-final2.log\`）：17 files / 128 passed，exit 0，69.43s；新增 capability adapter 1、working-content-query 5、authoring-project-index 6、declared-project 8 均通过。
