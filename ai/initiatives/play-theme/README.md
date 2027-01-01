# U02 · Theme 与 ColorDef 的统一解析

作者应能在当前界面直接换色，也能把喜欢的设计另存为仅换色的主题。两条路径共用同一份声明解析和 ThemeNext 推导。目标是减少作者入口和运行时决策点，避免增加第二套颜色树。

## 服务边界

| 输入 | 负责 | 不带入 |
| --- | --- | --- |
| ColorDef | 稳定色槽、锚色、语义角色例外 | 组件、图片、几何 |
| Theme | 可选基础主题、默认配色、表面与装饰 | 区域主图、玩法状态 |
| playPresentation | 当前主题选择、换色、角色微调 | 已求值 CSS、解锁权限 |
| 组件 | 对比度保护及业务信息色 | 重选全局主题 |

ColorDef 是作者用语和统一的颜色定义视图，沿用 ColorGroupDef 的已有身份、引用和解锁语义。Theme 复用 ThemeDeclaration。ThemeDesign、玩家自定义主题和收藏权益不能被合并成作者资源。若物理字段沿用 groupId，colorId 只在新使用位置映射一次，同一对象不可双写。

## 可手算的优先级

保留当前玩家配色、局部主题、Init 与 Area 的选择顺序和作用范围。无新声明时来源和结果必须一致。View 只在原作用域内贡献明确字段，不因层次更深自动获得更高主题优先级。themeId 引用的显式表面及默认配色参与原选择，不清空未声明项；colorId 替换命中范围的整套配色；roles 仅微调指定角色。未写颜色的栏位变化不参与选色。

既有 Story 临时主题仍按原路径替换命中的主题来源，不把它解释成 View 的稀疏 roles 补丁。替换期间不写玩家偏好，退出时按最新状态重算。保持编辑器、回放、选择器隔离，继续执行可读性保护。

派生主题只写 baseThemeId 与 colorId 时，继承基础表面，重新绑定颜色。表面中有意固定的字面色保留并标示；引用旧色槽却无法映射时给出准确诊断。换色范围内不允许悄悄借用旧蓝色锚点补缺。首版不引入 tint、滤镜叠乘、独立颜色脚本。

## 施工与核验

- [[ai/plan/task-1436-play-theme|1436 · 统一配色身份与主题派生]]
- [[ai/plan/task-1437-play-theme|1437 · 整套换色与语义微调共用推导]]
- [[ai/plan/task-1438-play-theme|1438 · 接入主题会话与局部失效]]
- [[ai/plan/task-1439-play-theme|1439 · 保护六维、资源条和卡牌信息色]]

规划基线 02cb2d7a。按任务依赖推进；原型可能独立演进，施工前核对当前实现。涉及作者协议执行 Schema 同步并运行 npm run check:schema，界面实测遵循项目视觉与刷新约定。仅登记，未启动施工。

[[ai/initiatives/play-view/README|U01 界面方案与事件返回]] · [[ai/initiatives/play-theme/README|U02 Theme 与 ColorDef 的统一解析]] · [[ai/initiatives/play-scene/README|U03 场景图片与漫游组件]] · [[ai/initiatives/neo-play-design/README|U04 NEO 渐进设计与交付验收]]
