# 审查证据与复现方法

2026-12-14，北京时间。工作树 faabf4ad3735ea6cd5e58fe4be7888342d5e979c，GALHCG 修订 33。Node 26.7.0、TypeScript 5.9.3、Vite 5.4.21、Vitest 2.1.9。此次只更新 ai 下的规格、报告和复现材料。探针复制到测试收集目录执行后移除。未写发行物、用户长期游戏数据或项目地图。

## 结果必须按批次阅读

| 范围 | 结果 | 解释 |
| --- | --- | --- |
| 全量，默认进程池、verbose | 426 文件中 405 通过、19 失败、1 跳过、1 未报。4,267 项中 4,064 通过、176 失败、2 跳过、25 未报 | 子进程经 Uint8Array.toJSON 发送消息时 RangeError。逐行日志含未完成报告的临时结果，按最终 FAIL 块和汇总计数 |
| World 单文件，默认进程池 | 同样遇到序列化错误 | 临时结果不重复计入失败 |
| World 单文件，threads、单 worker | 15 通过、10 失败，25 项齐全 | 补足原先未报的 25 项。与全量拼接共 186 个失败用例，绝非同一次整体重跑 |
| Git 跟踪的 33 个测试文件 | 线程池首次出现堆耗尽。默认进程池单 worker 重跑 31 文件通过、1 失败、1 跳过，244 项通过、1 失败、1 跳过 | 未复制到干净环境，依赖和本地夹具仍可见 |
| IndexedDB 独立浏览器 | 全量未设环境变量跳过。Chrome 启动退出，Edge 隔离配置曾 5.469 秒通过，随后重复出现 30 秒无回报 | 仅列为一次成功、复现不稳定。未直接使用用户浏览器配置。另一个全量跳过项为归档链接场景 |
| 0531 定向 | 19 文件 171 项通过 | 前一阶段启动证据，未与本次件数相加 |
| 0544 定向 | 11 个探针用例通过。另一次轨道样本通过 | 探针含观测型实验，已知缺陷数值保存在 observations.txt。通过表示运行与所列断言成立 |
| 静态与内容 | 根配置 tsc --noEmit 通过，含 0544 临时测试。架构检查通过。基础 bundle 与来源相同，46 个故事 | 根配置排除 tools。架构路径检查不验证金钱、索引和异步效果 |

## 覆盖与方法

coverage.tsv 按原始主责保留所有 1,355 条路径。84 个源码或配置样本含 0531 的 11 个，核查深度为定位相关符号和直接调用，未逐行审计全部实现。426 个 suite 表示测试收集与复核记录，845 个 scan 只查归属、指纹和可见边。failed-cases.tsv 按最终失败块存标题，第一列区分全量与线程补跑。不能用测试所在目录直接判定生产主责，例如 World 和 Story 工具用例按 0530 初分落在 0542。review-links.tsv 补入 0532–0543 的业务边，0531 另有 task-0531-relations.tsv。静态检索先看 edges.tsv 的 source 或 target，再回到源码。分项的入向与出向按行计，和 modules.tsv 的文件对去重口径不同。

## 重跑

在项目根使用 PowerShell。全量有已知失败，保留原始输出后再执行定向套件，避免 latest.log 被覆盖。观察数值受测试输入版本影响。重算旧快照前先备份本组审查产物，采集器会覆盖其同名表。

```powershell
$d = 'ai/initiatives/module-health/reports'
npm test -- --reporter=verbose
Copy-Item .test-artifacts/latest.log .test-artifacts/module-health-full.log
npm test -- tests/ui/runtime-editor/runtime-editor-world-browser.test.ts --pool=threads --maxWorkers=1 --silent --reporter=verbose
Copy-Item .test-artifacts/latest.log .test-artifacts/module-health-world.log
$tests = git ls-files 'tests/*.test.ts' 'tools/*.test.ts'
npm test -- $tests --silent --maxWorkers=1
npm run check:architecture
node scripts/sync-base-datapack-bundle.mjs --check
node "$d/probe-glob.mjs"
```

浏览器复现需要 ARONA_TEST_CHROME 指向实际安装的 Chromium 系浏览器。赋值仅作用于当前 PowerShell 进程，执行后恢复。首轮补跑同时包含 World，观察浏览器用例自身的结果。rollup.mjs 依赖上面两份日志和本次补跑的 module-health-retry.log，按当前文件指纹复核，不用它改写 0530 原始清单。

```powershell
$old = $env:ARONA_TEST_CHROME
try {
  $env:ARONA_TEST_CHROME = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
  npm test -- tests/engineering-modularization/author-pack-indexeddb.test.ts tests/ui/runtime-editor/runtime-editor-world-browser.test.ts --silent --maxWorkers=1
  Copy-Item .test-artifacts/latest.log .test-artifacts/module-health-retry.log
} finally { $env:ARONA_TEST_CHROME = $old }
node "$d/rollup.mjs"
```

定向样本使用现有 Vitest 收集器，不修改受控测试。rail-sample.mjs 从 entity-panel 的末个场景抽取夹具，若夹具重命名须重查锚点。时间是 Happy DOM 单次轮询观察，不能代替真实桌面性能分位数。

```powershell
$f = 'tests/tooling/module-health-0544.test.ts'
if (Test-Path $f) { throw '探针路径已存在' }
Copy-Item "$d/probe-0544.ts.txt" $f
try {
  npm test -- $f --reporter=verbose
  Select-String CHECK0544 .test-artifacts/latest.log
  node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false
} finally { Remove-Item -LiteralPath $f }
node "$d/rail-sample.mjs"
if ($LASTEXITCODE) { throw '未创建轨道探针' }
try { npm test -- tests/tooling/module-health-rail.test.ts --reporter=verbose }
finally { Remove-Item -LiteralPath tests/tooling/module-health-rail.test.ts }
```

未验项包括真实机器长会话的内存增长、完整玩家操作的帧耗时、所有 Story 失败的逐条根因，以及从全新仓库安装依赖的独立复现。已有失败足以要求单独分流，尚不足以把每条失败解释成不同产品缺陷。
