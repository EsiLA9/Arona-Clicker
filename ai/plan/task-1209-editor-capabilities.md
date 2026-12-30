# Task 1209 · 统一引用解析、定位与返回

状态：待验收

## 1. 任务目标与范围

统一按包、版本、源字段位置与目标身份解析候选、正反查和跳转。索引提供事实，导航管理准备与提交，控件仅发意图。

## 2. 当前实现与调查入口

AuthoringProjectIndex、workspace/author-semantic-reference.ts、author-navi.ts、editor-application/navigation.ts。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

用默认名单、挂载与 Story 引用接通同一解析结果。明确歧义、失效、覆盖不足、拒绝跳转和缓存失效；引用卡与高级选择器不自行扫描注册表。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1207，可与 1208 并行。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

双向定位准确，改稿后两端同修订，拒绝导航不更换标签或选中项。无目标和重复 ID 不猜测首项。

## 6. 工作项

- [x] 统一引用解析、定位与返回，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

统一以 AuthoringProjectIndex 解析引用，Navi 来源来自确定的作者包与可读依赖。引用跳转保存 owner、mod、table、id、revision/path/occurrence、索引代，点击重新校验而非把陈旧卡片指向另一个包。旧语义引用无目标/有歧义不会猜测；neo-management-final 6 文件29项包含5项引用测试及真实 Entry；历史与新增实体消费者仍以覆盖专题接入为准。
