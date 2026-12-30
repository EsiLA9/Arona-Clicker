# 内容检索工具的表面与布局

内容检索统一复用 NEO 的三栏工作台与公共组件，不再存在浮动 Runtime 作者工具特例。共享样式入口为 `src/ui/css/editor-workspace.css`、`editor-directory.css`、`navi.css`、`neo-document-shared.css` 和 `neo-conditions.css`。它们与 Story 的业务样式独立加载，新作者页面不能依赖先打开 Story 或旧 Runtime Panel。

导航树、资料和业务检查器由实际的文档和列宿主装配，详见 [[workspace-columns-and-layout]]。独立的游戏收藏图鉴不是作者数据检索入口，沿用 Game UI。
