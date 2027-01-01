# Task 1432 · U01-01 统一稀疏表现声明与引用边界

状态：待处理

## 1. 任务目标与范围

无配置直接运行，局部隐藏 HUD 不需要新建实体。

## 2. 当前实现

src/engine/types/theme.ts 的 PresentationDef、PanelPresentationDef 与 src/data-services/contracts/color.ts 已存在，先查实际读取者和包内使用量。

## 3. 目标设计

Area、Init 使用独立可选字段 playPresentation。旧实体 presentation 保留名称、描述、可选表现及选中状态，Theme.presentation 保留表面声明，Story setPresentation 仍走原动作。禁止别名读写、覆盖或批量迁移以上字段。View 只共享声明，不可再引用 View。按宿主限定可写槽，未实现的玩法禁止进入正式作者枚举。

## 4. 施工方案

列出旧字段到唯一读取点的映射。先接 Area、Init 现有输入及独立 View。剧情继续读取 StoryThemeValue，不新增剧情侧 playPresentation 或请求 Schema。新字段串通导入、链接、反向引用、改 ID、导出和生成 Schema。逐项随后续实现开放字段。

## 5. 依赖与施工边界

起点。保留旧包未声明时的行为，禁止批量写默认值。 共同裁定见 [[ai/initiatives/play-view/README|U01]]。

## 6. 验收标准

同一 Area 同时具有旧表现选项和新界面配置，切换旧选项后名称描述照常生效。新字段保存、删除、重新导入均不改变旧选项、Theme 表面与剧情动作。

最小合法 Area 往返无新增默认字段；两个宿主引用同一 View，改 ID 均更新；未知槽、非法 kind、嵌套 viewId 和缺引用均定位到包、宿主及字段。

## 7. 工作项

- [ ] 列出旧字段到唯一读取点的映射。
- [ ] 最小合法 Area 往返无新增默认字段；两个宿主引用同一 View，改 ID 均更新；未知槽、非法 kind、嵌套 viewId 和缺引用均定位到包、宿主及字段。
- [ ] 记录改动入口、验证证据、未验项和下一步。

## 8. 施工记录

已实现独立 playPresentation + View 的实体声明、表、文件布局、Registry、只读门面、Schema 与引用规则；旧 presentation/Theme 字段未改变。结构/缺引用用 play-view.test.ts 验证；尚缺双宿主通过真实改 ID、完整编辑发行往返专项。

本阶段 7 个相关测试文件 59 项通过；此前 Schema/作者格式 2 文件 9 项通过，组件输入与局部挂载 3 文件 47 项通过。待后续补齐工作项与联验，未代替负责人验收。

- 后续专项复验：补充共用实际作者改名：沿原 ContentChangePlan 和复用的身份审查窗，既有 View/Theme 可改 ID、保留文件位置；同一工作副本中 Area 与 Init 的 View 引用一次性改写，working-content-query 专项通过；Edge 实际 View 改名、重新打开及保存成功。
