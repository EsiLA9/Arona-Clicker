# Task 0696 · 离线查询命令与可比较报告

状态：待处理

## 1. 任务目标与范围

归属 [高级编辑器无浏览器调试与隔离复现](../initiatives/author-debug/README.md)。给 Agent 一个无需启动页面即可回答“这个 ID 来自哪里、哪份生效、谁引用它”的本地命令。

## 2. 当前实现

scripts/datapack-layout.mjs 已用 Vite 的 ssrLoadModule 调 readProject、openProjectContentQuery，支持 inspect、find、refs。authoring/project-content-query.ts 对文件签发只读查询，缺现行清单时不保证绑定。

## 3. 目标设计

沿用现有命令或共享其加载层，新增统一的调试入口与帮助。接收目录、ZIP、单个 JSON、显式依赖及顺序。按声明或选定组合查询，支持按 occurrence 读取完整值、正反向引用、覆盖链、诊断与分页。输出包含格式版本、来源、范围、coverage、结果和失败类型。机器模式 stdout 只输出 JSON，错误、部分结果、无匹配及成功的退出规则写进帮助。

## 4. 施工方案

先以原命令建立对照，再将参数解析和报告投影与读取端分开。复用 ContentQuery.at、effective、incoming、outgoing、mentions，不用字符串搜 ID 代替绑定。关闭查询与临时加载器，避免常驻服务。

## 5. 依赖与施工边界

可先行，和 0704 对齐问题标识。文件快照不能冒充正在运行的游戏或浏览器草稿。

按[五组交接约定](../initiatives/author-support.md)核实前置成果。只执行本编号，不改变其他任务和 Focus。源码简称按所属模块定位，施工前核实现行调用方与测试。涉及重要行为时先建立回归证据，再迁移真实消费者。

## 6. 验收标准

用 content-query.test.ts 和 current-project-layout.test.ts 扩展命令级对照。两包同 ID、未选中来源、依赖未读、损坏分片、零命中和跨筛选游标均有稳定结果。运行前后输入字节相同。

提交时记录实际命令、样本、前后差异及未验项。测试统一走 npm test，临时证据归 .test-artifacts/。区分自动化、浏览器实测与人工验收。

## 7. 工作项

- [ ] 统一查询入口
- [ ] 结构化结果与退出规则
- [ ] 跨格式和只读对照

## 8. 施工记录

待施工。
