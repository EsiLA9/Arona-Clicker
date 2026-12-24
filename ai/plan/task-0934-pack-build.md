# Task 0934 · 内容构建、增量更新与装载

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按包入口比较当前编辑、已保存、运行与基础包。
- [ ] content-incremental、prepared-content、current-project-layout 和 current-schema 对照通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
