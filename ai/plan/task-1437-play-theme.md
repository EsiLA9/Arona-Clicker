# Task 1437 · U02-02 整套换色与语义微调共用推导

状态：待验收

## 1. 任务目标与范围

同一套夜间配色既可临时应用，也可成为派生主题。

## 2. 当前实现

src/engine/theme-next/scheme.ts 有 resolveScheme 和 applyRolePatch；src/arona-clicker/contracts/presentation/theme-input.ts 区分原始输入和编译内容。

## 3. 目标设计

按 U02 顺序先展开主题、选有效色板和显式角色，再推导依赖色。结构色改动必须重算依赖，末端组件微调才可用局部补丁。缺锚色用标准推导，固定字面色有来源。

## 4. 施工方案

抽出一条共享纯函数供游戏、NEO 和主题实验室调用。先用显著蓝红差异夹具锁定边线、阴影、气泡、hover、disabled，再移除重复决策。

## 5. 依赖与施工边界

依赖 1436、1433。不在 CSS 上二次滤色，不新增平行算法。 共同裁定见 [[ai/initiatives/play-theme/README|U02]]。

先验证新色板自身的有效槽引用。继承来的槽引用仅按明确且唯一的语义角色映射，禁止用顺序、同名猜测、色值近似或旧锚色补缺。缺失或歧义时定位主题、表面与槽，拒绝无效派生发布。测试换序换 ID、缺槽、同角色歧义和固定字面色不变。

## 6. 验收标准

扩展 tests/engine/theme-next/scheme.test.ts 和 tests/ui/theme/next-theme-cascade.test.ts。同一基底纯换色与派生输出逐角色相同；先改强调再整套换色无残留；缺槽报告具体来源，表面图片和形状不变。

## 7. 工作项

- [ ] 抽出一条共享纯函数供游戏、NEO 和主题实验室调用。
- [ ] 同一基底纯换色与派生输出逐角色相同；先改强调再整套换色无残留；缺槽报告具体来源，表面图片和形状不变。
- [ ] 记录改动入口、验证证据、未验项和下一步。

## 8. 施工记录

replaceThemeColor 与 applyPlayTheme 共享纯解析，根色板/例外清除；明确语义 slot 映射，保留字面色。新增纯测试；尚待复杂场景槽与真实预览逐角色联验。

本阶段 7 个相关测试文件 59 项通过；此前 Schema/作者格式 2 文件 9 项通过，组件输入与局部挂载 3 文件 47 项通过。待后续补齐工作项与联验，未代替负责人验收。

- 后续专项复验：换色检查 新色板 paletteDocumentIssues 并按实际编译 ID 对旧 slots/新 paletteV2 同一语义角色重新绑定；明确错误／不存在的槽拒绝采用。现有图层、背景与固定字面色保留。play-theme.test.ts 4 项通过。

- 续工闭环：NEO 快速取色候选使用 replaceThemeColor（与实际派生、临时应用相同），无手写另一路色板剥离；无语义映射时预览报错并禁用确认。真实 compileContentTheme + resolveScheme + RecipeDraft.compare 对显著蓝红全体语义色、各控件态、固定局部字面色及原背景对照通过。既有主题实验室的局部 recipe anchor 调整不是整套替换，保留其原有用途与交互。
