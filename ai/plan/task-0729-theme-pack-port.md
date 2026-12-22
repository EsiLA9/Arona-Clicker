# Task 0729 · 转写基础包配色、Init 与 Area 表现

状态：待验收

## 1. 任务目标与范围

让当前基础包完整走新模型，同时保留 Legacy 可用的对照输入。

归属 [[ai/initiatives/theme-proof/README|Theme V · 现有主题转写与手动验收]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

datapack/base@1.0.3/content 下 colorGroups.json 有 26 组，inits.json 有 6 个主题，areas.json 有 15 个区域，其中 9 个声明主题。夏莱主厅有三张图片，展示 Init 设有渐变和按钮表现，主题实验室 Area 只给图片。

当前 withGroup 只转颜色，图层仍交旧 Runtime。next-surface.test.ts 只查磁盘样例的个别角色。

## 3. 目标设计

建立从真实已采用版本到 ThemeSpec 的唯一转换。按包版本、实体类型、实体 ID、字段路径记录 provenance。slot、tokens、nodes、背景、变体、面板、宿主状态、组件资源和装饰逐项映射。节点覆盖同名 token，保留冲突诊断及原始值。

声明转换函数 compileContentTheme(raw, owner, revision) 返回 spec、issues、fieldMap，fieldMap 每行包含源 JSON 路径、目标路径、转换规则及冲突胜方。仅允许在内容适配层读旧 ThemeDef、ColorGroupDef、StoredCustomTheme 数据。若旧内容出现 var()，只解析登记过的角色别名，不能调用浏览器或旧主题服务取值。无法表达的行为需明确报错和定位，不能把旧 View 装进扩展字段。

## 4. 施工方案

在加载和草稿变更边界转换，按实际修订失效。生成逐字段清单，分类为直接转写、派生、缺省、拒绝。任何未解释的丢失均失败。保留旧声明供对照。持久化变动遵守 schema-sync。

## 5. 依赖与施工边界

0720 和表面声明类型就绪后即可做，向 0727 提供只读转换，不依赖 UI 完成。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

从实际加载版本枚举全部 ID。对基础包 26 组、6 Init、15 Area 与变体核对主色、有效层序、按钮状态和资源。另用同 ID 不同包修订验证缓存失效。追加扩展包不依赖固定数量判成功。

按真实加载清单逐 ID 比对，当前 26 组、6 Init、15 Area 全有结果。逐项列明手工转写、自动派生和缺省来源。验证夏莱主厅图层、实验室按钮、六个无主题 Area 及返回旧版。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 包声明与加载接线
- [x] 逐 ID 核对及选择页回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 选择运行时转写，读取当前包原始声明，保留原包和存档格式，未改 Schema。next-surface.test.ts 从磁盘逐项查验 26 色组、6 Init 和 15 Area。浏览器另遍历实际加载的区域预览。未做每个场景的逐像素比对。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。


本轮云端施工（0729）：`next-theme-content.ts` 是旧声明进入 Next 的内容边界；颜色槽、角色、节点优先、画布、变体、宿主状态、几何、装饰、组件均进入声明或有路径的诊断。Registry 在采用、合并和清空过程中记录真实 modName/version，非依据 ID 前缀猜测拥有者；转写输出保存 fieldMap、raw 及同名冲突胜方；声明覆盖变化后重新产生 revision。新 V2 槽按稳定 ID 转写，旧色板位置仅作本次修订的临时标识；作者色组草稿与现行组同 ID 时在候选内隔离。当前发行基础包 26 组、6 Init、15 Area、各背景变体验证通过；真实 Registry 加载后遍历每个 Area 核对所属 Init 与 pack 版本、无未解释的非法图层。命令 `npm test -- tests/engine/theme/next-source.test.ts tests/engine/theme/user-theme-service.test.ts`（2 文件 15 项通过）。还需 0728/0730 的实际 UI 消费、扩展包与浏览器逐图层验证。未替负责人完成审美验收。

专项证据：`NEXT_THEME_WRITE_MATRIX=1 npm test -- tests/engine/theme/next-source.test.ts`（1 文件 5 项通过）。初次矩阵测试因未开角色库存时 roster 缺省导致测试夹具抛错；按实际空状态修正，随后全部通过。83 个选源/定义场景，27 色组（包含 proof@2.0.0 扩展组）、26 Init 背景变体、15 区域与 15 条上下文/生命周期决策。机器可读证据存于 ai/initiatives/theme-proof/content-source-matrix.json（fieldIds 按 fields 数组定位原始字段、目标、规则和冲突）；输出可从上述命令重建。该证据不宣称真实浏览器运行。
进一步用真实发行图片路径的注册夹具（本地文件存在性验证，不声称浏览器读像素）执行矩阵中的 591 项宿主状态解析、681 层结果检查。未产生图层几何、图层顺序或资产缺失异常。图层位置从历史 CSS 百分比统一转换为 0～1；矩阵保存实际 stack 与样本可信度。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：content-source-matrix.json 列出 83 个登记样本与 1,404 个可追溯字段（含扩展案例）。校验以实际采用的 Registry 为准，另对注册修订失效、同名覆盖和无声明回退做反例。办公室的三张图片实际可见，资料室与天台用真实区域移动检查。
