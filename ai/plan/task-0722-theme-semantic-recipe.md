# Task 0722 · 从少量主题色派生表面、交互与状态颜色

状态：进行中

## 1. 任务目标与范围

让一至多个有效锚点生成协调且可区分的界面颜色，保留作者明确指定的局部结果。

归属 [[ai/initiatives/theme-derivation/README|Theme II · 自动配色与可视性辅助]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/presentation/theme-palette.ts 的 paletteColor 将越界位置压到末色，warning 与 danger 同用第六色。src/arona-clicker/services/progression/color-system.ts 的 deriveThemeTokens 以 HSL 明度分支，src/ui/presentation/color-scheme.ts 另行生成卡片色。

替换 recipe 中只寻找首个相异色和固定状态色的逻辑。当前 hover 输出没有真实消费链。

## 3. 目标设计

唯一 TS 配方以有效槽、角色提示、Recipe 为输入。先固定主色，按显式角色、与已选颜色的最小 OKLab 距离和稳定 ID 破同分，为次色、高光和辅助色分工。记录每个候选的选用或淘汰原因。无彩色保留中性。

提交可读的 TS 参数表，包含每个 Role 的首选槽语义、无槽基准、L/C 目标、可调范围和状态差阈值。每个值标注单位和美学目的。运行仅允许有限数值配方，不解析用户脚本。参数与色彩运算分文件，固定样例的期望值独立登记，禁止用被测函数现场生成期望值。

## 4. 施工方案

定义画布、面板、气泡、边界和四态控件目标明度与色度。成功、警告、危险有独立色相范围，随环境调整明度和色度。检查相邻状态距离，优先修正明度，受限时输出边线差异与诊断。固定项不可被自动派生覆盖。

## 5. 依赖与施工边界

0721 后扩展同一入口，0726 和 0730 验证真实消费。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

对单色、相近双色、六色、灰、蓝黄极值给出固定结果。验证第三色及后续成员能改变指定角色，改变 step 只影响约定状态，禁用态不触发 hover。每个参数至少有一个显示差异的正例和不应受影响的反例。

对夏莱蓝、黄沙、粉色、相近双色、无彩色及高色度样例固定可复现结果。增减第二色不丢正文保护，警告与危险不因缺槽变同色。调整主色时固定控件保持，解除后跟随。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 语义色阶与交互态
- [ ] 配方参数与样例回归
- [ ] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

复审返工待施工。下列为 31bdf0fa 时的原型记录，仅作复现依据，不代表本轮验收通过。

523de452 · 新增 defaultRecipe、recipe 与语义色阶。相近双色回落到主色，第三色及后续颜色保留为候选。按钮悬停色在实验室演示，部分实际控件继续使用已有 active 表现。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-22 · 云端接力：recipe-params.ts 是受限数值参数与角色色阶表；recipe.ts 对显式角色提示优先，次色/高光/辅助/边界按距离和稳定 ID 排序并保留被淘汰原因。控件四态、固定角色、独立语义状态色及距离不足时边线补偿已接求值。scheme.test.ts 验证多色、灰色、独立警告和危险、固定角色、step 与禁用态隔离。真实控件状态、全部可调参数的可见样例与视觉评审仍由 0724、0726、0730 联合补证。

定向验证：`npm test -- tests/engine/theme-next/color.test.ts tests/engine/theme-next/scheme.test.ts tests/engine/theme-next/foreground.test.ts --maxWorkers=1 --reporter=verbose`，3 套件、11/11 通过。此记录是独立计算层证据，不能替代实际界面、持久化及 0734 独立性验收。

第二轮固定期望：独立按 OKLab 公开矩阵和独立 48 次色域二分计算得到六项输出（主色、画布、面板、激活、高光、强调），将蓝、黄、粉、灰、相近双槽、六槽及纯蓝纯黄七组期望写成固定字面量；不在测试中调用实现生成期望。对 canvas、panel、chroma、step、minStateDistance 逐一验证变化与不应变化的角色/状态。不可自动覆盖手工 text/active；状态距离先尝试调整自动明度，仍不足才记录告警并以边线补偿。textMin/controlMin 的不同阈值和保持原始候选在 foreground.test.ts 核对，实际消费待宿主与浏览器综合验证。最终独立模块 suites：`npm test -- tests/engine/theme-next --maxWorkers=1 --reporter=verbose`，4 文件、23 项全部通过。
