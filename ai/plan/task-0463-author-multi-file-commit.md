# Task 0463 · 验收同包跨文件的复合提交与撤销

状态：待处理

## 1. 任务目标与范围

一次针对多个同包声明的用户操作要么全部提交，要么保持原修订，并能一次撤销。本切片对应 M04-B 的 P2c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`changeWorkingDefinitions()` 已把 touched 文件集合交给 `PackWorkingCopies.write()`。已有分片写入测试和 Story 节点/Stage 同文件样板。读写仍需校验坏文件、地址过时、重名和多声明的真实行为。

## 3. 目标设计

命令在一个预期修订上计算全部 `WorkingDefinitionChange`，含文件、表、ID 及操作。写入端逐项校验后仅产生一次新修订。文件集和字段输入一起提交。跨包操作整体拒绝并定位归属。

## 4. 施工方案

用现有 Story 节点/Stage 路径确认同文件合同，再用 Directory 的现有批量改动接一条真实同包跨分片命令，保留独立的命令预览与恢复给 0478。

首个跨文件样本取 `directory-management.ts::pendingOrder` 的兄弟目录顺序。例如 A、B 位于两个文件，顺序从 `A:0/B:100` 改为 `A:100/B:0`。为每项保留原声明地址和预期包修订，整体预检有效后写入。第二项地址过期时两个文件均不得写入。Story 改 ID 与已确认的同包引用、跨表 Entry 转换、Area 双向出边可复用这条路径。单声明操作使用既有提交机制，依赖按实际命令划分。

通用定义弹窗已经有 `data-working-new-path`、`data-working-new-table`、`data-working-add`、`data-working-remove` 和 `data-working-field="id"`。以它们验收创建、删除和单声明改 ID。添加前验证包、文件可编辑、目标表以及该包内 ID 唯一性。已存在已知引用时交领域明确处理或报告冲突，通用操作没有跨包级联。文件级新建、移动和复制拓展保持后续范围。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0462-author-structured-field-conflicts|0462]]。不增加写入日志、跨包事务或目录预览服务。

## 6. 验收标准

两文件整批提交并共享单次撤销。第二目标过时、缺失或非法时两文件及修订均不变。保存失败后当前编辑仍可重试，运行内容不变。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接同包跨分片批量命令并证明失败无部分写入。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。Directory 和领域复合命令可直接提交一批已定位操作。
