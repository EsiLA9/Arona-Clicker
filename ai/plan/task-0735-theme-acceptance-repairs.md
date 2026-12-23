# Task 0735 · 双管线验收整改与回归总任务

状态：待处理

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-proof/README|Theme V]]。汇总 Astra 交接版 88a1c795 的验收遗留，以及本机修复至 a7bc9d63 后需要保护的行为。目标是让玩家在原场景反复换管线、遇到失败后重试、在复杂背景上辨认控件，让负责人可以从干净检出重放独立性和性能证据。下列五项在本 Task 内交付，结果按责任回填，交给 0732 汇总同一候选版本。

## 2. 当前实现与复现

| 优先级 | 复现及观测 | 直接原因与证据 |
| --- | --- | --- |
| P0 A 回切残色 | 进入夏莱办公室，打开主题菜单和配色实验室，从 Legacy 切到 Next 再返回。原先没有内联颜色的 47 个可见文字节点留下颜色，包括通讯录、故事，原半透明字变黑 | src/ui/presentation/next-render-plan.ts 的 syncPlates 在子宿主尚未标记时用 closest 判归属，父子先后保存同一节点，子宿主把父级写入值当作原值。见 review-visible.json |
| P0 B 切换失败后状态分裂 | 在隔离浏览器临时令 themeTool.publish 抛错，调用 requestThemePipeline(true)，恢复方法后请求 false。控制器仍为 false，根标志、48 个表面和回执仍在，重试被提前返回 | src/ui/controller/next-theme-session.ts 的 refresh 在 writer.commit 后继续发布和同步，next-pipeline.ts 仅回滚写入阶段。见 review-rollback.json |
| P1 C 图标与控件边界缺少实际消费 | 0723、0730 的 icon、edge 已求值，实际组件缺少对应锚点或直接 CSS 消费。现有求值测试无法证明最终 SVG、边框及保护底生效 | 对照 compilePlan、syncPlates 和 src/ui/presentation/next-consumer-bindings.ts。当前通用写入只设置 color 和背景，边框还需绘制路径 |
| P1 D 历史反证无法重放 | 0734 的 --theme-baseline 在 Vite 解析已删除的 src/ui/presentation/next-surface.ts 时失败，未抵达预期的 ColorSystem.selectorBaseTheme 阻断 | scripts/browser/theme-guard.config.ts 只在加载阶段读取历史内容。临时补解析后已触发预期旧调用。见 review-baseline-original.json、review-baseline-resolved.json |
| P2 E 无变化刷新与悬停成本 | 上次单机无变化刷新约 5 ms，仍写一次 #app 的 data-ui-refresh-theme，切入 Next 约 49 ms。跨宿主悬停会调度全树刷新 | NextThemeSession.listen、prepare 及 controller.ts 的 uiRefreshTheme 计数。见 theme-next-performance.json。计数写入与视觉写入须分开统计，耗时仅为样本 |

上述文件位于本地 .test-artifacts/，可能被覆盖。数字用于定位，禁止固定为跨版本断言。新检出应能凭下述步骤独立重建证据。

## 3. 目标设计

### A · 文字和保护底归属

以 ThemeCandidate.plans 中的宿主集合及真实 DOM 祖先链确定最近有效表面。批次写入前完成归属判定，避免依赖写入顺序。每个文字或图标锚点在同一时刻只有一个持有原值的所有者。归属变化先释放旧记录，再由新所有者接管。处理新增、移除、重挂、同计划换文本、键变化、失败回滚与销毁。只恢复仍由本次写入持有的属性，保留原有值、优先级及业务后写。覆盖 color、background-color、border-radius、box-decoration-break 和新增绘制属性。禁止清空整个 style 或重建页面。

### B · 切换事务

UIController.requestThemePipeline 协调模式，NextThemeSession 管理会话，NextPipeline 持有已提交计划及回执。保留旧计划、输入修订、配方和调色板、来源、诊断、画布归属、根标记、监听状态及实验室显示，直至 DOM、发布、编辑器同步与监听全部成功。成功才确认新状态并释放旧资源。失败撤销候选，恢复上次实际提交内容和控件状态，向实验室报告错误并解锁按钮。恢复不能依赖再次调用同一个失败的发布函数。失效候选、微任务及预览帧不得覆盖恢复结果。反向交接覆盖普通游戏与选择页，保留原场景、焦点及滚动。

### C · 最终可见性

