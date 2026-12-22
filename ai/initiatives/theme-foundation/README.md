# Theme I · 颜色本体与缺色回退

玩家从夏莱天台进入资料室时，能看出当前世界线的配色。只铺图片的作者也能得到可用控件。先交付最小派生，后续美学调整沿用同一入口。

## 取色裁定

先由显示上下文选一份主题，再逐个颜色求值。顺序为当前主题显式值 → 本主题有效色板或色组派生 → 所属 Init 同项显式值或其主色派生 → 系统主色派生。Init 默认色直接取现有 Init.theme，无需新增平行字段。来源无效要可定位，透明和关闭底层是有效意图。子控件没有独立主题时继承父表面。

旧游戏页走 ColorSystem 选源和 RuntimeThemeManager 空栈默认，选择页另有聚焦策略。以上为新管线裁定。以资料室、仅图片实验室、无 Init 的孤立预览验证三级补色。

## 原始输入与所有权

2026-12-22 复审基线为 31bdf0fa。523de452 已经提供可切换样机，原先的待验收记录只证明样机行为。本轮五组共 15 项，复用原编号并重新登记剩余工作。状态待处理指补做和重新举证，保留已经通过的样例。以下类型为待建接口，施工者可调整文件拆分，不能省略字段语义、来源或失败分支。

```ts
type Color = Readonly<{r:number; g:number; b:number; a:number}>
type PaintColor = {kind:'literal'; hex:string} | {kind:'slot'; id:string}
type LayerColor = PaintColor | {kind:'role'; role:Role}
type Slot = {id:string; color:PaintColor; role?:PaletteRole; enabled?:boolean}
type ThemeSpec = {
  id:string; revision:string; groupId?:string; palette:readonly Slot[]
  roles:Partial<Record<Role,PaintColor>>
  surfaces:readonly SurfaceSpec[]; omitCanvasBase:boolean
}
type Origin = {ownerId:string; field:string; slotId?:string;
  tier:'local'|'init'|'system'; method:'explicit'|'derived'}
type Decision = {value:Color; origin:Origin; issues:readonly Issue[]}
type Issue = {code:string; ownerId:string; path:string; refs:readonly string[]}
```

Slot 引用只在所属主题有效，组成员在导入时带组命名空间。角色可引用槽，图层可引用角色，角色不得反向依赖图层、CSS 或 DOM。声明中省略表示继承，显式透明、空层、隐藏与删除分开。原始内容由包或用户会话持有，领域查询只读。求值结果与诊断不写回。数学在 engine，应用侧将 Registry 和玩家选择投影为值，UI 只取只读快照。

## 复审后的施工顺序

先做 0733 小窗、0734 阻断负对照和 0727 原始来源接口。0720 → 0721 → 0722 提供色彩输入。0725 先定声明与样本，0723 提供前景，再由 0725 完成绑定，0726 编译输出。0729 在声明就绪后接入包数据。0727、0729、0726 与 0733 汇入 0728。之后 0724、0730、0731 完成真实消费。0734 全场景验证通过才进入 0732。

每项先写可失败的行为用例，再实现生产入口。提交列明删除的旧调用、仍共享的符号、验证命令与失败恢复。若源码关系与规格相冲突，记录冲突和影响，禁止临时借回旧视觉结果通过验收。保留旧管线直到负责人另行授权。

## 交付任务

- [[ai/plan/task-0720-theme-color-values|0720 · 建立颜色值、色板与运算契约]]
- [[ai/plan/task-0721-theme-color-fallback|0721 · 按本主题、所属 Init 和系统逐项补色]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
