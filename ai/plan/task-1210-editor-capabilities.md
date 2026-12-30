# Task 1210 · 双领域验证管理职责与依赖方向

状态：待验收

## 1. 任务目标与范围

给每个状态标唯一责任方，区分实例位置、文档修订、草稿值、视图焦点和临时弹层。消除新旧双写与无消费者包装。

## 2. 当前实现与调查入口

沿 Entry 与 IAS 两条链追踪 author-file-versions、保存、导航及注册的实际调用。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

从同一临时包切换两个实例，改引用后保存失败、返回、重试、切历史。对照无 UI 领域测试与工作台集成测试，记录调用及依赖方向。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1208、1209。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

不增加第二个工作台、全局管理器或镜像存储。管理代码无需了解页签文案、DOM 或 CSS。确认现有 UI 可继续使用。

## 6. 工作项

- [x] 双领域验证管理职责与依赖方向，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

实际 owner：BrowseInstance 持有导航；AuthoringProjectIndex 持作者事实；working-copy 持草稿与修订；AuthorViewSave 持提交回执；领域页仅有 Switch/临时控件状态。Entry 与 IAS 已共用双栏、选择器，自动化与实际 Edge 独立样本部分通过。剩余联合保存失败/返回/重试/历史组合，不能称全部验收。

第二检查点（2026-12-30）：独立 Chrome 验证 Entry 引用保存失败、跨 IAS、原实例、历史/当前、重试持久化、玩家状态不变；损坏同作者文件禁止编辑，修复恢复同实例。仅失败状态提供底部重试，维护工具精准定位原损坏文件。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。

第三检查点（2026-12-30）：实证普通顶层 text/number/textarea 在尚未 change 时未受保护，已修复采用现有 EntityDraft.inputs/witness、合法写入仍 typed。最新真Chrome2/2覆盖非法保留/历史拒绝/合法修正/保存故障重试；尚未按确认的多阶段专业局部草稿仍列1223剩余核查，不假称全部局部输入已自动保存。 详见 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三专项证据]]。
