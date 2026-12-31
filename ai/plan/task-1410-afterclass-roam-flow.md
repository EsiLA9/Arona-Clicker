# Task 1410 · 统一流内节点、点击进度与恢复入口

状态：待验收

R04-01 · [[ai/initiatives/afterclass-roam-flow/README|R04–R08 流内推进与行为演出]] · 前置 现有 8f1f485e，承接 R01–R03。

## 目标与入口

roaming-play.ts 的 advanceRoamClick → advanceNode → playback 会在无事件时循环查找，也会在蓄满时直接跨到下一段。main.ts 的 roam-step 与 roam-choice 是玩家入口。

## 交付

给当前推进单元稳定身份，至少区分世界线、到访、事件、阶段和动作序号。保存种类、当前与目标 Click、必要的选择或展示引用。新节点先出现，下一次输入才推进；一次输入最多完成一个可读行为。内部空池查找仍有界，不能顺带跳过可见节点。

## 接入与迁移

复用 playbackToken 做过期输入校验，纳入新增阶段与选择。区分显式试走、底层测试与玩家入口。engine.ts 的 restore 和 roaming.ts 的 resumable 接受旧 nodeTaps、已显示选项、进行中对峙；旧档无展示记录时不追发。异常保留现场。

## 验收

从空现场到入场、正文、结果逐步断言。每步保存重开后继续，与不中断路径比较消息、令牌和随机状态。重复旧令牌、空候选、无效选项都不能多走一步。

范围限 prototypes/afterclass。遵循 [[ai/initiatives/afterclass-roam-flow/README|共同裁定与节奏表]]。从实际调用方验证，记录测试入口、修订、异常与未覆盖项。保留并行改动。

## 施工记录

产品检查点 `c164d8dd`。接续原半成品，统一 Cue/行号/输入令牌。首次移动先出现再推进，旧段落不重发；新增逐输入冷读与陈旧令牌回归通过。

完整证据与未验项：[[ai/initiatives/afterclass-roam-verification/delivery|R04–R11 交付报告]]。
