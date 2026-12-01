# Task 0475 · 迁移 Area 的拓扑、进入条件与揭示

状态：待处理

## 1. 任务目标与范围

在 Area 表单编辑所属世界线、相邻区域、真实进入条件和访问揭示，验证四类配置保持各自含义。本切片对应 M04-B 的 E4b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`AreaDef` 有 `initId`、`adjacentAreaIds`、`navigationMapId`、`quickPassage`、`enterEffects`、`enterCondition`、`reveal`、`onVisitReveal`。默认设施已接文件。现有 Runtime World 操作仍可能将复杂字段提交到运行草稿。

## 3. 目标设计

### Area 声明与双向命令

`world.ts::AreaDef` 的 `initId/defaultSpots/adjacentAreaIds?/navigationMapId?/quickPassage?/enterCondition?/reveal?/onVisitReveal?` 均来自当前 Area。`WorldInformationRule` 为 `{mode:'condition',condition:Condition|ConditionGroup} | {mode:'explicit'}`，目标集合为 existence/name/utility/condition。`AreaDef.adjacentAreaIds` 是单向出边数组。旧表单的 `{areaId,type:'oneWay'|'twoWay'}` 是命令参数。`runtime-world-content-coordinator.ts::prepareTopology` 以同 Init 规则校验，`runtime-game-instance.ts` 将这类临时关系交给路由查询。文件版双向连接明确计算 A→B 和 B→A 两条作者出边。

```json
{"enterCondition":{"type":"AND","conditions":[{"target":"flag","key":"office_open","comparator":"==","value":1}]},"reveal":{"name":{"mode":"explicit"}},"onVisitReveal":["existence","name"]}
```

| 当前入口 | 文件改变 |
| --- | --- |
| `view.ts::renderAreaTopologyEditor`、`actions.ts` 的 `data-runtime-area-topology-*` | 单向加 A→B 只改 A 的 adjacentAreaIds。双向从两端验证后修改两行，同包两分片用 0463。B 是固定源、另包、缺失或不同 Init 时具体解释，允许用户另选单向。 |
| `AREA_CONTENT_POLICY` 的所属 Init、导航图和快速通行 | 写 initId、navigationMapId、quickPassage；改导航图不改邻接。改变所属 Init 时若现有父子或邻接引用不再合法，显示关联声明并阻断，避免隐式迁移实体。 |
| 策略扩展 `enterCondition/reveal/onVisitReveal` 与 `world-browser.ts` 的默认设施 | 条件写 enterCondition，切 reveal 规则到 explicit 删除该规则的 condition，访问授予写 onVisitReveal。清除某条覆写保持其他目标。Area enterEffects 当前无专用控件，保留原字段。 |


## 4. 施工方案

### Step 1 · 单声明编辑与现用资源操作

接入进入条件、访问揭示、导航及单向边。测试已有默认设施、同 ID 不同源、无权限和无效引用。新增 Area 从现有 `data-runtime-editor-new-definition` 选目标文件，填有效 Init 与 defaultSpots。删除使用现行引用检查，关联不能合法清理时保持原声明并给位置。旧编辑器已存在的独立字段用同一文件提交，可先完成。交付出边和选择资格给 Step 2。

### Step 2 · 可写双向边

用编辑包内两个 Area 分别位于 `world/office.json` 与 `world/library.json` 的样本。把两个空 `adjacentAreaIds` 分别改为含另一端 ID，单次撤销恢复两个数组。一端没有实际变化时不重写；双向删除只在用户明确选择该操作且双方可写时提交。跑两种来源、过期修订、失败无半条边和保存失败重试。仅此类确需联动的现用命令必须等 0463。完成后退 Area 内容的 `applyRuntimeWorldDraft` 热写分支。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。仅 Step 2 双向跨声明物理位置不同的写入需 [[ai/plan/task-0463-author-multi-file-commit|0463]]，同一分片也作为一个修订。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不迁 AreaMap 自身节点编辑，不改变移动、通行或可见性业务规则。

## 6. 验收标准

在两包里挑选候选 Area 与地图。修改相邻关系、清空进入条件、更新访问揭示。检查独立语义、工作文件和应用后可观察变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Area 的拓扑、访问条件与信息揭示。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Area 已迁字段和旧写路径，供覆盖审计。
