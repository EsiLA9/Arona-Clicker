# Task 0710 · 本地诊断包生成、下载与失败降级

状态：待处理

## 1. 任务目标与范围

归属 [编辑器日志与诊断包导出](../initiatives/author-support-bundle/README.md)。在现有诊断或导出入口一键生成本地诊断包，完整报告无法生成时也能取得明确标记的最小摘要。

## 2. 当前实现

src/ui/controller/controller.ts 将 export-log 交给 import-export.ts。data-services/archive/archive-writer.ts 已具备 normalizeArchivePath、validateArchivePlan 和 writeZipArchive。原导出是开发日志 JSON。

## 3. 目标设计

在原检查界面或导出菜单增加“导出诊断包”，保留原日志功能。ZIP 包含 manifest.json、summary.md、environment.json、editor-state.json、diagnostics.json、operations.jsonl、errors.jsonl，按选择附 reproduction/。清单标格式版本、范围、缺项原因、截断和大小。摘要优先回答发生什么、当前是否安全重试、下一步。无资料与没有问题分开。

## 4. 施工方案

只消费 0709 批准的字节。复用归档写入器与本地 Blob 下载，限制条目数、单项及总量，撤销对象地址。某提供方不可用时注明，压缩失败时给出经相同策略过滤的 JSON 摘要，不能回退为原始日志。关闭、重复点击和失效预览不重复下载。

## 5. 依赖与施工边界

依赖 0708、0709，与 0706 复用入口，和 0711 固定清单版本。使用 frontend-design，避免新增全局布局。

按[五组交接约定](../initiatives/author-support.md)核实前置成果。只执行本编号，不改变其他任务和 Focus。源码简称按所属模块定位，施工前核实现行调用方与测试。涉及重要行为时先建立回归证据，再迁移真实消费者。

## 6. 验收标准

隔离浏览器分别生成默认包、带经选片段的包、部分不可用包与压缩失败摘要，实际解压核对清单、中文、字节和去敏。旧开发日志仍可用，记录发起下载与落盘验证的区别。

提交时记录实际命令、样本、前后差异及未验项。测试统一走 npm test，临时证据归 .test-artifacts/。区分自动化、浏览器实测与人工验收。

## 7. 工作项

- [ ] ZIP 及清单
- [ ] 下载与安全降级
- [ ] 真实解包验收

## 8. 施工记录

待施工。
