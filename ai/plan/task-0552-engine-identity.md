# Task 0552 · 资源身份、声明位置与写入凭据

状态：已完成

## 1. 任务目标与范围

移动 Story 后仍能找到它，但旧标签绝不能写到占用原位置的新对象。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0533|审查 0533]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

readProject 每次分配 project-N，occurrenceId 由路径和指针组成。createAuthoringProjectIndex 再将 packageRef 映射到 recordId 与 revision。这些键能在一次查询内定位，但重复读取、移动或数组重排都会改变其中一部分。Story 改 ID 还需 planStoryIdentityChange 生成引用补丁，不能当作文件移动。

- `src/data-services/authoring/definition-catalog.ts`，直接引用见 `src/data-services/authoring/authoring-project-index.ts` 第 1 行
- `src/data-services/authoring/story-identity.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 5 行
- `src/data-services/datapack/working-copy.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 12 行

## 3. 目标设计

只定义两种相等关系。逻辑资源按领域种类及其自然键比较，作用域由表规则决定；同一声明还要限定来源记录。在同一来源内有重复键时，没有唯一可写声明。无键坏稿只能用本次文件位置修复。activeStories 和 passiveStories 的查询别名不能让两个同名声明悄悄合一。

读取位置携带记录、相对路径、指针及本次快照身份。写入另外要求预期文件版本、原键与旧值。修订改变时允许只读重新查找，写入必须重新取证。删除再新建同 ID 不能证明身份连续；跨包复制和显式改 ID 返回新地址及变更关系。禁止用路径散列、显示名、数组序号或全项目随机 UUID 解决这个问题。

## 4. 施工方案

让 definition-catalog 负责声明键，authoring-project-index 负责作用域与唯一性结果。迁移 Story 定位和实体打开两个消费者，淘汰新合同外的多套字符串拼键。会话级 project-N 仍可作局部索引，禁止写进新的持久化协议。

## 5. 依赖与施工边界

可独立启动。旧收藏和临时定位无法唯一确认时标为失效，允许用户重选，不保留双键迁移表。0562 负责实际写入，0568 仅复用来源身份，实例号由运行端拥有。

直接后续为 [[ai/plan/task-0553-engine-source|0553]]、[[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0568-engine-effects|0568]]、[[ai/plan/task-0581-ui-document|0581]]。

## 6. 验收标准

同一文件两次读取、同一声明换文件、同包重复键、跨包覆盖分别断言相等关系。移动前创建的编辑请求在原位置被复用后必须拒绝。显式改名能列出待改引用，纯移动不改存档 ID。

定向回归从 `npm test -- tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/entity-document.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 消除两个消费者各自猜测声明身份的逻辑。
- [x] 验证换版、歧义和位置复用时的拒写行为。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。目录按真实表和来源记录分别判重。Story、作者定位和实体面板改用 resolve，取消首项猜测。实体保存检查路径、文件变更修订、键和旧值，同包另一文件的保存仍可继续。测试覆盖重复读取、移动、跨包候选、Entry 别名、替换后恢复同值以及意群重载时旧定位失效。

见[[ai/initiatives/engine-pipeline/source-input|输入边界和复测记录]]。联合回归 23 个测试文件、175 项通过，含实际 Chromium IndexedDB 读写。未切换正式包格式。
