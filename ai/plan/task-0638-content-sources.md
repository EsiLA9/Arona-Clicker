# Task 0638 · 按声明建立原版、上次可运行与当前工作稿来源

状态：待处理

## 1. 任务目标与范围

让三种来源都能按同一声明键读取，跨文件移动和拆分后仍能找到内容。建立可复用的来源读取与成功记录存储，不决定用户当前选哪一版。

## 2. 当前实现

src/arona-clicker/runtime/runtime.ts 的 authorEditorFileVersion 与 readAuthorEditorFileVersion 以 recordId、path 定位。src/data-services/datapack/pack-file-storage.ts 的 AuthorPreviewRun 以作者记录、epoch、路径存整文件回执。author-file-versions.ts 的 previewBytes 对 256 KiB 以上 JSON 不做结构解析。

## 3. 目标设计

提供 listSources(key) 与 read(key,mode)，模式统一 baseline、lastRunnable、current。返回声明值、来源说明、可用性及内部定位。current 取已受理的 Working Copy，包含未落盘差量；未完成表单另存。baseline 取创建工程时明确关联的上一大版本来源，默认使用该工程派生时冻结的原始基线，显示真实来源名和版本。没有可识别前身时标为不可用，不能拿空白新工程自身、任意旧包或最近一次保存冒充。若另有明确指定的同 Mod 前身，优先使用指定来源，不按版本字符串排序猜测。

lastRunnable 在工程内部按 ContentId 记录最后一次成功预备时的不可变声明，可引用已有不可变修订和当时的定位，未落盘候选须保存确切值。以工程命名空间隔离不同工作项目，声明键不含工程修订。一个文件中 A、B 可分别指向不同历史修订。记录随重开恢复，清理修订时不得留下悬挂引用。批量写入由 0640 驱动，读取无副作用。

复用作者工程解析器，按来源建立索引并复用已解析分片。结构化读取不依赖原文预览长度。缺失、重复、解析失败分别报告；某一来源不可用不替换当前视图，不以另一来源的同名数据填空。

## 4. 施工方案

先给 tests/engineering-modularization/author-preview-run-storage.test.ts 加同文件不同回执及重开用例，再改存储与读取端口，最后向 Runtime 暴露声明级读取。旧 path 回执不做猜测迁移。文件原文预览可继续截断，完整声明不得截断。

## 5. 依赖与施工边界

依赖 0637。仅负责候选来源与持久记录，不建第二份包库、版本管理 UI、自动发行历史或全量工程快照链。删除记录只清理所属工程。

归属 [[ai/initiatives/editor-content-versions/README|高级编辑器统一内容服务]]。本任务不要求兼容旧实现。

## 6. 验收标准

上一版一文件含 A、B，当前分成两个文件并调序，仍逐项读对。验证同路径换 ID 不误认，超过 256 KiB 的末尾声明可读，新建对象无历史时可编辑，损坏来源可诊断。关闭重开后按声明恢复不同成功值，删除再建工程不误认旧回执。

## 7. 工作项

- [ ] 复用工程解析与分来源索引
- [ ] 改造声明级成功记录存取
- [ ] 验证跨路径、大文件与重开

## 8. 施工记录

待施工。
