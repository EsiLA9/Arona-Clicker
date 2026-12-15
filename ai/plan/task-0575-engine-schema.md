# Task 0575 · 现行协议生成与旧编辑器退出

状态：待验收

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

- [x] 迁移仍活跃的工具能力及测试。
- [x] 退出旧页面依赖并核对生成产物。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

第一段已将现行结构生成、v2 解码、CLI 和开发夹具切换离开独立页面。生成物从真实 TypeScript 读取嵌套联合，不含时间和绝对路径；v2 清单和声明文件检查不会重复读取字节。CLI 继续支持检查、分组、拆合与不覆盖输出，并从 0561 的只读报告查询、显示缺失依赖或已绑定引用。已删除旧页面 Vite 路由、构建输入、旧 UI/表单/Schema、旧输出分支与重复自动发现 ZIP。新增的扫描仪校准是显式 Init 标签规则，不再依靠已无消费者的两个字段；双区域例补齐现行标签数组。

- 0575 初次联合验证，实际 7 个文件 28/28，含真实开发源与确定性 ZIP、CLI 退出码 2/0/1、拆合往返、无覆盖、0561 文件计划和 0574 差量输入。
- 已将 Base 内置及逐字段分发改从同一个 TypeScript 内容按共享 `declarationOrder` 计算，在当前严格解析和构建两次读回后再发布。保留显式资产映射，新目录两次生成逐字节一致；任意已存在目录与意外文件都不会被覆盖。两个开发测试 ZIP 由受管源再生成，源排除自动发现，实际扫描仪强度为 10→11、相同裸标签的另一来源仍 10，撤销回到 10。
- 在接入显式 Map 调度合同后重新生成，结构明确要求 `executionContractId`；现行 GamePlay B 正例、缺字段和退役值都有真正 ZIP 验证。最新定向套件 7 个文件 30/30 含 Chromium 作者数据重开、Base 分发/内置、对照 Operation、CLI 和来源差量。构建只输出门户和游戏；Chromium 访问 `/game` 显示实际 Story、World 与高级编辑器按钮，旧路径只回一般门户，不再提供独立应用。联合工作流见 0576。

### 退役保护对照

| 旧工具保护 | 现行验证和保留语义 |
| --- | --- |
| 旧生成断言、TABLES 增补、复合 Extra 和判别枚举 | `current-schema.test.ts` 比较两次确定性生成和受管产物，核对完整根字段、严格数字/枚举/Extra，并走真实 v2 ZIP 的精确物理诊断；Extra 的深度、整数和字典键仍由 `src/engine/extra/extra-validate.ts` 处理。旧时间戳、手写投影表与表单分割条均不是作者协议。 |
| 独立模型 / IO 的多表 CRUD、原始副本、撤销与 ZIP | 游戏内分别使用 `PackWorkingCopies` 和 `PackageLibrary`；`author-action-receipt.test.ts`、`author-pack-indexeddb.test.ts`、`author-roundtrip.test.ts` 保留原子写入、同包行/文件修订、撤销、重开和导出证据，`working-content-query.test.ts` 验证实际运行宿主的改名与移动。旧独立模型增行即更改私有内存和任意字段的能力不再是契约。 |
| 定位、反查、重复键与读不到的部分 | `content-link.test.ts`、`content-query.test.ts`、`authoring-project-index.test.ts`、`current-project-layout.test.ts` 检查实际物理位置、唯一入边、覆盖与歧义、缺失依赖、保留坏文件旁的可读声明，以及真实 CLI 和现有产品路径。列表索引不再伪装成全局稳定的导航身份。 |
| 按表/实体/范围移动、显式顺序、目标和资产 | `current-project-layout.test.ts` 从真正的 Addition ZIP 和目录做连续拆分、分组、选合、全合和重开，比较清单顺序、有效实体、未列入清单附属文件、原资产字节；坏输入只读、旧输出参数或冲突目标拒绝。旧的无根布局、隐式吞掉未知属性及输出 v1 不再支持。 |
| 嵌套 Operation Action / SceneAction / Route / Fact、M/N、完成条件 | `current-operation-authoring.test.ts` 将旧 PB24 的六张真实表送入现行 ZIP 与当前 Registry 校验，验证嵌套物理指针、四类丢失声明、越界 M/N、跨 Event 的全局 Location、无进展或退出错误，以及自动角色行动正例。当前的事件运行另由 `engine-vertical/product.test.ts` 验证。无参与者类别的动作不再被视为有效样本；目标为空的购买动作仍保留。 |
| Base 包打包与默认开发发现 | `current-base-export.test.ts` 重新读取两个受管载体并比较两次新目录生成、不覆盖非受管内容；真实扫描仪的 Init 强化只改变自身标签产出，移除恢复。`sync-development-datapacks.mjs` 确保默认扫描唯一发现，不依靠同身份重复 ZIP。 |

关键路径均相对 `tests/engineering-modularization/`，除表中已明确写出的源码路径。历史审计报告仍记录其当时见到的旧工具；不凭历史引用恢复新的第二条运行入口。
