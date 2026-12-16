# Task 0583 · 单树入口、父链与异步切换

状态：已施工，待本阶段联合验收

## 1. 任务目标与范围

工作类型一次点击立即进入，慢来源可重试。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

single-tree 已能合成一个 pane。缺父保护能抛 Invalid Explorer parent，不能据此断言当前所有入口仍生成坏树。

- `src/ui/workspace/single-tree.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-explorer-column.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-explorer-nodes.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`

## 3. 目标设计

先提交类型与加载态，再异步取得位置。请求绑定宿主、工作类型、来源修订和序号，只有仍匹配的结果可提交。取消、空、失败和加载中分别反馈。

由位置提供者保证父节点存在且为目录，裁剪保留必要祖先。仅明确允许的独立差分可升根。重复键、环和损坏父引用报告原始位置，不得一律吞掉。

## 4. 施工方案

核对 0520–0529 实际成果，直接修当前单树，撤旧并列 pane 和第二次点击才提交的路径。旧任务已完成的行为只补回归。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0578-ui-hosts|0578]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0584-ui-projection|0584]]。

## 6. 验收标准

复演 characters/arona、无原型差分、空目录无箭头、失败后重试。慢甲快乙再回甲，第一轮响应不能覆盖第三轮。待加载时仍可切实例。

定向回归从 `npm test -- tests/engineering-modularization/entity-panel.test.ts tests/ui/workspace/editor-explorer-loading.test.ts` 开始。

## 7. 工作项

- [x] 固定单击进入与过期拒绝。
- [x] 核对提供者父链及错误恢复。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

保留 0529 一个 Explorer、一棵树。点 Rail 立即提交左栏类型与加载态；使用同一作者工作副本的既有 hydration 和精确项目读取，无第二棵树。单次切换的列挂载与操作拥有取消信号，旧甲即使在新甲之后回来也不更新新列。共享读取只在当前工作台会话、运行来源与副本仍匹配时接收，对列的提交另外核对挂载所有权和请求。读取失败区分于真实空目录，不丢已就绪的其他来源，也不随刷新或反复切 Rail 重试；显式重试只取仍适用的失败来源。

已有 `characters/arona` 父链在当前合法来源中由实际可用的角色原型位置建立；无原型的差分保留在明确的待归属组。没有新增捕获所有父错误后升根的退路。现有实体面板夹具换为真实活动编辑副本，保持关闭取消/输入及实际旧路径负对照。

专项 4 项覆盖加载、失败/重试、有内容时保留已知行、慢甲快乙再甲，及安装文件模式的真实作者包（HappyDOM + fake-indexeddb，额外在实际存储读取入口注入一次错误）。实体面板额外 5 项覆盖单树、角色父链及不切换现有标签。此处不是实际 Windows 浏览器签收，也未开始 0585。
