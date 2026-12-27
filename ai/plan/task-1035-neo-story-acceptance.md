# Task 1035 · NEO 剧情 · 双管线与视觉复用验收

状态：暂缓

## 1. 目标与现状

tests/ui/workspace/advanced-editor-entry.test.ts 记录最初空白 NEO 的 Area 回归。tests/ui/interaction/overlay-scrollbar.test.ts、tests/engineering-modularization/author-story-effective-relations-ui.test.ts 与 story-editor-command-plans.test.ts 提供交互、关系和写入基线。 源码相对 src/ui，data-services 相对 src。

## 2. 目标设计

从真实设置入口分别走原版和 NEO。按样册截图逐项对照基本信息、选中节点、引用选择、Flag 展开、条件奖励和只读画面。以一条 Entry→Story→Flag 使用点→返回的跨实例路径验收。列出每个共享组件与写入入口的真实消费者，发现重复实现只在本组内收束。

## 3. 施工与边界

依赖 1034。遵循 [[ai/initiatives/neo-story/README|样册与共用管线裁定]]。NEO 仅切换视图，保留原版与现有工作稿。所有可滚动面板用浏览树同款自定义滑条。

- [ ] 补自动化回归，保留未接入类型空白断言。核验原版改稿切 NEO、NEO 改稿切原版、双实例不同位置、保存中切换、失败重试及历史只读。
- [ ] 按下述场景验证，记录证据与未覆盖项。

## 4. 验收标准

通过 npm test 运行相关用例。浏览器重复切换、缩放、拖拽左右分栏和横纵滑条，确认滚动不串栏、无重复监听、焦点不丢。记录截图、数据差异、测试命令和未验项，缺真实浏览器证据不得写视觉通过。负责人决定结项。

## 5. 施工记录

- 施工由负责人主动暂停；不再继续修改。当前 Story/Entry 真实入口已建立、实际 Edge 隔离副本观察与 1030–1034 自动测试结果见各 Task（1031/32 五文件17项通过）。最新综合前一次六文件10项通过、2项失败均出在新增 neo-entry 环境/包管理；补齐 fake IndexedDB IDBKeyRange 后重跑，Entry 独立用例通过，包管理独立用例仍失败（1038 详述）。先前全仓 tsc --noEmit 与 git diff --check 通过；暂停前未再次完整回归。
- 需要后续：修 1038 局部刷新拦截，重跑 neo-entry 与共享目录、三态、历史、滚动、结构测试；再用隔离浏览器检验 Entry→Story→Flag→返回、实际跨屏拖动、历史只读和缩放视觉及包管理的双视图、确认/失败态。在负责人验收前不得结项。未保存截图文件；实际浏览器目视记录保留在本次会话，临时验收页 `.test-artifacts/neo-construction/fixture.html` 使用独立端口与内存稿，服务器已关闭。原型及用户真实存档未修改。
