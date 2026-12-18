# Task 0649 · 统一 Entry 三态基本信息、关联卡片和浏览交互

状态：待处理

## 1. 任务目标与范围

Entry 的基本信息和右栏卡片在三种来源中使用同一套组件、布局和浏览操作。只切数据与写权限，字段内容相同就应有相同的几何布局。

## 2. 当前实现

src/ui/story-editor/authoring-view.ts 在 linked-story-attachment 中专为历史值渲染语义按钮，当前值另由 linked-story-attachment.ts 挂载。target-view.ts 的 renderStoryEditorTarget 看到 historicalAuthorFile 就提前返回，绕过 story-identity-card、标题、渐变、类型和关系详情。controller.ts 另有 historicalBrowse、bindReadOnlyDocument 操作白名单。现有证据能确认模板分岔，具体哪些属性偏移仍须浏览器测量。

## 3. 目标设计

以当前编辑的原生 Entry 为基准。入口 ID、关联剧情、默认标题、归属、描述及实际存在的字段使用同一标签层级、控件、样式类和稳定键。核对 story-editor.css 的 story-editor-entry-identity、story-editor-entry-id、linked-story-attachment 及实际命中的焦点和禁用规则。不能依赖只在可写模式出现的事件属性套用视觉样式。保持写按钮位置，历史态禁写且原因可见，独立引用仍可点击、文本仍可复制。奖励信息、详细门控也检查同类退化。

关联 Story 附件和右栏列表共享正常目标卡片，无历史专用简化按钮。目标自身的有效版本决定名称、渐变、可用性；调用路径和详情保留。点击通过普通 ContentId 导航，不继承发起者版本，不强制切当前。合并重复浏览事件绑定，让查看、跳转、折叠、试播、浏览 Flag 来源三态共用；写操作在命令端按对象复核，禁用全部写入旁路。只读不能吞掉正常控件，不新增历史专属 CSS 补丁。

让工作台收到 0648 的有效值变化后更新受影响字段、卡片和右栏，不重挂无关面板。保留左树、当前页签、折叠、滚动锚点及休眠中的当前编辑输入，过期写回调不得生效。

## 4. 施工方案

用相同内容的三种来源录下修复前 DOM 与计算样式，对照确认哪些来自提前返回、挂载、控件禁用或样式选择器。先统一渲染和交互，再修残余 CSS。扩展 author-linked-story-navi.test.ts、author-integrated-buttons.test.ts 与 scripts/check-browser-adoption.mjs，替换断言历史专属 DOM 的旧测试。

## 5. 依赖与施工边界

依赖 0648 供给关系，联验 0647。按 UI 领域约定施工，保持当前美术与自定义滚动条。不重新设计整个工作台，不以特判特定 ID、强制固定内容高度、整栏禁用或重开标签规避问题。 归属 [[ai/initiatives/editor-content-versions/README|高级编辑器统一内容服务]]。

## 6. 验收标准

正式 /game 相同视口和栏宽下对主动、被动 Entry 逐一切三态。相同字段比较入口 ID、标签、卡片、标题、行距、字号、内边距、矩形尺寸和基线，列出允许的选中态、只读和提示差异。不同数据用长 ID、缺省标题、不同关联 Story 与多条关系验证真实换行和点击。右栏三表可动态更新，历史中展开、跳转、返回、试播均可用且浏览零写入；切回当前正常修改。提交三态截图和实际操作结果，不能仅断言有按钮。

## 7. 工作项

- [ ] 消除基本信息与卡片的历史专用模板
- [ ] 复用浏览交互与局部刷新
- [ ] 交付三态真实浏览器对照

## 8. 施工记录

待施工。
