# Task 0556 · 局部分析、引用需求与诊断

状态：已完成

## 1. 任务目标与范围

同一条内容错误在表单、检查和发行时定位到同一个原始字段。归属 [[ai/initiatives/engine-pipeline/README|引擎建设]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

按 [[ai/initiatives/engine-pipeline/content-build|开发期构建规格]] 交付。可以直接修改内部接口和受控样本，旧版行为仅在代表当前需求时保留。

## 2. 当前实现

ProjectDiagnostic 以 message 和来源点为主，分片、实体布局、Story Entry、Registry 及表单各自可能抛错。现有 validateStoryEntryActivation 同时区分分区和草稿条件。仅将入口改成同一个函数仍可能产生重复或矛盾结论。

- `src/data-services/authoring/content-policies.ts`，直接引用见 `src/data-services/authoring/content-policy.ts` 第 4 行
- `src/data-services/registry/registry-validate.ts`，直接引用见 `src/data-services/registry/registry.ts` 第 51 行
- `src/data-services/datapack/project-layout.ts`

## 3. 目标设计

让领域规则读取局部声明，返回规范值、未绑定引用需求和诊断。引用需求含来源位置、关系、目标种类、键、作用域与确定性。局部规则可以判断字段是否必填、格式和枚举是否合法，不能在尚未收齐依赖时判缺失。保留判定与输入模式之间真实的差异。

诊断至少含规则码、阶段、严重度、阻断对象、主位置、关联位置、参数和请求身份。重复声明指向两处，语法失败不派生几十个缺字段错误。坏文件不阻止独立文件检查。按稳定位置和规则码排序，按根因去重，不依据中文错误文本识别业务类型。

## 4. 施工方案

从 passiveStories.activation.repeatable 缺失、resourceDisplays 使用错误键、Story 引用格式错误三例开始。复用现有领域校验，拆开其读取依赖和纯判断，迁移导入、表单诊断与发行。Schema 仍由脚本生成；规则码对应断言和消费位置，删除旧字符串匹配。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0555-engine-collect|0555]]。现状复演和对照样本可先行。0556 负责通用诊断形状和局部规则，0557 负责跨包判定。双方先在 0555 样本上约定引用需求。0556 不创建临时世界、遍历其他包或读取正在使用的 Registry。

直接后续为 [[ai/plan/task-0558-engine-compile|0558]]。

## 6. 验收标准

同一非法激活字段从表单和发行入口得到同码、同文件、同指针。修复后旧版消息不覆盖新版。一个文件语法损坏，另一个文件字段错误，两处根因均可见，严格产物为空。

定向回归从 `npm test -- tools/datapack-editor/ui/project-layout.test.ts tests/ui/runtime-editor/runtime-editor-definition-diagnostics.test.ts` 开始。新增反例随源码纳入受控测试；施工记录列出真实入口、观察结果和已退出的分支。

## 7. 工作项

- [x] 让规则返回可定位诊断与未绑定引用。
- [x] 接通表单和发行入口，验证根因去重及修订隔离。
- [x] 对照当前消费者提交迁移结果，核对失败样本和未验范围。

## 8. 施工记录

2026-12-15。工作副本传递 revision，Entry 校验提供结构化字段，声明检查统一生成定位、关联位置和阻断信息。Story 源警告、引用索引、工作构建与发行复用同一诊断协议。引用索引先生成带字段位置的需求再绑定。旧版第 4 次修订的错误不会进入第 5 次修订。验证覆盖工作副本与表单警告格式，未手动操作浏览器表单。

见[[ai/initiatives/engine-pipeline/declaration-stage|联合复测与未切换范围]]。跨包选择归 0557，默认格式及写入者整体切换归 0558。
