# Task 0467 · 迁移 Story Transfer 与移动节点

状态：已完成

## 1. 任务目标与范围

从 Canvas 新建 goto／insert Transfer、移动区域和移动角色节点，目标可以是未应用的新定义。本切片对应 M04-B 的 E1b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-node.ts` 定义 `StoryTransferNode`、`StoryMoveToAreaNode`、`StoryMoveToCharaspaceNode`，`StoryTransfer` 在 `story-node-actions.ts`。`scene-view.ts` 的卡片沿运行查询显示场景信息，未覆盖作者文件的选择与写入。

## 3. 目标设计

### 三种节点及目标

`StoryTransferNode.transfer` 为 `{mode:'goto'|'insert',storyId:StoryId}`。`goto` 转移而不新增返回点，`insert` 完结后回复调用处。`moveToArea` 持有 `areaId`，`moveToCharaspace` 持有 `characterId:VariantId`。三类节点属于当前 `StoryDef.nodes`，都没有 `stageId`。目标 Story、Area 或 Variant 由其原定义文件拥有。

```json
{"before":{"id":"transfer-001","type":"transfer","transfer":{"mode":"goto","storyId":"base:story:schale_welcome"}},"after":{"id":"transfer-001","type":"transfer","transfer":{"mode":"insert","storyId":"base:story:schale_welcome"}}}
```

| 入口 | 实际字段和变体 |
| --- | --- |
| `property-fields.ts::transferEditor` 和 Story 目标查找 | 改模式只动 `transfer.mode`。改目标写 `transfer.storyId`，其他 Story 内容无写入。显示保存的断链 ID。 |
| `renderStoryNodeProperties` 的移动控件与 `scene-view.ts` 卡片 | Area 写 `areaId`，角色空间写 `characterId`。沿已有节点类型切换时保留 `id/requiresFlag`，由新类型选择目标，移除上一个类型专有字段。卡片显示派生名称。 |


## 4. 施工方案

### Step 1 · Transfer

接 Canvas 插入、删除与 Inspector 目标。测试未应用 Story 可选，变模式保留目标，坏引用可定位到本文件，撤销后定位正确。用同一可复用的节点地址交给 Step 2，已有 Talklet/Click Stage 无变化。

### Step 2 · 移动节点与场景卡

接入 Area 和 Variant 选择器与卡片。新增、目标改名、删除、切换与撤销各跑一次。故障时保持工作文件和旧运行组合，试播使用已固定输入。退出这些控件从 Registry 直接补作者目标及旧草稿写回的路径。Operation 中的 travel 归 0466。

## 5. 依赖与施工边界

交付依赖 0459（已完成）、0460（已完成）、0462（已完成）。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Operation 中的 travel 动作归 0466。不改玩家移动行为和独立试播构建。

## 6. 验收标准

未应用 Area 或 Story 可选、可定位。删除引用目标后有断链诊断。变体切换和撤销保留其他节点与数组次序。三个节点变体都保持现有 Stage 字典。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [x] 接管 Transfer 和两类移动节点及目标引用。
- [x] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

2026-12-02 · Canvas 与 Inspector 已接入 Transfer、Area 移动和角色空间移动。三个动作复用现有节点插入和 Inspector 字段，按唯一 Story 声明写 `nodes`。模式切换保留 Story 目标，类型切换保留节点 ID 和已有局部标记，移除旧类型字段。作者目标来自工作文件索引，Transfer 卡片可打开未启用来源，删除目标后保留原值并显示断链。

`r1-regressions.test.ts` 从实际工作台验证未应用目标、类型切换、文件地址诊断、撤销、Stage 字典及游戏 Registry 隔离。工程模块化回归套件通过；真实浏览器验证仍归 0482。
