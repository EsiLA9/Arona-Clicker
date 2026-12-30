# Task 1208 · 统一编辑提交、失败稿与保存回执

状态：待处理

## 1. 任务目标与范围

文档管理负责可写判定、修改接收、脏稿、保存与回执归属。领域命令负责字段校验。未完成输入可留在视图，不能静默覆盖有效稿。

## 2. 当前实现与调查入口

workspace/author-view-save.ts、author-save-conflicts.ts、author-workbench-close.ts、data-services/datapack/working-copy-contract.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

对照改名与多方案费用，修正重复提交或直接写文件路径。保存期间切页、关闭或改第二次，按原文档和修订接收结果。沿用既有离开与冲突处理。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1207。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

失败稿能恢复并重试。旧保存成功不能清除更新稿，历史与外包不可写。一次编辑不会因重挂重复提交。

## 6. 工作项

- [ ] 统一编辑提交、失败稿与保存回执，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

待施工。
