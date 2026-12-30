# Task 1205 · 按现行需求清点实体成员与工具缺口

状态：待验收

## 1. 任务目标与范围

以当前契约和实际作者需求确定交付范围。旧页面可整页抛弃，旧按钮和历史入口没有保留义务。

## 2. 当前实现与调查入口

workspace/editor-workbench.ts 的 supportsNeo、projectActive、工具绑定，editor-application/documents.ts 注册与 entity-routes.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

按成员底表、配置与工具登记目标操作、真实修改入口和缺口。每项决定直接重建、复用领域服务、明确放弃或后置。查工作台白名单、空栏及绑定绕过点，移除旧视觉的推荐引用。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为无。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

交付当前功能清单和废弃清单，各有负责人。旧版独有但无现行用途的能力可直接退出，不作为切换前置。

## 6. 工作项

- [x] 按现行需求清点实体成员与工具缺口，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

实机基准、现行能力清单及 IAS 逐页组合已记录于 [[ai/initiatives/editor-capabilities/current-baseline|本轮基准与接管清单]]。17 张同尺寸图与 trace、样稿见 .test-artifacts/neo-ias-baseline-1230。Edge 159 独立作者副本，无 pageerror；基准使用已采用编辑副本，未采用作者读取另由1207验证。未把旧形式列为继承义务。
