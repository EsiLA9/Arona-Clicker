# Task 1042 · 剧情结构 · 类型化剧情目录、角色根与子目录校验

状态：待处理

## 目标与交接

依赖 1048-A 的内容清点。向 1043、1044、1048-B 交付各类型的组织对象、合法父子层级、可接纳 Entry 的位置、排序及展示字段。目录只负责组织、说明与界面设计。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/data-services/contracts/story-directory.ts 同时允许路径、手工父目录和自动角色目录。registry/story-directory-validation.ts 的 validateStoryDirectories 与 validateStoryDirectoryPlacements 分别检查建树和入口位置。registry/registry.ts、authoring/story-directory-references.ts、authoring/reference-index.ts 和 datapack/project-layout.ts 仍读取旧身份。

## 施工要求

1. 由 TS 固定支持的类型。以 Main、Location、Affection、Club、Work 为候选，按实际需求分期；优先覆盖 Base 与好感。每个 Init 下提供类型根，移除正文根和按激活形式设置的被动根。列明每类可用层级、父级、成员限制和合法引用对象。Main 可设篇章，Location 可绑定区域或设施。目录不持有唤起门槛。
2. Affection 的直接位置是同 Init 下的 CharacterVariant。使用完整变体 ID，禁止 Character、显示名、等级或包装实体替代。即使零条 storyDirectories 声明，角色直属位置仍可解析。允许直接接纳多个 Entry，角色下也允许作者建立可接纳入口的子目录。子目录必须明确归属该变体或同一分支的合法父级。不得生成等级层。
3. 自建目录沿用 storyDirectories。必填稳定 Mod-type-id、initId、类型、层级角色、父引用、名称。可附简介、封面、主题、排列、公开与外部接纳设置。层级角色由类型规定，显示深度由父链计算。先收齐再解父链。校验同 Init、类型、组织对象、父级权限和跨包依赖，诊断带来源与指针。
4. 索引提供按类型、宿主、层级定位及合法成员查询。路径仅用于展示。空目录和同名不同 ID 合法。移动后复核整棵子树和已有成员，不得借移动替入口改变唤起参数。
5. 清除旧路径、自动角色包装声明和 Story.directoryId。索引区分系统根、实体锚点和作者目录，不将锚点伪装为可改名或删除的作者实体。给引用服务提供真实字段位置。

### 目录默认参数

按类型列出必填身份、创建建议、展示缺省和允许覆盖项。自建目录建议完整 ID、当前 Init、所选母目录和唯一合法层级；有歧义时显式选择。普通同级排序优先级缺省 0，同值按稳定 ID 排列。角色直属缺省读取变体名称与头像，显式目录使用自身名称。简介可省略，封面、渐变、图标、排列及未发现时的表现沿用适用的类型规则，受揭示限制。只为已支持的表现保存覆盖值，无需新增通用主题系统。

验收时更改变体名称或头像，未覆盖的展示跟随更新，已覆盖项保留，清除后恢复继承。目录不持有玩法条件树，不得将未发现时的展示策略当作解锁资格。

## 验收与证据

- 平铺 JSON 中将子项排在父项前仍正确建树。重排数组、拆文件和变更 ZIP 文件夹，目录 ID、父链和稳定顺序完全相同。
- 自环、三节点环、错误层级、错误根、跨 Init、非法跨变体挂载和重复 ID 均失败。两个 Mod 同名目录不合并。
- 星野和星野（泳装）拥有独立角色位置。同一角色下多个等级的入口直接并列，自建子目录和直属入口共存。不创建等级节点或复制变体。
- 显式空目录导出再导入仍存在，旧路径字段明确报错。

通过 npm test 运行 current-schema.test.ts、authoring-current-format.test.ts、story-directory-mount.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

### 联切补充 · 正式目录索引

首批实现 Main、Side（小故事）、Affection。Side 根下显式声明 group，可直接接纳 Entry，首批不再嵌套。各 Init 分别声明自己的组，日常是组名，不新增 Random 根。Main 仅 part 下的 chapter 接纳，Affection 允许变体直属和同变体子目录。其余候选类型不生成空壳。用同一索引完成导入校验、正式 Registry 构建、位置查询与目录读模型，移除随机入口一律拒绝的分支。

用正式包加载验证正反样例，覆盖同名跨 Init 分组、跨包未授权挂载、错误层级和移动导致成员失效。不能仅凭直接调用 buildStoryOrganization 的单元测试交付。

## 施工记录

已完成新目录领域规则独立实现（src/data-services/contracts/story-organization.ts、registry/story-organization.ts），只确认 Main 根/篇/章、Affection 根/变体锚点/可选自建子目录。Main 采用篇与章两级，当前 Main 样例均在章下；Affection 子目录按稳定 ID 递归。作者目录父级仍限本 Mod，跨包 Init/角色及入口必须具有已有依赖；外包入口需显式接受。不生成角色目录记录、等级节点或反向成员表。保留实际继承方法与显式 0/false。legalPositions 与 selectPosition 共用候选规则：好感默认直属，唯一 Main 章自动定位，多章无选择时明确提示，不替作者猜。

独立回归覆盖零声明自动归属、同名跨包、父项后声明、顺序、循环、非法 Init/变体/层级、旧路径字段拒绝。5 套件 21 项通过，类型检查通过。尚未接入正式 Registry、作者稿与 Schema；待 1041 相关项获准并裁定日常/随机/小故事组织位置后，联合替换旧契约，不建立双读。任务整体未结项。
