# Task 0727 · 接入游戏主题来源与显示上下文

状态：待验收

## 1. 任务目标与范围

让新管线获得当前应显示的主题和所属 Init，区分现实游戏、虚拟场景、选择页与编辑预览。

## 2. 当前实现

src/arona-clicker/services/progression/color-system.ts 的 syncSingleRuntimeTheme 先选预览、剧情节点、临时或已选主题。resolveEntityTheme 读取挂靠、实体槽、装备与声明。src/ui/controller/controller-theme.ts 的 syncRuntimeTheme 为重播替换显示 Area 和 Init。selector-theme.ts 有独立的选择页基底。

## 3. 目标设计

复用来源选择与权限判断，在旧 token 派生前提供只读输入，含 sourceId、原始声明、显示 initId、areaId、owner、作用域和修订。常规路径保留区域默认、合法玩家选择、学生对话及临时来源的现行胜出关系。已选主题缺色交 0721，不能从旧 CSS 反推。

## 4. 施工方案

普通页按显示 Area 所属 Init，缺 Area 时按显示 activeInit。重播优先虚拟上下文。选择页按聚焦 Init，只有符合恢复条件时叠加其 Area，保留无主题 GlobalEnh 的稳定强调色及页面基底。独立编辑器按预览目标，无归属走系统。来源结束后重新求值。

## 5. 依赖与施工边界

依赖 0721。沿用游戏命令与只读查询边界，Legacy 保留原入口。切换不推进剧情、不写真实位置、不改存档。

## 6. 验收标准

验证夏莱资料室与千禧年自助食堂分别使用 #3b82f6 和 #4f46e5。跨 Init 重播再退出、角色切换、无权主题、取消预览均恢复正确来源。沿用 tests/ui/theme/selector-theme.test.ts 的选择页约束。 依项目约定通过 `npm test` 运行相关回归，临时证据归入 `.test-artifacts/`。

## 7. 工作项

- [x] 显示来源快照
- [x] 选择、重播与恢复验证

## 8. 施工记录

523de452 · ColorSystem 暴露原始胜出贡献，控制器按实际或重播区域确定所属 Init，选择页保留独立聚焦与恢复策略。没有新增玩家写入。跨 Init 剧情重播仍待专项现场核验。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。
