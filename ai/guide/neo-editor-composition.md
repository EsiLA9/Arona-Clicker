# NEO 编辑器：普通声明页面如何装配

NEO 是唯一正式编辑器。本页描述当前公共装配出口，不是新的通用表单框架。StoryEntry、IAS 及其他普通声明页面消费这些服务；地图画布、剧情流、Pic 和 Theme 等专业内容仍使用适合自己的编辑器。

## 从一次实际操作出发

用户在实例栏选择声明，工作台导航提交准确的记录、类型与 ID。`editor-application/author-sources.ts` 取得作者文件工作副本及索引；依赖包用于读取与候选，不自动授予写权。`author-file-versions.ts` 负责当前、上一大版本、上次可运行的身份与权限。页面不是玩家 Registry 的另一份镜像。

页面将当前声明投影成标题、页签、活动页面正文与右侧关系，用 `src/ui/workspace/neo-document-columns.ts` 装配独立滚动视口。页面决定 SwitchTabs 的业务标签，公共组合负责活动正文、滚动与绑定释放。`src/ui/components/shared/neo-document-identity.ts` 提供共同的身份预览；真实名称、ID、图像和颜色仍由实体给出。

## 控件选型

| 需求 | 已有公共实现与真实参考 |
| --- | --- |
| 普通字段、布尔和枚举 | `components/shared/neo-controls.ts` 的 neoLine、neoValue、neoTextControl、neoSelectControl、neoAction；Entry 在 `story-editor/neo-fields.ts` 使用；IAS 见 `runtime-editor/neo-world-pages.ts` |
| 选择或清除引用 | `components/shared/navi.ts` 的 renderNavi/bindNavi；候选按作者 owner/dependency 范围，经 `workspace/author-semantic-reference.ts` 和 `AuthoringProjectIndex` 解析；提交前再次核对权限、目标和修订 |
| 正向与反向关系 | `workspace/neo-author-relations.ts`、`components/shared/neo-relation-card.ts`；声明信息留在右栏，跳转交给工作台，不自行切换实例 |
| 费用和数值 | `workspace/neo-world-service-rows.ts` 及已有 working-list 对话；业务页标注支付方案、资源或升级层级，领域服务验证真实结构 |
| 条件与效果 | 既有 conditions/dialog、领域 purpose、效果列表工具；不将复合对象当成纯效果数组或 JSON 文本字段 |
| 单个成员和有限集合 | `data-services/datapack/working-members.ts`；候选的类型/形态/领域校验在作者数据层，保存仍走既有 working-copy/AuthorViewSave |

普通 NEO 字段、标题和身份预览使用共享 `neo-document-shared.css` 及 `editor-shared.css` 基础样式；业务专用样式放该领域的 CSS，不复制一套模拟 Entry 的规则。公共组件不得导入 StoryController、WorldController 或完整游戏可写实例。

写入命令的选型、身份与修订、回执和失败分界见 [[runtime-editor-and-project-checks#编辑命令与文件操作：开发约定|编辑命令与文件操作]]；该节是机制说明的权威点，不在这里维护另一套写入表。

## 最小扩展规则

给 Init 新增一个明确可编辑的现有成员时，先核对声明契约及作者领域命令，再把一行 `neoLine` 放进对应的主栏 active body；右栏仍为身份与关系。若需要引用，Navi 通过同一个作者索引解析候选，取消保持原稿。现有文档与写入身份不满足条件时，显示只读原因；不向运行实例补写，不构造伪 StoryEditorState。

页面切换只改变浏览状态，写入经准确工作副本发起。异步操作由原文档及其修订接收回执，不能让切换页签或重新挂载重复提交。未接受字段留在所属输入，切换／关闭／恢复沿统一文档管理的门禁与回执，不清空挂起状态来伪装成功。历史态没有准确的同版本引用证据时禁止跳转。只有实际采用的内容可进入编辑器；只读来源与依赖候选不授予写权。新增入口需验证保存失败、失效候选、精确版本、未采用包、键盘及输入法。
