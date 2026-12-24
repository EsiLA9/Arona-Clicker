# Task 0859 · 运行组合与最近成功组合

状态：待验收

## 1. 任务目标与范围

把真实运行组合、最近成功组合和当前草案并列呈现。

## 2. 当前实现

src/arona-clicker/runtime/runtime.ts 在正式会话使用 adoptedHead，restoreAppliedWorkspace 对正式会话明确拒绝。src/data-services/datapack/adoption-store.ts 的 AdoptionHead 保存 selection 与 sources。

## 3. 目标设计

左栏以图标叠放、组合名称、包数及生效状态呈现。明确标出未应用更改。可从可解析的成功组合重新填入草案，提示会替换现有修改。

## 4. 施工方案

追踪正式会话和临时会话各自的只读来源，必要时补最小摘要。按采用时记录身份、顺序、版本与当前目录匹配。缺包或来源已变时说明差异，不承诺还原原始文件。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-datapacks/README]]。接入正式 service:datapack 分流。禁止从 lastSuccessfulRevisions 拼组合，禁止正式会话调用旧 restoreAppliedWorkspace。

## 6. 验收标准

核对运行与成功组合相同、草案不同、包已移除及临时会话。选择组合不改变当前运行或写入正式进度，取消替换保留原草案。

## 7. 工作项

- [x] 把真实运行组合、最近成功组合和当前草案并列呈现。
- [ ] 核对运行与成功组合相同、草案不同、包已移除及临时会话。选择组合不改变当前运行或写入正式进度，取消替换保留原草案。

## 8. 施工记录

增加只读运行组合投影，正式会话按 adoptedHead 完整顺序而非单包历史；临时会话读取真实临时最近应用，缺失/变更来源只说明、不承诺还原。确认填入仅替换草案并校验当前基线和修订。定向真实 Controller 验证临时草案不改变运行；adoption-atomicity 新增真实 IDB 用例验证正式组合、采用后身份变更及冷启动。包缺失与浏览器正式草案确认仍待联合手工核对。


真实 UI 路径初始 4 包且运行/最近成功同一来源合并，草案移出 Addition Test Pack 后仍是原采用ID及原运行组合。正式实际导入确认为第 5 包后采用ID变化，同一 worldProgressId，报告 game-system-final.json。
