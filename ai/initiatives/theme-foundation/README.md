# Theme I · 颜色本体与缺色回退

玩家从夏莱天台进入资料室时，能看出当前世界线的配色。只铺图片的作者也能得到可用控件。先交付最小派生，后续美学调整沿用同一入口。

## 取色裁定

先由显示上下文选一份主题，再逐个颜色求值。顺序为当前主题显式值 → 本主题有效色板或色组派生 → 所属 Init 同项显式值或其主色派生 → 系统主色派生。Init 默认色直接取现有 Init.theme，无需新增平行字段。来源无效要可定位，透明和关闭底层是有效意图。子控件没有独立主题时继承父表面。

旧游戏页走 ColorSystem 选源和 RuntimeThemeManager 空栈默认，选择页另有聚焦策略。以上为新管线裁定。以资料室、仅图片实验室、无 Init 的孤立预览验证三级补色。

## 至手动验收的施工顺序

0720 → 0721 后，0722～0724 配色与 0725～0726 表面并行，0727 接入显示来源。0726、0727 汇入 0728 首次切换。0729～0731 完成内容和消费者接续，再与 0724 汇入 0732 手动验收。编号均为任务号，先后以各任务依赖为准。

## 交付任务

- [[ai/plan/task-0720-theme-color-values|0720 · 建立颜色值、色板与运算契约]]
- [[ai/plan/task-0721-theme-color-fallback|0721 · 按本主题、所属 Init 和系统逐项补色]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
