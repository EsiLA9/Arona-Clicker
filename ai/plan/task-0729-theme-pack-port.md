# Task 0729 · 转写基础包配色、Init 与 Area 表现

状态：待处理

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

- [ ] 包声明与加载接线
- [ ] 逐 ID 核对及选择页回归
- [ ] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

复审返工待施工。下列为 31bdf0fa 时的原型记录，仅作复现依据，不代表本轮验收通过。

523de452 · 选择运行时转写，读取当前包原始声明，保留原包和存档格式，未改 Schema。next-surface.test.ts 从磁盘逐项查验 26 色组、6 Init 和 15 Area。浏览器另遍历实际加载的区域预览。未做每个场景的逐像素比对。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。
