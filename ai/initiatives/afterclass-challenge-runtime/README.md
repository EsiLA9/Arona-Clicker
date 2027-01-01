# C05 自动卡牌运行

[[ai/initiatives/afterclass-card-capabilities/challenge|共同裁定、概率与成本约定]] · 1397–1399 · 待验收

用一个可单步推进的自动循环解决问题。卡牌决定实际行为，双方使用同一套效果语义。

## 施工顺序

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1397-afterclass-challenge-runtime|1397]] | C05-01 | 建立有限行动周期与临时进度 |
| [[ai/plan/task-1398-afterclass-challenge-runtime|1398]] | C05-02 | 从当前合法候选抽牌并绑定目标 |
| [[ai/plan/task-1399-afterclass-challenge-runtime|1399]] | C05-03 | 统一结算并输出单条行动记录 |

## 接入点

round.ts 的 behaviorOf、planRound，resolve.ts 的 resolveAction，roaming.ts 的 draw。先看 round.test.ts、resolve.test.ts 与 speed-play.test.ts，核对能否复用单动作执行。

## 交付证据

- 单步有可观察结果。每执行或跳过一个行动位预算减一，恢复不能增加预算。双方都无合法行动直接中止，即使只有恢复或控制也必然退出。
- 技力不足和无目标卡不入候选。丢失来源不换同名物品；单方待机不堵住对方。相同种子和输入复现同序列，恢复不重抽已排定卡。
- 固定样例覆盖正常成功、老师耗尽、跳过、超时与中止。中途结束立即取消后序行动。输出记录可重复读取，无额外支付。对照原调查的低速、代价和目标行为。
