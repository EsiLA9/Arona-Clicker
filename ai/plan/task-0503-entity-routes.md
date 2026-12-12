# Task 0503 · 实体归属清单与工作类型栏

状态：待验收

## 1. 目标与范围

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 可立即登记类型。

公共 / 既有三入口 → 角色、物资、规则、行动、表现

## 2. 当前实现

EditorWorkbench 构造时按 Controller 的 explorerProviders 注册三个导航。editor-workspace.ts 从 spec.workTypes 生成按钮，0517 的 activeExplorerType 和打开目标独立。workbench-registration.test.ts 已验证动态注册与释放。

## 3. 目标设计

从 editor-workbench.ts 的 editorExplorerTypes 和 controller.ts 的 explorerProviders 配对处提取单份分区描述，保留 datapacks、story、world 键和顺序，显示名用数据包、剧情、IAS（世界）。向 registerExplorer 逐项交付 provider，派生栏、空白首页支持范围与类型反查。给每个列表字段及包配置登记主入口、组序、名称、取键方式和打开能力。storyEntries 只是搜索别名。

沿 editor-workspace.ts 的 spec.workTypes 渲染，窄高时栏内纵滚、活动项可见，图标等尺寸，悬停给名称及典型内容。组头显示匹配数，整行展开，无子项无箭头。默认按业务组再按类型，单类型组省一层，包用筛选和行尾来源表达。搜索临时展开祖先，清空还原。分区逐个启用，未接通的类型沿用已有工作文件入口并标明能力，无可用目标的入口暂不显示。

## 4. 施工方案

在 workspace 建立按分区组织的强类型表描述和主键选择。先由 editorExplorerTypes 消费现有三席的名称，后续提供可打开的实体时才注册新增席位。用字段常量逐项验证未重复、未遗漏。

## 5. 依赖边界

不碰目录挂载、存储与 Focus。0504 负责把新增 provider 接入 UIController，原有 0502 blank 保留。

## 6. 验收

先在 workbench-registration.test.ts 捕获漏表、重归属及缺 provider。对照 fragment-parser.ts 两个常量和 extras 做集合等值；装载两个包，在剧情筛选、滚动后切物资再切回，活动标签、输入和原树位置不动。短窗口可到末项，专注模式隐藏，Classic 不增栏。

通过 npm test 运行相关行为回归，同时回归 Story 与 World 的旧入口。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。

## 7. 工作项

- [x] 在 workspace 建立按分区组织的强类型表描述和主键选择
- [x] 接入现有工作台并覆盖失败分支。
- [x] 对照上述验收记录自动化与体验差异。

## 8. 施工记录

自动化 entity-routes、workbench-registration 共 2 项通过。已接三席标题和纵滚，新增席位随各 provider 上线。浏览器短窗口与负责人体验留给 0516。
