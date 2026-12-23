# 0752 附加规模基准 · 结构成本与角色往返

## 历史对照（已跑）

`ARONA_THEME_OWNERSHIP_BASELINE=1` 为测试插件加载 `ff46c81a` 历史生产源码，而不是回退工作树。实机 Headless Chrome 159，DPR 1、1418×902，隔离 profile。源码施工并行轻量编译／修改，没有另一重型浏览器。每组 2 预热 + 10 正式，另保留观察到业务并发的样本；本轮只作参照。

控制 100 个真实 `renderUIHost` panel；在相同位置加入 0/100/1000 个登记结构包装。每组真实 UIController 安装、切管线、布局与等待两帧，而非独立 API 模拟。与办公室固定背景工作一并计数。

| 结构数 | 提交 ms 中位 / 最慢 | layout 中位 | 两帧中位 | 普通 surface 求值 | 编译 plans | 规则 / refs | 业务并发样本 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 71.90 / 103.50 | 10.85 | 82.90 | 148 | 146 | 21 / 1339 | 0 |
| 100 | 73.40 / 89.10 | 11.15 | 83.60 | 248 | 246 | 21 / 1639 | 1 |
| 1000 | 147.85 / 150.70 | 27.20 | 163.95 | 1148 | 1146 | 21 / 4339 | 2 |

结构计划数为 0/100/1000，动态状态路径数同量增长。历史实现无独立 Ink 与状态订阅计数，不能冒充零。三组真实 Legacy 退出资源均归零；12次角色 marker 往返时历史实现仍保留 surface 计划（没有意图变更感知），不把无反应当作通过。

原始 JSON：`.test-artifacts/theme-ownership-scale-baseline.json`。历史门禁成功只表示正确看到了缺陷。

## 候选门禁

```powershell
$env:ARONA_TEST_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:ARONA_TEST_PORT = '34628'
Remove-Item Env:ARONA_THEME_OWNERSHIP_BASELINE -ErrorAction SilentlyContinue
node scripts/check-browser-adoption.mjs --theme-ownership-scale
```

预期：额外结构有关系登记成本，但不能新增普通求值、Ink、输出计划、实际 CSS 规则/引用、动态或原生状态订阅、装饰；每次交互前后报告实际 counts。角色改变通过 DOM marker 被实际会话观察，不通过测试调用 refresh 强行替代；降级没有计划、装饰、规则标记，仍保留节点/焦点/input 值；升回后规则与装饰数量和第一次一致。连续 12 次（2预热/10正式）再两路复进。完整退出资源归零。

原有 `--theme-controls` 真实 CSSOM scale 负责 ten-themes 与 single-values 各1000项，不再重复另一套同样的直接 writer fixture；合并门禁时报告两份结果。候选最慢、中位及额外成本以统一无并行重型任务的复跑为准。实际回退单列并调查原因；不在没有数据时设机械 ms 限制。

## 候选施工中诊断（仅不变量）

本轮在其他轻量浏览器门禁及全量回归工作同时存在时完成，exit 0。正式无并发候选复验需另跑，不能以本次 ms 与历史直接做速度结论。所有三组各 2 预热 + 10 正式，业务并发另0/2/3行。

三组0/100/1000结构的普通 surface solves 恒145，compiled plans 恒145，surface Ink 580、content Ink/plan各1、scope plans2、writerCalls148、stateDriven146、owned规则21/refs895/声明158均恒定。额外结构记录数有0/100/1000，计划、绘制、规则、订阅、装饰数均为0。12次角色往返 refs 889↔895，stateDriven145↔146，焦点和输入值保留；Legacy 资源归零，Next重进恢复895。

诊断时延中位101.10 / 92.90 / 125.85 ms；实际正式结论见最终无重型并行测试结果。候选诊断原始 JSON 为 .test-artifacts/theme-ownership-scale.json；统一候选复验时重写该路径。