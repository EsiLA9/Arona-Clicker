# Task 0803 · 补齐图层像素偏移与方向关键词

状态：待验收

## 1. 任务目标与范围

作者只填现有 position 字符串即可在组件的绘制区域里摆放图片。X、Y 可各自用百分比或 px，保留 size 和 scale。

## 2. 当前实现

src/arona-clicker/services/presentation/next-theme-content.ts 的 position 把单独的 top 当成横轴 0，仅能输出比例。src/ui/presentation/next-render-plan.ts 的 pos 固定输出百分比。中间经过 next-surfaces.ts 的几何校验与 next-visual-layer-paint.ts。

## 3. 目标设计

沿用 CSS background-position 语义。百分比按绘制区域与图片的尺寸差对齐，px 从局部左上角偏移，支持负数和小数。缺省居中。单个数值指定 X，Y 居中。方向词按轴归位。

| 输入 | 预期 X / Y |
| --- | --- |
| 25% 70% | 25% / 70% |
| 12px -4px | 12px / -4px |
| 50% 12px | 50% / 12px |
| -2.5px 75% | -2.5px / 75% |
| top / bottom（分别输入） | 50% / 0% 或 50% / 100% |
| left / right（分别输入） | 0% 或 100% / 50% |
| top right 或 right top | 100% / 0% |

## 4. 施工方案

先补回归，再用最小改动让单位一直保留到绘制。已有比例数值含义不变。仅接受合法有限数值与约定关键词，冲突方向、未知单位和额外表达式走原有非法值处理，不透传任意 CSS。

## 5. 依赖与施工边界

接续 0802。共用解析器还处理径向渐变中心，保持其原有范围和单位约束。无需改作者 Schema、增加定位模式、锚点或拖拽。保持组件裁切、图层顺序、缩放中心与交互。

## 6. 验收标准

通过 npm test 跑 next-visual-layers、next-visual-layer-paint 及相关解析测试。用一张小于容器的图验证混合定位，宽 400px、图宽 100px、scale 为 1 时，50% 12px 对应左 150px、上 12px；容器变宽后水平仍居中，上距不变。只改位置不重新加载图片或替换有稳定 ID 的层。

## 7. 工作项

- [x] 补齐位置解析与样式输出。
- [x] 验证混合单位、方向词及原有缩放行为。

## 8. 施工记录

- 实现范围只有共用声明编译、Next 类型/几何校验和 CSS 输出：`LayerPosition` 的每一轴为原比例数值或受控 px 值；内部数值不改义。单个数值默认 X，`top`/`bottom` 默认 Y；两方向词按轴归位。按 CSS 双值语法，长度/百分比必须处在对应 X/Y 顺序，例如 `12px top` 合法、`top 12px` 非法。拒绝冲突方向、非有限值、其他单位和额外 CSS 表达式。径向渐变仍只接受 0～100% 的比例中心，尺寸/scale/rotation/裁切不变。无额外 Schema 或 UI。
- 先补 4 个反例，旧实现 4 个全失败；修正后使用 npm test 指定 next-visual-layers、next-visual-layer-paint、next-source、next-surface-resolver、next-visual-image 共 5 套 29/29 通过；TypeScript 通过。包含错误值诊断、单向词、混合轴、径向中心限制、共用直接/变形绘制、图层稳定 ID 和位置更新只写必要样式。
- 真实 Chrome 159（1418×902、DPR1）的 /game → 普通交流 → Next → AreaHero 原生全景，测试包使用合法同 Pic 同层 ID 的两个作者变体，实际图片均为 100×100。浏览器以测试 CSS 固定真实绘制宿主尺寸并隐藏标题遮罩方便取色，不更改产品绘制代码；从截图扫描红色实际像素边界：

| 容器及声明 | 实际边界（相对宿主左上角，含端点） |
| --- | --- |
| 400×150，`50% 12px` | X150～249，Y12～111 |
| 500×150，`50% 12px` | X200～299，Y12～111 |
| 500×150，`25% -4px` | X100～199，Y0～95（上方正确裁掉4px） |

  三步均保留真实图层节点、图片 URL、ready 状态，Image.decode 新调用 0，未捕获异常 0。证据：`.test-artifacts/game-visual-layer-position.json/.log`，以及同前缀 `-01-400px.png`、`-02-500px.png`、`-03-moved.png`。复测使用 `ARONA_VISUAL_LAYER_FIXTURE=1`、`ARONA_VISUAL_LAYER_STAGE=position` 和 `node scripts/check-browser-adoption.mjs --game-visual-resource-proof`，证据不入 Git。
- 边界：真实游戏中通过测试专用合法作者变体验证指定尺寸；未要求新增玩家图层定位器或编辑器、未修改正式游戏逻辑和原型，未重复上批全流程或全仓回归。
