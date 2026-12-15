# Task 0575 · 现行协议生成与旧编辑器退出

状态：进行中

## 1. 任务目标与范围

构建和测试不再依赖废弃页面的运行环境。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0543|审查 0543]]。

## 2. 当前实现

当前协议生成和部分测试仍位于 tools/datapack-editor，Base 有独立序列化文本比对脚本。

- `scripts/gen-engine-schema.mjs`
- `scripts/sync-base-datapack-bundle.mjs`
- `src/data-services/authoring/content-policies.ts`，直接引用见 `src/data-services/authoring/content-policy.ts`

## 3. 目标设计

为每项字段、枚举、资源规则和产物指定唯一维护源、生成命令和消费者。静态 Schema 描述结构，跨声明合法性仍由编译器负责。

把仍被游戏、CLI 和测试使用的无界面能力移到合适的现行归属。静态入口、构建命令、脚本、测试和说明一起清点；只读历史保持原样。

## 4. 施工方案

删除无消费者的旧页面接线、只服务旧格式的生成分支和重复字段表。重新生成受管产物，禁止手改。0558 负责包协议切换，此处只核销工程依赖。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0558-engine-compile|0558]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

从无旧页面的受控副本连续生成两次无漂移。Base 源与产物一致，现行入口导入发行往返，非法字段从生成约束或真实领域检查稳定拒绝。

定向回归从 `npm test -- tests/engineering-modularization/current-project-layout.test.ts tests/engineering-modularization/current-schema.test.ts tests/engineering-modularization/authoring-current-format.test.ts` 开始。

## 7. 工作项

- [ ] 迁移仍活跃的工具能力及测试。
- [ ] 退出旧页面依赖并核对生成产物。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

第一段已将现行结构生成、v2 解码、CLI 和开发夹具切换离开独立页面。生成物从真实 TypeScript 读取嵌套联合，不含时间和绝对路径；v2 清单和声明文件检查不会重复读取字节。CLI 继续支持检查、分组、拆合与不覆盖输出，并从 0561 的只读报告查询、显示缺失依赖或已绑定引用。已删除旧页面 Vite 路由、构建输入、旧 UI/表单/Schema、旧输出分支与重复自动发现 ZIP。新增的扫描仪校准是显式 Init 标签规则，不再依靠已无消费者的两个字段；双区域例补齐现行标签数组。

- 0575 初次联合验证，实际 7 个文件 28/28，含真实开发源与确定性 ZIP、CLI 退出码 2/0/1、拆合往返、无覆盖、0561 文件计划和 0574 差量输入。
- 待独立验收：Base 两份产物与同一排序所有者，量化入口和浏览器，关联后续 0576。
