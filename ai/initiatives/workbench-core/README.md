# 高级编辑器工作台架构与交互复用

作者从 Story 查阅关联对象、跨工具返回、退出再进入时，工作位置和命令归属都可预期。开发者新增文档类型时，只提供业务能力，复用工作台的切换、恢复和交互规则。

## 施工顺序

先完成 0651，再开展 0652、0653、0654，最后以 0655 验证通用能力。并行时由 0651 确定共享接口，避免多人同时重写同一切换流程。

- [[ai/plan/task-0651-workbench-lifecycle|task-0651 工作台会话、切换事务与宿主边界]]
- [[ai/plan/task-0652-workbench-focus|task-0652 浏览实例焦点、选区与跳转返回]]
- [[ai/plan/task-0653-workbench-recovery|task-0653 标签恢复、来源失效与原位重试]]
- [[ai/plan/task-0654-workbench-commands|task-0654 Ribbon 命令状态与执行分派统一]]
- [[ai/plan/task-0655-workbench-reference|task-0655 以 Story 为基准统一引用属性、选择与只读跳转]]
- [[ai/plan/task-0656-workbench-version-readiness|task-0656 版本独立就绪与局部刷新]]

## 整体验收

从 Story 引用进入第二类实体，切历史版本、打开选择窗、切标签并返回。刷新时模拟来源暂缺，重试后恢复同一标签，旧命令无效，主题和玩家状态相互独立。提交干净检出与本机工作树的验证差异，分别记录自动化、真实浏览器和人工未验项。
