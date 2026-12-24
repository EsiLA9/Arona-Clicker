# Task 0802 · 验证多层合成、动态切换与性能开销

状态：待验收

## 1. 任务目标与范围

用可复现的真实合成画面验证图层能力，并比较单图与多图在动态刷新中的代价。

## 2. 当前实现

复用 scripts/browser/game-area-hero-proof.mjs、game-page-renderers-proof.mjs 和 tests/ui/workspace 下 next-area-model、next-visual-image、next-area-visual、next-area-facility、next-area-page-integration 等。开工前先核实基线版本、命令与现有证据。

## 3. 目标设计

0798 开工前采集 7a8a0642 或实际起始版本的单图基线；无法还原时明确缺口。改造后比较同内容单图、五层示例、同图多处复用和长列表。记录环境、视口、数据量与重复次数，重点测首帧就绪、加载/解码次数、实际节点增减、局部更新范围、余额刷新与切区耗时、离页后活跃订阅及等待。浏览器缓存命中与加载器调用分开统计。

以 README 的五层素材制作可重复的测试包或夹具。走正式解析和真实页面提交路径，禁止只展示手写静态 DOM。提供整图、逐层关闭、重排、局部换图、失败及恢复的同视口证据。对重叠纯色色片在远离边缘的定位点核验合成结果，说明预期颜色与合理容差，避免把抗锯齿和截图差异当语义变化。

## 4. 施工方案

真实 /game 验证封面、详情、设施、滚动、购买、旅行、换色与回退。自动化补极端乱序、不可见资源、同 ID 跨实例和失败重试。通过 npm test 运行针对性回归，执行类型、构建与架构检查。临时文件与截图归 .test-artifacts/，可重复测试素材遵循现有测试目录约定。

## 5. 依赖与施工边界

基线前置，交付依赖 0801。不要为跑分预先另外实现 CSS 优化。若存在明显回归，定位瓶颈后针对性修复，记录复测。保持测试夹具与默认内容分开。

## 6. 验收标准

交付提交、复现命令、截图索引、前后对照与未验项。给出一份现有合法主题声明样例及效果说明，写清画层顺序、可用字段、无图/失败规则、局部降级、未来接入新部位的位置。明确哪些结论来自真实浏览器，哪些来自模拟。交负责人手工体验。

## 7. 工作项

- [x] 采集起始基线并准备贯穿素材
- [x] 核对视觉、交互和资源开销
- [x] 补齐作者示例与验收说明

## 8. 施工记录

