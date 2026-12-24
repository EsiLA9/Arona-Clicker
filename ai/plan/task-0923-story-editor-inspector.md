# Task 0923 · 条件、Flag 与属性检查器

状态：待验收

## 1. 任务目标与范围

让新的条件叶或属性字段只修改对应控件和必要的领域协议。

## 2. 当前实现

condition-tree-model、condition-leaf-editors、flag-table-binding、property-fields 和 structured-value 分担属性编辑。

主责索引 0923 共 14 条。基准路径样本 `src/ui/story-editor/condition-fields.ts`、`src/ui/story-editor/condition-leaf-editors.ts`、`src/ui/story-editor/condition-tree-model.ts`。关联验证样本 `tests/engineering-modularization/author-required-creation.test.ts`。

## 3. 目标设计

条件树、Flag 表、属性和诊断消费统一事实来源，显示、校验、提交各有职责。复用现有选择器，避免按实体复制同一交互。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按字段输入到命令的路径收拢绑定，提取重复条件与引用处理。非当前编辑态也使用对应版本分析结果，保留局部输入与错误提示。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0922，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

编辑条件、Flag 与依赖项后摘要及引用同步。只读版本能查阅，取消和校验失败不写源。重复进入无多次监听。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按字段输入到命令的路径收拢绑定，提取重复条件与引用处理。
- [x] 编辑条件、Flag 与依赖项后摘要及引用同步。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 正式调用链：`StoryEditorController.bind` 的属性/Flag 输入与按钮区域，通过局部回调进入 `property-inspector.ts` / `flag-inspector.ts`。`StoryPropertyInspector` 接管属性路径解析与规范化、工作文件节点的修改资格、结构化值、Flag 分支、属性增删与行操作；提交仍走 `mutateWorkingNode`，由原工作文档事务负责文件编辑与保存，而非直接改运行实例。草稿属性编辑与文件节点编辑不再各自维护一套值解析规则。
- Choice 条件对话框的实际打开、编辑和提交移出主控制器；文件模式校验工作记录、文件路径、节点行与 option id，以及打开时的内容签名，草稿模式校验返回的行身份，来源/版本失效、取消不写源。条件树本身继续使用 `condition-tree-model`、`condition-leaf-editors`、`condition-tree-dialog`、`condition-reference-navi` 的既有树、叶、校验和引用事实，没有创建第二套 DSL。Entry 的定义操作由 0922 的既有文件命令接收。
- `flag-inspector.ts` 接管待定位 Flag、改名交互、Flag Navi 和导入确认；共用 `flag-catalog`、`flag-fields`、`flag-table-binding`、`required-flag-dropdown` 及版本相关的 `storyRelationsForView`。`local-flag-navi.ts` 监听当前 modal panel，而非全局文档首个匹配项，并检查 `modal.owns(panel)`；来源/目标/权限变化后旧的选择与确认不再提交。只读投影、摘要与诊断仍消费原共享事实，不复制表。
- 主控制器只保留文件事务、编辑器上下文/定位与局部装配入口；已撤销原属性处理、Choice dialog 和 Flag rename/Navi 的主实现。`property-fields`/`property-model`/`property-options`、`structured-value` 等叶模型无需机械搬迁，继续作现有显示和值规范源。
- 基线：`author-required-creation`、`author-preview-run-storage`、`story-presentation-session` 共 3 文件 10 测试通过。新增 `story-preview-inspector-ownership` 覆盖嵌套属性路径、无效路径、布尔/默认分支的统一规范化，并和 0924 预览所有权一起验证。真实入口回归及最终分组结果附下；不将 DOM 集成测试等同于人工浏览器逐操作验收。

- 本片最终串行回归（Vitest `--maxWorkers=1 --minWorkers=1`）：`r1-regressions-story-forms` 5、`author-story-effective-relations-ui` 1、`story-preview-inspector-ownership` 3、`author-story-effective-relations` 2、`author-preview-run-storage` 1、`author-required-creation` 1，共 6 文件 13 测试通过。真实表单包含 Choice/节点/Entry 工作文件写回，关联 UI 测试包含未保存文件变化后反向链接和 Flag 表同步，真实试播包含冻结候选与原编辑器保留。未声称已逐项完成手工浏览器操作；全组编译、结构审计与浏览器由统一验收记录。
