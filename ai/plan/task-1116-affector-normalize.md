# Task 1116 · 接入内联声明解析、校验与引用索引

状态：待验收

专题见 [[ai/initiatives/affector-foundation/README|Affector 基础统一与即时获得]]。以 4bd9bc9a 为调查基线，开工时复核工作树。

## 1. 任务目标与范围

新旧输入只在一个边界解释，运行时、引用索引、作者诊断获得一致结果。

## 2. 当前实现

检查 src/engine/contracts/affector-validation.ts、src/data-services/registry/{registry-validate,registry,runtime-content-reference-rules}.ts 及 src/arona-clicker/runtime/owned-affector-sources.ts。旧路径集中识别 affectors[i].entries[j] 和组顶层图授权。

## 3. 目标设计

提供无副作用的统一读取与归一化入口，保留原作者路径、声明来源和顺序。普通项和条件组输出给同一运行管线，区分两字段的同下标。旧 entries 按明确结构识别；混杂新旧字段的含糊对象拒绝并定位，不能重复挂载。

## 4. 施工方案

逐一核对声明校验、业务目标解析、引用索引、反查与改 ID 路径。遍历共同和单项条件、数值表达式、交通端点、服务、图与局部落点。图 ID 为正式引用，nodeId 仅在目标图内解析。保留 extra 原件，不扫描为正式授权。

## 5. 依赖与施工边界

依赖 1115。共用既有 ConditionGroup 和 Registry 规则；不改写其他包。现有旧包语义详见 1120。

## 6. 验收标准

新旧等价样例返回相同有效目标，原对象未变。共同条件独有引用、同名跨图落点、非法资源、失效图和伪造 extra 均有正反例；错误含实体和准确数组路径。导入失败不改变当前采用内容。

## 7. 施工记录

已施工：统一 normalizeAffectorRule/normalizeOwnedAffectorRules/normalizeWearableAffectorRules 作为读入消费边界，作者文件保留原始地址。索引区分全局星图 ID 与局部落点，在原字段路径定位。真实 ZIP、内容索引及 Schema 定向回归通过。
