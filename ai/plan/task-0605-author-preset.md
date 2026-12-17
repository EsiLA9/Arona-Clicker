# Task 0605 · 用有限预设一次生成普通声明

状态：待处理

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

- [ ] 定义最小设备输入。
- [ ] 接入普通声明创建与历史。
- [ ] 记录「用有限预设一次生成普通声明」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