沿 0723 求值结果 → 表面计划 → 0730 实际模板与 CSS → 浏览器绘制逐项接线。列出目标宿主、状态、区域、变量及最终属性。正文和次字消费自身前景，图标核对实际路径的 fill 或 stroke 与 currentColor，边界核对可见的 border 或 outline 颜色、宽度与样式。保护底只覆盖所需区域，背景恢复后撤销。固定色保值并报告失败，未知图片和渐变保留估算范围。禁止通过旧取色服务、全局覆盖或只添加未消费的变量过关。

### D · 基线与当前版本隔离

测试构建在模块解析和加载两个阶段按 31bdf0fa 的历史路径取源，覆盖当前树已删除的相对导入。限制在 baseline 模式，禁止恢复旧生产模块或从当前实现拼补历史结果。报告修订、场景、调用符号和栈。区分预期阻断、缺少历史对象、解析错误与页面未启动。当前版 cold、control 保持各自独立进程和原检查强度。

### E · 刷新与计量

在 scripts/browser/theme-next-performance.mjs 分开记录调度、遍历宿主数、求值、提交、节点和属性写入。无变化时复用计划并避免视觉写入，调试计数脱离被测 DOM 或单独列账。悬停只更新离开和进入的宿主及确受继承影响的后代，合并重复事件。输入修订、场景或结构改变时保留正确的重新求值和新锚点接管。相同环境多轮对照并报告分布，避免用单次耗时设硬门槛。

## 4. 施工方案与边界

先在 tests/ui/theme/theme-switch-transaction.test.ts 和真实浏览器补 A、B 的失败复现，再完成归属与事务。基于稳定的归属接入 C，独立修复 D，最后测 E 并重跑全套候选证据。保持 Legacy 默认与双向切换，禁止退役旧服务、改变包或存档格式、批量迁移玩家数据、扩展布局或提前宣布 0732 通过。仅在隔离测试实例注入故障。

## 5. 验收标准

1. 父子正反顺序挂载、运行时增删和移动锚点都可恢复。选择页与游戏内同窗至少连续往返两轮，逐节点对照切换前后的内联属性及计算样式。检查文字、保护底、装饰、画布、根标记和回执，无残留、重复或误删。
2. 分别在局部写入、发布、编辑器同步及 Legacy 重绘注入异常，覆盖首次切入、Next 内刷新和回切。等待微任务和两帧后比较控制器、DOM、回执、选中按钮、来源、诊断和监听行为。移除故障后同窗再次双向切换成功。
3. 使用真实控件和隔离样例，过渡结束后测 #777777 上自动正文为黑色且至少 4.5∶1，补 #bbbbbb、纯蓝、半透明次字、未知图、渐变两端、手动低对比和撤销保护底。图标及必要边界按 3∶1 核对，记录实际绘制、背衬和失败诊断。覆盖默认、悬停、激活和禁用态。
4. 从干净检出设置 ARONA_TEST_CHROME，用 node scripts/check-browser-adoption.mjs 分别运行 --theme-baseline、--theme-control、--theme-cold。历史版须命中指定旧调用。当前版复查原 11 个冷启动场景有真实提交且旧决策调用为零，静态路径为零，四个负对照可捕获。另跑 --theme-consumers、--theme-author、--theme-locations、--next-theme 和 Legacy 对照，验证编辑、剧情、区域及回切。
5. 同机比较首次、单色修改、无变化、跨宿主悬停及双向切换。无变化时视觉写入为零，悬停不扫描全部无关宿主，未变化的实例保持身份。交付原始采样及调试写入明细。
6. 保留已修复行为。390dde14 的旧 v5 采用记录可在 npm run dev 下恢复，连续重载保持世界线、采用标识与进度，真实摘要不匹配仍拒绝。a7bc9d63 的选择页 Legacy → Next → Legacy → Next → Legacy 每步按钮、控制器和根标志一致。复用 adoption-atomicity.test.ts 和 theme-location-proof.mjs，禁止触碰个人存档。
7. 通过 npm test 运行受影响测试，执行类型及架构检查。记录候选提交、包版本、场景、宿主、复现命令、预期、实测、截图和未验项。分别提交自动化与浏览器结论给 0732，负责人手动验收留空。

## 6. 工作项

- [ ] P0 A 消除嵌套宿主重复接管和回切残色。
- [ ] P0 B 恢复双向交接及刷新失败前的完整状态，允许原窗重试。
- [ ] P1 C 接通图标、边界与保护底并实测最终绘制。
- [ ] P1 D 恢复历史反证及现版独立性验证。
- [ ] P2 E 限制悬停刷新范围，分离调试写入并交付对照数据。
- [ ] 复验启动兼容及连续切换，回填责任任务并向 0732 提交同版本证据。

## 7. 施工记录

待施工。
