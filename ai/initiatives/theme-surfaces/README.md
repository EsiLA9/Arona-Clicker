# Theme III · 表面、图层与 DOM 输出

一个按钮只声明一次局部颜色与背景顺序，绘制和文字判定都消费同一份结果。普通按钮沿用已有元素，复杂表现才增加装饰节点。

## 验收边界

首版覆盖纯色、渐变、图片、透明叠加、已有状态与必要几何。用嵌套面板和半透明按钮验证实际背景，检查重复刷新时节点和业务点击。高级混合、自由布局、逐像素读图暂缓。0721 交付后可与配方并行。

## 表面树、绘制与分析的唯一数据流

```ts
type Paint = {kind:'solid'; color:LayerColor}
 | {kind:'gradient'; geometry:Linear|Radial; stops:readonly {at:number; color:LayerColor}[]}
 | {kind:'image'; picId:string; fit:'cover'|'contain'; position:[number,number]}
type Layer = {id:string; paint:Paint; opacity:number; enabled:boolean;
  scale:number; rotation:number}
type Patch = {roles?:Partial<Record<Role,PaintColor>>; layers?:readonly Layer[];
  order?:readonly string[]; clearBase?:boolean; fixedInk?:PaintColor}
type SurfaceSpec = {hostId:string; parentHostId?:string; geometry:Geometry;
  decoration?:Decoration; base:Patch; states:Partial<Record<State,Patch>>}
type SurfaceKey = {viewId:string; hostId:string; instanceId:string}
type ResolvedSurface = {key:SurfaceKey; parent?:SurfaceKey; state:State;
  scheme:Scheme; stack:readonly ResolvedLayer[]; samples:Samples;
  ink:Readonly<Record<'body'|'muted'|'icon'|'edge',Ink>>;
  geometry:Geometry; decoration?:Decoration; issues:readonly Issue[]}
type RenderPlan = {key:SurfaceKey; fingerprint:string;
  vars:Readonly<Record<string,string>>; attrs:Readonly<Record<string,string>>;
  styles:Readonly<Record<string,string>>; children:readonly DecorationPlan[]}
```

实例树按父先子后求值。宿主声明允许多实例，父实例须显式绑定到同一视图。颜色环境可继承，父背景只作背衬，禁止对子节点重复绘制。ResolvedLayer 消除引用，携带源层 ID、具体色值或安全资源句柄、几何和有效透明度。绘制列表只构造一次；分析与序列化共享该列表。图层坐标、透明度和色标位置必须有明确单位。前景保护仅覆盖指定前景背后，禁止整组文字随背景透明。

## 交付任务

- [[ai/plan/task-0725-theme-surface-stack|0725 · 按宿主与状态解析表面和图层]]
- [[ai/plan/task-0726-theme-surface-render|0726 · 共享表面求值结果并按需绘制 DOM]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
