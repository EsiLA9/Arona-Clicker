# 作者字段保存、采用与冷启动长回归专项核对

## 问题与隔离方法

第八组并发定向回归曾报告 `r1-regressions-file-persistence.test.ts` 的 "auto-saves real World and Story fields, explicitly adopts and returns and boots the exact applied version" 超过明确设定的 30 秒（原报告 .test-artifacts/0958-directory-actual-repeat.log：该 test 31,396 ms，报 Test timed out in 30000ms，而非某条行为断言失败）。这是较长的真实 happy-dom 产品回归，涉及 World/Story 作者字段、悬浮工作台与保存、采用、返回和重新启动。不能依据一次 timeout 推断行为成功，也不能通过修改正式阈值来掩盖真实失败。

用两个互不共享源目录的临时 `git archive` 展开原始基线 `b1796308` 和收敛冻结行为候选 `d047973b`，每个只复用已安装 node_modules。先运行最终候选，再运行原始基线；两份测试不同时执行，独立于正式全套测试 runner、日志和工作树。两版均保留对应提交中原样的显式 `}, 30_000);`，只使用 Vitest 测试名过滤其余三项测试，未改产品、测试内容、timeout 或 Vitest 正式配置。

每个目录复跑命令：
```sh
TIMEFORMAT='elapsed_wall=%3R'
time node node_modules/vitest/vitest.mjs run --silent --maxWorkers=1 \
  tests/engineering-modularization/r1-regressions-file-persistence.test.ts \
  -t 'auto-saves real World and Story fields'
```

## 结果（原始阈值，无延长）

| 实际串行开始 UTC | 源版本 | 行为测试 | 单 test 耗时 | Vitest 总耗时 | 外部 shell 墙钟 |
|---|---|---|---:|---:|---:|
| 02:07:58 | 冻结 d047973b | PASS (1 passed / 3 filtered skipped) | 24.809 s | 36.45 s | 36.931 s |
| 02:08:55 | 基线 b1796308 | PASS (1 passed / 3 filtered skipped) | 23.939 s | 35.65 s | 36.047 s |

两版均完整通过行为断言，包括测试末尾对最新已采用版本、Story 新按钮/文本、目录描述、Spot 最大等级及标签、Area 默认设施顺序、以及重新创建 Runtime 后读取正式采用版本的检查。原始 30 s 单 test 阈值都未触发；37/36 s 墙钟含 TS 转换、收集、环境和测试执行，并非 timeout 计量口径。最终相对原版的单次绝对差 +0.870 s（约 +3.6%），不是控制变量的性能统计，不据此宣称更快或等价。

## 结论与限制

这两次独立原阈值运行未复现此前超时，也没有行为断言失败，因此无需启动“仅在临时副本增加阈值”的诊断步骤。此前 31.396 s 超时仍是真实的并发压力下报告，不删除、不改写正式测试。新的证据支持该长回归可以受运行压力越过 30 s 阈值，而不证明所有并发超时必然仅是环境问题；若全套仍失败，应保留其实际失败/timeout 和本次独立结果的差异。正式验收应同时报告原始全套与本次专项证据，不把筛选跳过的三项计作通过。
