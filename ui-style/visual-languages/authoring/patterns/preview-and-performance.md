# 试播、演出与覆盖层

> 当前相关回归见 `tests/engineering-modularization/story-isolated-preview.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## 隔离试播

在正式 NEO 工作台顶部快捷工具发起隔离试播，临时三栏使用同一个 WorkspaceFrame：左栏已走路线，中栏正式聊天与演出部件承载隔离投影，右栏查看条件历史。顶部工具带提供重新试播和退出。试播固定发起时准确的作者文件、来源及修订，之后编辑文件不改写正在播放的材料；未正式采用的作者变更不会写入玩家运行实例。条件长内容可滚动，记录可展开查看。关闭试播恢复原实例、目录、滚动与入口焦点，并释放隔离主题及会话。

入口为 `story-editor/preview-view.ts`、`preview-session.ts`、`preview-preparation.ts`；真实回归见 `tests/engineering-modularization/story-isolated-preview.test.ts`、`r1-regressions-story-forms.test.ts`。

## 节点设计与专业能力

当前 NEO 节点右栏的「内容／外观／演出」由共享 SwitchTabs 和公共字段组成。Talklet 与 Click 可编辑共用局部样式、流式或定位布局、X/Y 与锚点；Talklet 的适用对话另有输入／思考节奏。页面切换保留输入与文档身份。作者流中正式组件只做静态呈现；真实定位演出在隔离试播及玩家渲染验证，不复活退役的旧编辑画布和拖拽演出层。

主题及覆盖层仍由各自正式领域能力、共享选择器或专用编辑器承载，不要求复刻旧属性页。独立 Theme 文档、图片引用及主题预览的生命周期遵守精确作者来源的写权限和保存回执，普通查看不会修改作者数据。业务专业编辑器只承担其本身的交互；公共样式独立加载。
