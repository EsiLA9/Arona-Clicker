# Task 0603 · 让转编辑、发行与归档共用分册结果

状态：待验收

## 1. 任务目标与范围

让用户从管理页转编辑后马上获得分册，导出再导入仍可编辑。

归属 [作者原文、无源分册与普通定义预设](../initiatives/author-output/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

建编辑记录和 working-copy 的解析回退均有装配文件的路径；发行按 manifest.definitions 选取，工作台可选已保存版本。

- [src/data-services/datapack/package-library.ts](../../src/data-services/datapack/package-library.ts)
- [src/data-services/datapack/working-copy.ts](../../src/data-services/datapack/working-copy.ts)
- [src/data-services/datapack/pack-release.ts](../../src/data-services/datapack/pack-release.ts)
- [src/ui/workspace/datapack-actions.ts](../../src/ui/workspace/datapack-actions.ts)

## 3. 目标设计

在首次物化无源文件时调用同一规划。真实源包括单体和自定义子目录，保持作者组织。编辑包保留基线、当前文件和必要恢复信息，运行包固定已保存版本并排除私稿与控制文件。

原文件和新规划结果都要走相同的正式归档服务。自动分册只对初次无源物化生效，后续手动移动、拆分和合并均成为真实作者选择。

## 4. 施工方案

核对 Base 转编辑、解析记录、原始导入和重导四条路径，移除实际可达的隐式单体拼装。导出前显示来源修订和布局，取消或失败不改变工作与采用头。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0601-source-bytes|0601 还原作者文件时保持原始字节]]、[[ai/plan/task-0602-source-layout|0602 按来源决定保留文件或生成类型分册]]。直接供 [[ai/plan/task-0604-author-required|0604 创建时拦截缺失的定义必填字段]]、[[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]] 使用。

H、I。文件来源优先于文件数量。哪怕原作者真的只有一个 content.json，也属于有源。已经解析的记录若原源应在却暂时读不到，必须报错，禁止借无源回退掩盖读失败。分册只产生一层类型目录，单个类型先用一个普通定义文件。保留 Base 内部加载、作者主动合并和已有文件组织能力。

## 6. 验收标准

真实解压两种 ZIP，逐一重导，按表、顺序、资产哈希比对；r2 已存、r3 未存时发 r2，保存后发 r3。检查 Base 未新增网络拆包，已有手动合并仍有效。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts
```

## 7. 工作项

- [x] 收束转编辑和预览回退。
- [x] 验证两类 ZIP 的再次编辑。
- [x] 记录「让转编辑、发行与归档共用分册结果」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

包库把真实源钉在文件根/修订或当前开发目录来源读取函数上，仅解析记录走 0602。工作副本、惰性文件预览、转编辑和发行不再各造单体；目录文件仅在取源时重读、经过正式解析并与目录登记内容比对。Fork 只在确实需改身份时改根清单，其他分片、笔记、图像、音频均按原路径及原字节处理。运行 ZIP 和编辑 ZIP 都从同一个已保存版本选择，编辑归档还携带原件与恢复输入，运行包采用发行规则剔除作者内容。确认前给出 rN 与源文件结构，报告给出最终文件；取消及已保存版本导出不写工作头或采用头，“保存后继续”仅按用户选择提交对应草稿。

红：真实旧工作副本入口仍只出现 content.json；两类 ZIP 也不同时返回来源修订和布局。定向 ZIP 回归 2/2：实物解包重导普通/编辑包、重新编辑和发行；r2 已保存、r3 尚未保存时两包均发 r2，随后保存再发行 r3；核对分册清单、原/现文件、私稿剔除及图像字节不变。显式单体测试夹具改为真的提交单体源，而非依赖包库暗中生成，保留已有手工重排、修改和恢复的断言。Base 内部打包和载入不变。原生 Chromium 覆盖另行报告；未做负责人点击验收或 Android/Windows 复验。
