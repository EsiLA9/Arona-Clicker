# Task 0469 · 迁移 Story Inspector 的表现与演出

状态：待处理

## 1. 任务目标与范围

编辑 Story 起始场景及节点的外观、呈现、节奏与定位，预览读取指定文件修订。本切片对应 M04-B 的 E1d，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`renderStoryNodeBasicProperties()` 与 `scene-view.ts` 提供现有编辑与卡片。`StoryNodeDocument.startContext`、节点 `presentation`、`appearance`、演出及节奏合同来自 `story-node.ts`。工作副本已接正文及基础字段，专用演出绑定仍待迁。

## 3. 目标设计

### 数据所有者与实际输入

`story-node.ts` 的 `StoryStartContext` 是 `{type:'area',areaId} | {type:'chara',characterId}`。`Talklet.content` 是 `talk{text,characterId?,displayName?,image?} | narration{text}` 的当前作者形状。外观 `appearance` 拥有 template、style、presentation，Click 只使用 style。`performance` 当前作者结构使用 layout，Talklet 可有 pacing。`chat-presentation.ts::StoryNodeLayout` 是 flow 或 positioned，后者有 x、y、可选 unit 和 anchor。分支字段仍由所在 Story 声明持有。

```json
{"before":{"layout":{"mode":"flow"},"pacing":{"typing":0}},"after":{"layout":{"mode":"positioned","x":0.2,"y":0.5,"unit":"percent"},"pacing":{"typing":0}}}
```

| 当前入口 | 文件变更 |
| --- | --- |
| Story 概述的起点选择与 `scene-view.ts` 占位 | 写 `startContext`。从 Area 改角色空间时保留 Story ID，移除旧 areaId，改写完整起点变体。 |
| `renderStoryNodeBasicProperties` 和 `appearanceEditor` | 发出方写 content.characterId，临时显示名写 content.displayName。模板与气泡、头像、字型等写 appearance 内的对应字段。清除覆写时移除该字段。 |
| `performanceEditor`、`renderStoryPerformanceEditing`、`data-story-reset-design` | 定位框和拖动写 `performance.layout`，未确认的拖动只更新视图。flow 分支无 x/y/unit/anchor。节奏写 `performance.pacing.typing/thinking`，0 为关闭，未填沿用默认。切换布局时不改节奏。恢复默认移除当前组覆写。 |


## 4. 施工方案

### Step 1 · 起点与外观

接起点、发出方、头像、模板和样式输入，验证 Area → chara 的原文、未启用引用与出错定位。对 Talklet/Click 分别验证可用字段。交付文件版外观回读，用于下一步画布表现。

### Step 2 · 定位、节奏、拖动与试播

接表单、拖动完成与恢复默认，验证按同一节点重定位，撤销由文件修订驱动。损坏值显示原文并阻断应用，保存失败可重试。固定试播 R1 后编辑 R2，试播结果仍读取 R1，游戏 Registry 保持原值。退出本组写入 StoryDraft 和标签级作者缓存；不新增旧别名转换。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不重做画布、独立试播宿主。Story 领域其余内部重整仍属 R02-B。

## 6. 验收标准

改起点、挪动布局或清除样式覆写，核对工作文件和撤销。试播中继续编辑不会回写游戏 Registry 或改变本次试播输入。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管起始场景及节点外观／演出，对照固定试播输入。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Story Inspector 可接管范围和剩余 R02-B 内部职责。
