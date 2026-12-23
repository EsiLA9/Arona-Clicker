# Task 0740 · 统一控件状态并隔离新旧 CSS 着色

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。消除真实悬停时 Next 图标被共享 CSS 改色的问题，让同一控件的背景、前景、图标与边界使用同一状态结果。

## 2. 当前实现

src/ui/css/game.css 在各组件样式之后加载 background.css 与 next-surfaces.css。background.css 的 light、dark 和 auto 规则会用 !important 覆盖内容后代。4bdd9b0b 夏莱的主题按钮悬停时图标内联为 rgb(46, 60, 75)，实际 path.fill 为 rgb(17, 30, 44)。临时移除 auto 强制色后恢复，普通态未偏离。旧 verifyControlInk 使用独立样例，未覆盖真实 :hover。

## 3. 目标设计

统一将业务禁用、选中、真实指针和空闲标记送入 surfaceState。优先级 disabled、active、hover、inactive、default。保留原业务 active 与 CSS 瞬时 :active 的区别。由表面计划产生唯一视觉状态，控件配置显式选择背景、边框和正文等部件。不能以类名后缀、aria-pressed 或多个 CSS 分支各自重算。保留可访问性语义、焦点提示及点击能力。

主题样式采用正向授权。按本控件和本部件精确匹配，禁止通过 .panel *、祖先 :hover 后代或全局 button 选择器给所有后代着色。部件若跨包装层，使用编译时登记的归属标记，不靠任意深度通配符。公共伪元素、动画、阴影及过渡也受同一权限约束。自控节点不能靠更高优先级与主题争夺。

列出静态基础、组件、动态主题及延迟样式的引入顺序和作用域。若采用 @layer，先固定顺序并处理未分层普通规则胜过分层普通规则、重要声明层序相反以及行内样式优先级。单靠最后 adopt 一张表不能保证结果。审核 shorthand 对其他部件的连带重置，如 background 清掉图片、border 改宽度、transition:all 干扰自绘。不以 all:unset 或删除祖先变量实现隔离。CSS 自定义属性仍可继承，自控模板必须自己确定 color、currentColor、fill、stroke 和需要消费的变量，不能意外读取公共默认值。

可以预解并严格保持状态优先级的常规按钮，用共享状态规则及原生伪类消费预先算好的值。依赖动态背衬、子级重采样或专用绘制的状态交给 0743 更新。每种控件选择一个状态写入路径，禁止 JS 和伪类分别绘制同一字段。按需读取的诊断必须能反映此刻实际状态。

公共样式负责布局、字体、间距和约定的过渡。Next 模式中 CSS 可消费计划的部件变量和 currentColor，不得覆盖已解算颜色。Legacy 文字模式、悬停图层、旧透明边界及保护规则限定到其拥有的绘制路径。不能为 Next 再加更强的 !important 抵消竞争。保留装饰描边与功能边界的区别，核对禁用透明度、滤镜和过渡对可见性的影响。

## 4. 施工方案

先以真实游戏按钮复现 0736 反例，再调整 background.css、layout.css、cards.css、chat.css、next-surfaces.css 及实际命中的延迟加载样式。检查模板的 data-theme-text-mode、data-theme-hover-text-mode、data-theme-state 与 data-next-surface-state。共享模板可保留 Legacy 信息，Next 下必须失去旧着色权。

## 5. 依赖与施工边界

依赖 0739。保留 Legacy 原有手动明暗模式，不全局清除业务样式。涉及视觉调整按 frontend-design 和现有 UI 规范核对。

## 6. 验收标准

真实鼠标移入、移出顶栏主题按钮和卡片操作，分别核对普通、悬停、激活、激活加悬停、禁用加悬停。等待过渡完成，按同一计划比对实际文字、SVG path 的 fill 或 stroke、边界颜色宽度及背景。用正文与图标刻意异色的样本避免同色假通过。打开编辑器加载补充样式，再关回原页重复。Legacy 往返后原状态样式仍有效。

## 7. 工作项

- [x] 固化真实指针和组合状态回归
- [x] 验证新旧内联、未分层样式、伪元素及层叠次序（延迟加载的真实浏览器最终复核归 0744）
- [x] 隔离旧选择器与部件绘制权
- [ ] 核对动态样式加载和回切

## 8. 施工记录

- 0736 在未施工产品代码的 `121f079b` 已固定真实鼠标失败：主题按钮悬停后计划图标 rgb(46,60,75)，实际 SVG path.fill rgb(17,30,44)。旧规则凭祖先 auto 悬停状态向所有后代强制前景，吞掉具体部件的图标色。
- 现将 Legacy 的 light/dark/auto 强制着色、旧背景悬停层及顶栏活动视觉限制为 `html:not([data-theme-next])`。保留原有 Legacy 模式和布局，不以新增 !important 与旧规则对抗。Next 只凭当前计划登记的部件/长属性标记取值，SVG palette-mark 的 path 以其明确具名 icon 部件 currentColor 为填充，未向其他 SVG 的任意后代写 fill/stroke。移除已经过时的 Next 全宿主旧保护伪元素、disabled 背景独立规则；旁白改由登记宿主负责，固定布局继续保留。正文/图标/边界直接引用 --next-surface 对应值，不再在另一份样式块重复保存相同颜色。
- 真实 HeadlessChrome/143.0.7499.0，1440×1000，工作树基于 `b8f4e106` 且已应用本次 CSS：通过生产页面进入办公室、打开主题工具切到 Next、真实鼠标离开/移入/再次移开。三个状态依次 inactive/hover/inactive，实际 SVG path.fill 都为 rgb(46,60,75)，与计划一致；正文实际 rgb(17,30,44)，与图标刻意不同；边界 rgb(23,32,51)，主题按钮内联 0。证据 `.test-artifacts/real-hover-b8f4e106`（预检工作树，最终提交仍须运行 0744）。
- 新 `next-theme-cascade.test.ts` 2/2 通过：空闲、悬停、激活、激活+悬停、禁用+悬停的同一状态计划跨正文、图标、边界实际 CSS 检查，以及 own 模板在 Legacy 父祖先 light 模式下无受管色规则/主题内联且换背景保持实际前景。0739 相关与实际业务 DOM 共 28/28 定向通过。真实组合状态、编辑器延迟 CSS、Legacy 回切与全局泄漏还由 0744 联合复验。
