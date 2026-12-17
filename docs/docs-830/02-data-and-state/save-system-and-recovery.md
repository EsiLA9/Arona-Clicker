# 存档介质与游戏恢复

本页说明正式 `/game` 的浏览器存档。游戏进度属于某个已采用的内容构建，不等同于作者草稿、包库选择或当前跑图界面。

| 对象 | 持久事实 | 不代表什么 |
| --- | --- | --- |
| 包库目录 | 已安装记录、启用规划、顺序、目录修订 | 调整规划不等于正式游戏已经更换规则 |
| 作者修订 | 文件字节、清单、作者头与修订；未保存操作另归工作副本 | 保存 r2 不会自动取代正在玩的 r1，也不会捎带未保存的 r3 |
| 已采用槽 | 已采用来源和固定素材、当前进度修订、`5.0.0` 检查点，另存展示历史 | 不会在重新打开浏览器时用包库最新文件重新解释原局 |

## 游戏从哪里读写

`src/ui/main.ts` 的 `/game` 入口先调用 `bootAdoptedSession()`，再激活已发布实例的界面和帧驱动。正式恢复基于 `AdoptionStore` 的当前头、固定内容素材和进度。内容采用在同一个 IndexedDB readwrite 事务内核对期望的采用 ID 与进度修订，写入素材、采用头和进度槽；事务完成后才允许宿主切换实际游戏。另一个窗口先提交时，旧窗口不能拿着旧证明覆盖新进度。未发布候选、已过期预览和失败事务不会成为正在玩的实例。

设置页的“保存当前进度”和自动保存共用 `persistProgress()`，使用同一进度槽；“读取并替换”走 `restoreProgress()`，按已提交槽做预检。普通读档不打开新区间。成功停放及正式运行中存档按 InitRun 保存各自的离线窗口；冷开按固定时刻读取各轮计划，暂停的活动轮不新增离线时间。窗口规划不执行帧、不发放资源；活动世界恢复后关窗，已经过的时间待正式离线提交处理。旧版本不会迁移到新槽，也不会被新入口删除。桌面浏览器验收另验证了明确选择新槽后，合成的旧 LocalStorage 与旧 IndexedDB 内容保持原样。

## 恢复核对哪些事实

1. 解码器先检查存档版本、允许的字段和所有权；进度对应的规则、素材和采用修订不得由任意同名包替代。
2. 恢复在私有候选里打开。玩家事实与逐世界的进度、Story 会话、事件随机游标、限时规则和 Map / Operation 分开核对。显示历史不被当作已发奖励，也不决定程序游标。
3. 恢复的 Story 保留逻辑历史、已发布输出和进度，换发活动输入身份。旧回调不能操作新会话；已经提交的效果、奖励和抽取不会因恢复重做。输入停在随机按键计数时，恢复会验证该次数属于同一随机地址。
4. 局内 Run 按真实规则来源、版本和依赖证明继续。可安全暂停的原局在缺少规则时保留数据；同名异源内容不会接管。仍有待发奖励、无法证明可安全暂停的局会阻止采用，不会丢掉奖励或重开一局来掩盖问题。可安全暂停并已兑现的终局只保留精确回执，重新接上时不追加收益。
5. 暂停、读档、内容更换是不同动作。换内容后若存储事实已提交但新驱动启动失败，当前头仍然有效，界面会要求从该头重新打开，而不是悄悄恢复旧写入者。

同一世界离开再回来使用独立的世界事实，而不是把另一世界的运行句柄当作它的快照。作者检查或运行前预检同样不允许读取半提交的玩家状态。

源码：`src/data-services/datapack/adoption-store.ts`、`src/arona-clicker/runtime/runtime.ts`、`src/arona-clicker/runtime/current-save-codec.ts`、`src/arona-clicker/runtime/restore-plan.ts`、`src/ui/controller/controller-save.ts`。验证：`tests/engineering-modularization/adoption-indexeddb.test.ts`、`tests/engineering-modularization/engine-0567-product-checkpoint.test.ts`、`tests/engineering-modularization/engine-vertical/product.test.ts`。

继续阅读：[[ai/plan/task-0560-engine-adoption|0560 正式采用与存储]]、[[ai/plan/task-0567-engine-resume|0567 存档与恢复]]、[[state-and-events]]、[[session-and-tick]]。
