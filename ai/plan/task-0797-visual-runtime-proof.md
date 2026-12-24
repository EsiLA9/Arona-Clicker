# Task 0797 · 验证动态资源、节点存续与刷新开销

状态：待验收

## 1. 任务目标与范围

以可复验的证据回答三个问题：画面对不对，保留的组件是否真没重建，持续更新的代价是否下降。

## 2. 当前实现

沿用 scripts/browser/game-area-hero-proof.mjs、game-page-renderers-proof.mjs 和 scripts/check-browser-adoption.mjs，先查真实调用参数。覆盖 tests/ui/workspace 下 next-area-model、next-area-facility、next-area-page-integration、next-game-page-handoff、game-page-renderers，以及 records-update-wave、相关旅行、聊天、主题和资源测试。

## 3. 目标设计

基线采集前置到 0791 开工前。记录 Git 版本、构建方式、视口、实际数据量、浏览器、采样次数和预热。以相同场景对比同区余额变化、单项可购买状态改变、设施聚焦、聊天与详情往返、旅行、单纯换色与联合换图。用相同数据独立复测，统计中位与高分位或逐次原始值，标明样本数。缺少可比环境时列出实际结构计数与限制，不虚构速度提升。

记录页根和三栏替换次数、未变行节点身份、图像准备与重复请求、全栏模板生成及绑定次数、离页后活跃订阅和未完成任务。用测试或临时观测，避免生产常驻探针。多次往返检查监听和缓存不随次数无界增长。对持续刷新的固定场景要求根和未变化栏零重挂、无重复购买，不以机器相关的绝对毫秒线替代正确性。

## 4. 施工方案

在正式 /game 从夏莱办公室开始，完成详情、两项设施或可用替代、回聊天、旅行、记录、背包旧页回退与返回。补换色、图片失败、快速切换及离页。截图、关键节点对比、请求与提交时序分开列证。缺少真实素材的场景用可重复测试夹具，说明哪些来自真实浏览器、哪些来自模拟。

## 5. 依赖与施工边界

基线先做，整体验收依赖 0791～0796。测试统一 npm test，核对类型、构建和架构检查。证据放 .test-artifacts/，总结留在任务施工记录及受影响的现行说明。保留真实失败与未验项，发现本轮回归先修复复测。

## 6. 验收标准

交付真实版本、启动命令与 URL、手工路径、预期现象、对照表、截图路径及剩余限制。给出新组件如何接入图片、局部颜色和退出清理的最小实例，指出未来涟漪可挂接的位置及当前尚未实现的能力。最终待负责人体验验收。

## 7. 工作项

- [x] 施工前留存基线和测量方法
- [x] 完成自动化、浏览器与性能对照
- [x] 同步接入说明与手工验收清单

## 8. 施工记录

- 施工前基线实际为 Git f76ad3ceb2db0f410e698f7181ec030e7ed2c20b，未经产品代码改动，独立 Chrome/159.0.8154.113 Headless Windows，1418×902 DPR=1，生产 Vite build，真实 /game 夏莱办公室与默认数据包。before/after-final 各 53 receipts（38 正式、15 预热）；独立 threshold 两轮各真实升级 1 次+自然 Tick 7 次。测量为实际浏览器输入到目标稳定且再等两帧的 wall 时间（非 CPU 时间），自然 Tick 约 1 秒含真实等待，低样本按观察而非速度保证。
- 原始证据：.test-artifacts/game-visual-runtime-before.json / -before-threshold.json；第一轮修订 .test-artifacts/game-visual-runtime-after.json / -after-threshold.json（保留不良 attrs 72/86）；差分修复后的最终 .test-artifacts/game-visual-runtime-after-final.json / -after-final-threshold.json；均有相应 .log 和 PNG。正式生产 build 日志 game-visual-runtime-build-final.log。截图 game-visual-runtime-after-final-chat.png / -area.png / -returned.png / -palette.png，独立门槛 game-visual-runtime-after-final-threshold-threshold-crossed.png。
- 结构比对（真实 DOM 引用，正式样本）：chat→area 和 area→chat 根/HUD/三栏从 0/3 到 3/3 保留；旅行去与回分别 0/2→2/2。同区设施聚焦保持根和 mast、邻近设施和动作。正常 Tick 全部 6/6 保留，addEventListener 调用两轮均 0；属性记录从 [10,10,12,10,10,10] 到 [6,6,8,6,6,6]。聊天→Area 新绑定42→6、返回 51→15；旅程去 50→25、回61→37。换色 0 新绑定；记录与 Legacy 背包真正换页仍按原规则重挂。门槛测试 Lv.2 余额27、报价200、不可购买→真实7 Tick 后209可买，不重挂关键节点，跨阈属性18→8（首轮86）。真实升级属性13→5，0新绑定。计数为注册调用记录，不等于活跃监听总数或内存堆快照。
- 同场景时间（ms，中位/p95；括号正式样本 n）：

