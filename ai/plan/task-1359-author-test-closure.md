# Task 1359 · 迁移工作台恢复、采用与包管理场景

状态：待验收

## 1. 任务目标与范围

恢复正式工作台冷启动和重新打开的回归保护，令接口漂移能被类型检查发现。

## 2. 当前实现

浏览器入口在 esbuild stdin 字符串中。核对 restoreStartupSurface、openStoryEditor、browseInstances、storyEditor、activePackManagementSelection、activateEditorBrowseInstance 以及后续 dispatchEditorResource 等调用。

## 3. 目标设计

将实际入口放在 tests 下纳入 tsconfig 的浏览器侧 TS 模块，使用现有打包方式加载。Node 仅管理启动、隔离与结果。逐个查 EditorApplication、导航服务和仍属于 UIController 的能力。

## 4. 施工方案

先重放首次打开、固定包记录、切 Story、关停和重载，核实活动实例、标签、选择及来源。再验证 A→B、未采用副本拒绝、旧请求失效、包草案与设备预设。按正式采用前后分别取快照。

## 5. 依赖与施工边界

依赖 1358。与 1360 共用原文件，顺序修改。不得统一前缀替换、添加旧别名、any 绕过类型或恢复旧 UI。 遵循 [[ai/initiatives/author-test-closure/README|专题约定]]。

## 6. 验收标准

迁移的入口由 tsc 覆盖，能单独运行并定位第一条失败。用隔离浏览器核实冷恢复、来源拒绝与合法成功。保留实际重启边界，不能用进程内对象冒充恢复。

## 7. 工作项

- [x] 恢复正式工作台冷启动和重新打开的回归保护，令接口漂移能被类型检查发现
- [x] 回写修订、实际验证、未验项与后续去向

## 8. 施工记录

已迁移工作台真的 location.reload（当前 EditorApplication 所属入口）、Base、作用域、设施、改名及本地副本删除六个独立类型化模块；同名未采用坏包被拒，实际字节无变化；采用后打开工作文件。正式原生库构造、隔离临时 Runtime 的加载范围行为均核实。Edge 6/6 实际通过（.test-artifacts/1360-workbench-modern.log）。
