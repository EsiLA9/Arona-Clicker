# Task 0993 · 拆解属性操作与作者点击分发

状态：待验收

## 1. 任务目标与范围

使增加一种 Story 属性无需修改中心分发。

## 2. 当前实现

story-editor/controller.ts 的 authoringClick、bind 和 changeStoryId 涉及输入分发、身份修改及校验。

## 3. 目标设计

属性族就近提供展示、解析、修改请求及校验反馈。涉及引用迁移的身份修改仍走正式领域操作。

## 4. 施工方案

先选简单属性和有引用约束的修改各一例，迁移真实点击与表单调用，再按同类变化迁出剩余分支。统一只读检查，移除旧分派。

先以已有同类字段验证普通属性扩展成本。若新增字段会改变正式 Schema，实验改用既有数据字段的新编辑入口或隔离夹具，明确标注覆盖层级，不擅自改变发行格式。

## 5. 依赖与施工边界

顺序接续 0992，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-document-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。保留三版本记忆、非当前态只读、首次点击加载、失败原位重试、延迟保存回执和版本分析。避免每个字段一个类。按共同变化的属性族分片，允许复用现有会话和普通函数。

## 6. 验收标准

新增属性实验只改所属操作和展示。无效输入不污染草稿，合法重命名更新引用，非当前版本通过直接动作调用也不能写。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 使增加一种 Story 属性无需修改中心分发，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

实际将 Entry 字段/激活/条件/奖励/池的修改交给 `StoryEntryActions`，Story ID 创建/改名/引用迁移/删除交给 `StoryIdentityActions`。共同使用 `working-declaration-dialog.ts` 捕获真实版本和工作文件，继续使用 ContentChangePlan 原子修改及已有 draft/file 命令。`StoryAuthoringFields` 接入原生表单和按钮，将原超长 `authoringClick` 的 Entry、结构化字段、提交阶段分开；现有 StoryPropertyInspector 仍是通用节点属性入口。新增简单同类属性不需修改总控制器。每个实际写入入口检查文档可写权，异步确认以访问/版本身份拒绝失效回执，不依赖 UI 样式禁用。

本阶段 StoryEditorController 3987→2910 行；相关 6 套件 29 通过、1 跳过。真实三版本用例绕过区域 DOM 事件守卫，直接调用属性与改名 owner 确认历史版本没有修改工作稿或打开可写对话框。改名与引用及错误输入复用已有 author-editor-history/command-plans/表单业务回归。扩展成本实物实验留 0998。
