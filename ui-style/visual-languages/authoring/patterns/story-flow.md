# Story 正文、原位编辑与节点操作

> 当前相关回归见 `tests/ui/workspace/neo-story.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## 三栏作者流和运行态外观

NEO Story 中栏是作者节点流，使用正式聊天及演出部件的静态预览。Talklet 保留对话／旁白、头像和左右对齐；Click 预览按钮、选项及入口卡，预览控件不可触发正式推进；Operation 使用简明动作摘要。作者节点通过 `node.id` 定位与更新，不使用运行态 ChatStream 的历史条数或执行逻辑。启动场景同样仅为预览。点击节点选择右栏属性，真实值由工作文件投影。

入口为 `story-editor/view.ts` 的 `createNeoStoryColumns()` 和 `neo-collection.ts`；专业试播见 [[ui-style/visual-languages/authoring/patterns/preview-and-performance|试播模式]]。

## 固定输入区与写入反馈

固定 footer 中的发出方、头像、正文框与发送按钮组成 `.neo-composer`。发出方可经左栏角色列表或自身选择器更新；输入本身不提交作者记录。发送在当前插入锚点创建 Talklet，成功后清空并恢复焦点。节点字段、插入、复制、移动、删除由当前工作文件命令提交；失败输入保留在所属节点与字段，切换／关闭沿统一文档离开协议。自动保存的提交与持久化回执绑定到准确的记录和修订，不能仅靠界面刷新推断成功。历史版本只读，没有作者写操作。运行包采用与作者文件保存是不同事务。

## 属性编辑与节点身份

正文／发出方／Click 选项等真实可写字段使用右栏 NEO 控件。当前源的无效值留在字段输入内，Esc 恢复接受值；键盘与输入法组合输入不得被重挂载或导航吞掉。只读预览不伪装成可编辑字段。写入／选择／滚动以稳定节点 ID 定位，生成 ID 使用类型前缀加三位序号，例如 `talk-001`、`click-001`、`move-area-001`。现有手写 ID 保持，显式改名走专门命令与引用核查。

## 插入、复制、排序与删除

中栏每个节点前及末尾提供轻量插入锚点，当前锚点决定发送位置；节点行的局部动作可直接复制或调整顺序，并由当前文件命令核实精确来源。复制采用可用 `-copy-编号` 后缀。拖动仅在同一当前集合内重新排序，经过空位只更新提示而不写入，合法落点才提交；取消或失效来源不修改文件。不存在旧内存剪贴板、节点右键粘贴菜单或跨来源粘贴。普通文字输入仍使用原生文字菜单。

真实操作入口为 `neo-collection.ts`、`neo-fields.ts`、`working-node-commands.ts`、`controller.ts`。回归见 `tests/ui/workspace/neo-story-collection.test.ts`、`tests/engineering-modularization/neo-story-pending-input.test.ts`。
