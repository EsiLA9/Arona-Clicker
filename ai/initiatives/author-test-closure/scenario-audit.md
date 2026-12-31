# 1358 原生浏览器场景对照

基线 0c8c4cbc，原 `tests/engineering-modularization/author-pack-indexeddb.test.ts` 2324 行。1357-source-before/control 日志只到 workbench reload: `browserController.openStoryEditor is not a function`，不能算后续已验。原 ARONA_TEST_PACK_AUTHORITY=1 只走前两个 authority 分支，其他场景不执行。

| 原位置（基线） | 需保护的行为 | 迁移入口及去向 |
|---|---|---|
| 23–183 exerciseStorage | v1 升级阻塞、目录 CAS、原子创建/删除、并发、文件版本和恢复原文、故障回滚、Blob/ZIP 字节与单文件写入 | 历史 v1 只在合成库验证；现行 openGameLibrary 单独验证 author-file/pack-snapshots、明确错误注入及 CAS。 |
| 184–581 exerciseImport | ZIP 确认取消/重试原字节、导入固定身份、生成及复制、存储失败不泄漏、换版本/撤权、单次批次与历史恢复、损坏编辑归档导出、采用及重启、旧工作副本清理 | 将正式采用/来源门禁与管理级字节读写分开；不合法或尚未采用的原始字节由 PackageLibrary/author-file 所有者验证，不伪装正式编辑；旧 v6/v7 显式合成库独立。 |
| 582–750 exerciseCapacity | Init 表单必填失败和焦点、独立实体文件创建、Entry 转类型、Story 改 ID 后引用文件不改、单件 restore/delete/undo、双窗口冲突保留与整文件明确裁定、3000 Story + 100 Area + 4MiB，冷热索引与增量保存 | 原生正式采用 Seed 用真实表单；后续故意无效引用或缺定义的数据作为真实文件层容量/冲突夹具，经 PackageLibrary attach，不要求 UI 越权。 |
| 751–909 exerciseRelease | 选定已保存修订发行、依赖/损坏诊断、原作者与游戏版本不变、资产/原始文件、往返和删除授权 | 正式发行 API 与独立临时库；作者资料先在合法来源操作或文件层准备，再测试发行快照，不把失活库当编辑器源。 |
| 910–1095 exerciseMarkdown | 无损 Markdown 读写、冲突/撤回、回执、重载、草稿与其他文件隔离 | 实际文件/工作台入口及发表事务；同源数据库重载保留。 |
| 1096–1801 exerciseOrganization | 组目录、移动/重排/撤销、内容索引、重复实例草稿、Provider 生命周期、跨实例导航与失败保留、包配置及来源切换、重开、组删除不误删成员 | 原组织与文件 UI/工作台场景独立于 Markdown，保留场景内真实顺序；以当前工作台和已采用包校验。 |
| 1836–1870 scoped rename | 只针对采用范围做跨引用改 ID；未采用或坏草稿不影响目标，正式启用列表不变 | authority-rename，目标源须在合法的正式采用/编辑围栏内，未采用候选不能成为读写主体。 |
| 1871–1901 durable deletion | 已登记来源的保护与本地副本明确删除、重开不复活 | authority-delete；复核删除权限后只删合成库中的副本。 |
| 1903–1952 workbench reload | 空白页、数据包记录、Story 标签的真实浏览器重载顺序、临时预览不持久、恢复和重新定位 | workbench：真实 location.reload；openStoryEditor/restoreStartupSurface 等归 EditorApplication，destroy 归 UIController。 |
| 1953–1974 Base references | 未修改 fork 的完整索引、无断引用及发行 | base：生成包后依法测试作者文件及引用，不绕开不可采用状态。 |
| 1975–2199 pack scope | A→B→A 迟到读取拒绝、失活源旧输入拒绝、管理元数据、显式摘要、采用范围、保存与已运行版本隔离、非法输入不覆盖上次成功、真实存储延迟/运行发布、设置草案与确认 | scope。2057–2063「未采用亦可从管理打开文件」是取消行为（editor-datapack-management.ts:208、openAuthorMaintenance），替代为管理信息可见、编辑入口拒绝、采用后才写。 |
| 2200–2264 preset | Spot 设备预设变更后预览过期/取消不写、确认真实生成文件 | preset：实际 World 入口、同一正式采用记录及真实按钮。 |

三种储存模式不能混用：现行启动使用 `openGameLibrary`（独立库 v1）；兼容构造 `new Store(name)` v6 支持旧 work: 数据；显式退役构造 v7 仅在测试合成历史库验证。现行产品不打开旧库。字符串中的代码不受 tsc 检查；抽到 tests/**/*.ts（现有 tsconfig include）并由 esbuild 直接加载。

## 迁移中实际发现的过时入口

- Story 资料关联旧 projection footer 按钮 `open-story-materials` 不会出现在 NEO 页：`document-projection.ts` 已在构建 NEO Story/Entry 列后提前返回，旧 footer 是历史实现。保留实际关联、打开、返回、跨包书签和原文件地址断言，按现行文档 `docs/docs-830/07-tooling/runtime-editor-and-project-checks.md:27` 的指定入口（编辑包的工作文件 → Story）操作。没有恢复旧快捷按钮。其残留分支属于后续结构清理候选；是否再提供快捷入口由产品裁定，本测试不声称该按钮存在。
- 原私有 Story Picker 的 ArrowUp/ArrowDown 高亮断言改为当前共用 Navi 的实际搜索、结果、Escape 恢复焦点、查询保留到高级选择及确认才写文件；不声明旧箭头行为仍受支持。
- Extras 现由包拥有、通过源文件管理，不再是自由 JSON textarea：`entity-settings.ts` 明确不把 Extras 当作通用可写 singleton。为保持取消/放弃未提交输入后重开不泄漏的事务意图，改真实 affectionConfig 数值输入，并操作现行 close plan 的 cancel-close/discard-view 模态。对应旧「Extras 文本编辑」已取消，非将该动作伪装成成功。
- 失活源的落盘读取改用 Store.pinAuthorFiles（获取固定 head 下正确的 fileRevision），不是把包 head 当文件修订。正常入口依旧拒绝已经失活的来源；此读取仅核对测试库原字节。
- 原容量 fixture 故意制造缺失声明/引用的文件供索引测试，采用后不可合法地再采用这些错误版本，因此为后续文件层测试直接使用实际 PackageLibrary/WorkingCopies owner；Seed Init 表单仍通过合法采用和实际工作文件 UI。原导入 fixture 增加有效 Init/Area，损坏副本拒绝采用另以有效副本验证停用/删除后的旧会话拒绝。原发行的未采用编辑改成包所有者的独立材料准备与实际发行入口，保留正式作者入口拒绝。
