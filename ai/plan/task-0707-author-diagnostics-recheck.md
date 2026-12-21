# Task 0707 · 修复预览、重新检查与问题消退

状态：待处理

## 1. 任务目标与范围

归属 [高级编辑器统一诊断与问题定位](../initiatives/author-diagnostics/README.md)。让“发现问题、核对修复、保存、复查”形成闭环，避免点击修复就提前宣告问题消失。

## 2. 当前实现

authoring/content-change-plan.ts 支持 rename-story、repair-entry-story、move-declaration，区分 blocked、noop、ready。author-diagnostic-review.ts 已提供检查、预览、确认、flush 与复查。

## 3. 目标设计

保留现有修复动作，要求每个建议说明改哪些来源、影响哪些引用、哪些无法核实。明确手工修复、预览就绪、保存待确认、待复查、仍存在、已解决与无法复核。修复按钮只为真实支持且仍具写权的意图开放，移动声明不可冒充修好引用。

## 4. 施工方案

沿断链 Entry 复用 planContentChange、applyContentChange，结合 0702 原件保护。预览后换源、关窗或候选改变时重验。保存未知先查原票据。新报告只在可比且覆盖充分时确认消退，新增问题单列。按已有撤销语义恢复后再次检查。

## 5. 依赖与施工边界

接 0705、0706，与 0702 对齐。无自动批量修复，不给只读历史开写权，不把工作层修复标为已正式采用。

按[五组交接约定](../initiatives/author-support.md)核实前置成果。只执行本编号，不改变其他任务和 Focus。源码简称按所属模块定位，施工前核实现行调用方与测试。涉及重要行为时先建立回归证据，再迁移真实消费者。

## 6. 验收标准

author-diagnostic-review、working-content-query、author-view-save 检查取消零写、重复点击、旧报告乱序、保存失败及撤销。浏览器复现修复后重开和依赖断开复查，证据不足显示未知。

提交时记录实际命令、样本、前后差异及未验项。测试统一走 npm test，临时证据归 .test-artifacts/。区分自动化、浏览器实测与人工验收。

## 7. 工作项

- [ ] 预览与准入
- [ ] 回执和复查
- [ ] 撤销及乱序回归

## 8. 施工记录

待施工。
