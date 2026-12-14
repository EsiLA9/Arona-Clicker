# Task 0533 · 作者文件、工作副本与发行构建

状态：待处理

## 1. 任务目标与范围

负责Authoring的「作者文件、工作副本与发行构建」。在 ai/initiatives/module-health/reports/task-0533.md 交付模块审查，按 0530 的清单回填本任务文件覆盖和跨模块关系。

## 2. 当前实现

src/data-services/authoring 有 authoring-project-index.ts 与 reference-index.ts。datapack 同时容纳 project-source.ts、working-copy.ts、author-file-merge.ts 和 pack-release.ts。

## 3. 目标设计

交付声明标识到文件位置、修订、草稿、持久化和候选包的对应表。分清文件定位与运行定义查询。 对每项发现列出文件与符号、直接调用者、状态或结果的持有者、影响和反例。分别判断依赖健康、运行效率与职责统一性，说明保留、收敛或继续取证的依据。

## 4. 施工方案

追一份多声明文件的修改、移动和同包多文件提交，逆查 pack-working-files.ts 的消费者，核实序列化、索引失效与保存由谁触发。

用 tests/engineering-modularization 的 author-roundtrip、author-pack-indexeddb 和 authoring-legacy-writes 样本比较单改与批改，注入修订冲突，数读写字节、扫描和重建。 在相同版本、输入与环境下记录样本规模和原始计数。无法运行的场景写明缺口和可复现步骤。

## 5. 依赖与施工边界

0530 给出归属后即可独立审查。与 0532、0542 对照交界处的输入和结果，差异交 0544 复核。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

列清冲突后磁盘或浏览器存储、草稿、脏标记及上次可用候选各自结果，指出重复读写发生在哪个边界。

## 7. 工作项

- [ ] 交付声明标识到文件位置、修订、草稿、持久化和候选包的对应表。分清文件定位与运行定义查询。
- [ ] 记录对照场景、失败后状态和实际工作量，标注未验证部分。
- [ ] 提交文件覆盖、跨模块边及三项判断。

## 8. 施工记录

待施工。
