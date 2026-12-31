# Task 1330 · 核实并清理旧 Runtime 表单残留

状态：待处理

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

- [ ] 核对动态宿主和生产者
- [ ] 清理无主调用并验证输入保护

## 8. 施工记录

待施工。
