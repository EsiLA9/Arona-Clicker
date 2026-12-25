# Task 0996 · 拆解 Runtime Editor 操作并收束文档控制器

状态：待验收

## 1. 任务目标与范围

消除完整 Controller 在 World、物品弹窗、保存与试玩间传递。

## 2. 当前实现

runtime-editor/actions.ts 的 applyRuntimeEditorDraft、bindItemDialogActions、saveRuntimeDefinitionDraft 与 story-editor/controller.ts 的剩余装配为核查重点。

## 3. 目标设计

具体工具消费所需的文档能力，作者文件保存与运行采用有独立结果。Story 总控只组织文档及工具生命周期。

## 4. 施工方案

按读写集合迁移 World 编辑、物品弹窗、保存、构建和试玩的调用者。删去整对象转交及新旧双重绑定，复查两类编辑器剩余公共方法。

复核控制器别名、整实例闭包和返回完整控制器的 getter。去掉仅供转发的包装，保留确有所有权的正式运行入口。把剩余跨层读写的真实消费者交给 0997。

## 5. 依赖与施工边界

顺序接续 0995，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-document-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。保留三版本记忆、非当前态只读、首次点击加载、失败原位重试、延迟保存回执和版本分析。避免每个字段一个类。按共同变化的属性族分片，允许复用现有会话和普通函数。

## 6. 验收标准

工作稿、已保存、正式运行和重启恢复可区分。保存中切工具仍收回执。列出完整实例转交前后位置，新增工具与 Story 属性均不改总控制器。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 消除完整 Controller 在 World、物品弹窗、保存与试玩间传递，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

RuntimeEditorHost 实际持有浮窗、图鉴阅读、暂存草稿、恢复和长效保存寿命；UIController 在组合时仅提供 Runtime Editor 所需读服务、正式命令、浮窗及导航能力，不向工具传递自己。actions.ts 中的集合对话框及引用选择、World/Spot 表单草稿读写验证、正式运行采用和拒绝处理分别成为 collection-actions.ts、form-drafts.ts、apply-actions.ts，持有窄端口。它们在原真实 action-bindings 注册及接受旧命令回执，而非平行实现。保存/采用/导出依然不同操作。StoryController 的真实文档和四类工具已在 0992–0995 拆迁。

本片 actions.ts 1682→779（以最终实际统计为准），UIController 1608→1593。旧 WeakMap 草稿容器移至实际编辑器寿命，销毁时一并释放。Runtime Editor 仍为单编辑浮窗，保留既定容器服务；未重造另一个编辑器。修正直接测试探针至新的实际 RuntimeEditorHost。8 个目标套件 30/30 通过（Runtime Editor、作者文件、文档寿命、真实多文件保存/采用/重启、支付控件、Codex）。TypeScript、架构、diff 通过。0997 继续审计真实实例转交，0998 执行增删成本演练。
