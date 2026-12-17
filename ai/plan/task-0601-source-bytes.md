# Task 0601 · 还原作者文件时保持原始字节

状态：待验收

## 1. 任务目标与范围

取回原版、历史版或采用版时不丢失 BOM、坏字节或换行。

归属 [作者原文、无源分册与普通定义预设](../initiatives/author-output/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

文件弹窗调用 restoreAuthorEditorFile，非 Markdown 使用 Blob.text()。restoreBaselineFile 也先转字符串再 writeFrom，重复键检查无法防止解码损失。

- [src/arona-clicker/runtime/runtime.ts](../../src/arona-clicker/runtime/runtime.ts)
- [src/data-services/datapack/working-copy.ts](../../src/data-services/datapack/working-copy.ts)
- [src/ui/workspace/pack-working-files.ts](../../src/ui/workspace/pack-working-files.ts)

## 3. 目标设计

恢复以来源记录、修订、路径和原 Blob 为输入，走一次正式文件变更与保存。可读文本只作展示。无法精确恢复的路径在受理前拒绝并保留原稿，禁止把替换字符冒充原件。

基线、指定历史、已采用三种来源都要在“更多”里实点。原版含坏字节时允许下载或保真还原；编辑文本须由用户明确提交，不能因为打开了文本框就归一化。

## 4. 施工方案

逐条追踪三按钮；复用文件版戳和原始字节写入能力，校验读前读后身份与未提交字段。让撤销、重做、冷开和归档使用同一份字节。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可从当前基线独立启动。直接供 [[ai/plan/task-0603-source-export|0603 让转编辑、发行与归档共用分册结果]] 使用。

H、I。文件来源优先于文件数量。哪怕原作者真的只有一个 content.json，也属于有源。已经解析的记录若原源应在却暂时读不到，必须报错，禁止借无源回退掩盖读失败。分册只产生一层类型目录，单个类型先用一个普通定义文件。保留 Base 内部加载、作者主动合并和已有文件组织能力。

## 6. 验收标准

分别放入 BOM、CRLF、非法 UTF-8、重复键和正常中文。按字节数组比较恢复、重开、撤销和重做；错修订或读取期间编辑零覆盖，手动修复仍可保存。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/r1-regressions-file-persistence.test.ts tests/engineering-modularization/author-editor-history.test.ts
```

## 7. 工作项

- [x] 接通三种原件读取。
- [x] 打通保真写入与撤销。
- [x] 记录「还原作者文件时保持原始字节」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

“更多”的基线、采用和指定历史统一进入 `Runtime.restoreAuthorEditorFile → PackageLibrary.readAuthorFileAt → PackWorkingCopies.restoreAuthorBytes`。库用同一个只读事务锁定记录世代、修订索引和文件 Blob；接受动作前再次核对工作会话、来源和待修正字段。二进制及坏 UTF-8 存原 Blob，合法 UTF-8 用保留 BOM 的严格解码（与原编码可逆）。恢复走现有整文件保存及撤销/重做，不走 JSON 重写；打开不写盘，文件弹窗提供原件下载，坏编码 JSON 仍可显式手改，Markdown 仍只读。缺来源/修订、读取时修改以及事务冲突拒绝覆盖。

基线红：新增历史动作在首个字节即与 BOM 期望不符。修复后相关两套件 9/9，补充基线与采用来源选择后历史套件 5/5；按 Blob 实际读取比较 BOM、CRLF、重复键、中文、非法 UTF-8 和 PNG 字节历经保存、撤销、重做及重开。采用来源选择使用已记录的采用修订夹具；本任务未独立实点真实浏览器三按钮，未人工验收。TypeScript 通过。

整批联验补充：真实 Chromium 先采用 r1，在 r2 工作头实际点击“原件”“历史 r2”“采用”，独立从文件库逐字节读到 r3、r4、r5；采用头始终为 r1。不存在的 r999 明确失败且不写入。见 `tests/engineering-modularization/author-integrated-buttons.test.ts`。
