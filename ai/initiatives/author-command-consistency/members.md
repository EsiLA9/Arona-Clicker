# 成员语义与特殊定位（1353–1355）

基线 c2ed519c（产品承接 cb78ddd9）。本线仅修改 `working-members.ts` 以及对应定向测试，不改变任何页面的输入时机、数据合同、文件归属、持久化队列或正式采用。

## 1353：成员意图及实际入口

| 意图/真实字段 | 实际行为 | 证据 |
|---|---|---|
| 未声明、清除：资源 detailLabel/order、物品 iconPicId | 显示缺省不写；显式 clear 移除属性，清除已缺省返回同修订 | working-members.test.ts |
| 数字 0：资源 order、物品 sellPrice.amount | 保留 0，不当成空值；物品 maxStack 禁止 0、负数、小数及 NaN | working-members.test.ts、neo-entity-member-page.test.ts |
| 布尔 false：Spot.global | 保留 false，无变化不额外建修订 | working-members.test.ts |
| 空串：Item.description、ResourceDefinition.detailLabel | 数据合同允许字符串；成员 set '' 保留属性；普通 NEO 可选 scalar UI 的空白是 clear（scalarValue），必填文本空串不是 clear。没有新设全局空串政策 | working-members.test.ts、neo-entity-pages.ts |
| null | 样本合同均不允许；明确拒绝 null，不能替代 clear | working-members.test.ts |
| 必填 name / label | clear 被 Schema 拒绝，原修订不动 | working-members.test.ts |
| 引用：Item.iconPicId、Tag.parent | 明确设置/清除；Tag.parent 由作者组合校验不存在与循环；不向正式运行索引查询 | working-members.test.ts、neo-entity-member-page.test.ts |
| 半成品输入 | NEO 通常属于 draft.inputs，change/close 保存重新解析及定位；非法值保留原输入；显式放弃才清除 | entity-document.test.ts、neo-entity-member-page.test.ts |
| 同目标冲突与不同字段 | NEO save/close 使用 entityInputConflict 与声明连续性证据；低层成员命令要求当前 copy；不隐含跨字段合并 | entity-document.test.ts、author-editor-history.test.ts |

普通 NEO 发起 `writeNeoMember`，直接操作和 `saveNeoEntityPending` 重放都调用同一入口，校验当前来源/修订后委托 `changeWorkingMember` 或 `changeWorkingResourceMember`。专业输入依然先判断局部草稿及特定业务约束。救援性质的 generic `saveEntity` 有文本解析、多个成员原值及整声明约束，不将该多字段事务拆成多个即时成员写入；它还明确禁止 NEO 输入走旧解析路径。重复的 Schema/域校验应该共享，但不强制把不同入口的文本语义或事务粒度变为一致。

## 1354：定位与冲突

| 文件 | 定位及实际写入边界 |
|---|---|
| working-definitions.ts | 普通 id、表、指针、声明路径，唯一匹配；结构变化及重新创建破坏连续性；字段修改附原字段值 expected 证据；同一份工作修订接受后由 writeFrom 事务保存 |
| resource-definition-working.ts | resourceId 非普通 id；读当前 manifest 声明文件，聚合文件允许多资源；唯一资源、原路径及整行见证，保护其他资源与根字段；writeFrom 保持 CAS |
| entity-setting-working.ts | 单例表名及唯一来源路径，没有虚构 id 或数组指针；现行完整配置比较/写入 |
| working-copy.ts / working-source.ts | 包记录识别工作副本，revision 与对象证明本次读写快照；workingDeclaredFiles 依据当前 manifest，而非磁盘路径或已安装游戏数据；文件/声明世代、叶级修改历史等由现有事务管理 |

新测试证明：同文件其他资源和根字段不被改写；同一快照已接受其他字段后，旧 copy 的不同字段与相同字段均拒绝；无关声明 JSON 损坏时资源定位拒绝且不改变原文件，修正源后可继续；移到另一文件，原路径的立即命令拒绝；即使同 ID 同字节重新出现，旧 copy 仍拒绝。更上层的普通文档草稿已通过迁移、删除重建、撤销/重做历史测试，不假设最新路径上同名声明仍是原目标。

资源目前读取全部声明文件，与普通实体的按目录优化不同。对未声明布局约束的聚合导入（尤其现行 scoped manifest），坏 JSON 可能隐藏另一个相同 resourceId；不能据文件名推测不存在冲突。此处是保守拒绝，不是已证明的误写，保留现行读取范围及整行 CAS，不把普通实体的部分解析容错无条件推广。单例也保持独立语义。

## 1355：复现与整改

新增反例将合法恢复结构 `fieldInputs` 通过真实 `PackWorkingCopies.writeFrom` 受理，普通声明 name 与资源 label 同时存在待修正原文；随后使用两个页面实际委托的成员命令编辑它们。改前 11 项中 10 通过，资源 label 应拒绝但实际接受（断言 expected function to throw 位于 145 行）；普通 name 正确拒绝。该证据证明低层资源命令对恢复记录的保护不一致，并未宣称日常 NEO 文本输入直接生成资源 recovery 或跨页内容被覆盖。

最小修改提取 `changedMember`，对真实普通/资源消费者共同执行同字段恢复保护、set/clear、不允许 undefined set、结构及业务校验。各自仍使用原定位及写入命令。未迁移集合结构、图片二进制、单例存储及多声明改 ID 事务；这些需要原始各自的原子性。拒绝后待修正原文与工作修订不变，不同字段合法更新保留同样的 recovery 内容，flush 后真实冷读仍保留；合法同值不额外建修订。资源仍沿原整行事务，不改变其撤销粒度；普通字段仍使用原来的叶级历史。

### 证据

- 改前：`node node_modules/vitest/vitest.mjs run tests/engineering-modularization/working-members.test.ts` → 10 pass / 1 fail（新 recovery 反例）。
- 改后：`node node_modules/vitest/vitest.mjs run tests/engineering-modularization/working-members.test.ts tests/engineering-modularization/entity-document.test.ts tests/engineering-modularization/author-editor-history.test.ts` → 3 文件 27 项全部通过。三个新增用例覆盖恢复、字段矩阵、地址/修订冲突与重复提交。
- 后续联合回归包含用户入口的 NEO member 页面、文件布局、历史和保存反馈。未对真实个人浏览器资料执行写入；所有样本均为独立内存作者资料。
