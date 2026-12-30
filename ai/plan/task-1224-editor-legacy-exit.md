# Task 1224 · 撤销模式开关与旧偏好判断

状态：待处理

## 1. 任务目标与范围

正式工作台单一路径。直接撤销原版开关、兼容分支与偏好迁移。可从新默认值开始，仅保存当前支持的设置。

## 2. 当前实现与调查入口

workspace/editor-workspace.ts 的 defaults、applyRecord、setNeo、ribbon:neo，editor-workbench.ts 和 editor-application/application.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

拆除 setNeo、Ribbon 切换、supportsNeo 空白返回和绑定跳过。按提供者显式能力路由。异步安全改靠实例、文档身份、修订、销毁信号。无需解释旧 mode 或 neo，不清空浏览器存储。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-legacy-exit/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1223 全部阻断清除。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

冷启动和存在旧键时都不调用旧投影；新偏好可记忆，旧设置无恢复义务。历史不可写，迟到保存与旧按钮不能误操作。

## 6. 工作项

- [ ] 撤销模式开关与旧偏好判断，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

未进入本 Task。1222 当前仅调查现行持久化职责，不执行物理退役；1223 未达完整接管门槛。保留原有入口和用户数据，不通过兼容空壳或跳过验证强制切换。
