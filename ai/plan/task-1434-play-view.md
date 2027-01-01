# Task 1434 · U01-03 固定栏位与局部挂载

状态：待验收

## 1. 任务目标与范围

标题变化时保持聊天流、Hero 和无关栏位连续。

## 2. 当前实现

src/ui/workspace/next-area-refresh.ts、src/ui/components/story/next-story-workspace.ts 分别刷新，原型 view-topology.ts 用 slot/key 区分身份。

## 3. 目标设计

首批位置为 hud、left.hero、left.body、center.header、center.body、center.action、right.body。各槽专用联合类型。沿用 NextPageHost。聊天流身份取游戏运行、槽、kind 和会话对象，排除临时事件 runId、配色、数值和整个 View 哈希。输入所有者单独取当前事件实例。仅换事件并保持同一会话时撤销旧输入，断言流 DOM 严格相同。

## 4. 施工方案

从 Area 和 Story 的标题抽出局部绑定与释放，再接左右栏和操作器。沿用现有刷新及过渡，保留无配置路径的 DOM 层级与 CSS。替换时清理旧订阅、计时器和指针捕获。

## 5. 依赖与施工边界

依赖 1433。地图、商店、设置等保留整页所有权。 共同裁定见 [[ai/initiatives/play-view/README|U01]]。

## 6. 验收标准

扩展 tests/ui/workspace/next-area-page-integration.test.ts。仅换标题时流节点严格同一、选区和滚动不跳；换业务对象不串滚动；反复进入只有一次 Click 绑定；未改槽无二次挂载。

## 7. 工作项

- [ ] 从 Area 和 Story 的标题抽出局部绑定与释放，再接左右栏和操作器。
- [ ] 仅换标题时流节点严格同一、选区和滚动不跳；换业务对象不串滚动；反复进入只有一次 Click 绑定；未改槽无二次挂载。
- [ ] 记录改动入口、验证证据、未验项和下一步。

## 8. 施工记录

Area 标题可由共享 View 与局部声明替换/隐藏，现有 retained-page/region patch 保留流及 Hero；真实 UIController 测试用定向外观刷新严格比较节点；明确请求 center 业务刷新的既有 ChatSurfaceCoordinator 仍会替换流，尚待区分更细的输入所有权。HUD 含必需操作，暂不允许隐藏。

本阶段 7 个相关测试文件 59 项通过；此前 Schema/作者格式 2 文件 9 项通过，组件输入与局部挂载 3 文件 47 项通过。待后续补齐工作项与联验，未代替负责人验收。

- 后续专项复验：Edge 实证仅标题改变时保留 flow/Hero；继承/共享声明可列出有效来源。三栏位置仍沿 NextPageHost 与既有业务刷新，不改变地图等整页所有权。

- 续工闭环：正式 center 刷新不再整块换 Chat。ChatSurfaceCoordinator 对现行流身份保留实际滚动容器与未变消息；Story input owner 单独记录 run、phase、token、gate。真实 Edge 显式 center 刷新后 pane、stream、Hero、send、文本 selection 严格同一。新 run 输入控件断开，历史/流保持。
