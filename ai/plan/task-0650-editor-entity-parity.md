# Task 0650 · 高级编辑器全实体只读、引用跳转与 Navi 接入调查

状态：进行中

## 1. 任务目标与范围

归属 [[ai/initiatives/editor-content-versions/README|高级编辑器统一内容寻址、三版本选择与引擎预备]]。按 2026-12-19 负责人补充意见修订。覆盖全部高级编辑器数据实体。上一大版本、上次可运行均只读。当前编辑仍按已有权限工作，即使尚未应用到游戏。版本选择与游戏装载状态独立。允许不同版本有不同布局、信息量和控件，差异说明用途即可。

| 分区 | 表键 |
| --- | --- |
| 数据包 | gearConfig、characterPersistConfig、affectionConfig、extras |
| 剧情 | stories、activeStories、passiveStories、passivePools、storyDirectories |
| IAS | inits、areas、spots、areaMaps、maps |
| 角色 | characters、characterVariants、charaProfiles、cultivateCurves、gears、favoriteItems、uniqueWeapons、traits |
| 物资 | items、dropTables、shops、gachaPools |
| 规则 | enhancements、triggerDefs、affectorPacks、funcletDefs、milestones、milestoneListeners、achievements |
| 行动 | operationEvents、operationLocations、operationActions、studentOperationProfiles、operationStrategyProfiles、operationCardPools |
| 表现 | pics、resourceDefinitions、tags、colorGroups、colorEquipments、themeDesigns |

## 2. 当前实现与调查结论

基线 5f0cadc6。下列路径相对 src/ui/。对照数据解析器 fragment-parser.ts、workspace/entity-routes.ts 和 entity-document.ts，41 个列表表键中 34 个有通用字段定义，7 个走专用表面，另有 3 个单例和 extras。路由覆盖不等于每个字段都已有选择服务。按实际入口追查，同一表兼有专用操作和通用表单时都纳入。纯文件工具沿用文件级权限。

| 入口 | 已核实的实现与差异 | 判定或需核实处 |
| --- | --- | --- |
| Story、主动和被动入口 | story-editor/controller.ts 以 canWrite 和 readOnlyReason 控制编辑。view.ts 的起始、移动共用 scene-view.ts | 起始和移动场景不追加独立 ID 按钮。保留单击查看，双击应用索引目标主题，失效 ID 仍可读 |
| 剧情目录 | story-editor/directory-management.ts 对上级、角色、封面和主题提供历史引用 | 只读时以链接代替选择器合理。手动目录与路径目录的操作权限分别核对 |
| Init、Area、Spot | runtime-editor/world-browser.ts 单独投影选中声明，children 为空，引用交由 worldVersionReference | 避免把当前子项混成历史数据。勿为外观补入当前子项。区域图和玩法地图另有通用表单 |
| 通用实体 | workspace/entity-workbench.ts 以 writable 和 canWrite 守护写入，历史字段预览独立。只读时不查当前索引的入出边，转而展示显式字段。配色装备不取当前配色组预览 | 防止误报当前关系。显式跳转只覆盖手列字段和部分 entries、avatars，不能视作完整引用集。需实查嵌套项和同名字段 |
| 配置与扩展值 | workspace/entity-settings.ts 历史态禁用打开源文件并跳过编辑绑定 | 现有入口可进入写文件流程，允许禁用。将来若提供纯查看，分开授权 |
| 公共导航 | workspace/author-semantic-reference.ts 将代次、表集和 ID 交给 controller/controller.ts，点击时复核代次、重新解析并按 owner 打开 | 源版本保存原始引用，目标按自己的模式打开。渲染时已区分缺失和歧义，点击时失效仍合并为“无法打开引用目标”，应按原因提示 |

## 3. 目标设计

只读限制覆盖表单、内嵌列表、拖放、批量命令、快捷操作、打开后再切版的弹窗和迟到写回。允许复制、展开、查找、预览及已有跳转。操作当前稿前重验活动实例、版本与写权限。切版保留未提交输入。明确确认回退是独立操作。引用缺失保留 ID，提示目标不存在，原标签与原值不动。歧义不猜选，失效事件不写入。合法目标打开失败单独反馈。

### Navi 可行性与障碍

editor-author-property 在 css/editor-workspace.css 是纵向布局类。可复用外观，不能让输入元素承担所有数据和动作。未来可让字段输入、模态窗、只读卡片和其他组件读取同一份解析结果，分别决定是否允许浏览、选用与清空。以下为接入记录，本次不建设新框架。

