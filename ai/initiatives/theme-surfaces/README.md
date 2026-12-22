# Theme III · 表面、图层与 DOM 输出

一个按钮只声明一次局部颜色与背景顺序，绘制和文字判定都消费同一份结果。普通按钮沿用已有元素，复杂表现才增加装饰节点。

## 验收边界

首版覆盖纯色、渐变、图片、透明叠加、已有状态与必要几何。用嵌套面板和半透明按钮验证实际背景，检查重复刷新时节点和业务点击。高级混合、自由布局、逐像素读图暂缓。0721 交付后可与配方并行。

## 交付任务

- [[ai/plan/task-0725-theme-surface-stack|0725 · 按宿主与状态解析表面和图层]]
- [[ai/plan/task-0726-theme-surface-render|0726 · 共享表面求值结果并按需绘制 DOM]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
