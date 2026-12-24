# Task 0922 · Entry、文档、节点与编辑命令

状态：待验收

## 1. 任务目标与范围

把故事文档修改聚合成用户可理解且可以整体撤销的操作。

## 2. 当前实现

working-entry-commands、working-entry-fields、working-entry-outcomes、working-pool-editor、node-clipboard 与 authoring-model 已提供编辑能力。

主责索引 0922 共 12 条。基准路径样本 `src/ui/story-editor/author-story-analysis.ts`、`src/ui/story-editor/authoring-model.ts`、`src/ui/story-editor/authoring-view.ts`。

## 3. 目标设计

把入口、节点、池和剪贴板修改组织为领域编辑命令。命令返回明确变更和诊断，文档服务接收脏标记、撤销与保存，模板不自行修改源数据。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿 authoringClick 与各表单追一项增删改、复制和重排。聚合一次用户操作的历史与刷新，维持原引用约束、递归保护及失败撤销。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0921，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

用隔离工程编辑 Entry、池、节点，执行撤销重做与重开。检查声明、引用和原有内容一致，非法操作不留下半写入。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿 authoringClick 与各表单追一项增删改、复制和重排。
- [x] 用隔离工程编辑 Entry、池、节点，执行撤销重做与重开。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 编辑命令与一批提交

- `working-entry-commands.ts` 的 planWorkingEntryField 从实际 StoryEditorController.editWorkingEntryInput 移出字段决策与内容变更构造。接受指定 path/table/id/pointer、当前声明、待修正原始输入、合法引用查询；返回明确命令 plan（activation review / linked-story / outcome / edits），不写文件、不接触 DOM。owner+activation 同一批；非法引用报原文本；tags/extra 的未解析原始输入仍保留为 unresolved 而非丢弃。Controller 按计划分派至原正式受审路径或一次 commitWorkingEntryEdits → changeWorkingDefinitions → flush；拒绝时保持原声明。
- 声明字段种子、结果字段分类、待修正输入读取迁至纯 `entry-field-seeds.ts`，authoring-view、working-entry-fields、working-entry-outcomes 共享并保留原公共 export，净化编辑命令对视图的反向依赖。
- working-pool-editor.ts 新 planWorkingPoolFields 以原始同一池实体、待修正输入和对话框候选构造一次批次。控制器在实际提交前仍核对 active source、同 copy identity、同 document pointer、打开 Entry、trigger、已装载合法依赖及 poolCycle，保留不完整条件输入。创建、删除、激活改表仍沿原审查命令和引用 blocker，不用表单直接改 Registry。
- `working-node-commands.ts` 接管实际节点重排/移动/删除计划：移除节点时若其阶段无人引用，在同一 changes 中移除 stage；无效 before/node 不返回变更。通用 node 改动在 detached draft/document 上执行编辑函数，nodes+stages 先完整比较并检查待修正冲突，再一次交给正式 changeWorkingDefinitions；只有成功提交后 Controller 才同步局部 editorState、输入和选择。原 changeWorkingDefinitions 的历史记录、source revision guard 和 flush 是权威事务，未重写。旧草稿 clipboard 本身已独立纯 model，保持既有单次粘贴/选择和 history 收口（来源会话/DOM 绑定由 0919/0920）。

### 12 条主责路径对账

| 路径组 | 处置 |
| --- | --- |
| author-story-analysis | 保留统一关系 core，实际 snapshot/cache/watch 迁入 0921 新 session。 |
| authoring-model、model、entry-activation、node-clipboard、recovery-tree | 保留既有纯 draft 修改、分支验证、普通剪贴板和恢复规则，不复制。working node 的操作规划与真实一次文件修改迁出。 |
| authoring-view、working-entry-fields、working-entry-outcomes | 保留 form 与视觉渲染；共享纯字段定义/待修正输入，去掉 command 导入渲染器必要性。 |
| inline-text | 保留独立编辑控件，遵循原焦点/提交。 |
| working-entry-commands、working-pool-editor | 接管实际声明差异生成，原引用检查与池规则仍在。 |

### 验收证据

- `r1-regressions-entry-pool.test.ts` 5 个通过（71.126s）：真实 Area/Entry 共享条件树与选中文件，Entry activation/replay/identity 跨文件写入，奖励/后续及被拒绝原输入的撤销，关联 pool 只改所属文件。author-editor-history 9/9（原跨文件一致性、拒绝、undo redo 和历史字节），同时 linked Story 1、关系三项、historical identity 2、search 2 等通过。
- 新 `story-editor-command-plans.test.ts` 3/3：plan owner+activation 全部地址一致、无效引用及无效排序无写入、原始输入 retain，node+stage 删除一次批次、pool 多字段与 retained 输入不改邻居。最终与关系和目录独立测试共 5 文件/8 通过。
- 首轮 Story forms worker unexpected exit 未认定通过，最终隔离复跑同一文件 5/5 全通过（72.395s），覆盖 Click/Choice/入口卡、演出和预览固定修订、移动场景节点及 Effect 列表/Operation 动作。此前同主干的 0896 扩大回归中该文件 5/5 通过作为前置参照。本阶段未独立浏览器重做，作者数据服务跨组 0933–0935，预览/属性控制由 0923/0924。
