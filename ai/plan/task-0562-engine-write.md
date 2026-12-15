# Task 0562 · 按包提交变更集与可等待的保存结果

状态：待验收

## 1. 任务目标与范围

消除按修订数字猜测一次编辑是否落盘的做法。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0533|审查 0533]]。

## 2. 当前实现

施工前，PackWorkingCopies.write 以 expectedRevision 防冲突，flush 按记录排队，而 persisted 数值不能证明某个动作已保存。现行正式作者路径改用确切动作、批次、存储凭据和受保护的切换草稿。

- `src/data-services/datapack/working-copy.ts`，直接引用见 `src/data-services/datapack/working-definitions.ts`
- `src/data-services/datapack/author-file-merge.ts`，直接引用见 `src/data-services/datapack/working-copy.ts`
- `src/data-services/datapack/working-definitions.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`

## 3. 目标设计

一个用户动作形成包含文件前置条件、操作、逆操作和动作身份的变更集。受理先核对源、目标和旧值，全部通过才更新工作模型；一次移动同时包含删、增与关联更新。

按包串行持久化，防抖仅改变启动时刻。合并写入保存包含的动作集合；等待某动作明确返回已存、冲突、失败或已被替代。旧承诺不能清除后续输入。并发无关字段仅在能证明旧值未变时重放。

## 4. 施工方案

让字段修改、文件操作、手动保存与撤销使用同一队列。取消各工具自有保存计时、吞异常及仅按 savedRevision 大小判断完成的分支。编辑期不依赖链接成功。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0581-ui-document|0581]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0588-ui-receipt|0588]]。

## 6. 验收标准

r2 失败后 r3 能写；r3 覆盖或包含 r2 时两个等待结果有别。源文件删除成功而目标写入失败的注入必须整批不见；跨包提交互不阻塞。

定向回归从 `npm test -- tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/r1-regressions.test.ts` 开始。

## 7. 工作项

- [x] 接管多文件变更与逆操作生成。
- [x] 分辨覆盖、合并、冲突和失败后的重试。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

第一段已将有作者文件的工作会话改为按记录代次排队。当前文件、恢复项和动作回执同事务提交；已存、被后续连续输入取代、冲突、确定失败和待核查分开。普通写离开包库的目录写队尾。已打开的编辑器和组织操作沿工作会话进入同一写入端口；组动作的所有文件定位取自原图。发行按钮捕获工作会话身份或精确的已存向量，不再用单一修订号确认该次动作。

- `npm test -- tests/engineering-modularization/author-action-receipt.test.ts --maxWorkers=1 --reporter=verbose`：真实产品 Runtime 调用 IndexedDB 存储适配器，Node 中由锁定的 IndexedDB 实验实现运行，9 条通过。覆盖双连接、动作包含与替换、隔离失败、目标写失败回滚、只丢响应、代次 ABA、同包组合位置与撤销。不代表真实 Chromium 验收。
- 第二段加强： 同一批次只有字节摘要与动作身份都匹配才允许返还既有回执；IDB 确认中止与回执传递丢失分开处理。在已知同一代次、已验证叶触碰证明、清单与辅助状态不变、最多 32 次修订的条件下，同文件非冲突字段可自动安全重放一次。历史逆操作只恢复当初改变的值和文件，保留其它窗口已存的兄弟字段。已关闭或重建的记录不接受旧会话写入；普通保存、历史和组织入口使用同一个作者提交。
- 真 Chromium 131.0.6778.0：`ARONA_TEST_CHROME=.test-artifacts/chromium-native npm test -- tests/engineering-modularization/author-receipt-native.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/engineering-modularization/author-action-receipt.test.ts --maxWorkers=1 --reporter=verbose` 共 3 文件、14/14。专测以同源两个独立浏览器环境验证两动作同一回执 r2、在回执写阶段触发真实 abort、重开仍为 r2，无该票回执；下一尝试独立将结果写到 r3，原票仍失败。完整既有浏览器流程也通过。旧 whole-file 自动合并用例改为先展示冲突再明确选择，另外以结构化叶测试证明安全自动重放。
- 第三段增加独立切换草稿：限定记录代次、会话、工作号和未结束输入代次，将准确底本的 Blob 与未存差异封存到 author-switch-draft 并等事务完成。文件头不动、不完成原票。可显式恢复到当前作者工作稿，输入原文另显；底本已变不覆盖，支持下载恢复材料和按确切保护号丢弃。另加入缺稿的只读处理：仅刷新到已保存内容时不再发一笔空保存，保留未受影响历史。上述三文件命令复跑 16/16（两组真 Chromium、14 个确定性 Node 用例），新增跨连接重开 r3、r2 文件头未动、迟到保护号无法清新袋、配额失败无法假确认。
- 正式 `/game` 初始化禁用旧整份工作副本入口。采用核对已保存文件向量和待保护的工作稿代次；先确认保护事务，再在短屏障重新核对，最后用同 IDB 事务检查保护号和已采用头。`adoption-atomicity.test.ts` 证明 r2 已采用、r3 未存稿仍可重开恢复、后一笔采用故障不替换上一份。只保存 r3 不改变运行来源；正式发行须精确对上捕获的 `SavedStamp`，不会因同数字或等值替换伪称已采用。
- 回执记录批次索引、动作包含证明和必要摘要，不存作者正文或 Blob。当前不按时钟淘汰已确认或待复核回执，避免把延迟消息或已删除记录的老票识别为未发生；记录代次仍禁止旧票写新头。正文/附件/恢复与回执分开处理。组织、多文件与已校验叶使用同一批次，不能证实外部未动时拒绝，不补写部分。
- 高级编辑器所有消费者的浏览器动作条、页签状态和通用回执反馈归 0577 之后。0562 的正式引擎合同在原本产品工作会话、发布、采用和真实双连接存储路径均已接通。
