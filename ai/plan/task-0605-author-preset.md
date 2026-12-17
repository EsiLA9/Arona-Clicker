# Task 0605 · 用有限预设一次生成普通声明

状态：待验收

## 1. 任务目标与范围

让作者用现有字段建一台可购买、产出和升级的普通设备。

归属 [作者原文、无源分册与普通定义预设](../initiatives/author-output/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

当前 Spot 编辑器已覆盖产出和支付，普通定义可独立存盘。纸上四秒一批没有对应的正式周期承诺。

- [src/ui/runtime-editor/working-spot-functions.ts](../../src/ui/runtime-editor/working-spot-functions.ts)
- [src/ui/runtime-editor/working-spot-payments.ts](../../src/ui/runtime-editor/working-spot-payments.ts)
- [src/ui/workspace/entity-workbench.ts](../../src/ui/workspace/entity-workbench.ts)
- [src/data-services/datapack/working-definitions.ts](../../src/data-services/datapack/working-definitions.ts)

## 3. 目标设计

预设接收标识、地点、资源、价格、每 tick 产出和成长字段。生成普通 Spot 及必要关联，显示变更清单，确认后脱离预设独立编辑。禁止新增模板运行状态、脚本、岗位和供应链。

预设输入只存在于创建会话。提交前按实际工作修订解析已有地点和资源；已有引用失效时重新选择，禁止自动猜一个同名对象。

## 4. 施工方案

从最小有效 Spot 反推必填；走正式创建和引用检查，多文件一次提交，失败不残留。先用现有资源，资源定义落地后补自定义资源验收。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0604-author-required|0604 创建时拦截缺失的定义必填字段]]。直接供 [[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]] 使用。

H、I。文件来源优先于文件数量。哪怕原作者真的只有一个 content.json，也属于有源。已经解析的记录若原源应在却暂时读不到，必须报错，禁止借无源回退掩盖读失败。分册只产生一层类型目录，单个类型先用一个普通定义文件。保留 Base 内部加载、作者主动合并和已有文件组织能力。

## 6. 验收标准

创建免费和付费两例，在 World 编辑、购买、产出、撤销并重新发行；删除预设入口后已发行内容仍运行。取消不写，旧预览不覆盖后续输入。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/r1-regressions-world-forms.test.ts tests/engineering-modularization/entity-document.test.ts
```

## 7. 工作项

- [x] 定义最小设备输入。
- [x] 接入普通声明创建与历史。
- [x] 记录「用有限预设一次生成普通声明」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

在可写 World 的 Spot 新建（含 Area 下新增 Spot）中选择「基础生产设备」，使用现有名称、说明、所属区域，再设产出、费用及最高级。预览明确列出新增实体文件和范围清单，以及购买、每级每 tick 产量和升级费用。确认重新取得工作报告，按实体 ID、记录世代和物理来源定位区域和资源；表单、工作修订或已解析来源变化就拒绝旧预览。合法数值范围用可读的就地原因显示。取消或前置核验失败没有写入；接受采用现有单次文件事务，文件和清单共同提交/撤销，不增加模板状态。存储拒绝不会落下部分文件，完整工作草稿仍按通用保存错误机制保留可重试。

普通 Spot 用显式免费/付费选项、`linearYield`（Lv.1 起、product 线路）和普通升级声明。没有把可购买设备加入 `Area.defaultSpots`，没有岗位、供应链、自定义脚本或批次定时。初版按现有 `resourceDisplays` 的已解析记录核对已有资源，新资源随 0608 接线复验。

红：已有创建服务只接收普通定义，没有团队批准的设备预览/确认闭环。绿：真实工作查询、小包编辑、重导普通 ZIP 后在独立 GameInstance 的免费/付费购买共扣 5，tick 共 +4，升级扣 3 后 tick 共 +6；跨声明留下正常普通数据。拒绝失效位置和旧表单，比较确认、撤销/重做、重新发行。Chromium 实点设备表单、预览文件、改输入失效、取消零写、重新提交并读实际 IndexedDB Spot 字节。未做负责人手工体验和新自定义资源验收。
