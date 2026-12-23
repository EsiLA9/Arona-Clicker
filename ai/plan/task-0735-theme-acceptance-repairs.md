# Task 0735 · 双管线验收整改与回归总任务

状态：待验收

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

- [x] P0 A 消除嵌套宿主重复接管和回切残色。
- [x] P0 B 恢复双向交接及刷新失败前的完整状态，允许原窗重试。
- [x] P1 C 接通图标、边界与保护底并实测最终绘制。
- [x] P1 D 恢复历史反证及现版独立性验证。
- [x] P2 E 限制悬停刷新范围，分离调试写入并交付对照数据。
- [x] 复验启动兼容及连续切换，回填责任任务并向 0732 提交同版本证据。

## 7. 施工记录

### 2026-12-23 · Windows Chrome，候选 4bdd9b0b

53a02105 完成 A 至 E 的主体及可重放用例。施工前先跑 theme-switch-transaction.test.ts，父级先写时未恢复 red !important，发布异常未触发回滚，二者均复现。候选集合在写入前确定归属，锚点转移时释放原所有者。写入和发布共享异常边界，反向交接保留被替换的背景节点并按逆序撤销 Legacy 的同步 DOM 变动。悬停合并到同一帧，只重算变化的祖先链及受其影响的后代。

首次回滚测量遇到游戏推进和颜色过渡，隔离实例改为仅在故障测试时暂停并关闭过渡，结束后恢复。选择页和夏莱各验证进入、刷新、编辑器同步、返回四处异常，恢复后同窗往返两轮。逐节点比较仍挂载的文字及图标，选择页起始 13 个，夏莱 66 个。另用真实鼠标点击验证选择页四次切换，检查选中按钮、根标志和控制器。局部写入失败、重挂、优先级、业务后写、迟到候选和重复释放见事务单测。

首次核图发现既有剧情选项标题仍继承浅色气泡背景值。4bdd9b0b 为 Legacy 模板预留 Next 专属宿主，避免旧服务增插背景。主厅实际标题和选项为 rgb(17, 30, 44)，已选择标记为 rgb(23, 32, 51)。顶栏的真实按钮模板另在隔离样例中逐个施加灰、浅灰、蓝、未知图、黑白渐变、手动低对比和恢复白底。核对 SVG path、正文和次字、边框宽度样式及颜色、保护底撤销。#777777 自动正文 4.69∶1，图标和边界各 3.63∶1，固定 #787878 约 1.01∶1，保值并报告风险。图片未知、渐变估算，未逐像素测量。

### 性能复测

1280 × 720，暂停游戏时钟，两次预热、十次采样。下表是同步提交及强制布局耗时，单位 ms。计数是文档 MutationObserver 记录，单独扣除 #app 的 data-ui-refresh-theme。首挂为同一现场停止 Next 后重新挂载。

| 操作 | 中位 | 最慢 | 视觉变动中位 |
| --- | ---: | ---: | ---: |
| 首挂 | 85.10 | 92.00 | 259 |
| 单色修改 | 49.75 | 55.60 | 136 |
| 无变化刷新 | 6.50 | 10.90 | 0 |
| 返回 Legacy | 48.00 | 52.30 | 425 |
| 切进 Next | 84.65 | 100.00 | 259 |

显式无变化刷新仍核对全部 50 个计划，调试属性每次写一次。原先悬停沿全量路径重算。现在十次跨顶栏相邻按钮移动均调度一次，访问、求值和提交各 2 个宿主，整页刷新为零。含鼠标派发和等待两帧中位 48.95 ms，与同步提交分开计量。开发中遇过业务节点同时替换，脚本保留并单列这类样本，候选轮并发样本为零。历史切入约 49 ms，本轮更慢，机器负载和页面不同，不能宣称全局提速。

### 同一候选的复验入口

在项目根设置 ARONA_TEST_CHROME 指向 Chrome，逐次执行 node scripts/check-browser-adoption.mjs 加下表单个参数。每次新建隔离浏览器资料目录，历史试验需要本地保留两次历史提交。全部九个进程退出 0。开发包为 base 1.0.3、gameplay-b 1.0.0、addition-test 0.1.0、area-achievement-demo 1.0.0。

| 参数 | 核对结果 | .test-artifacts/ 下的本机证据 |
| --- | --- | --- |
| --theme-baseline | 31bdf0fa 成功解析旧模块，按预期在 ColorSystem.selectorBaseTheme 被阻断。此项只验证反证 | theme-baseline.json 的 expectedBlock |
| --theme-adoption | 从 41b776de 进入办公室，持久化 2 帧，换至候选连续重载两次，采用 ID、世界线、Init、进度均保留 | t735-theme-adoption.log |
| --theme-control | 11 个场景，直接、转导出缓存、动态、真实组件四个反例均被记录 | theme-control.json |
| --theme-cold | 入口到销毁 11 个场景，旧决策调用 0，静态路径 0 | theme-cold.json、theme-static.json |
| --theme-consumers | 独立样例的卡片差异、悬停、购买、弹窗、聊天完成 | theme-consumer-proof.json |
| --theme-author | 玩家和作者主题的预览、切换、保存、重开取消完成 | theme-author.json |
| --theme-locations | 选择页、游戏异常恢复、前景样例、夏莱主厅、资料室、天台和主题实验室通过，无未捕获异常 | theme-location-proof.json、theme-location-schale-main-next.png、theme-location-schale-main-legacy.png |
| --next-theme | 配方、往返、计时、编辑器重入和重载通过 | theme-next-performance.json、theme-recipe-real.json |
| ARONA_THEME_LOCATIONS_LEGACY_ONLY=1 再跑 --theme-locations | 纯 Legacy 四场景正常 | theme-location-legacy-baseline.json |

npm test -- tests/ui/theme tests/ui/controller/lobby-selector-mount.test.ts tests/ui/controller/ui-host-lifetime.test.ts tests/engine/theme-next tests/engineering-modularization/adoption-atomicity.test.ts 通过 16 文件共 102 项，包括原摘要不符时拒绝采用。node node_modules/typescript/bin/tsc --noEmit、npm run check:architecture、npm run check:schema、npm run check:development-packs 和 npm run build -- --outDir .test-artifacts/t735-build-4bdd9b0b 均通过。构建仍有大分块警告。未运行全仓测试。原始日志与截图限本机，可按上表重建。

负责人手动验收待填写。保留 Legacy 默认，不贴验收标签，不作退役裁定。

任务登记检查与差异空白检查通过。npm run check:docs 仍报告 200 条原有失效路径，与施工前 0735-final.log 逐行比较无差异。
