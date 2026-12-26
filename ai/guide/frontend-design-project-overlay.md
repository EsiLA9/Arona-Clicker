---
scope: ai-protocol
authority: project-overlay
read_when:
  - 设计或重塑游戏内 UI
  - 审查风格复用、DOM 刷新、scroll / click 连续性或装饰性结构
avoid_when:
  - 追溯已弃用的独立 /editor UI
related_modules:
  - ui
  - runtime-editor
  - presentation
---

# ai/guide/frontend-design-project-overlay — 游戏 UI 项目补充

适用于 `src/ui/` 的游戏界面和 `/game` 高级编辑器。目标视口和输入方式见 [[AGENTS]]。

从 [[ui-style/00-index]] 选择对应视觉语言，优先复用当前组件、主题和交互方式。设计或重塑界面时使用可用的 `frontend-design` 辅助设计。缺少该工具时，依据项目约定与现有界面继续。共享结构变化同步对应 Wiki 页。

## 圆角矩形与强调色

游戏 UI、高级编辑器及其独立原型中的圆角矩形，四角使用相同半径，默认不在任意一边额外加彩色粗边或贴边色条。单边边框、内阴影或伪元素形成的同类效果也应避免。选中、警告等状态优先用整体底色、整圈等宽描边、图标或短标签表达。

## 数据与表现入口

- UI 数据读取遵守 [[read-model-and-ui]]，通过 `UIContext` / `GameView` / 只读查询取得内容；具体组件和格式化入口见 [[ui-style/patterns]]。
- 宿主与实体表现经已有 Presentation 入口处理，主题与背景层遵守 [[story-chat-and-theme-presentation]]；项目 token 与视觉角色见 [[ui-style/foundations]]。

## 刷新与施工约束

刷新模型见 [[ui-refresh-focus-scroll]]，请求类型以 `src/ui/update/ui-update-types.ts` 的 `behavior / element / region / structure` 为准；panel 刷新按既有控制器入口处理。

- scroll、hover、focus、普通 click 和单项选择默认不得触发全量 `UIController.render()`；普通 Tick 不触发 full render。
- 批量 mutation 提交完成后，通过已有更新机制合并为一个 UI 收敛点。
- DOM 替换经过统一 mutation range 生命周期：替换前关闭受影响范围内的 popover，替换后校验锚点连接状态；范围外浮层保持不受影响。

改动 DOM 结构或刷新路径时，核对新增节点的数量和职责、刷新目标、触发 `structure` 的条件与目标缺失时的回退范围。验证点击后应保留的节点身份、滚动、焦点和浮层生命周期。

## 项目验收入口

按需选用已有 `data-ui-refresh-*` 诊断属性、`UIRefreshObservation`、`npm run ui:callgraph` 和相关 `tests/ui/`，核对实际范围、节点数量与刷新次数是否符合预期。

按 [[ai/guide/conventions/testing]] 选择定向测试和浏览器验收。
