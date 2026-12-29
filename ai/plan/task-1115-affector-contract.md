# Task 1115 · 统一普通 Affector 与条件组合的作者声明

状态：待验收

专题见 [[ai/initiatives/affector-foundation/README|Affector 基础统一与即时获得]]。以 4bd9bc9a 为调查基线，开工时复核工作树。

## 1. 任务目标与范围

无条件的单条倍率只填一次类型与参数；多个共用条件的影响可以组合。交付正式输入契约、构造器及可运行样例。

## 2. 当前实现

src/engine/contracts/affector.ts 的 AffectorEffect 混合 effects、flows、zoneModifiers、连接和网络。capabilities 挂整组。src/data-services/contracts/{item,enhancement,color}.ts 与 src/engine/def-factory/affector-bundle.ts 沿用旧组形态。

## 3. 目标设计

以 kind 区分数值修正、资源流、区域连接、交通网络、服务授权、星图授权，复用现有业务类型和表达式。一项只有一种载荷。Def.affectors 为普通项数组，Def.affectorBundles 为内联组数组。组内 affectors 非空，可选 label、说明和 condition；单项可选 condition。装备沿用 whileEquipped 的穿戴归属，确定其新旧形态与唯一写法。保留旧 extra，不把展示名当身份。

## 4. 施工方案

先冻结单项、仅组、混合、旧 entries、旧 capabilities 和穿戴样例。同步 Item/Enhancement 工厂、类型出口、正式作者 Schema 与新增联合分支；旧数据读入由 1116 负责。明确即时获得的编辑联合与持续声明的分界，单条流无需声明空 effects。

## 5. 依赖与施工边界

起点。不得强制 ID、嵌套组、额外全局表或允许禁止授权。不顺手给每种实体增加生命周期字段。

## 6. 验收标准

普通单项、两类组合及二者并存可构造并往返；拒绝空组、未知类型、错误载荷、混合多种载荷和嵌套。执行 npm run gen:schema、npm run check:schema 及 schema-sync 指定测试，禁止手改生成物。

## 7. 施工记录

已施工：正式作者类型 Affector（单载荷）/ AffectorGroup（共享条件）及 Item、Enhancement、ColorEquipment 工厂和 Schema 已同步。旧 Bundle 仍可读取；独立项无需空 effects。纯转换、混合与非法载荷定向测试通过。当前待负责人验收。
