# Task 0472 · 迁移 Entry 抽取池成员管理

状态：待处理

## 1. 任务目标与范围

从 Entry 页查找关联池，编辑成员、顺序或归属时写回唯一的池声明。本切片对应 M04-B 的 E2c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`src/data-services/contracts/passive-pool.ts` 的 `PassivePoolDef.children` 持有成员关系。现用 Entry 表单通过反查显示池，旧作者模型仍参与其管理。

## 3. 目标设计

### 池声明及反查

`passive-pool.ts::PassivePoolDef` 持有 id、name?、tags?、condition?、owner?、cooldownFrames?、`children:PassivePoolChild[]`。子成员为 `{id,weight?,cooldownFrames?}`，可指现行规则允许的随机 Entry 或子池。Entry 文件没有第二份池列表。`reference-index.ts` 的声明与引用提供反查来源。

```json
{"before":{"id":"base:passivepool:schale_root","children":[{"id":"base:passivepool:schale_daily","weight":3}]},"after":{"id":"base:passivepool:schale_root","children":[{"id":"base:passivepool:schale_daily","weight":5}]}}
```

`authoring-view.ts` 的 `renderStoryEntryFields` 从 `draft.authoring.passivePools` 反查并渲染关联块，操作通过 `data-value-action`/结构化值绑定。已解绑的块在当前编辑会话可继续显示，这是视图状态。成员增删、排序、权重和冷却都写池文件。清除权重应删除可选覆写，保持成员 ID。变更目标用已有规则校验重复、允许类型和池循环。另一文件的 Entry 无需镜像写入。


## 4. 施工方案

### Step 1 · 单池反查与编辑

将关联块改用工作文件引用索引，定位 `passivePools[].children`。验证未启用包、同 ID 不同包、移除后反查与当前视图仍可操作，以及非法原文和保存失败。退出这块的 Story 草稿副本。交付单池操作给下一 Step。

### Step 2 · 有明确现有入口的跨声明提交

现用单次控件通常只写一池。若已有一条明确操作同时影响两池，按 0463 同包批处理并验证过时、失败和统一撤销。独立编辑两个池产生各自修订。不存在的「跨两池移动」无新增入口。现行删除或激活切换若仍被池引用，显示池地址并交 0470 的资格处理。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0470-author-entry-activation|0470]]。仅当已有多池操作确实跨文件时使用 [[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不改抽取算法、不创建第二份成员属性。

## 6. 验收标准

现用跨分片池命令如已证实存在，则验证一次撤销。不同包且同 ID 可区分。失败不部分提交。重启工作文件可见且 Registry 仅应用后变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 以池文件接管 Entry 成员反查与实际变更。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。抽取池覆盖凭证交 0481 审计旧写口。
