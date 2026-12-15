# 0555–0556 · 单包声明收集与局部检查

2026-12-15，main 的已有工作树。[[ai/initiatives/engine-pipeline/content-build|联合验收]]中 A、D 的单包部分已施工。显式版本 2 从根清单选取文件，未标版本的 Base 与版本 1 工程留待 0558 整体切换。没有改动个人包库或仓库发行样本。

## 实际入口与数据所有权

| 位置 | 当前责任 | 失败结果 |
| --- | --- | --- |
| readProject、parsePackWithProject | 识别清单版本，共享 readDeclaredProject。独立文档并发读取，按固定路径归集，清单外 JSON 和旧布局不激活 | 检查返回不完整工程。严格入口抛带 diagnostics 的 PackParseError，不尝试实体路径解析 |
| declarations.ts、declared-project.ts | 表策略穷举列表字段。冻结原值留在文件和声明，规范结果按恢复顺序复制给 Datapack。业务顺序与原数组下标可不同 | 同键冲突关联首次出现处。缺少文件或语法错误时不把无法看见的键推断为冗余顺序项 |
| readWorkingProject、Story 编辑器 | 以工作副本对象隔离结果，revision 记录编辑版本。源警告展示文件、JSON Pointer、规则码及领域消息 | 保留独立的坏稿和可检查声明。修订 4 未通过不影响修订 5 |
| createReferenceIndex | 附带原字段位置、目标类型、值、作用域和置信度的需求先收集后绑定。依赖外部上下文的位置不跨请求缓存 | 版本 2 直接沿用局部诊断，避免再报一次激活错误。当前作者索引仍展示多包候选 |
| buildReleasePack | 有文件时复用同一次严格解析的项目和声明数组，过滤未列入的 JSON。仅有记录时生成一份清单及聚合文件 | 参与文件被移除时阻断。排除声明后的新选集如何重算顺序及引用，由 0557–0558 联调 |

## 顺序裁定与反例

PassivePoolSystem.pick 先遍历根池，池内使用 children 顺序，再遍历未被池引用的 passiveStories。两张表的迭代次序都会改变同一次随机抽选。story-entry-selection 还按遍历顺序查找后续条目。Registry 的区域、地点按插入顺序建立父索引。首项选择、展示、事件分派类表保留显式键序。按键查找的 Story 正文、图片、掉落表、成长曲线等按键稳定输出。嵌套 children、节点、掉落项不参与表级重排。完整策略见 declarations.ts，新增列表表必须在类型检查时指定策略。

| 样本 | 观察 |
| --- | --- |
| 三个等权 Entry，显式键尾 z、m、a | 两文件、逆序 ZIP 三文件、合一文件的第二条来源各异。加载真实 Base 后再加载测试包，限定三个候选，随机数 0.5 均选中 test:passivestory:m |
| 默认 Base 生成版本 2，再从第十条拆开被动 Entry | 27 条被动 Entry 保留原序。拆分发行和重新导入所得 Datapack 与聚合版深度相等。发行复用首次解析的 Story 数组 |
| 重复与错误键 | 单例、extras、Entry 各重复一次，六处声明保留并报三条关联冲突。resourceDisplays 只认 resourceId。extras 键 a/~ 定位到 /extras/a~1~0，未知字段留在原文 |
| 坏 JSON 与三个局部错误 | 同时报告文档、repeatable、storyId、resourceId 四处根因。检查、严格导入、发行得到相同文件与指针。单独修复工作副本后无旧消息 |
| 并发与资产 | 强制 b.json 先于 a.json 完成，结果仍按键序。无修订号来源二次校验后，图像测试字节 01 02 03 保持一致 |

## 复测与边界

25 个文件、191 项通过，含 Edge IndexedDB 回归。类型检查通过。没有跑全仓测试、手动浏览器表单和完整配置安装。局部规则覆盖稳定键、声明形状、Entry 激活及 Story 目标字段，跨包目标存在性、Operation 上下文和领域合并仍由后续阶段验收。编辑器新建、移动和删除尚未统一维护版本 2 清单，不宜把当前开发工程批量切换。

```powershell
$env:ARONA_TEST_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'; npm.cmd test -- tests/engineering-modularization/declared-project.test.ts tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/entity-document.test.ts tests/engineering-modularization/entity-files.test.ts tests/data/datapack tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/content-source.test.ts tests/engineering-modularization/author-pack-indexeddb.test.ts tests/tooling/engine-repairs.test.ts tests/tooling/startup-assets.test.ts tests/data/runtime-content/runtime-content-reference-rules.test.ts tests/ui/runtime-editor/runtime-editor-definition-diagnostics.test.ts tools/datapack-editor/ui/project-layout.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
```
