# Task 1036 · 限定剧情改名检查范围与编辑态写入权限

状态：待验收

## 目标与现状

在 neo-story 1029 的更改 ID 窗口，未启用的 base@dev2 的 enhancements/enhancements.json 和 base@123 的 content.json 曾阻断检查。路径仅为首条诊断，实际原因待核实。src/ui/story-editor/identity-actions.ts 将整个目录传给 runtime.openWorkingContentQuery。src/arona-clicker/runtime/runtime.ts 合并配置与 focus，src/data-services/authoring/working-content-query.ts 建索引，content-query.ts 聚合缺口，content-change-plan.ts 在判断候选前即阻断。

## 设计与迁移

- 从正在编辑的确切记录和已生效的配置构造本次检查范围。允许未启用的编辑目标。对同 modName 的原发行版和编辑副本，以目标替代原版形成临时检查选择，保留其他参与的依赖和反向引用来源。不实际切包、不应用草稿、不按剧情 ID 搜全库。无法确定绑定时阻断。限定改名调用方，保留其他查询消费者的语义。
- 仅在已有可写编辑态且属于本次授权修改范围时生成写操作。只读来源只供分析，若必须改写其引用则说明包名、位置并阻断整个计划。不得先尝试写入再回滚。预览和提交均校验记录身份、编辑态、版本与选择有效性，失效须重查。核对旧入口和工作文件入口，禁止绕过服务层权限。
- 范围内仍需完整检查、候选唯一、新 ID 无冲突。保留原始诊断原因并按来源归并，说明后果与处理办法。禁止全局忽略缺口或仅按文件名排除。无旧包迁移。

## 验收

用 npm test 覆盖 tests/engineering-modularization 下 working-content-query、author-editor-history 及新增改名回归。构造上述两个损坏的未选副本、同名原版和未启用编辑目标，确认能预览并提交合法改名，重开后目标与允许的引用一致。加入范围内损坏来源、只读反向引用、新 ID 冲突、确认前切换配置或失去写权，均无部分提交。监测非编辑态写调用为零。通过高级编辑器与 NEO 真实入口复核。

## 施工记录

- 改名入口不再传全目录。Runtime 从已接受启用配置出发，以指定编辑态记录替代同 Mod 正常版本，并按唯一可确认的依赖补足选择；整个过程不改变实际启用集和游戏实例。其余查询消费者保持既有语义。
- 当前工作文件计划只对指定编辑态来源给写权限，其他选定来源参与引用分析，不越包写入。确认时重开报告，核对选择、工作稿身份和实际重写列表；失效重查。未定位权威作者文件不能回退到旧路径。旧非浏览器工作稿及普通发布命令也按同一选择核对，不扫历史副本。
- 保留首条真实解析诊断及来源路径，同原因和位置去重。测试构造两个同 Mod 未选损坏副本、当前启用原版和未启用编辑版，确认改名与 Entry 同一作者修订落盘，不改原版及其他副本；覆盖只读反向引用与配置改变后陈旧计划不写入。
- 定向 npm test（working-content-query、author-editor-history、author-action-receipt）通过；额外旧工作稿及真实 UI 工作声明回归 r1-regressions-working-declarations 8 项通过。项目已有隔离 Chromium 测试使用 ARONA_TEST_CHROME 和 ARONA_TEST_PACK_AUTHORITY=1，确认真实 IndexedDB 中上述改名及关联修订，4 文件合计 37 项通过。
- 浏览器隔离试验打开 Story 入口尚未成功：现有编辑器要求已运行来源且声明投影有效；本任务未扩大浏览实例/目录来源支持。未启用目标的真实存储查询及改名已验证，NEO 改名对话框用户入口留待 1038 联验。未在用户实际包执行修改。负责人待验收。
