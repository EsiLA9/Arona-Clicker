# Task 1267 · 清退旧样式与资源入口

状态：待验收

## 1. 任务目标与范围

删除无效 CSS 和资源加载。

## 2. 当前实现与调查入口

surface-styles.ts 和旧编辑器样式入口。基线为 aa7849c8，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

检查动态类、浮层、主题、动画及首次访问。先确认仍使用规则的归属，再按清单移除，禁止仅凭文件名清空。

用未打开过 Story 的独立页面先访问 Map、Pic 和普通实体，再切主题、打开选择器与弹窗。公共控件须独立加载，禁止整体引入 Story 样式补缺。核对动态资源、焦点和滚动区域，保留专业画布、演出预览与玩家界面所需规则。

## 4. 依赖与施工边界

前置任务为1266。遵循 [[ai/initiatives/editor-unified-retirement/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。前置未通过不得实施退役。

## 5. 验收标准

独立冷开编辑器、播放器、Map、Pic 和 NEXT，与 1256 对比无布局跳变或串色。

## 6. 工作项

- [x] 清退旧样式与资源入口，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

清退无消费者的 Runtime 作者编辑器 CSS、技术 Codex CSS、Classic 布局/旧折叠与 Story 专属旧投影选择器；标签集合与共享 Navi 列表保留并迁入独立公共 CSS。退出旧 runtime/world 空样式入口、旧异步包管理加载及相关 Topbar Surface 参数，仅保留真实 Story 专属懒加载。公共输入、预览、主题、玩家样式、动态资源与专业画布不变。实际 `/game` 冷访问 Map→Pic→Theme→Area，打开节点弹窗及 Navi，切换与恢复配色，进入 Story 试播再返回三页，独立滚动、选中及计算样式一致；DEV 临时预览内单独保存且源工作副本不变、退出编辑器后玩家配色恢复、Ctrl+Shift+D 产生 30 条诊断记录。实机无页面异常。另冷开带实际 `credit` 标签的 `base:spot:credit_printer`，行布局 grid、gap 8px、输入框与主题文字计算值正常，`tag-row-result.json`。定向测试 5 文件 15/15，类型检查通过。前两次实机因 Settings 默认进入 Story 首页及测试选错 Theme 定位失败，改从真实 DEV world 入口、使用 Theme 实际控件后成功，不改变产品行为。详见 `.test-artifacts/task-1267-live/cold4.log`、`cold-result.json`、截图及 `task-1267-regression-summary.json`。人工视觉核签待负责人；完整回归在 1269。
