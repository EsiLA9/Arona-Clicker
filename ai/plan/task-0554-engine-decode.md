# Task 0554 · 文档解码与可修复原文

状态：已完成

## 1. 任务目标与范围

一次构建中每份 JSON 只解码一次，坏文件仍能回到作者手里。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0533|审查 0533]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

readProject 分别处理预读清单、entry.read 与 readJson，parsePack 内部另有 readJson。两条路径已经使用 parseFragmentValue。重复点在取得值与失败处理，新增第三个分片解析器会进一步分叉。

- `src/data-services/datapack/project-source.ts`，直接引用见 `src/data-services/authoring/definition-catalog.ts` 第 2 行
- `src/data-services/datapack/pack-parser.ts`，直接引用见 `src/data-services/datapack/project-source.ts` 第 7 行
- `src/data-services/datapack/fragment-parser.ts`，直接引用见 `src/data-services/datapack/pack-parser.ts` 第 3 行

## 3. 目标设计

同一快照、同一条目共享正在执行的读取和解码结果，包括失败。正文只有一个事实来源，字节输入走文本解码和 JSON.parse，内存对象输入只在版本一致且值只读时使用 readJson 快路。确需原始字节的导出和编辑单独取同版字节，不能把序列化副本称为原文。

解码输出成功值或原文及诊断。语法错误精确到实际可得的偏移，字段错误留给后续。禁止在解码中补默认值、删除未知字段、改引用或改写坏稿。局部错误允许其他文件继续，源版本冲突使整个请求失效。

## 4. 施工方案

让 manifest 与普通 JSON 走同一条目读取，解码后再分派清单或声明解释。删除 pack-parser 私有 JSON 读取及 project-source 的重复清单读取。请求结束即可释放临时 Promise 与原始字节，不设置全局路径缓存。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0553-engine-source|0553]]。现状复演和对照样本可先行。本项只保证一次请求的复用。跨次缓存键和增量失效留给 0574。明确区分读取次数、解析次数、复制次数。

直接后续为 [[ai/plan/task-0555-engine-collect|0555]]。

## 6. 验收标准

字节来源 1 与 10 个分片分别读取 2 与 11 次含清单。两个并发消费者请求同一个损坏文件只读一次、只生成一个解析根因；修复后新请求可成功。冻结原值运行后续转换，验证没有反向写入。

定向回归从 `npm test -- tests/data/datapack/pack-parser.test.ts tests/engineering-modularization/author-roundtrip.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 共用清单与分片的解码结果并移除重复读取。
- [x] 分别测试字节源、对象源、坏稿和读取计数。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。readProject、parsePack、ZIP 分片工具与发行索引共享快照解码。冻结原值后发现剧情卡片检查会修改 continuation，已改为在副本上投影。固定来源 1 和 10 个分片含清单读取 2 和 11 次。并发坏稿共用失败结果，保留损坏字节。Edge 验证 3000 Story、100 Area 和 4 MiB 资产的单文件保存不替换其他声明。

见[[ai/initiatives/engine-pipeline/source-input|输入边界和复测记录]]。联合回归 23 个测试文件、175 项通过，含实际 Chromium IndexedDB 读写。未切换正式包格式。
