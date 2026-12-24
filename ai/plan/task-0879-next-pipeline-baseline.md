# Task 0879 · 校正全局强化回归并固定管线基线

状态：待验收

## 1. 任务目标与范围

修正失真的全局强化回归，建立后续管线改动可复跑的基线。

## 2. 当前实现

在 bb92d59a，tests/ui/workspace/next-area-page-integration.test.ts 的 keeps Play while switching enhancement 用例点击 data-open-global-enh-select 后仍断言 legacy 并点 data-back-to-game。controller/controller-panels.ts 的 renderGlobalEnhancementSelect 实际走共享选择页，Next 的返回是 data-selector-level-back。审查时 194 项中仅此处失败，临时替换预期与返回入口后原路径通过。

## 3. 目标设计

让同一场景分别证明 Next 真实挂载与 Legacy 显式选择。保留强化购买一次、费用、返回设施与右栏标签等原断言。建立可对照的页面挂载、事件触发、滚动和投影次数基线。

## 4. 施工方案

先跑失败用例。对 Next 断言选择页根、对应强化内容与可用返回动作，避免仅检查 getter。独立验证 Legacy 返回及偏好不变。用既有统计或测试侧观察记录单次操作的计算与绑定次数。记录页选中条目、设置帮助、商店改数量、剧情输入各取一次。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。只改测试和必要测试夹具。若新版本行为不同，先定位真实差异，禁止通过跳过、任意渲染器均可或放宽原断言过关。

## 6. 验收标准

复跑原测试与 tests/ui/controller/lobby-selector-mount.test.ts。记录版本、入口、命令与结果。留下可在 0886、0887 复用的同数据量操作步骤，区分现有失败和新增回归。

## 7. 工作项

- [x] 修正全局强化分流与返回断言
- [x] 补显式 Legacy 对照并保留原业务断言
- [x] 记录可复用的刷新和挂载基线

## 8. 施工记录

在 bb92d59a 的原用例独立复现：购买及费用断言通过，只有把 Next 全局强化当成 Legacy 的预期失败。现在分别检查两种真实选择器、对应返回及偏好，保留原购买和设施状态。

测试侧启用 AC_PAGE_SAMPLE=1，用 npm test 对 next-area-page-integration、lobby-selector-mount、next-records-browser-state、next-settings-page、next-shop-integration、next-story-input-ownership 六套运行，30/30。操作依次为选成就 proof-a、设置外观点击主题说明、商店数量 2、确认剧情卡。同步 HTML 赋值次数/字符数、监听新增、受监视根的子树替换记录分别为 3/3140/0/2、3/3483/0/0、0/0/0/0、2/1568/0/20。以相同操作和同样的预置数据在 0886、0887 重跑；此数并非帧耗时，后置异步任务和纯文本/属性修改不在子树替换数内。
