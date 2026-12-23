# Task 0750 · 迁移双管线列容器、旁白、页签和浮层

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-ownership/README|Theme VII · 控件视觉所有权与 CSS 边界]]。将权限裁定落到真实业务组件和 Legacy、Next 两条输出路径。保留有意设计的表面与交互，删除已被取代的重复着色。

## 2. 当前实现

src/ui/presentation/presentation-service.ts 的 renderUIHost、src/ui/controller/controller-theme.ts 的 applyThemeScopes 和刷新函数、src/ui/css/background.css 以及 Next 投影都可能改变同一目标。切换时部分节点沿用旧 DOM，仅修复初次渲染会漏掉局部刷新。

## 3. 目标设计

按同一份模板意图同时处理首次 HTML、已有 DOM 刷新、动态添加与回切。

| 入口 | 指定结果 |
|---|---|
| shared/workspace-frame.ts | 实例 surface 缺省 none。外层仍保留布局、标识和分组，slot、viewport、滚动体不绘制。panel 只由外框消费一次真实栏背景。列内自带 panel 继续独立。generic rightPanel 不得把 none 升为表面 |
| shared/tabs.ts、workspace-controls.css | 页签条保留产品底色和一条分隔，装饰替代分隔时不得重叠。内部排列层不画，单个页签保留选中、禁用、焦点和悬停 |
| story/story.ts、chat.css、background.css | 同步修改普通旁白和编辑预览的两处 span。默认只取文字墨色，去掉随 Next 开关增加的常驻 6px 圆角及 3px 9px 内边距。真实可读性风险按区域给保护，显式存在的独立底板交给受信模板。保留文字动效、换行和业务内联 |
| 顶栏与选择页 | 保留顶栏底板、图标实际 fill 和按钮状态。外壳与 workspace 只传导，workbench 的产品自有底板不能依同名 selector 复制到其他实例。星图保留最小 SVG 投影 |
| 设施、图片卡、招募弹窗 | card 与 card.action 分别授权，固定遮罩向面板提供实际背衬，portal 组织层不重复绘制。面板与按钮独立，卡池排版、标题与原生输入不领底板。保留 own/subtree、patch、允许重接、拒绝及抽取后替换 |
| 其他已登记目标 | 按 0747 清单逐项注明模板归属，包括角色聊天、回放、编辑器、独立预览、浮层和动态服务。未覆盖项不得从已验证名单推断通过 |

Legacy 保留原始取色和必要语义变量，限制 renderHostDecoration、几何变量与刷新选择器的落点。Next 不得调用 Legacy 解算。检查样式加载顺序、共用 .presentation-host-target、:has、祖先 hover、伪元素、延迟 CSS 和内联残留。禁止仅用更高优先级遮住残留。

## 4. 施工方案

先迁移列和旁白反例，再迁移有限表面与专用模板。逐项登记保留、合并、删除的历史规则及原消费者；有真实用户的适配先改调用再移除。两路的组件布局共享，算法与写入器可分开。

## 5. 依赖与施工边界

依赖 0749。不得改包以消除测试输入，不得靠重建整个工作区或更换业务节点恢复外观。新增圆角矩形四角半径相同。

## 6. 验收标准

0747 四项反例全部转绿。默认 none 的背景采样与夹具背衬一致，移除业务底色后才允许透明。实际校验同一模板两种首次挂载次序、连续回切、无主题覆盖、预览撤销。比较滚动位置、命中、输入值、选区、焦点、按钮只触发一次。正向证明卡片、页签、必要保护及显式用户图层仍可见。

## 7. 工作项

- [x] 迁移 none/panel 与旁白双入口
- [x] 统一有限表面、浮层与专用模板的权限
- [x] 清除已退出的着色分支并验证两路业务现场

## 8. 施工记录

WorkspaceSurface.none／panel 的模板决定是否有表面。Legacy/Next 都保留真实的卡、页签、两类气泡、原生按钮、独立预览与招募，不再给普通旁白和排版层强加卡片。旧 Legacy 样式已缩到实际部件。配色工具浮层有真实点击复验，作者自定义文字/底色保留，固定前景只诊断。`host-visual-templates-0750.test.ts` 及独立视觉审计为入口。


### 签准补充

分清当前管线、目标权限、部件 writer 与旧结果的退出。关掉 Next surface 标记不能让 Legacy 背景或页签状态规则复活，优先以正确模板和根状态约束而非增设标记。沿用 foreground.ts 和 next-surfaces.ts 的 textMin/controlMin、固定色风险、未知样本及必要保护；核准保护区域与负责组件，不新设算法，不为每次保护请求人工判断。
