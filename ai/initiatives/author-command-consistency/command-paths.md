# 六条实际编辑路径

起点 cb78ddd9。这里的“受理”只代表工作修订已改变，不代表磁盘确认，更不代表游戏已经采用。

| 作者动作 | 输入归属、受理前检查 | 首次改变数据 → 票据、显示与失败 | 分类 / 接下来验证 |
|---|---|---|---|
| Story 在节点右栏改 Click 基数 | NEO 先留在本标签 neoPending；确认实际节点 ID、类型、待修正 nodes、当前作者来源及可写版本 | mutateWorkingNode → planWorkingNodeMutation → StoryDocumentSession.changeWorkingDefinitions；成功产生工作修订、工作会话记录原实例及票据。另挂的 flush.catch 直接发全局提示，和文件状态投影并存 | 节点规划不可省；1350 延迟此处回执，验证离开的实例 |
| Init 默认区域增删 | 新增先点选择器，确认时重读候选、采用来源、许可和修订；移除在点击时核对行下标和 ID | neo-world-defaults / createWorldCommonEdits.editDefaults → editWorkingDefinitions → changeWorkingDefinitions，整组写回默认列表成员 → 原包队列，重新投影；前置拒绝不应改变集合 | 相同成员，不同交互时机；不为整齐而延迟移除 |
| Entity 清除可选成员 | 表单保存或行内提交从可选字段描述构造 clear，并检查当前来源和基线；不是把显示默认值写回 | saveEntity / saveNeoEntityPending → changeWorkingMember（资源类另有 resourceId 定位）→ 作者文件 CAS；被拒绝不应丢弃原输入 | 1353–55 以实际保存后的键存在性和冷读为准 |
| Markdown 改字 | textarea 的原文、输入代次、组字及换行规则属于本实例；保存时核对包、文件世代、会话和修订 | authorMarkdownTool.submit → writeFrom → AuthorViewSave；受理后才清局部原文，关闭只释放观察；未知回执用原票据，拒绝仍可取回原文 | 合理特化，不提前保存组字 |
| Spot 升级费用集合 | 命令含等级、选项 ID 和元素操作，不可视为一个无条件 set | changeSpotUpgradeCost → changedCollection → 成员/定义写入，范围为指定声明的一次修改；重复值及过时行不得替换新对象 | 特化索引和约束，沿用同一工作副本回执 |
| Entry 改 ID | reviewWorkingEntryIdentity 确认时重新检查权限、当前实例、原文件、键冲突及引用 | commitWorkingEntryEdits 组合移除原声明/添加新声明为一次 changeWorkingDefinitions；提交后 readWorkingProject 只在原实例仍有效时跟随新 ID；失败不应移动别的实例 | 原子多声明命令，不循环保存字段 |

**共同下游：** PackWorkingCopies.replace 对作者副本调用原队列 accept。actionTicket 指向确切一次操作；flush 等待该操作的持久化结果。working revision、saved head 和运行采用版本不能互换。较晚的页面回调不拥有修改其他实例的权限。工作文件面板、文档保存状态及其重试读取真实持久化状态；全局提示不是事实来源。
