# Task 0721 · 按本主题、所属 Init 和系统逐项补色

状态：待验收

## 1. 任务目标与范围

确保仅提供一个颜色、一张图或完全没有主题时都能得到完整的基础配色，调试时能查明每个角色的来源。

归属 [[ai/initiatives/theme-foundation/README|Theme I · 颜色本体与缺色回退]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/arona-clicker/services/progression/color-system.ts 的 syncSelectedThemeFromState 默认取 Area，themeLayerFromDef 只传已有字段。src/engine/core/theme-runtime.ts 空栈仅提供 SYSTEM_DEFAULT_PRIMARY。src/ui/presentation/selector-theme.ts 的 themeTokens 则先派生再覆盖。两条路径没有共用所属 Init 的缺色规则。

合并 resolveColors、withGroup、nextCardStyle 和实验室各自选择 Init 的逻辑。当前 raw.palette 可能已经由 enrichThemeLayer 扩充。

## 3. 目标设计

resolveScheme(input,recipe) 对每个 Role 返回 Decision。依次检查本地显式值、本地有效锚点派生、Init 显式值、Init 锚点派生、系统派生。每次失败记录候选和原因。显式 primary、启用的本地 primary 槽、本地首个有效槽、组显式主色、组 primary 槽、组首个有效槽依次尝试。

主题仅提供一张图片时，补色不复制上级图片。必须用同一个 resolveScheme 函数提供完整角色表。输出附候选链，至少可定位 ownerId、原字段路径、失败原因及最后采用的槽。禁止 activeInit 全局读、使用上帧颜色、按颜色文本相等猜来源。无主题 GlobalEnh 仅在选择页上下文生成稳定强调色。

## 4. 施工方案

严禁先将组默认值写入本地 tokens。无主题子控件继承父表面，只有明确独立主题才启动本链。系统色取 SYSTEM_DEFAULT_PRIMARY。图片、背景关闭、装饰和文字覆盖不得制造主色。

## 5. 依赖与施工边界

0720 后用固定输入实现，0727 接真实上下文。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

给同一按钮构造五级不同色值，逐一移除并断言完整来源。额外覆盖组首槽与 primary 位置相反、本地色板加组显式主色、坏 primary 加有效次槽、全禁用、透明覆盖与空 Init。游戏、实验室、卡片对同一输入输出逐项一致。

对同一按钮分别验证显式值、本地单色派生、Init 显式值、Init 单色派生和系统回退。夏莱天台取琥珀，资料室取夏莱办公室 #3b82f6，只有图片的主题实验室取展示 Init #2563eb，无 Init 取 #3b9eff。只覆盖 text 时其余项仍补齐，坏引用不循环。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 基础派生与逐项来源
- [x] 缺色矩阵及异常回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · resolveColors 逐语义求值并输出 sources。基础包及浏览器隔离样例覆盖本地、Init 和系统来源。输入适配只取颜色，未复制 Init 背景。缺失锚点回退，未开放任意递归引用。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-22 · 云端接力：scheme.ts 按单个 Role 排五级有效候选，保留来源与每级失败；锚点依指定的局部显式/primary 槽/首槽/组显式/组 primary/组首槽顺序。局部色板和组色板不写回 tokens；图片与关闭底层不参与颜色锚点，父宿主按决定继承，applyRolePatch 仅覆写声明角色。scheme.test.ts 三项纯求值测试；真实游戏、卡片、实验室一致性和三处 Init 场景由 0727/0728/0724/0730 补证。

定向验证：`npm test -- tests/engine/theme-next/color.test.ts tests/engine/theme-next/scheme.test.ts tests/engine/theme-next/foreground.test.ts --maxWorkers=1 --reporter=verbose`，3 套件、11/11 通过。此记录是独立计算层证据，不能替代实际界面、持久化及 0734 独立性验收。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：色调的优先级按每个角色分别求值；夏莱资料室的 Legacy 和 Next 不必同色，Next 使用所属 Init 的色源。场景实图与旧版对照见交接包，来源表见 content-source-matrix.json。
