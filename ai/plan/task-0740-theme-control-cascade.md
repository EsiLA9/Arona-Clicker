# Task 0740 · 统一控件状态并隔离新旧 CSS 着色

状态：待处理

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

- [ ] 固化真实指针和组合状态回归
- [ ] 验证新旧内联、未分层样式、伪元素及延迟加载的层叠次序
- [ ] 隔离旧选择器与部件绘制权
- [ ] 核对动态样式加载和回切

## 8. 施工记录

待施工。