- 修改前已先采 7a8a0642（干净产品代码、仅测量与用户新 Task 文档）正式 /game 的单图基线，以及同一真实五层 fixture 的旧效果。Chrome/159.0.8154.113 Headless Windows，1418×902 DPR1，Vite production build 与独立临时 profile；共同脚本 before/初次after 各53 receipts=38正式+15预热，真实点击/定时 Tick/正式业务升级及换区，MutationObserver/实际节点身份/监听注册调用，wall 包含 CDP 等待和两帧，不是纯 CPU 时间。
- 初始 game-visual-layer-before-01-five-authored-layers.png 的五层声明只得到一张 campus，实屏中心纯红[255,0,0,255]。实际新版本 game-visual-layer-after.json 和11张同前缀 PNG：三个位置各五层（3有效Pic+2静态），顶蓝[0,0,255]；顶层50%实际[0,127,128]；真实局部配色与覆盖层改变正确，兄弟/HUD不变；重排、删顶层实际纯绿[0,255,0]；明确留空固定底[253,224,224]，组整体50%为[126,112,240]，正确只把顶蓝与固定底一次混合，完全遮挡的作者底层没泄漏。真404只去掉petals（三处各保留4层），恢复后[66,101,168]，三处共用请求1，迟到A→B→A不污染。关键业务根和右按钮保持原节点。图像 ready 在本地真实浏览器由解码准备服务提供、网络请求统计单独；无伪造 naturalWidth。
- 额外非数值色片的合法确定性装饰素材：.test-artifacts/game-visual-layer-decorative-01-campus-detail.png 与 -02-campus-chat.png（另 JSON/log）。实际校园/塔钟/树/道路、可平铺透明网格、方向反光及粉花瓣同现，组件遮罩仍保文字；三处各五层，实际 computed 记录 grid 36px×36px repeat及 multiply、light screen、grid .24、petals .9与旋转。默认正式包未动。实际 Base 前后截图 game-visual-runtime-layer-before-area.png / game-visual-runtime-layer-after-area.png 可直观看到原主图单独显示变为真正三角纹理与人物图的作者层合成。
- 首次共同性能回归普通 Tick 属性[6,6,6,8,6,6]→[6,6,8,6,6,6]，0新增监听、关键节点全保留；普通自然 Tick wall约997→998ms含1秒真实时钟，聊天→Area 48→82ms、Area→聊48→65、聚焦约48→65，部分多1～2帧。真实额外作者组/层使开销有所增加（打开Area childList 5→8、attrs5→7；同焦点仍2或3次注册，旅行涉及旧地点清理）。未出现普通事实刷新膨胀或重复绑定。没有把 wall 差直接等同 CPU；针对可避免的重复工作，随后在 no-art/纯影像跳过二次源色派生、已准备且声明/颜色/资源完全未变的层计划复用。最终核心复测另列。
- 相关自动化：统一 npm test 的10套36/36通过，再补真实 GameInstance 等待时一次正式设施升级/消耗、共同截止及最终绘制复用后，再跑3套9/9通过，TypeScript、架构、正式 build通过。根/HUD/三栏/固定按钮/真实 Click、已有价格和浮层、旧通用 surface 规则均测。未重复全仓无关内容；实际多层夹具后适配旧图片专项脚本的新 CSS ready 证据，不把旧 img 路径当新生产实现。
- 手工：npm run dev → /game，选择夏莱办公室，进普通会话并选 Next → 点击区域图→设施和返回/旅行，观察实际现有图与三角纹理由作者多层组合；如要看确定性验证素材，设 ARONA_TEST_CHROME 为实际 Windows Chrome 路径、ARONA_VISUAL_LAYER_FIXTURE=1、ARONA_VISUAL_LAYER_STAGE=after 或 decorative（新证据 stage 需使用未存在标签或备份路径），执行 node scripts/check-browser-adoption.mjs --game-visual-resource-proof，测试专用 Vite 与默认游戏完全分开。正式比较 npm run build 后设 ARONA_VISUAL_STAGE=layer-*，执行 node scripts/check-browser-adoption.mjs --game-visual-runtime-proof。原始证据在 .test-artifacts，不进 Git。
- 边界：没有新作者协议、实际涟漪、全局 Surface、原型、编辑器内容和游戏机制变更；未进行长列表百千项压力、移动端/每种自制包、完整旧全路和长期内存/活跃监听数实测；不宣称整体性能提升。

### 最终核心生产复测（复用优化之后）

保留层前/第一次层后同样的 53 条证据，最终只复测受影响核心（ARONA_VISUAL_CORE_ONLY=1），不重复无关 Records/Legacy 背包四组。实际 Chrome 同版本、同1418×902视口、同真实场景及采样参数，41 receipts（30正式+11预热）。证据 .test-artifacts/game-visual-runtime-layer-final.json/.log 及对应5张截图。

| 场景 | 修改前 wall 中位 ms | 最终 core 中位 ms | 正式样本 n |
| --- | --- | --- | --- |
| 自然 Tick（含等待） | 996.6 | 996.4 | 6 |
| 真实升级 | 82.5 | 81.9 | 1 |
| 聊天→Area | 47.8 | 81.5 | 3 |
| Area→聊天 | 48.3 | 65.6 | 3 |
| 设施制造机聚焦 | 48.6 | 64.8 | 3 |
| 设施通讯终端聚焦 | 48.7 | 65.4 | 3 |
| 聚焦返回 | 48.3 | 65.1 | 3 |
| 旅行→资料室 | 64.6 | 65.2 | 2 |
| 旅行→主厅 | 81.7 | 97.7 | 2 |
| 黄色预览 | 40.4 | 40.6 | 2 |
| 蓝色预览 | 39.7 | 90.6 | 2 |

常态属性 [6,6,8,6,6,6]，6样本皆0监听注册、全部关键节点存续。实际升级0；聊天→Area仍6，焦点2/2/3，Area→聊15，旅行25/38，换色0。优化后升级与黄色恢复相近基线，主要模式/聚焦仍多1–2帧，蓝色低样本波动更大；共同脚本包括两帧和 CDP，未做 CPU profiling，不将时延变化完全归因于多层。已避免不必要的配色/装饰计划重复，有意义的正确性和高频更新边界成立，但整体速度不是本批可承诺的成果。以用户人工体验为准，后续如出现真实卡顿，再针对对应场景剖析而不是削减正确合成。
