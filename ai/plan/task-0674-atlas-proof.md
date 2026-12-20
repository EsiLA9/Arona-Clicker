# Task 0674 · 作者文件版本证明与发布复用回归

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。验证修改非目标文件、恢复历史和再次发布时，复用只节省读取，作者看到和引擎采用的仍是正确声明。交付能与冷构建比较的自动化回归。

## 2. 当前实现

`src/data-services/datapack/content-build-lane.ts` 的 `versionedBuildInput` 绑定固定 source 与 DocumentVersionProof，`ContentBuildLane.run` 区分 published、obsolete、failed。`src/arona-clicker/runtime/runtime.ts` 的 adoptedBuildLane 和 trialBuildLane 分别发起构建。`tests/engineering-modularization/content-incremental.test.ts` 已覆盖路径、删除、重排和随机增量对照，先找其未覆盖的真实跨步骤组合。

## 3. 目标设计

建立双包夹具，A 的同一文件放两个声明，B 对其中一个形成合法覆盖。给每次固定输入记录 recordId、recordEpoch、规范路径、fileRevision 和实际读取次数。以同一冻结输入无复用构建为对照，逐次比较来源定位、有效值、诊断和候选物化结果。复用必须有同一记录纪元及文件版本的证明。无证明时重新读取，证明冲突不得静默借用旧值。发布只接受最新有效请求，失败和过期均不替换已有成果。

## 4. 施工方案

从 content-project-input 与 content-incremental 的夹具扩展到真实构建入口。依次只改无关文件、改同文件另一声明、改变覆盖顺序、同 ID 重建纪元、恢复旧内容后以新修订再发布。人为延迟前一轮让回执逆序。发现偏差先固定失败用例，再沿证明生产者、快照、链接与发布逐层定位并修正责任方。删除被取代的复用捷径。

## 5. 依赖与施工边界

可与 0671 并行，将候选和正式采用对照交给 0672。保留作者原始字节、发行分册、有效声明和持久采用资料的独立身份。涉及字段按 schema-sync 核查。

## 6. 验收标准

用 npm test 跑上述套件和相关采用回归。交付每步的冷构建对照、读取次数、reusedDocuments 与发布代次。至少一次证明合法复用实际发生，至少一次证明换纪元或丢失证明后重新读取。工作文件恢复不直接改已采用头，正式采用重开才看到新结果。

## 7. 工作项

- [ ] 跨包及多声明对照夹具
- [ ] 版本证明与迟到发布回归
- [ ] 真实采用重开核对及必要修复

## 8. 施工记录

待施工。
