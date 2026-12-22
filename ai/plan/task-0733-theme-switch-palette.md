# Task 0733 · Gallery 风格的非模态管线切换小窗与六点拖动把手

状态：待验收

## 1. 任务目标与范围

从游戏或高级编辑器打开可拖动的小窗，持续观察并操作真实界面，在同一位置切换两条管线。

归属 [[ai/initiatives/theme-switch/README|Theme IV · 游戏双管线与首次对照]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/controller/theme-lab.ts 的 showModal 与 src/ui/css/background.css 的 760px 样式阻挡游戏。src/ui/components/shared/header.ts 提供入口，src/ui/interaction/overlay-drag.ts 已有指针边界处理。

## 3. 目标设计

ThemeToolState 仅存于 Controller 会话，含 open、mode（compact、switch、recipe）、x、y、selectedSceneId 和 previewEnabled。管线选中值订阅当前成功提交结果。单个非模态 aside 置于业务根外，标题行左侧绘制三列两行圆点的 ::: 小把手，右侧折叠和关闭。仅把手拖动，按钮和滑杆不移动窗口。

原入口仍从 /game 的主题浮窗打开。重复打开聚焦已有小窗。把手可命中区域至少 24×24px，抓取中保持指针捕获。小窗外可滚动、悬停、购买和操作页签。切换请求未完成时禁止重复提交，失败仍选中旧值。更新 scripts/browser/editor-theme-proof.mjs，移除 dialog.close() 和隐藏窗口截图的依赖，提交含展开、折叠、边角拖动及真实游戏同屏的证据。

## 4. 施工方案

参考 ai/initiatives/authoring-components/gallery/shared.css，局部复用视觉尺度。默认宽 344px，主体内距 12～16px，正文 13/20，ID 和 HEX 用 DM Mono，控件高 32px，面板四角 10px、控件四角 6px。分段 Legacy / Next、当前来源与色片、场景下拉、配色入口。折叠只保留把手、分段和展开。配方页在同窗往返，高度不超过视口减 32px，超出仅内容滚动。禁止遮罩、全屏工作区和全局样册选择器。

## 5. 依赖与施工边界

首项可直接施工。窗口只发请求，由 0728 接管切换，0724 填配方页。使用 frontend-design 和项目视觉指引。拖动采用 pointer capture，释放、取消、越界和缩放后限制在视口内。重绘保留位置，销毁解绑，关闭撤销临时配方但保留已提交管线。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

真实浏览器 1440×900 与 1280×720 截图。拖到四角、折叠展开、切换三轮、取消拖动、拖滑杆、点击窗外游戏控件、关闭重开。位置保持、仅一个窗口、底层可操作、无残留监听，故障时分段回到真实值。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 非模态窗口、六点把手与会话位置
- [x] 按两档视口验证拖动、切换与关闭
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

2026-12-22 · 已施工，待负责人体验。/game → 主题 → 配色实验室 · 切换管线。高级编辑器的主题入口同样可打开。Controller 持有 ThemeTool，根外单例 aside 复用 bindOverlayDrag，关闭释放 resize 与观察器，保留位置和管线。场景只预览，配方仍为原型，0724 接管。requestThemePipeline 暂用原型 render 与失败重绘，0728 再做候选提交。当前 Next 和场景预览仍依赖旧服务，不据此判定独立。

首轮 theme-lab.test.ts 在 happy-dom 上报 Option is not a constructor，改用 createElement。npm test -- tests/ui/theme 通过 5 文件 13 项，含重复打开、请求中禁用、失败回退、关闭解绑和销毁。Chrome 运行 node scripts/check-browser-adoption.mjs --next-theme，通过 1440×900 和 1280×720 四角拖动、取消、折叠展开、滑杆、重开位置，另验窗外学生和设施页签、故障注入保持 Legacy、三轮切换、编辑器入口和重载。截图在 .test-artifacts/theme-{1440,1280}-{open,compact,corner,recipe}.png 及 theme-{failure,legacy,next}.png，日志 next-browser.log。未单测购买。下一项 0734 先建立隔离测试。


2026-12-23 · 接入 0724 后复核：保留根外单例、24px 以上把手、尺寸/位置、折叠、退出和原入口。切换测试从旧的整页 render 失败注入迁移到控制器的管线请求失败注入，避免把整页重建当作契约；新增配色预览关闭、切换、重置和待执行帧释放断言。以上两专项套件共 6/6 通过。实际视口重跑及新配方动态画面纳入 0728/0734 联合证据，前一版截图不能代替当前结果。


真实 Chromium 第六轮：场景取色表覆盖启用包中 18 个 Area 加系统兜底，资料室与仅图片实验室正确显示所属 Init 色。1440×900/1280×720 下分别实际拖到四角、折叠/展开、取消拖动、拖滑杆而窗口位置不动、关闭/重开保留位置；外侧学生及设施页签可操作；注入切换失败保持原管线；六次 Legacy/Next 往返成功且每次仅一个画布背景。截图 `.test-artifacts/theme-{1440,1280}-{open,compact,corner,recipe}.png`、`theme-{failure,next,legacy}.png`。本条仍未替负责人验收，不宣称购买动作实测。
