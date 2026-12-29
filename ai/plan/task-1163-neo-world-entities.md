# Task 1163 · 组合世界线的区域与开局设置

状态：待验收

## 1. 任务目标与范围

从世界线直达所属区域，设置开局默认区域并检查开场故事和开启费用。

## 2. 当前实现

src/data-services/contracts/world.ts 的 InitDef.defaultAreas 是引用数组，AreaDef.initId 是另一端的归属。src/ui/workspace/entity-document.ts 的世界线简表以名称、描述与主题为主。

## 3. 目标设计

中栏按归属列区域，标明默认项。用已有集合控件编辑 defaultAreas，保留声明顺序，异常项可单独定位与明确移除。右栏编辑名称、描述、themeId、startStoryId、purchaseCost，关系页可往返故事与区域。

## 4. 施工方案

复用 1162 的子项、资源行与类型选择器。加入默认名单按现有规则限制候选，移出仅改该数组。enterEffects、triggers、revealTriggers、worldTilt 及别名等按预研提供摘要或原入口，保留条件和顺序，不提供运行操作。

## 5. 依赖与施工边界

依赖 1162。与 1164–1166 共用同一方案，按编号接入便于联调。 遵循 [[ai/initiatives/neo-world-entities/README|专题设计]] 的版本、复用与数据保留约定。

## 6. 验收标准

选一个非默认区域加入后保存重开，区域文件不变。取消默认后仍能从所属区域进入。缺失引用与空名单可查看，跳入区域后返回保留位置。未编辑的内联主题和开局效果不变。

## 7. 工作项

- [x] 接入区域与开局设置
- [x] 验证名单和子项独立

## 8. 施工记录

NEO 中栏只管所属区域和其有序默认名单；属性与关系归右栏，仍共用同一 world 保存者。右侧编辑名称、说明、费用、主题、开场故事/入口、倾斜与别名等。真实 Edge 隔离副本仅改一段中文说明，r1 的整个声明只有 description 变化，baseline/current/重载通过；沿 startStoryId 实际进入夏莱欢迎主动入口并回原实例，1000px 窗口的右栏 276px 无横溢。旧 Classic 与新 NEO 双布局、工作稿与历史边界的 2 文件 6 项通过。证据 `.test-artifacts/task1163-browser*`；默认名单不会改所属子对象已在 1162 实证。
