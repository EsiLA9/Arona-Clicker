# 常驻与定时规则回归所属实体

## 当前设计
以本机 main 的 ce39c644 为基线。强化、物品可以拿独立规则名去另一张表查效果；装备又包了一层「挂载名 + 规则」。规则改名会波及游戏计算、存档与作者文件。下表取自当时的正式 Base，而不是文案推测。

## 预期设计
规则写在使用它的主体中，不产生独立文件、全局 ID 或跨主体引用。一个组保留自己的条件、多个效果、持续产出和整组开放的能力；仅按业务需要填可读标签，不靠标签定位。复制产生副本。引擎自己的挂载句柄、明确叠加组、时间与真正目标 ID 保留。先做到直观可靠，不造新的公共规则仓库。

## 迁移内容表单

| 强化（旧） | 原先引用的组，按顺序分别内联 |
|---|---|
| `base:enhancement:credit_system` | credit_system_mult |
| `base:enhancement:office_layout` | office_layout_mult |
| `base:enhancement:field_logistics` | field_logistics_mult |
| `base:enhancement:combat_drone` | combat_drone_mult |
| `base:enhancement:research_grant` | research_grant_mult |
| `base:enhancement:investment_fund` | investment_fund_mult |
| `base:enhancement:pyroxene_rush` | pyroxene_flow → pyroxene_rush_mult |
| `base:enhancement:tactical_command` | tactical_command_mult |
| `base:enhancement:supply_chain` | supply_chain_mult |
| `base:enhancement:energy_supply` | energy_drink → energy_supply_mult |
| `base:enhancement:sanctuary_field` | sanctuary_field_mult |
| `base:enhancement:test_pyroxene_cheat` | pyroxene_flow |
| `base:enhancement:user-theme-editor` | user-theme-editor |
| `base:enhancement:foundation` | foundation_mult |
| `base:enhancement:unified_logistics` | unified_logistics_flow |
| `base:enhancement:eternal_contract` | eternal_contract_mult |

合计 17 个独立规则、16 个强化、18 处引用。5 套色装原地去掉冗余标识；正式 Base 物品没有实际挂载，定时机制在测试中有消费者，不能按 Base 使用率删除。

## 检查

- [[ai/plan/task-1063-owner-baseline]]： 盘清现有规则与持有者
- [[ai/plan/task-1064-inline-bundles]]： 把普通规则收回所属实体
- [[ai/plan/task-1065-inline-timed]]： 让定时效果随行为声明和恢复
- [[ai/plan/task-1066-inline-editor]]： 在主人内查看、编辑与复制规则
- [[ai/plan/task-1067-inline-acceptance]]： 重新生产数据包并核对实际游戏
- [[ai/plan/task-1068-current-regression]]： 收束已查清的全仓回归

对照按所属主体和数组顺序进行；可选标识符的增删不能改变归属、计算或叠加。同版存档保留，旧版不隐藏重放。负责人手工验收与自动化检查分开记录。

实际结果与手工步骤见 [验收记录](acceptance.md)。
