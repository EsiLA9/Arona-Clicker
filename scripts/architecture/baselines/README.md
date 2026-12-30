# 架构检查的固定输入

旧架构收敛阶段的输入独立于活动工作清单。历史编号及路径只供追溯。日常源码变化不会自动更新人工责任判定。

- owner-index.txt 保存 b1796308 的 1175 条原始归属，按 LF 核验 SHA-256。
- construction.json 保存 0889–0962 共 74 份记录的原路径、状态、原文件 SHA-256 和施工记录节，来自 2026-12-30 封存前已有的历史包。不得为通过检查而重写原始证据。
- file-coverage-decisions.json 保存旧阶段的人工判定。对新版本另行审理，使用 --decisions 指定核实后的输入，缺少归属仍应报错。
- residuals-template.txt 与 residuals.json.gz 保存旧复核报告和数据。默认优先读取 .test-artifacts/architecture/residuals.json，无新输入才复现旧报告。以报告中的扫描版本为准。

在仓库根运行 node scripts/architecture/render-residuals.mjs 或 node scripts/architecture/file-coverage.mjs。生成报告位于 .test-artifacts/architecture/。原始资料在历史包的 initiatives-20261229 批次，运行无需解压历史包。
