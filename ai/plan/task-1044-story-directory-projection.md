# Task 1044 · 剧情结构 · 正文浏览、入口自动归档与玩家目录展示

状态：待处理

## 目标与交接

依赖 1042、1043。正文资产浏览、作者入口管理、玩家剧情展示分开。复用现有树组件，入口管理与玩家展示共享合法归属。涉及表单和写回的操作待 1041 裁定。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/arona-clicker/content/story/story-directory.ts 的 buildStoryDirectory 合并 baseStoryHierarchy、withAuthoredStoryCatalog 与路径。read-model/story-directory-view.ts 构造玩家目录及保留进度。src/ui/story-editor 下 sidebar-tree.ts、directory-catalog-session.ts、directory-management.ts、directory-tools.ts、document-projection.ts 是作者侧入口。

## 施工要求

1. 正文浏览按资源 Init 和未整理分组，不查询 Story.directoryId。入口按世界线与类型规则组织。Main 强调篇章与顺序，Location 按明确地点组织，Affection 直接显示变体头像、名称、直属 Entry 及可选子目录。条件可做摘要，不把等级做成层级。
2. 保留公开、发现、标题揭示、简介、封面、主题与进度规则。空目录可在作者侧管理，玩家侧不得泄露未揭示剧情。阅读路径和回跳依稳定身份定位，不用文字路径或文件名作为主键。
3. 通过现有 Navi 先选唤起方式所需对象，随参数实时收窄合法位置。好感选中变体即预览角色直属，不再询问角色或强制创建文件夹。提供可选子目录选择和返回直属。唯一位置自动定位，多位置无默认值时明确选择，无合法位置时说明原因。切换方式、角色、Init 后使过期候选失效。取消零写入，确认一次提交入口；不得写入变体或非编辑态来源。
4. 为 [[ai/initiatives/entity-change/README|统一实例变更]] 提供真实父级、角色引用、子目录和入口位置。系统根与变体锚点不能当普通目录删除。非空目录迁移成员或阻止删除。统一服务未就绪则交接能力，不另造私有流程。

### 默认值与条件展示

目录展示按 1042 的类型缺省和显式覆盖解析，不将继承结果写回。入口页将 1043 的专用参数与额外条件分区，复用已有条件树，空组可收起，摘要区分「何时尝试」和「还需满足」。好感阈值来自实际条件，不产生等级目录。只读查看、展开、移动目录不得写入默认值。

1041 获准后验证切换唤起方式、取消、确认和重开均不误删额外条件。基于已有 Story 新建入口时保留原 storyId，入口规则独立填写，不复制正文、奖励或运行记录。

## 验收与证据

- 两个入口共享一篇跨 Init 正文，作者正文列表只有一份。选择星野后直接归档，多等级并列；选子目录、清除子目录、切换泳装变体、取消或重开后符合预览。重命名角色不丢失关联，目录不修改实际玩法。
- 检查正式玩家目录、重读返回、跨 Init 进度、未公开内容及旧路径合并逻辑退出。搜索与跳转失败后仍可交互。

通过 npm test 运行 next-story-workspace-directory.test.ts、story-directory-mount.test.ts、neo-story-relations.test.ts、working-content-query.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

## 施工记录

实际作者左栏、Entry 表单和 Story 资源浏览仍持有旧结构字段；1041 对其组织、交互、取消及写回均未批准。1042 已提供独立、无写入的合法位置/变体展示规则，但不能用旧字段猜测归属并构造并行 UI，亦不能提前移除现有书签/目录操作。当前仅保留共享树与现有生产浏览，不接临时兼容层。待新数据契约正式联切后接作者/玩家真实入口，保持 Task 待处理。
