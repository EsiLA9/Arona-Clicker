# Task 0996 · 拆解 Runtime Editor 操作并收束文档控制器

状态：待处理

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

- [ ] 从实际消费者核对上述入口、状态归属和对应测试。
- [ ] 消除完整 Controller 在 World、物品弹窗、保存与试玩间传递，核查实际接线及旧路径去向。
- [ ] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

待施工。
