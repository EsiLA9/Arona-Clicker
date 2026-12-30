# Task 1221 · 重建配置、文本、诊断与专用工具

状态：待验收

## 1. 任务目标与范围

按当前用途重建演出预览与返回、包管理、配置、Markdown、诊断定位、目录操作和来源重试。旧 Ribbon 或临时工具不自动成为需求。

## 2. 当前实现与调查入口

story-editor/document-projection.ts 的 preview 例外、workspace/editor-datapack-management.ts、datapack-actions.ts 和 registerTool 调用方。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

三类配置按单例接入各自校验和原子提交。Markdown 独立文本编辑与保存；诊断按文件与字段定位；目录区分文件管理和剧情归属。预览走真实演出。保留必要操作，过时命令与重复入口直接退出。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

逐表落实底表中的工具组合。对可选字段验证从无到有及移除，集合要能定位单项、增删和按语义排序，分支切换先校验完整候选再原子提交。无法确认的业务语义标为待裁定，不伪造写入口。提交已实现、需补命令、只读及放弃项清单。

## 4. 依赖与施工边界

前置与协作要求为1216。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

未采用包可编辑配置及文本，失败保留当前稿。预览结束回原实例，来源不可用可重试。包管理的 classic 分类与玩家 NEXT 不受影响。

## 6. 工作项

- [x] 重建配置、文本、诊断与专用工具，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

配置、作者 Markdown、维护诊断、来源错误重试接入 NEO。实际 Edge affinityConfig 在未采用作者副本：-2 无写；7 保存到 r1 且界面更新；清除 r2，零 pageerror。配置2文件5项通过。Markdown实际 Chrome 未采用包持久保存、baseline 只读与待提交保护、模拟失败保留输入、返回原实例已验证。试播发现旧 runtime lease 假定作者包已采用，正在按真实作者来源与依赖修复；尚未宣告 UI 试播及三份配置全量实机通过。


追加真实隔离验证（Chrome）：neo-markdown-preview.test.ts 1项端到端通过，未采用作者包 Markdown 经真实 picker、编辑提交、baseline只读、模拟保存失败输入保留、返回原实例；未采用作者 Base 及其未采用唯一依赖 C 可隔离试播；实际 NEO Story 入口退出返回同一实例，采用组合和玩家状态均未改变。修复旧 trial lease 必须已采用以及投影时过早捕获 AuthorFileView 的时机。adoption-atomicity 26 项通过。Edge 三份配置实际编辑、清除，Gear历史禁写；另一个同Mod 未采用作者包修改 chatRead，运行及已采用工作副本不变。来源/目录工具与完整负例最终仍需验收。

第二检查点（2026-12-30）：新增真实未采用 Entry 失败重试、同实例来源坏文件/恢复、真实维护诊断定位；已有三配置与Markdown/试播证据，完整目录维护/跨工具组合未全验。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：真实 Chrome 两个综合测试通过：未采用包原件历史、设备资源预览/物理创建/运行 ZIP/Navi，单声明历史不覆盖同文件另一稿、非法/失败重试，包管理→诊断→Markdown物理移动→同实例返回；保留仍有实际作用的原文件工具。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
