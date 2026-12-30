# Task 1206 · 补齐类型化成员修改与领域校验

状态：待验收

## 1. 任务目标与范围

依据成员底表补清当前结构的修改语义。执行规则归引擎，静态声明、缺省、联合分支和引用一致性归数据组织层。

## 2. 当前实现与调查入口

src/engine/contracts、src/data-services/authoring、datapack/working-copy.ts、runtime-editor/create-world-*-edits.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

逐表追到真实命令。针对 Item.sellPrice、useCondition、Spot 等级支付、强化 attachment、配置单例验证缺省新增、清除、集合编辑与分支替换。补齐复用的写入能力；各领域特例交 1217–1222 实现。禁止任意字符串路径写入或以 JSON 文本框代替领域命令。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1205。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

用最小合法声明和完整声明分别验证设值、撤销、清空、非法输入、保存重开。零、false 和缺省独立，修改子项不丢其他项。无浏览器可测试，运行实例不变。

## 6. 工作项

- [x] 补齐类型化成员修改与领域校验，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

待施工。

### 实施检查点（底层接口）
已新增 working-members.ts，受现行 Schema 成员、类型、缺省语义和目标来源/修订限制；Spot 费用单项、配置单例、Item 价格与使用条件、Enhancement 挂载、Tag 父项已建立定向验证。4 项测试通过。其他表内具体语义及真实页面接入尚待 1217–1222，不把通用写入口当作全部消费完成。

后续阶段扩展已接实际消费者：ResourceDefinition 独立身份，StoryDirectory 归属/循环，复合进入效果与事件触发，装备费用/等级、商店分区/库存/报价、掉落/被动池校验，培养曲线，Gacha/主题专业字段等统一使用 typed working member 及精确工作副本写入；复杂领域 UI 范围仍由1217–1222逐项验。最新定向9项合并测试（working-members 与真实普通实体），配置和IAS专业另见各任务。零/false/缺省、非法和兄弟值保留已有正反例。未扩张实体 ID 改名/复制。
