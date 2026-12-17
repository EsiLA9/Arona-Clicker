# Task 0601 · 还原作者文件时保持原始字节

状态：待处理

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

- [ ] 接通三种原件读取。
- [ ] 打通保真写入与撤销。
- [ ] 记录「还原作者文件时保持原始字节」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
