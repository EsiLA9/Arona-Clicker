# Task 0468 · 迁移 Story Click 的选项及入口交互

状态：待处理

## 1. 任务目标与范围

在现有 Click Inspector 编辑普通按钮、选择列表及入口类交互，通过 JSON 可看到同一份内容。本切片对应 M04-B 的 E1c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`StoryClickInteraction`、`StoryChoiceOption` 在 `story-node.ts`。当前文件路径有普通 Click 建立及基础文案样板。复合属性仍需从 `property-fields.ts` 和 Story 控制器的现用绑定接管。

## 3. 目标设计

### 交互变体与文件位置

`story-node.ts::StoryClickInteraction` 包含 `button{text,press?}`、`choice{options}`、`entryCard{card}`、`kizunaCard{buttonText?}`、`areaContinue{areaId,buttonText?}`。现用 `property-fields.ts::clickEditor` 提供 button、choice、entryCard、areaContinue 四类切换。节点持有 `interaction`，保留 `id/stageId/requiresFlag` 及适用外观，不为尚未开放的 kizunaCard 增项。

```json
{"before":{"kind":"button","text":"继续","press":{"base":2}},"after":{"kind":"choice","options":[{"id":"investigate","text":"调查","marks":["investigated"]}]}}
```

| 入口 | 变更与约束 |
| --- | --- |
| `clickEditor` 文案、基础次数、随机增量 | 写 `interaction.text/press.base/press.rand`。留空且无随机增量时移除 press。只填随机增量暂存输入并给诊断。普通空文案按 0465。 |
| `choiceOption`、`choiceMarkList`、`data-story-row-action` | 写 `options[].id/text/showWhen/requiresFlag/marks`，保留有序列表。改 ID 先核对当前节点内唯一性。显式解绑后继节点时同时更改目标节点的 requiresFlag，整笔同 Story 提交。普通删选项不得默认清空其他选项共享的标记。 |
| `entryCardEditor`、`areaContinue` | card 只引用 active Entry，`request.owner` 允许 null，`intent` 是 card，可选 `continuation.areaId/returnFlags`。areaContinue 只写续播 Area 和现有文案控件支持的内容。切换变体后清除不适用的 press、options、card 或 areaId。 |


## 4. 施工方案

### Step 1 · 按钮与选项表

接内容页既有控件和操作行，回归新增、移动、选项重名、选择标记及删除。覆盖 0465 与 0462 的文案/不完整数字、刷新和撤销。明确解绑后继节点应一次提交，保存失败留在同一个工作修订。此步交付交互变体统一写法。

### Step 2 · 入口卡与到地点继续

验证从 choice 切换到入口卡时流内显示变化及文件清掉 options，选取无启用依赖的 Entry 仍由应用校验处理。删除目标后控件保留引用并显示失效。回归固有默认文案、游标字段和取消。退出 Click 旧结构化输入的草稿持久化；演出控件归 0469。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0465-author-click-validation|0465]]。出现条件控件等 [[ai/plan/task-0473-author-ias-shared-controls|0473]] Step 1。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。完整演出控制归 0469。未向用户开放的游戏专用变体不新建编辑 UI。

## 6. 验收标准

跨 JSON 与专用标签编辑、换序、移除两种交互。未完成条件等原文可恢复。无效普通按钮阻止采用，合法默认文案仍可运行。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Click 的选项／入口类编辑和引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。Story Click 功能族按控件结项，保留当前格式样本供 0482。
