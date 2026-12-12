# Task 0503 · 实体归属清单与工作类型栏

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 可立即登记类型。

公共 / 既有三入口 → 角色、物资、规则、行动、表现

## 建设路径

从 editor-workbench.ts 的 editorExplorerTypes 和 controller.ts 的 explorerProviders 配对处提取单份分区描述，保留 datapacks、story、world 键和顺序，显示名用数据包、剧情、IAS（世界）。向 registerExplorer 逐项交付 provider，派生栏、空白首页支持范围与类型反查。给每个列表字段及包配置登记主入口、组序、名称、取键方式和打开能力。storyEntries 只是搜索别名。

沿 editor-workspace.ts 的 spec.workTypes 渲染，窄高时栏内纵滚、活动项可见，图标等尺寸，悬停给名称及典型内容。组头显示匹配数，整行展开，无子项无箭头。默认按业务组再按类型，单类型组省一层，包用筛选和行尾来源表达。搜索临时展开祖先，清空还原。分区逐个启用，未接通的类型沿用已有工作文件入口并标明能力，无可用目标的入口暂不显示。

## 验收

先在 workbench-registration.test.ts 捕获漏表、重归属及缺 provider。对照 fragment-parser.ts 两个常量和 extras 做集合等值；装载两个包，在剧情筛选、滚动后切物资再切回，活动标签、输入和原树位置不动。短窗口可到末项，专注模式隐藏，Classic 不增栏。

通过 npm test 运行相关行为回归，同时回归 Story 与 World 的旧入口。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
