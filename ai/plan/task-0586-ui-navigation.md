# Task 0586 · World、收藏和跨工具返回

状态：待验收

## 1. 任务目标与范围

无挂载行也能定位正确声明并恢复原视图。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

dev-navigation 的 World 行缺失场景已有失败，author-navi 的列表和 editor-return 不该各自保存 DOM 作为地址。

- `src/ui/development/dev-navigation.ts`
- `src/ui/workspace/author-navi.ts`，直接引用见 `src/ui/story-editor/controller.ts`
- `src/ui/workspace/editor-return.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

历史项保存来源、资源、视图意图、查询、展开与锚点。先查真实身份，再展开必要祖先，最后等待行可见。定位成功才推进历史，搜索历史和浏览栈分开。

World、Story、Entry、实体和目录 Provider 提供来源限定的定位能力。navigateEditorResource 以一个工作台过渡处理打开和定位：先查语义资源，从源目录投影解析位置并展开必要祖先，再校验候选列实际装载了所选行，最后替换原工作区。挂载行只作最后验收和滚动/聚焦，不作为业务地址。显式来源不得退到另一包的同名声明；重复声明仍在域查询拒绝。

导航位置栈只在成功之后写入，独立于游戏返回和同包撤销。位置记录包含标签、资源、工作类型、来源、查询、筛选、展开、滚动、焦点与布局折叠。返回经过同一工作台过渡；已关闭的位置清理并提示，不能把旧位置指给新同名标签。

## 4. 施工方案

开发 URL 等待样式前捕获工作台代次、包来源修订和会话；异步执行前再次检查。已有宿主在一次过渡中安装候选工具/左列；从游戏进入时不先打开临时空标签。World 按已选来源检索原树，引用跳转及 Story Navi 在同一入口发出显式地址。收藏复用 0499–0500：只读已经装载的包，跨文件架的读取检查请求序号、原界面、当前精确项目副本与成员路径，不隐式启用依赖包。

收藏实体只在刚完成的、从其记录的确切旧保存头移动整份文件时更新路径。文件收藏继续按存储头追踪路径存在性。不同业务操作产生的同 ID 不靠名称或指纹重定向；历史包或缺少连续性证据的旧声明可能需要重新收藏。声明级搬迁、输入失效和协同撤销另见 0587/0589；不以增加永久标识补此缺口。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0581-ui-document|0581]]、[[ai/plan/task-0584-ui-projection|0584]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

World 到 Story 再返回，含筛选隐藏目标、未挂载和加载失败三例。失效收藏不打开同名对象，快速返回不产生额外历史。

定向回归从 `npm test -- tests/ui/workspace/dev-navigation-routing.test.ts tests/engineering-modularization/author-navi.test.ts tests/engineering-modularization/author-bookmarks.test.ts tests/engineering-modularization/entity-panel.test.ts tests/ui/workspace/editor-explorer-loading.test.ts` 开始。

## 7. 工作项

- [x] 统一地址解析与历史提交。
- [x] 恢复异步返回和收藏失效行为。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

新增真实 Controller 定向覆盖 World→Story→Entry→逐次返回（标签、筛选、展开与 Focus 布局），无目标位置时保留原绑定；来源不存在不打开同名运行态；迟到样式响应不覆盖后来请求或用户点击的轨道。实体引用到 World 使用统一位置且回到原来的实体标签。收藏模型覆盖确证地址更新、异源隔离及旧记录不能覆盖新版。真实浏览器、实际滚动保持及跨文件声明搬迁的联合证据在冻结版复核。
