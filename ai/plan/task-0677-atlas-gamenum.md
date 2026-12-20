# Task 0677 · GameNum 建图与投影双向依赖复核及处置

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。复核 GameNum 建图与 Affector 投影的双向依赖。若可以让状态职责更清楚，完成拆分和迁移。若保留局部环，交付可复查的调用约束与行为保护。

## 2. 当前实现

`src/engine/expression/game-num-build.ts` 导入 markDirty、syncAffectorProjection。`game-num-tag.ts` 反向使用 attachAffectorFlow、exprResourceDepsOf。`game-num.ts` 也发起投影同步。仅移走表达式依赖提取仍留下 attachAffectorFlow 这条边。静态双向引用不能证明运行递归或性能损失。

## 3. 目标设计

优先比较两种实现。可将纯表达式依赖提取和流节点挂接的基础操作下沉，确保下层不再导入投影协调者。也可由 GameNumSystem 在树完成后显式编排投影，分离节点注册与标脏通知。选择能明确谁维护 nodeReaders、父子关系、zoneIndex 和脏集合的方向。保留首次构造和增量更新的先后顺序，禁止引入第二份索引。

## 4. 施工方案

先沿构造、动态挂载、值变更、卸载和回滚画出实际调用顺序，核对 game-num-invalidation 与 command-affector-integration。写出触发失效的最小行为用例，再迁移调用方并重测。若两案均造成额外状态同步或生命周期倒置，记录具体反例、保留边的理由和下一次触发复查的条件，补足风险用例。

## 5. 依赖与施工边界

独立评估，优先级低于作者主链。与 0675 共享产出对照。复算时沿用 `ai/plan/galhcg-atlas/inspect-imports.cjs` 的分析口径，在隔离副本记录结果，避免覆盖原始证据。

## 6. 验收标准

通过 npm test 对照生产失效、命令回滚及帧顺序。检查依赖替换后旧读者退出、新读者仅生效一次、无变化不误报、失败恢复原贡献。给出改前改后实际导入路径及强连通成员，检查是否经第三个文件绕回。保留环时把两条边的调用条件交给 0678。

## 7. 工作项

- [ ] 双向边和调用顺序复算
- [ ] 方案取舍与实际处置
- [ ] 行为对照与图谱交接

## 8. 施工记录

待施工。
