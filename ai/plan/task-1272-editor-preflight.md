# Task 1272 · 收紧工作副本读取、索引与缓存

状态：待验收

## 1. 任务目标与范围

在读取前限制范围，禁止先加载所有编辑包再过滤 UI。

## 2. 当前实现

src/ui/editor-application/author-sources.ts 的 prepareAuthoringSources 和项目缓存、AuthoringProjectIndex、working-copy.ts。

## 3. 目标设计与施工方案

改工作副本申请、固定项目构造、查询、候选、正反查、资源预览与诊断。索引绑定已加载记录集合、采用代次和各记录修订；换包后释放旧订阅、忽略迟到结果。不得为补依赖读取范围外包。

### 施工复核要点

runtime.ts 的 getPackCatalog() 遍历包库、计算内容计数，缺摘要时调用 storedPackContentDigest。禁止先获取全库详情再过滤。沿 NEO 冷启动、索引刷新与异步回调核查间接调用，按正式记录取必要元数据。加入缺摘要的未加载样本，观测是否触发正文读取、摘要计算、图片解码或工作副本申请。将包管理主动列库的开销与编辑器准入路径分开计数。

## 4. 依赖与施工边界

1271。遵循 [[ai/initiatives/editor-preflight/README|来源隔离与交接复验]]，禁止提前退役或修改用户原始存档。

## 5. 验收标准

记录编辑器实际读取的 recordId，证明未加载 B 的正文、图片、索引和工作副本申请为零。B 出现在包库元数据不算失败。模拟旧异步返回、同名替换和失败重试，无旧项目重新入索引。

## 6. 工作项

- [x] 收紧工作副本读取、索引与缓存
- [x] 记录实际修订、验证入口、结果及未覆盖项

## 7. 施工记录

WorkbenchAuthorSources 按正式记录准备工作副本，缓存和订阅受记录与采用代次约束；不由 getPackCatalog 扩大范围。author-unadopted-source 记录未采用 B/C 的 getPackRecord、previewAuthorFilePack、openAuthoringWorkingView 均零调用；直接查询和打开均拒绝。真实 /game 旅程 B 和再次导入的 B 在正式采用前无工作副本、无索引、打开拒绝；B 采用后可编辑。无全库无读取的泛化承诺，包管理允许按自身职责列库。
