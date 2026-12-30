# 内容检索布局与交互模式

表面与布局见 [[ui-style/visual-languages/content-tools/foundations|内容检索工具基础]]。

## NEO 目录、列表与详细资料

共用 Editor Explorer 和单树结构定位实体，打开或复用同一精确作者来源的实例。改变左栏目录不会自动替换当前打开的业务文档。中右栏由活动实例和选定版本决定，搜索结果或引用卡不能跳过正式导航门禁。

主要入口为 `src/ui/workspace/editor-explorer-service.ts`、`editor-directory.ts`、`src/ui/editor-application/documents.ts`。回归见 `tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts`。

## 引用检索与选择

`src/ui/components/shared/navi.ts` 统一引用选择、输入、预览和候选列表；`src/ui/workspace/author-semantic-reference.ts` 与 `neo-author-relations.ts` 按来源、依赖和声明类型解析关系。写入前重新核对作者权限和实际目标；历史态没有精确同版本依据时不跳转。

详细说明见 [[ai/guide/neo-editor-composition]]。现行作者保存与返回游戏规则见 [[runtime-editor-and-project-checks]]。
