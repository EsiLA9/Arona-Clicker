# Task 0472 · 迁移 Entry 抽取池成员管理

状态：待处理

## 1. 任务目标与范围

从 Entry 页查找关联池，编辑成员、顺序或归属时写回唯一的池声明。本切片对应 M04-B 的 E2c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`src/data-services/contracts/passive-pool.ts` 的 `PassivePoolDef.children` 持有成员关系。现用 Entry 表单通过反查显示池，旧作者模型仍参与其管理。

## 3. 目标设计

作者引用索引提供 Entry → 池反查，`PassivePoolDef` 所在文件拥有 `children`。同包多池切换使用一次提交。不同包声明只在具备相应工作文件写权限时各自独立处理，复合跨包修改拒绝并提示。

## 4. 施工方案

沿现有池选择和成员编辑接入源定位，核对解除关联后的页面展示及刷新。退出从 Entry 草稿复制池成员的管理逻辑。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]、[[ai/plan/task-0470-author-entry-activation|0470]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不改抽取算法、不创建第二份成员属性。

## 6. 验收标准

两个分片池的同包修改可一次撤销。不同包且同 ID 可区分。失败不部分提交。重启工作文件可见且 Registry 仅应用后变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 以池文件接管 Entry 成员反查与实际变更。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。抽取池覆盖凭证交 0481 审计旧写口。