| 场景 | before | after-final |
| --- | --- | --- |
| Natural Tick (6) | 998.4 / 1014.1 | 997.7 / 998.9 |
| 聊天→Area (3) | 64.6 / 65.5 | 48.2 / 48.5 |
| 设施聚焦：制造机 (3) | 65.2 / 65.5 | 48.1 / 49.3 |
| 设施聚焦：通讯终端 (3) | 65.4 / 66.4 | 48.5 / 50.1 |
| 聚焦返回 (3) | 65.1 / 65.5 | 48.5 / 49.7 |
| Area→聊天 (3) | 65.3 / 65.8 | 47.8 / 82.0 |
| 旅行到资料室 (2) | 49.9 / 65.8 | 64.0 / 64.7 |
| 返回主厅 (2) | 64.5 / 81.1 | 80.6 / 83.8 |
| 换黄 (2) | 90.9 / 101.0 | 87.9 / 91.4 |
| 换蓝 (2) | 91.3 / 92.0 | 92.0 / 92.8 |
| 单次真实升级 (1) | 80.5 | 63.3 |

- 结论：稳定外壳及常态属性减少确定；同区转场开销较低，旅行两项样本反而稍高，**不能宣称全局加速**。首轮不变属性重复写入已实际修正，不追逐机器相关绝对阈值。记录/背包实际进入及返回成功、Next 偏好保留。动态资源实证用独立脚本 --game-visual-resource-proof 与测试专属 Vite fixture，正式 /game 内容采用、真实 PicService 及可控网络。1 个共享图真实请求、2 部位解码、404/超时/恢复、快速换源/换区的迟到不污染，两个设施色隔离、预览撤销，13 张图和完整 .test-artifacts/game-visual-resource.json（图像 01～13）。联合颜色+图片同次提交另有受控真实实例测试。未重跑生产一切游戏路线；当前独立浏览器证据使用真实玩家业务入口和明确的 fixture 条件，非生产控制探针。没有全仓长期内存/手机/所有自制包实证。
- 命令：先 npm run build；设置 ARONA_TEST_CHROME 为 Windows Chrome 实际路径，ARONA_VISUAL_STAGE=before/after-final 等，执行 node scripts/check-browser-adoption.mjs --game-visual-runtime-proof；门槛独立运行时 ARONA_VISUAL_THRESHOLD_ONLY=1，保留相应 stage 标签。动态资源使用 node scripts/check-browser-adoption.mjs --game-visual-resource-proof（测试专用 Vite，未修改生产源码的声明）。真实手工路径见 game-visual-runtime README。类型检查、架构检查、正式构建已通过；本轮相关自动化回归结果见最后施工记录。

- 最终受影响自动化统一通过：`npm test -- tests/ui/workspace tests/ui/theme/next-game-local-paint.test.ts tests/ui/theme/theme-portal-transaction-0746.test.ts tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts`，29 个套件、125/125，通过；.test-artifacts/latest-summary.json / latest.log。全仓回归和旧完整浏览器脚本不重复执行（真实 before/after-final 公共流程已覆盖本轮正常业务及 Legacy fallback，另做动态专项）。按单本地工作树交付，原型未变更、不推送。
