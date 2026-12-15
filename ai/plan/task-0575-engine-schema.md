# Task 0575 · 现行协议生成与旧编辑器退出

状态：待处理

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

定向回归从 `npm test -- tools/datapack-editor/ui/project-layout.test.ts tests/engineering-modularization/authoring-current-format.test.ts` 开始。

## 7. 工作项

- [ ] 迁移仍活跃的工具能力及测试。
- [ ] 退出旧页面依赖并核对生成产物。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
