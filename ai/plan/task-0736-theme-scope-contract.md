# Task 0736 · 定义主主题、局部配色与三档传播声明

状态：待处理

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。使少量颜色能主导整个视图，局部配色能明确指定传播终点。为接下来的控件树提供纯数据输入。

## 2. 当前实现

src/engine/types/theme.ts 的 ThemeDef 有 paletteV2、roleColors 和 presentation.hosts。PresentationHostDef 已有 id、parent、layers、states，未规定配色传播。src/arona-clicker/services/presentation/next-theme-content.ts 的 compileContentTheme.fromHost 将其转换为 SurfaceSpec。src/engine/theme-next/scheme.ts 已负责逐角色解算。

## 3. 目标设计

在现有输入合同增加以下可选声明，沿用现有色槽和 PaintColor 校验。类型名可按模块调整，字段语义固定。

```ts
type ThemeReach = 'self' | 'group' | 'subtree'
interface HostPalette {
  reach?: ThemeReach
  paletteV2?: PaletteSpecV2
  roleColors?: Partial<Record<Role, PaintColor>>
}
// ThemeDef.reach?: ThemeReach
// PresentationHostDef.localTheme?: HostPalette
type PaintPart = 'background' | 'backgroundEffect' | 'decoration' | 'edge'
  | 'body' | 'muted' | 'icon' | 'protection'
type PaintPolicy =
  | { mode: 'follow' | 'own'; reach?: ThemeReach }
  | { mode: 'patch'; take: readonly PaintPart[]; reach?: ThemeReach }
// PresentationHostDef.paintPolicy?: PaintPolicy
// SurfaceSpec.paintPolicy?: PaintPolicy
```

ThemeDef.reach 用于作为局部来源挂载时的覆盖范围，既有实体缺省 subtree。主视图根始终作为其独立上下文的默认值。host.localTheme 缺省 self。仅有 reach 的空块无配色效果。不得将 host.parent 当作实例关系，或以 CSS 类名、任意属性字典承载新字段。

paintPolicy.reach 缺省 self，独立于 localTheme.reach。没有 paintPolicy 表示不在此处新增策略，显式 follow 表示请求恢复公共绘制。patch.take 是从公共服务交给控件的部件，未列部件继续跟随。只想改色用 localTheme，只想修改某一背景层沿用 layers 与稳定层 ID，均无须接管整个绘制部件。主题的背景声明完整保留，到实例求值时才过滤，便于撤销接管。

模板是能力上限。只允许对已登记实现开启接管，禁止包内容注入选择器、CSS、任意特效函数或绘制器。编译期校验枚举、非空且无重复的 take 及模式互斥，实例绑定时验证目标有对应实现。策略跨类型时仅对该类型存在的部件生效，存在但无接管实现的部件须报告实例和字段并拒绝候选。原有只读包按缺省路径工作。保留策略原始路径和声明修订，变更模式、take 或作用范围必须使缓存失效。

编译到引擎只读数据 LocalThemeSource，包含 ownerId、声明路径、修订、reach、原始角色与色板引用。宿主槽位在局部声明内解析，禁止同名跨主题串取。保留来源映射和无效引用诊断。ThemeInput 的显示身份及内容、编辑修订继续分开，DOM 不进入引擎。

## 4. 施工方案

先在 scripts/browser/theme-repair-proof.mjs 保留真实鼠标悬停的可执行复现和当前声明数，独立运行并记录失败，0740 接入正式门禁。再改权威类型、编译与缓存键，经 /game 高级编辑器工作稿往返。按 schema-sync 执行 npm run gen:schema、npm run check:schema 及规定测试。

## 5. 依赖与施工边界

依赖 [[ai/plan/task-0745-theme-style-presets|0745]]。新样式输入只能选择制作方已写定并决定开放的项目，禁止按现有 TS 类型自动开放。PaintPart 为内部职责分类，不能把全部部件自动生成为每个控件的作者选项。不得手改生成物、引入第二套色板格式、批量改包或将新缺省值写入旧采用摘要。无专用可视化编辑器建设。

## 6. 验收标准

新工作稿保存、重开并重新编译三档设置，原始路径和稳定槽位不变。错枚举、缺槽、循环、重复宿主给出精确位置。验证配色 subtree 配合绘制 self、配色 self 配合绘制 group，以及独立撤销两个字段。空声明与旧包结果一致，验证 0735 的旧采用重载。

## 7. 工作项

- [ ] 固化真实悬停反例和基准现场
- [ ] 校验接纳模式、作用范围、接管部件与绑定能力
- [ ] 贯通作者声明、编译、修订与 Schema
- [ ] 验证新旧包往返和错误定位

## 8. 施工记录

待施工。
