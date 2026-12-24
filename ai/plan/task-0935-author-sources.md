# Task 0935 · 作者工程、引用与版本查询

状态：待处理

## 1. 任务目标与范围

让同一版本的工程查询、声明、引用和诊断能够一致重现。

## 2. 当前实现

author-content-session、authoring-project-index、reference-index、content-link、working-content-query、authoring/schema 连接解析与作者查询。

主责索引 0935 共 35 条。基准路径样本 `src/data-services/authoring/author-content-session.ts`、`src/data-services/authoring/author-content-sources.ts`、`src/data-services/authoring/author-declaration-restore.ts`。关联验证样本 `tests/engineering-modularization/author-content-session.test.ts`、`tests/engineering-modularization/author-content-sources.test.ts`。

## 3. 目标设计

版本身份、声明、链接、查询和诊断各自可定位，引用事实只有权威来源。编辑器拿只读查询与编辑命令，生成协议沿现有生成过程维护。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿同一实体追原始数据、有效内容和正式查询，核对变更影响和缓存失效。整理重复引用逻辑与环，保留各版本只读边界。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0934，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

author-content-sources、content-query、content-link、author-roundtrip 通过。版本切换、引用重命名与缺失来源不会混用，生成协议一致。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿同一实体追原始数据、有效内容和正式查询，核对变更影响和缓存失效。
- [ ] author-content-sources、content-query、content-link、author-roundtrip 通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
