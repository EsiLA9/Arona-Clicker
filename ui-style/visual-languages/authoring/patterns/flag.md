# Flag 的行内状态、检查器与绑定

> 当前相关回归见 `tests/ui/workspace/neo-story-relations.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## 节点需要的 Flag 与 Operation

选择节点后，右栏的局部 Flag 引用使用 NEO Navi，候选依据当前 Story 的实际作用域。Operation 的局部标记在行为类型下选择写入或移除；名称、值类型及值与其他字段遵循同一控件语言。写入和删除走精确工作文件，不因浏览实例切换而改动值。运行态语义见 [[story-and-effects]]。

## Flag 表、来源与导航

未选节点的 Story 右栏「Flag 表」按名称及真实作用域汇总读写数量；展开可查看实际引用节点、读写路径与来源。关系卡和节点跳转沿共享关系服务，历史态缺少确定来源时不能跳到当前对象。本篇可修改的标记提供显式改名对话框，核查来源与引用影响后提交。清除引用和改名是不同操作；不恢复旧流内 Flag 拖拽绑定或剪贴板。

实现为 `story-editor/neo-relations.ts`、`neo-fields.ts`、`controller.ts` 和共享 Navi／关系卡；回归见 `tests/ui/workspace/neo-story-relations.test.ts`。
