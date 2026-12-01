# Task 0478 · 完成 Directory 资料与可恢复结构命令

状态：待处理

## 1. 任务目标与范围

可修改已有目录资料，并预览移动、归档、层级和批量排序。跨标签或刷新恢复待确认参数，确认后一次写入。本切片对应 M04-B 的 E5，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`directory-management-state.ts` 的 `StoryDirectoryManagementState` / `StoryDirectoryWorkingState` 跟随目录实例。`story-editor/controller.ts` 已有文件提交和归档分支。`StoryDirectoryDef` 与 `StoryEntryDirectoryPlacement` 分别持有资料/层级和 Entry 位置。

## 3. 目标设计

### 资料字段、层级和归档

`story-directory.ts::StoryDirectoryDef` 持有 `id/initId/hierarchyString?/primary?/themeDesignId?/characterId?/parentId?/title?/description?/coverPicId?/public?/acceptExternalEntries?/order?`。Entry 的显式目录归 `StoryEntryDirectoryPlacement{initId,hierarchyString?,order?}`，已有当前用例中的 directoryId 按实际合同保留。Story 归档写 `StoryDef` 的目录/世界线字段。改变目录展示资料不改存放在该处的 Story 或 Entry。

```json
{"before":{"id":"sample:story-directory:notes","initId":"base:init:schale_office","title":"记录"},"after":{"id":"sample:story-directory:notes","initId":"base:init:schale_office","title":"记录","parentId":"sample:story-directory:archive"}}
```

| 真实控件 | 实际写入与联动 |
| --- | --- |
| `directory-management.ts` 的 `data-directory-field`：title、description、cover、theme、public、external | 对应 title、description、coverPicId、themeDesignId、public、acceptExternalEntries。无封面/主题移除可选覆写。未创建时只保留命令参数，显式创建有包、文件和 ID 后再写实际资料。 |
| move / confirm-move / confirm-remove | 手动目录移动改 parentId；根目录移除该字段。删除检查 `options.references`、层级和归属，活动目录跳至可用父级或失效页。不会自动删除附属 Story 或 Entry。 |
| sort / 确认顺序 与 Story/Entry 归档入口 | 同级排序重新计算相关 `StoryDirectoryDef.order`，允许同包跨分片。归档只改目标 Story 或 Entry 归档声明。跨包、失效层级、重复路径或发布权限冲突都在预览提示。 |


## 4. 施工方案

### Step 1 · 已有资料和创建

接现有设计字段、创建和导向文件操作。验清空封面、目录同 ID 与选择目标文件，资料在 JSON 与另一标签即时可见，保存失败可重试。交付文件地址与直接资料写入。

### Step 2 · 移动、归档与删除预览

复用 `StoryDirectoryWorkingState` 当前输入，但持久化范围只留命令、目标、原位置、预览修订。父级选择和搜索不写目录。验证刷新后参数恢复，改了源修订后要重算才可确认，撤销移动恢复原 parentId，仍被引用时阻断删除。明确校验通过和已写后的反馈，未执行命令可以提示后返回。交付预览合同给排序。

### Step 3 · 同级排序和退役

用 `sort`、`pendingOrder()` 对照实际有序项，确认后经 0463 一次写目录文件，过时或任一目标失败则无写入。分别跑取消、成功、存盘失败重试和统一撤销。退掉现用目录资料及命令写入旧 `saveStoryDirectoryToPack` 与实例内容副本的路径，失败仍可保留已确认的工作文件。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。只接现用目录结构命令。当前层级与展示规则保持。旧版目录数据迁移归 0480 的清理。

## 6. 验收标准

资料直接修改，结构预览前后对比文件。双文件移动一次撤销。取消、跨标签刷新、修订并发、跨包拒绝。返回游戏后只采用已确认文件。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接通 Directory 可恢复预览、同包提交及撤销。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。目录结构与参数保存完成后，0481 可退出按实例维护的旧内容写入。
