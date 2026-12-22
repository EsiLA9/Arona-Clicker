# Theme IV · 游戏双管线与首次对照

让负责人尽早在 /game 同一现场比较 Legacy 和 Next。保留单份业务模板、命令和游戏进度。开发开关决定本次使用的唯一表现写入器，切换出现错误时可退回原版。

## 核验 B

先用夏莱蓝、黄沙、粉色和真实卡片、气泡观察。页面内可往返切换，保持聊天、购买和滚动状态，清楚列出未迁移范围。首次对照完成后继续 V，旧服务仍是默认。

## 原始上下文与切换事务

```ts
type DisplayContext = {viewId:string; mode:'game'|'selector'|'replay'|'editor';
  initId?:string; areaId?:string; characterId?:string; owner?:string;
  focusId?:string; variant?:string; contentRevision:string; sessionRevision:number}
type ThemeInput = {display:DisplayContext; local?:ThemeSpec; init?:ThemeSpec;
  sourceKind:string; sourceId?:string; groups:ReadonlyMap<string,readonly Slot[]>;
  issues:readonly Issue[]}
type Pipeline = {prepare(input:ThemeInput, hosts:readonly SurfaceKey[]):Candidate;
  commit(candidate:Candidate):void; dispose():void}
```

应用服务持有来源与 owner 生命周期。Next 接受未派生数据，Legacy 的原始输入由其适配器接回旧解析，禁止两个 writer 同时控制一个视图。候选包含版本、全部计划、拥有的样式键和节点，以及可释放资源。控制器负责提交、失败回滚、过时结果丢弃与销毁。管线选择和窗口坐标只属于 UI 会话。

## 可执行边界

允许共享颜色转换、对比度和叠加数学、Pic 查询与 URL 安全检查、Registry 查询、授权与业务命令、模板内容、交互和窗口拖动。只允许 Legacy 适配层触发旧视觉解析。禁止 Next 读取旧 ResolvedTheme、inputLayer、ThemeTree、BackgroundView 或 PresentationView 作为决策输入。禁止读取内联或 computed style 补全模型，浏览器验收读取除外。临时 CSS 兼容表仅做新值到旧变量的一对一映射，独立文件列出消费者、替代名和退出任务。禁止调用旧函数再丢弃返回值、动态导入绕行、复制旧算法或 catch 后静默走 Legacy。

## 交付任务

- [[ai/plan/task-0733-theme-switch-palette|0733 · 可拖动的管线小窗]]
- [[ai/plan/task-0727-theme-runtime-context|0727 · 接入游戏主题来源与显示上下文]]
- [[ai/plan/task-0728-theme-game-switch|0728 · 接通主界面并开放新旧管线切换]]

[Theme I](../theme-foundation/README.md) → [Theme II](../theme-derivation/README.md) → [Theme III](../theme-surfaces/README.md) → [Theme IV](../theme-switch/README.md) → [Theme V](../theme-proof/README.md)
