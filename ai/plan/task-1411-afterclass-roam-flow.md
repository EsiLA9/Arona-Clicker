# Task 1411 · 分离演出点击次数与场景消耗

状态：待验收

R04-02 · [[ai/initiatives/afterclass-roam-flow/README|R04–R08 流内推进与行为演出]] · 前置 1410。

## 目标与入口

roaming-content.ts 的 nodePace、roaming-challenge.ts 的 interactionPace 决定次数。advanceRoamClick 当前按有效点击扣现场精力，leaveExhausted 还会读取老师精力。

## 交付

建立一处行为默认值，按默认、事件或场景修正、节点显式覆盖的顺序解析。分别返回正整数点击次数和非负场景成本，允许零成本。保留 taps、finishTaps 的明确覆盖。进入节点锁定本次值，避免刷新后重算。

## 接入与迁移

同一行为只在成功完成时扣一次，选择、纯阅读、奖励和回访展示默认免费。旧档当前段之前扣过的成本不重复收取。场景或老师精力耗尽标记待离开，当前事件和应展示的结果完成后再离开，不再抽同场下一件事。

## 验收

同种子只改点击倍率，固定选择后事件、消耗、收益和离场点一致。覆盖刚好归零、超额成本、零成本、结算失败重试、两种耗尽同时出现及活动切换。比较每次停留完成事件数，记录调参依据。

范围限 prototypes/afterclass。遵循 [[ai/initiatives/afterclass-roam-flow/README|共同裁定与节奏表]]。从实际调用方验证，记录测试入口、修订、异常与未覆盖项。保留并行改动。

## 施工记录

产品检查点 `c164d8dd`。阶段默认成本与次数分别锁定；事件及节点覆盖，单次成功扣费、纯阅读免费、耗尽等待回执。相同种子 2/8 点击的普通事件消费和实际结果对照通过。

完整证据与未验项：[[ai/initiatives/afterclass-roam-verification/delivery|R04–R11 交付报告]]。
