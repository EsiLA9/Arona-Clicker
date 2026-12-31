# 1341–1348 · 作者来源与版本正确性施工交付

产品修订 `f365fbee`，基线 `ae49e824`。本批未修改玩法、Schema、存储协议和 Afterclass，不处理后三组候选路线。施工完成、待负责人验收。

| Task | 结果及证据 |
| --- | --- |
| 1341 | 已证实竞态。正式 Runtime、隔离 IndexedDB、同 Mod A/B；分别暂停材料读取、reload 与 candidate 构建后采用 B，另做 A→B→A。改前四个错误受理、两个合法对照通过。 |
| 1342 | 已修复。恢复请求持原正式采用向量、编辑资格和操作有效性，材料读取后和首次记录历史前检查。旧 A 请求拒绝，副本、已保存 head、封存稿不变；合法同 A、失败切换、已受理后切换仍由 A 结算。 |
| 1343 | 已收束。组织和冲突已有文件层 guard，host 补原采用见证。原文件恢复原有代次/修订/epoch 保护保留，历史转当前补读字节后的解码 await 末端核验。四类迟到操作及合法组织回归通过。 |
| 1344–1345 | 已修复历史混读。普通及 Gacha 等专业实体采用历史读取上下文；无同版索引时不从当前 author index、Registry 补名字、候选、关系。当前普通只读依赖仍可正常查阅。 |
| 1346 | 已修复旧 Navi 的跳转。释放旧绑定的延迟预览，最后点击重新校对有效性、候选与 canBrowse。既有图片读取已有版本与 generation/abort 检查，保留。 |
| 1347 | 已修复固定依赖缓存。正式发布与 exact library owner 不变才复用冻结来源行；取完整包之前命中。A 修改、D 同 ID 换内容、撤出、再采用、释放缓存均有对照。 |
| 1348 | 同一产品修订的三线联合自动化通过，非一次完整实机操作录像。 |

## 一、关键行为

恢复操作：原正式采用与编辑授权 → 封存原文及摘要 → reload/候选准备 → 最终 guard 与文件底本/会话/队列检查 → recordHistory、replace、原队列受理。未受理的旧请求不形成新修订，已经受理的原包票据继续按原路径保存、核查或重试。不以撤权清除数据。CLI 等底层合法操作不强加 UI 权限。

历史声明只显示实际旧字段和有版本依据的字节；无同版引用索引就保留 ID/原文，不制造指向当前声明的跳转。不新建全历史索引；普通只读依赖是当前资料，不因只读被禁止浏览。候选仍相同不证明旧窗口仍有效。

### 固定依赖采样

真实 Runtime host/read model 下采用可编辑 A 与普通 D：

| 六次连续查询 | 改前 | 改后 |
| --- | ---: | ---: |
| D 完整记录读取 | 6 | 1 |
| D 编译 | 6 | 1 |
| 总索引构建 | 6 | 1 |
| 本次样本时间 | 15.18 ms | 2.06 ms |

最终联合测试同计数，耗时 2.54ms。仅为样本，不固定机器耗时阈值。A 修改时总索引可合法更新，D 不重编译；同 ID 内容变化只重建一次，撤出后不读，重新采用和 release 后首查重建。缓存不依赖版本字符串或弱摘要，也不共享可变 Registry。

## 二、验证与边界

- 基线：`npm test -- tests/engineering-modularization/adoption-atomicity.test.ts -t 'restores a protected draft only' --maxWorkers=1 --minWorkers=1`。改前 4 失败、2 通过（预期的反例），改后 6/6，再新增关闭弹窗与已受理票据样本。
- 最终联合：`npm test -- <下列13个文件> --maxWorkers=1 --minWorkers=1`（日志 `.test-artifacts/author-source-final.log`）。
  - `tests/engineering-modularization/`：adoption-atomicity、author-action-receipt、author-unadopted-source、author-editor-history、author-pack-indexeddb、author-roundtrip、author-world-entity-sources、neo-navi-witness、author-navi、working-picture（均 .test.ts）。
  - `tests/ui/workspace/`：author-save-conflict-choice、neo-navi、author-source-coalescing（均 .test.ts）。
  - 12 文件 100 项通过、0 失败；1 Chromium IndexedDB 综合测试因 ARONA_TEST_CHROME 未配置而由原测试自动跳过。未修改该测试或人为跳过。未跑全仓、未独立验证真实浏览器键鼠和延迟图片解码；正式 host 与 happy-dom 工作台入口有定向证据。
- `npx tsc --noEmit`、`npm run check:architecture`、`npm run task -- check`、`npm run check:docs`、Git 差异检查通过。架构有既存混合引用环和大型文件 review 提示，不等于边界检查失败。未修改 Schema/发布格式，故未生成相应产物。

## 三、负责人验收与后续建议

使用隔离测试包，切换三种作者版本时观察历史引用不冒用当前名或图，旧 Navi 不误跳，普通正式只读依赖可查阅，切换采用后无旧请求新增写入。不用个人资料制造破坏场景。没有同版跨声明寻址证据即不允许跳转，完整历史浏览若后续确有需求再评估。

优先留观察窗口；仍未覆盖真实浏览器的整条竞态交互与 Chromium IndexedDB 综合测试，不宣称排除所有竞态。后三个候选专题保留原路线图，后续若授权，优先查编辑管理与文件操作收束中的真实行为差异，不能从反馈不同推断另有一套持久化；组件与工程治理同样由实际缺口决定，不自动启动。
