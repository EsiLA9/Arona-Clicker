# Theme II · 自动配色与可视性辅助

作者提供少量颜色即可得到可用的画布、控件和文字。制作方可比较同一配方在蓝、黄、粉、灰等样例上的结果，调整后复制参数供施工者固化进 TS。

## 核验 A

沿用 0721 的回退顺序，自动结果仅存在于运行时。可读性依据实际合成后的前景和背景，未知图片单独报告。实验室与真实组件共用配方，不建设节点编程器。能复现结果、查明来源、纠正灰底白字与蓝底深字即具备审阅条件。审美定稿不阻塞第一次游戏切换。

## 配方与最终前景的接口

```ts
type State = 'default'|'hover'|'active'|'disabled'
type Recipe = Readonly<{version:number; canvas:number; panel:number; chroma:number;
  step:number; textMin:number; controlMin:number; minStateDistance:number}>
type Scheme = {roles:Readonly<Record<Role,Decision>>;
  controls:Readonly<Record<State,{fill:Decision; border:Decision; ink:Decision}>>}
type Samples = {colors:readonly Color[]; confidence:'known'|'estimated'|'unknown';
  causes:readonly string[]}
type Ink = {color:Color; target:number; minimum:number|null;
  confidence:Samples['confidence']; status:'pass'|'risk'|'unknown';
  plate?:Color; reason:string; fixed:boolean}
```

Role 的首版全集沿用现有 17 项语义，额外显式区分必要图标与边界，不开放任意字符串索引。配方参数为有限数，明度在 0～1，色度、状态差和距离非负，对比目标在 1～21。0722 独占生成候选色的职责。0725 产生背景样本后由 0723 产生最终 Ink，0726 只执行。控件状态与固定色决定须进入结果，禁止组件自行判断深浅。只有校准过的 TS 默认值进入发布版本。

## 交付任务

- [[ai/plan/task-0722-theme-semantic-recipe|0722 · 从少量主题色派生表面、交互与状态颜色]]
- [[ai/plan/task-0723-theme-foreground|0723 · 按合成背景选择前景并报告可读性]]
- [[ai/plan/task-0724-theme-recipe-lab|0724 · 制作方比较配色与导出 TS 参数]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
