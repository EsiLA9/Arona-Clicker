# Task 1330 · 核实并清理旧 Runtime 表单残留

状态：待验收

## 1. 任务目标与范围

确认旧面板消失后还有没有实际输入需要收集。

## 2. 当前实现

runtime-editor/actions.ts 的 captureRuntimeForm 查询 data-runtime-editor-panel-host。controller.ts 仍调用，authoring-legacy-writes 测试直接注入 runtimeDatapackEditor。

## 3. 目标设计

区分正式界面、临时宿主与测试构造。只保留仍有生产者且有现行输入职责的路径。

## 4. 施工方案

从 DOM 创建、动态属性、状态赋值追至切换、关闭和销毁。若无生产者，连同调用、依赖及仅服务该路径的状态一起移除。逐个反查 form-drafts 的共享消费者。

## 5. 依赖与施工边界

独立。保留 IAS 文件编辑、旧键零访问、所有权及整包保护，不按目录删除。 遵循 [[ai/initiatives/editor-maintenance/README|专题约定]]。

## 6. 验收标准

交付生产者与消费者证据。重跑作者文件失败重试、Story 未确认输入和 IAS 切换。若旧测试只模拟已删宿主，将仍有意义的保护断言迁到现行入口。

## 7. 工作项

- [x] 核对动态宿主和生产者
- [x] 清理无主调用并验证输入保护

## 8. 施工记录

- 基线：56aa0398（Afterclass 并行成果保持不动）；本组任务文档检查点 afd039f0。
- 以 `rg -uuu` 核对源码与测试：`[data-runtime-editor-panel-host]` 唯一生产者与 `runtimeDatapackEditor` 唯一赋值来自旧测试；页面隐藏、可见性、销毁、工作副本初始化四条收集路径均无产品输入。清除 RuntimeEditorHost、captureRuntimeForm、form-drafts 及旧 PanelState 字段、作者文件端对应的无主钩子；保留 IAS/World 业务代码以及仍被测试、归档生产验证使用的 state/pack-export。
- 包移除的实际 UI 路径在 datapack-actions / controller-actions-datapack。原来读取旧面板的 hasUnsavedPack；现在审查及确认均调用 EditorApplication.packHasLocalInput（现行 Modal 未确认输入与 Provider 实例输入），Runtime 的 workingCopies.isDirty、fieldInputs、采用与来源校验均未更改。
- 移除仅模拟已退役面板的测试构造。旧协议键零读取/写入/删除、Registry、工作副本所有权、Directory 启动仍有回归保护；实际 NEO 包管理测试新增按包归属的 Modal 输入核验，并经现行绑定模拟迟到的 Provider 输入，分别验证预审、确认拒绝与解除保护后移除临时测试包。未操作真实用户包。
- 验证：npx tsc --noEmit 通过；authoring-legacy-writes、author-view-save、author-story-view-save、neo-entry 共 4 文件 18/18 通过（真实应用 DOM/内存或测试 IndexedDB），包含失败重试、未确认输入、实例切换。初次测试的模拟尝试被现行 Modal 开启门禁正确拒绝，随后按真实门禁调整测试，未弱化产品规则。未单独进行真实浏览器操作、全仓测试或负责人验收。
