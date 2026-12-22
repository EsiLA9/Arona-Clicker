# Task 0721 · 按本主题、所属 Init 和系统逐项补色

状态：待验收

## 1. 任务目标与范围

确保仅提供一个颜色、一张图或完全没有主题时都能得到完整的基础配色，调试时能查明每个角色的来源。

## 2. 当前实现

src/arona-clicker/services/progression/color-system.ts 的 syncSelectedThemeFromState 默认取 Area，themeLayerFromDef 只传已有字段。src/engine/core/theme-runtime.ts 空栈仅提供 SYSTEM_DEFAULT_PRIMARY。src/ui/presentation/selector-theme.ts 的 themeTokens 则先派生再覆盖。两条路径没有共用所属 Init 的缺色规则。

## 3. 目标设计

新增纯解析入口，接收当前主题、显示中的 Init 定义、色组查询与系统主色，返回逐角色的值、来源、锚点 ID 和诊断。先取有效的本主题显式角色，再由本主题有效锚点派生，再取 Init 同角色显式值或由 Init 锚点派生，最终从 src/engine/core/theme-defaults.ts 的 SYSTEM_DEFAULT_PRIMARY 派生。主色依次取显式 primary、本地启用的 primary 项或首个有效项、引用组的显式主色或 primary 槽或首个有效槽。单独的 text、图片或装饰不充当主色。Init 自身缺值直接落系统。

## 4. 施工方案

先交付最小配方，主色、浅底、面板、正文、按钮和强调色都能求值。0722 在同一入口扩充。引用缺失、循环、禁用或无效时尝试下一候选并记录路径，显式透明图层和关闭派生底层仍有效。只补颜色，不复制 Init 图片、布局或变体。无独立主题的子控件继承当前表面。

## 5. 依赖与施工边界

依赖 0720。0727 负责先选择主题及显示 Init，局部宿主覆盖由 0725 处理。禁止在解析前用旧 DEFAULT_TOKENS 填满输入，也不新增 Init 默认色字段。

## 6. 验收标准

对同一按钮分别验证显式值、本地单色派生、Init 显式值、Init 单色派生和系统回退。夏莱天台取琥珀，资料室取夏莱办公室 #3b82f6，只有图片的主题实验室取展示 Init #2563eb，无 Init 取 #3b9eff。只覆盖 text 时其余项仍补齐，坏引用不循环。 依项目约定通过 `npm test` 运行相关回归，临时证据归入 `.test-artifacts/`。

## 7. 工作项

- [x] 基础派生与逐项来源
- [x] 缺色矩阵及异常回归

## 8. 施工记录

523de452 · resolveColors 逐语义求值并输出 sources。基础包及浏览器隔离样例覆盖本地、Init 和系统来源。输入适配只取颜色，未复制 Init 背景。缺失锚点回退，未开放任意递归引用。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。
