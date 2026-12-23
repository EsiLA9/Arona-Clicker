# Task 0728 · 接通主界面并开放新旧管线切换

状态：待验收

## 1. 任务目标与范围

从 /game 在同一游戏现场切换 Legacy 和 Next，尽早交付可供负责人第一次比较的真实界面。

归属 [[ai/initiatives/theme-switch/README|Theme IV · 游戏双管线与首次对照]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/controller/controller.ts 的 renderApp 在构建前 syncRuntimeTheme，之后 applyTheme(false)，多处局部刷新也调用后者。controller-theme.ts 的 themeProjection、createThemedUIContext 和 applyTheme 分别产生视图与写入。src/ui/components/shared/tabs.ts 手写宿主状态。

替换 theme-lab.ts 中直接切布尔值再 ctrl.render() 的路径。controller-theme.ts 当前在 Next 下仍构建旧变量和旧视图。

## 3. 目标设计

Controller 持有单一 Pipeline 会话，覆盖首次渲染、局部更新、选择页、弹窗与销毁。prepare 仅读快照并产出可丢弃的候选，版本仍有效才切换。记录旧计划与写入所有权，成功后释放旧资源。

Candidate 包含 sessionEpoch、inputRevision、plans、ownedKeys 和 release。先比较提交令牌，再以单一控制器切换挂载。切换不得调用 ctrl.render() 或借业务全页重建恢复状态。旧实例只可在成功移交后释放，回滚用原实例已提交结果。会话销毁后迟到的异步结果只能释放资源。

## 4. 施工方案

准备失败保持原画面，提交中断撤回已写项、恢复原计划并显示原因。切换不重建业务根、不重绑业务事件、不触发存档。集中输出临时别名，移除 Next 的 buildThemeVars、resolveThemeNodes、旧 View 构建及读取。

## 5. 依赖与施工边界

依赖 0727、0726、0733。先接三种色组和主界面。0734 的阻断工具可先行。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

三轮往返，验证焦点、滚动、弹窗、草稿、历史消息和选项。故障注入覆盖 prepare、部分提交和过期异步图片。每次只一份画布，切换不购买，主动点击一次只扣一次。

在同一页面往返切换三轮，检查滚动、焦点、弹窗、悬停、资源和聊天记录。只有一份画布，购买事件只触发一次，切换本身无游戏写入。交付入口、三组对照及未覆盖清单，供核验 B。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 开发切换与故障回退
- [x] 首批真实控件及对照证据
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 管线开关位于主题浮窗的配色实验室。会话从 Legacy 启动，切换时共用业务模板并重新投影。真实 Chrome 三轮切换均只有一个画布，玩家选择不变。故障回切分支尚未注入异常实测。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：候选成功才切换，失败不动已提交画面。切回旧版前保存当前计划以便回滚；独立单元例复现预备失效、部分写入失败、错误实例、重复提交和销毁后迟到。真实 Chromium 三轮双向切换、小窗焦点与拖动、一次购买仅发生一次、取消前后玩家数据不变，分别由游戏和事务测试证明。

2026-12-23 · [[ai/plan/task-0735-theme-acceptance-repairs|0735 整改]] 复测候选 4bdd9b0b。选择页与夏莱分别注入首次发布、刷新发布、编辑器同步和 Legacy 重绘末端故障。隔离实例暂停计时、关闭过渡，等待两帧后核对原模式、回执版本、画布、诊断、按钮并同窗重试。选择页同步和旧采用记录两次重载也列入复验。
