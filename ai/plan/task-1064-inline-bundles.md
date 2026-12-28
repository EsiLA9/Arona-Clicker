# Task 1064 · 把普通规则收回所属实体

状态：待处理

专题：[[ai/initiatives/inline-affectors/README]]。前置：Task 1063 的接口与对照结果。

## 当前设计

AffectorEngine.load、registry、作者包解析与导出有相互独立的规则表；常驻挂载依赖 pack.id/entry.id；局部 tag 有把规则 ID 当命名空间的问题。

## 预期设计

强化和物品的 affectors、色装的 whileEquipped 均直接持有规则组。每个组保有自己的条件条目和能力；可选 label 只给作者读。挂载按主人、提供位置、宿主和运行轮次分辨，条目按局部顺序；使用产生声明的主体 Mod 解释局部引用。

## 迁移内容表单

实体契约、Base 作者源、registry、导入和物理目录 → 删除独立规则类；builder → 无 ID；装备重复穿脱 → 原有领取、撤回；资源/Spot/图与服务 → 保留真实目标。

## 检查

相同标签/无标签的两组均生效；移除一个不影响另一个；跨世界、跨 Mod、跨账号来源不混；同一物品的重复对账不重复入账。
