# Task 0935 · 作者工程、引用与版本查询

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿同一实体追原始数据、有效内容和正式查询，核对变更影响和缓存失效。
- [x] author-content-sources、content-query、content-link、author-roundtrip 通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前 da80fa60。覆盖 35 条。实际来源追踪：当前稿通过 immutable working-source 的 revision 和 exact file vectors 查询；baseline、lastRunnable 通过既有 source provider/pin、author session 代际 guard；已编译包由 compiled-project 提供合成源。原 session 仍拥有 mode/selection/write serialization/stale result discard；源 provider 仍有 predecessor/duplicate revision 规则；没有新增第二套版本记忆或引用 maps。

- `authoring-project-source.ts` 独立 recordId/revision/label/project 源；content-link 直接消费该 DTO 而非 authoring-project-index，消除两文件混合环。index 仍将 catalog/link/refIndex 装配到同一份项目身份。
- reference-index、definition-catalog、content-id/content-query/author session/project-query 使用 `project-contract.ts` / `project-value.ts`，从 reader/declaration parser 逆依赖分离；原 reference-index 仍是 declared/weak mention/status 唯一权威。policy/DSL/json-source/schema/protocol/story identity & projection 未复制或改写，已是独立规则/协议所有者，因此保留。
- author-content-sources、working-content-query、content-change-plan、author-declaration-restore 直接从 `working-source.ts` 读 exact revision、文本和 parse memo；写操作仍向 PackWorkingCopies 走既有 command、保存队列、撤销/收据。查询不引入可变第二份真相。compiled-only source 使用 `compiled-project.ts` 不加载 strict build。
- 后测一轮 17 session（反序回包、dispose、恢复选择、元数据与 overlay）、5 sources（predecessor 多版本）、6 link（有效 override、非法/缺失、asset、row drift）、5 query、2 author-roundtrip 全通过。相关源码第二轮新增 working-content-query、authoring-project-index、declared-project 验证；schema/生成协议仍由 current-schema 的确定性对照验证。Atlas 对 Data Services mixed SCC 最新结果 []。未以移动文件声称所有 fanout 消失；组合索引和 session 责任仍需保留。

最终第二轮直接 Vitest（\`.test-artifacts/0933-0935-final2.log\`）：17 files / 128 passed，exit 0，69.43s；新增 capability adapter 1、working-content-query 5、authoring-project-index 6、declared-project 8 均通过。