- story-editor/reference-navi.ts 的 referenceChoices 读 select 或 datalist，过滤空值并按 value 去重。不同来源同 ID 会丢失身份，未设置也不能等同于不存在。候选应携带来源、类型、键和必要的出现位置，保留原字段序列化契约。确认时若无法唯一表达目标，应拒绝写回并说明原因。
- workspace/author-navi.ts 和 story-editor/linked-story-navi.ts 已有依赖范围、冲突、目录位置和搜索。可浏览不代表可选用。输入中的检索文本、预览候选和确认值应独立，取消不写。不能从最终 ID 反推来源或把树位置当声明身份。
- story-editor/local-flag-navi.ts 选用返回名称与作用域，跳转还可定位节点。resourceDefinitions 用 resourceId，配置按配置键，Entry 可跨两张表。单一字符串回调无法无损覆盖。必填、可空、软引用允许保留未知值、强引用必须解析等沿用字段约束，区分允许保留和允许新增。
- story-editor/condition-reference-navi.ts 部分元数据读运行 Registry，scene-view.ts 名称与主题另查 candidates，点击则按来源 resolveReference。需用尚未采用的改名、同 ID 跨包与目标消失验证显示和跳转是否一致。区分历史原值、当前可达目标和运行时回退，不让展示组件自行拼来源。
- workspace/entity-workbench.ts 的手列跳转与索引关系分开。不同组件不能靠扫描 DOM 推断字段语义。没有声明目标的局部键、内嵌值和文件引用记录各自定位与写回方式，不强行转为全局声明。无写入宿主时仍能独立读取名称、状态与可执行动作。

## 4. 施工方案

从注册表和实际工具入口对账。按共享处理路径成组记录覆盖表键、读源、写入口、引用解析和例外。先复现越权或失效提示，再在现有权限与解析入口修复。发现独有旁路时补专项用例。将有意差异、缺失能力、需要新增数据契约的障碍分别记录，注明受影响字段、场景和原因。

## 5. 依赖与施工边界

复用 0637、0647–0649 的寻址、偏好和有效关系。保留正常引用助手。禁止用隐藏按钮掩盖越权，禁止为了相似度重做模板、全量补齐历史反向索引或提前迁移全部 Navi。暂不增加版本体系或修改包格式。

## 6. 验收标准

- 全表有归属，新增类型重新核对。共享实现可合并举证。每条独立写入与导航路径选代表实操，异常分支单独补测。无需逐表截图、像素对齐或三乘三穷举。
- 从 /game 高级编辑器切入两种只读状态，尝试修改和一次跨切版旧回调，核对当前稿、文件修订、撤销历史不变。返回当前后能正常编辑。确认历史不可用时不会借当前值写入。
- 验证 Story 场景卡的主题交互。通用实体关联和专用跳转入口在目标可达时正常打开并返回。目标初始缺失、展示后删除、同名歧义时保留原值并给出相应反馈。记录确有必要的展示差异。
- Navi 障碍须说明当前实现为何丢信息或无法复用、涉及哪类字段、后续最小改动。区分源码推断、已测行为与尚未验证的风险。

## 7. 工作项

- [x] 对照实体表与主要处理路径，记录现有差异及 Navi 障碍。
- [ ] 补查独立写入路径和失效提示，按实际问题修复。
- [ ] 浏览器复验代表场景并补回归，记录例外及遗留风险。

## 8. 施工记录

### Story 组件复用记录

| 组件或能力 | 现有入口 | 后续复用约定 |
| --- | --- | --- |
| 起始与移动场景卡 | story-editor/scene-view.ts 的 renderStoryEditorScene | 输入区域或角色通讯录引用。卡面展示名称和主题，起始卡单击查看剧情属性。找不到时原位保留 ID。不要在卡片下再拼裸 ID 按钮 |
| 场景目标解析 | storyEditorSceneTarget | 显示和互动共用同一解析。先查作者索引，工作命名空间内缺失或冲突不得借运行数据冒充。未来 Navi 的展示端可复用这项语义 |
| 双击应用编辑器主题 | story-editor/controller.ts 的 applySceneTheme | 按卡片正在展示的类型和 ID 查目标，仅更新编辑器外观。普通与只读视图共用动作，分别管理绑定寿命。主题操作不写声明，也不代替 Navi 的选择或跳转 |

2026-12-19 · 立项调查。npm test -- author-version-provider-targets author-navi author-linked-story-navi author-world-entity-sources 通过 4 套 11 项，覆盖路由、配置与目录三态、World 与通用实体、候选范围和关联剧情选择。未进行全实体浏览器验收。未改产品实现。


2026-12-19 · Story 场景首修。复现旧校舍多余 ID 按钮，移除场景卡后的独立引用，接通只读双击。当前稿改为废弃泳池，两种历史版本保留旧校舍。核对三态名称、主题调用一次、工作副本不变。npm test -- author-version-provider-targets r1-regressions-story-forms author-world-entity-sources 通过 3 套 13 项，tsc --noEmit 通过。DOM 回归，未做真机鼠标复验。
