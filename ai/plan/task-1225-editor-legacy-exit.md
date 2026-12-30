# Task 1225 · 移除原版投影、重复绑定与旧会话页面

状态：待处理

## 1. 任务目标与范围

删除已替换的旧页面、重复事件、旧投影和无调用的布局参数。保留文档命令、正式预览及当前稿保护。审查 advanced 与 neo 混用处，不能按字符串全删。

## 2. 当前实现与调查入口

Story document-projection、runtime-editor/world-browser、workspace/entity-workbench、editor-dialog 与 datapack-actions 的分支。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

从注册到释放逐条退出，检查调用者、动态入口和测试夹具。处理原来依靠 neo 判断的异步回调，改用文档生命期和修订。把共享服务迁出仅剩旧页面的模块。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-legacy-exit/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1224。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

无旧页面可被恢复或直接导入挂载。快速切换不串稿、不重复绑定。仍保留的当前历史版本读取和领域实现说明实际调用者。

## 6. 工作项

- [ ] 移除原版投影、重复绑定与旧会话页面，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

待施工。
