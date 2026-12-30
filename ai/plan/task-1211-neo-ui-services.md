# Task 1211 · 建立 StoryEntry 实机基准与组件清单

状态：待验收

## 1. 任务目标与范围

定义正式视觉参照和公共交互清单，区分页面组合、控件行为、领域专用及样式所有者。直接复用有效的 IAS 调查。

## 2. 当前实现与调查入口

story-editor/view.ts 的 createNeoEntryColumns、authoring-view.ts 与 1193、1194 的现有证据。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

同尺寸记录 Entry、StoryNode、Pic、Map 的身份、集合、引用、选择器、错误、只读和返回。列出现有导出、绑定、样式加载、外部依赖及第二消费者。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-ui-services/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1205，可与 1206 并行。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

每个待抽取部分至少有两个真实用途；只有一个用途的留在业务页。没有重复样册与空壳抽象。

## 6. 工作项

- [x] 建立 StoryEntry 实机基准与组件清单，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

实机基准、现行能力清单及 IAS 逐页组合已记录于 [[ai/initiatives/editor-capabilities/current-baseline|本轮基准与接管清单]]。17 张同尺寸图与 trace、样稿见 .test-artifacts/neo-ias-baseline-1230。Edge 159 独立作者副本，无 pageerror；基准使用已采用编辑副本，未采用作者读取另由1207验证。未把旧形式列为继承义务。
