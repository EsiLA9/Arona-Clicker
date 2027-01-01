# Task 1397 · 建立有限行动周期与临时进度

状态：待验收

C05-01 · [[ai/initiatives/afterclass-challenge-runtime/README|C05 自动卡牌运行]] · 承接 1396。产品与测试仅限 prototypes/afterclass。

## 交付

每周期老师、合格同行和目标各至多一次行动。默认按单人等效预算扩展同行行动位，可切回固定总位数。固定本场队伍，老师精力和目标进度各一槽，同行独立技力。按稳定顺序准备，速度排序，同速保留准备顺序。保存周期、游标、剩余行动位和确定的随机进度。

精力为遭遇局部值，不扣永久六维，不复用场所 sceneEnergy 充当第二份血条。

## 接入与验收

round.ts 的 behaviorOf、planRound，resolve.ts 的 resolveAction，roaming.ts 的 draw。先看 round.test.ts、resolve.test.ts 与 speed-play.test.ts，核对能否复用单动作执行。

单步有可观察结果。每执行或跳过一个行动位预算减一，恢复不能增加预算。双方都无合法行动直接中止，即使只有恢复或控制也必然退出。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

单人等效与固定预算、队伍不变、局部精力和中途 JSON 恢复已覆盖。首次全套发现测试环境无 localStorage，已隔离学生培养数据。

本机产品检查点 c33db6d2。challenge-runtime.test.ts 11 项、原型全套 31 文件 134 项及严格类型检查通过。未跑主仓全套，实际漫游、正式提交与界面留给 C07–C08。
