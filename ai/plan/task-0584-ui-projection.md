# Task 0584 · 位置结构、可见投影与节点复用

状态：已施工，待本阶段联合验收

## 1. 任务目标与范围

连续筛选不重复建结构、不破坏保留行。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

projectEditorExplorerTree 会建索引，查询样本没有重读包，空命中仍检查全部位置。

- `src/ui/workspace/editor-directory.ts`，直接引用见 `src/ui/workspace/editor-explorer-service.ts`
- `src/ui/workspace/editor-dom.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-explorer-service.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`

## 3. 目标设计

结构代次由位置集合、父关系和顺序决定。文字、展开、选中与临时定位只改变投影；标签内容改变更新检索文本。保留同一资源多个展示位置，不能只按业务 ID 合并。

结构索引随位置代次释放。投影输出可见行、命中计数和必要祖先，DOM 按位置键更新。分别测结构建立、扫描、模板和实际写入。

## 4. 施工方案

将 0524–0525 的有效实现接到统一路径，删除重复建索引及同代整树替换。数据未变时不重读包；内容变化后不能复用过期文本。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]、[[ai/plan/task-0583-ui-tree|0583]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0585-ui-search|0585]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0598-ui-profile|0598]]。

## 6. 验收标准

100 与 1000 位置连续输入，结构只建一次；增删、移动和换包触发正确失效。保留命中按钮、滚动与焦点，报告仍需全扫的查询。

定向回归从 `npm test -- tests/ui/workspace/editor-explorer-structure.test.ts tests/engineering-modularization/entity-panel.test.ts` 开始。

## 7. 工作项

- [x] 分离结构与视图失效。
- [x] 对照 DOM 身份及真实扫描成本。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

同一 Explorer 挂载按 pane 保留一种有序结构，父键、顺序、目录身份或位置集合变化才重校验并新建；不同数组若结构相同，更新当前节点载荷而不是沿用旧文本。同一资源的多个展示位置各自有键。查询、选中、展开及定位共用结构，真实点击从当前结构查位置；卸载时释放。损坏父链、循环和重复键保留精确异常，本轮不做泛化修复树。

重复搜索没有第二份业务读取或全结构重校验，但可见投影仍要扫描节点并生成当前可见模板；新节点数组还必须进行同代比较。DOM 用现有位置键补丁保留节点、查询焦点、容器和锚点，不宣称每次只遍历命中行或浏览器帧时间显著改善。

专项 7 项包含 100/1000 位置的结构次数、实际挂载与输入/焦点、键控行和滚动容器、同位点载荷更新、序列和异常变更；另有 5 项实体入口。HappyDOM 滚动锚点采用受控几何，不代替真实浏览器的布局。0598 的完整成本基准与 0585 的全文索引均不属于本次。
