# Task 0577 · 前端失败清单与受控工作台夹具

状态：待验收

## 1. 任务目标与范围

让每条旧失败都有真实行为判据和唯一承接位置。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

历史 186 条失败混有工具、Story、World 与进程池错误。0545 已处理归档和协议样本，不能把 176 条模块归属计作 176 个产品缺陷。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/runtime-editor/world-authoring-source.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

以文件和完整用例名关联旧清单及新结果，逐条标为现已通过、初始化失效、产品回归、已撤需求、环境阻断或未报告。每一类要有可重放证据，缺失测试不能算通过。

共用当前可写包、只读依赖、双实例、可控写入失败和慢请求夹具。由真实入口创建文档，禁止直接伪造已完成的 DOM 或绕过定位。

## 4. 施工方案

优先复演 Story Logo 手势和目录创建三例、World 返回、说话人、顶栏和主题；只替换失效夹具。旧断言退出时登记当前需求与替代用例，产品故障交回具体任务。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

重跑前后按完整标题对账，进程中断单列。刻意撤掉写权限仍能捕获拒绝。每项在 0600 前有结果、责任项和未验说明。

定向回归从 `npm test -- tests/ui/story/story-editor-authoring.test.ts tests/ui/runtime-editor/runtime-editor-world-browser.test.ts` 开始。

## 7. 工作项

- [ ] 提交历史失败到新用例的逐条映射。
- [ ] 交付无需旧编辑页的共享夹具。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。

### 本轮施工记录：ba233716 · 历史原件与现行行为分别验收

原件目录的 386 套件、7 个辅助文件已确认；独立复审包提供 386 个路径的 `historical-comparison.json`，各失败项带当时用例名和报错，历史 Windows 计量分别保留 c2 的 2,796 过/1,128 失败/8 跳过、aee 的 2,685 过/1,239 失败/8 跳过。它们是 3,932 条历史断言的结果，不是本轮产品缺陷数。Windows 当前 ba233716 的隔离检出只载入七个优先原件及确实缺少的 `legacy-story-datapack.ts` 测试辅助；复跑 **103 项，38 过、65 红、0 跳过/未报告**。原始七组 JSON 保留路径、`assertionResults.fullName`、结果和失败线，和旧清单按路径及完整标题对账；正式工作树没有加入历史文件。其余历史条目继续按原清单保留，未在本轮重跑，跨组验收时由 0600 按业务责任分派，不能标绿。

| 原路径（末段） | Windows 原件红/总 | 当前可执行行为与分类 | 承接 |
| --- | ---: | --- | --- |
| `engine/area-map/area-map-fast-travel.test.ts` | 4/6 | 4 项取退役 `reply.success`；只迁移到 `committed`、真实 `result.method` 和实际拒绝，原移动、条件、图册断言不变，隔离重跑 **6/6**。新增拓扑从正式两文件保存/采用后实际双向通行，不恢复裸热写。 | 0563（旅行回执） |
| `ui/area-map/area-map-controller.test.ts` | 8/15 | 6 个旧 spy 无法改写封闭门，1 个旧结果布尔，1 个图册条数差异仍需同一现行内容与可见面复证，暂不判产品缺陷。保留选区、拒绝迟到和移动提示先于剧情。 | 0579（消费目标/面板） |
| `engine/character/affection-system.test.ts` | 8/17 | 3 条旧 idle/continue 节点时序；其余为条件、启动与写后事实混合，先验证羁绊优先/阈值/owner/完结不重复奖励，不复活同步旧消费。 | 0565（剧情规则） |
| `engine/character/passive-pool.test.ts` | 31/38 | 14 条裸 pick 退役、1 条绕过准备的直接效果触发被拒；16 条剩余按真实触发、游标消费和完成事实复证，不以布尔/当帧准备事件替代接手。 | 0565（被动剧情） |
| `engine/character/variant-training-main-runtime.test.ts` | 5/8 | 1 条保存后 null 假设、4 条旧战斗完成路径；不能据此关闭训练恢复。现行看主 MapRun 精确绑定、实际动作与跨 Init 隔离。 | 0566（训练 MapRun，凭据检查引用 0567） |
| `engine/core/achievement-view.test.ts` | 1/3 | 判定值差异未归因，保留访问、统计/结算的真实读事实，在当前只读视图和确切 fixture 复证。 | 0593（只读事实投影） |
| `engine/core/chat-flow-service.test.ts` | 8/16 | 旧直接表现转发假设需转为已提交 Story 的 owner 观测；重复探索的奖励必须在现行请求/完成记录下证明而非当作旧需求消失。 | 0594（表现补放） |

本轮可复用的正式正对照是已有真实 `UIController` 和 `r1-regressions-fixture.ts`，由正式入口取得目录/工作副本、布局和受控存储失败，不给旧夹具补裸可写服务。五套 `r1-regressions-world-forms`、`r1-regressions-adoption-failures`、`r1-regressions-layout-recovery`、`content-columns`、`runtime-ui-ports` Windows 上 **32/32**。作者档案下载的原生正控不等于旧 Runtime 编辑器导出；旧夹具缺 `panelState` 在编译 ZIP 之前失败，本轮不恢复旧页面并标注 0590 出口诊断。完整七组原件运行保留在本机隔离副本 `.test-artifacts/frontend-0577-seven-original.json`（含全部 103 标题），正式树只保留现行行为依据。已按有效行为、失效夹具、退役入口与待复证划分，未宣称完成所有历史行为迁移。

### 七组原件的逐标题对账

[0577 七组历史断言逐条对账](../initiatives/frontend-services/reports/frontend-0577-seven-titles.md) 记录隔离原件运行的完整路径及标题、38 过 / 65 红的判定与复证边界。现行旅行回执迁移的 6/6 单列，不并入原判定，也不代签其他六组。任务背景所述的旧 186 条原始逐条清单未提供，标为未报告，不用七组或 386 套件报告反推出标题；其他历史条目本轮未重跑。此次补录只有文档与溯源，不新增测试、迁移、产品验收或采用结论。
