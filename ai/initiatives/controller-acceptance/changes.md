# 四次扩展与一次删除：真实改了哪里（0998）

先在 `87745db9` 做五次独立实验；随后真实读档又暴露了旧回放越过实例的问题。最终复验统一使用修复后的 `9b519d6d389231139e4a4cc0a3d079bdaafef283`，详见各项结果。每次从该提交独立 `git archive` 到临时目录，只共用已安装的依赖，不带入另一次实验或本机未提交原型。正式仓库只保留这份说明和五份补丁，游戏不包含实验按钮、筛选器或删除效果。

## 四次扩展

| 实验 | 真实入口、操作及结果 | 改动成本（不把 import 可达文件当成修改） |
| --- | --- | --- |
| [01 · 普通 Supplies 页](evidence/0998-01-page.patch) | HUD → 设置 → 新页读库存 → 返回；给予两份物品后重进读到新数量。旧按钮无法跳转，返回可以回到 Area。14/14；类型检查通过。 | 新局部页 1，静态 renderer 登记 1，目标类型 1，现有设置入口 1，测试 1。没有空 bind/mount、没有新页面 owner。 |
| [02 · 只看至少两件](evidence/0998-02-filter.patch) | Next 背包启用条件，实际入账让 1→2 后出现，真实使用让 2→1 后消失。清除恢复全部；切 Legacy 后保持选择且可清除。6/6；类型检查通过。 | 数量投影和筛选状态 1，本页事件 1，Next/Legacy 表现各 1，测试 1；通用刷新器不识别新条件。 |
| [03 · 数据包目录观察器](evidence/0998-03-editor.patch) | 工作台打开工具，建立数据包后看到新计数；切 World 注销，切回同一实例重订阅，关闭/销毁均释放。新增真实集成用例 1/1。 | 工具实现 1，工作台组合点登记 1，测试 1。无控制器、路由或通用 DOM 补丁。 |
| [04 · 编辑 Story 附加属性](evidence/0998-04-property.patch) | 真实作者文件的 `extra` 字典通过新增的属性框读写，用 Ribbon 保存，由另一 IndexedDB 连接读取。非法 JSON、非对象、非法嵌套整数被拒绝；两份历史只读，过期节点不能写；回当前版清空并保存，文件确实不再含该字段。新增真实集成用例 1/1。 | 原生文档投影 1、属性展示 1、绑定/校验 1、测试 1；复用已存在的 `extra` 模型，本项不是新增引擎属性或变更 Schema。 |

**结论：** 四次新增都不必修改 `UIController`、`StoryEditorController` 或写一个新总工厂。01 仍有显式页面类型与登记两处成本；02 要服务两种渲染器，就要在两处实际呈现。它们不等于领域逻辑重复。

## 在干净副本复查

在独立临时仓库检出上述提交；逐个 `git apply --check <补丁>`、`git apply <补丁>`。每项都从同一提交重开。Windows npm 命令使用 `npm.cmd`，以下省略扩展名；需要安装本项目常规依赖。不要对正在游戏或正在改原型的目录应用删除实验。

- 01：`npm test -- tests/ui/workspace/extension-supplies.test.ts tests/ui/controller/next-settings-page.test.ts`。
- 02：`npm test -- tests/ui/workspace/extension-inventory-filter.test.ts tests/ui/workspace/next-inventory-integration.test.ts`。
- 03：`npm test -- tests/engineering-modularization/0998-pack-catalog-monitor.test.ts`。
- 04：`npm test -- tests/engineering-modularization/0998-story-extra-property.test.ts`。
- 类型：`node node_modules/typescript/bin/tsc --noEmit`。
