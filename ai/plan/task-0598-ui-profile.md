# Task 0598 · 从首次点击到可交互的浏览器成本

状态：待处理

## 1. 任务目标与范围

量出作者与玩家实际等待，以及反复切换后保留的资源。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

树补丁和刷新次数只能描述局部工作量，无法证明点击能立即进入、滚动连续或关闭后资源已释放。

- `src/ui/workspace/workspace-renderer.ts`，直接引用见 `src/ui/components/shared/app-shell.ts`
- `src/ui/workspace/editor-explorer-column.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/update/ui-update-dispatcher.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

施工前用固定包、机器、浏览器、视口和操作序列留基线。分别测冷开、热开、首个可操作栏位、首屏数据、连续输入到可见结果、滚动与记录页更新。标明缓存状态、样本量和分布。

在相同操作编号下关联请求、投影、节点创建、布局绘制与长任务。独立记录等待和主线程占用。重复挂载、切换、关闭后统计存活宿主、监听、定时器与脱离文档的节点。

## 4. 施工方案

先采当前版本，再按 0584、0596 分别复测。受控测试锁定工作量，真实浏览器留时间线。用基线波动约定预算，列出异常样本，不以一次最快值验收。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0584-ui-projection|0584]]、[[ai/plan/task-0596-ui-records|0596]]。前测立即执行，后测等待两项接线。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

慢源时一次点击出现可操作外壳，迟到响应零误写。连续筛选保留焦点和滚动，重复退出后资源不随轮次增长。超预算定位具体阶段并修复或撤回对应优化。

定向回归从 `npm test -- tests/ui/workspace/editor-workbench.test.ts tests/ui/controller/ui-update-dispatcher.test.ts` 开始。

## 7. 工作项

- [ ] 冻结数据规模、操作脚本和前测证据。
- [ ] 复测两侧热点并说明收益和代价。
- [ ] 记录测量环境、分布与复测命令。

## 8. 施工记录

待施工。

### 0578–0580 施工前测（不结项 0598）

Windows `ba233716`，Chrome 158.0.8127.108，Node 26.7.0，1440×1000，真实 `/game` 新临时 profile。用户鼠标点击顶部 World，开壳 **176.3 ms**，World 详情和可用控件首次同现 **176.5 ms**，未观测所探测的 busy/progressbar 标记。一轮 5 次 Story 与 5 次 World 左栏切换；探针 `render / refreshWorkbenchData / refreshMountedEditorExplorer` 为初次 1/0/0、切换后仍 1/0/0，未覆盖所有局部 DOM 渲染。CDP 进程内节点/监听从 973/90 到 5671/284，十切后未 GC 46324/725；独立 GC 采样 2470/201。最后仍有 1 个可见工作台，**不是退出后泄漏计量**。没有计入 Entry、滚动、记录高频或完整 0598 后测。

独立诊断确认真实 Back 进入 `closeEditorWorkspace`（无过渡、无应用在途、World 视图、无选择忙），但此冷开场景无作者应用能力和正式配置，命中现有 fail-closed，实际显示「当前运行环境缺少工作文件应用能力；编辑会话已保留，请继续处理或重试。」没有原生 confirm 或可继续的两步出口。保留这条负控制；支持退出的真实作者运行时另做正控制，不以绕过权限得到数字。前测脚本 SHA-256 `1a56d9c90f10840e89bf44696a33a1266ff2112b88e502cf0c91acce5b57fae1`，时序原始 JSON SHA-256 `b2051b26f97e6e5848f46833c8b3f86afce8f4228ba4e7400817063e9a2c1821`。单次前测不能推断分布或上线预算。
