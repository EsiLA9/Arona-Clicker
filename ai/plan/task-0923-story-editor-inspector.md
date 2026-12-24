# Task 0923 · 条件、Flag 与属性检查器

状态：待处理

## 1. 任务目标与范围

让新的条件叶或属性字段只修改对应控件和必要的领域协议。

## 2. 当前实现

condition-tree-model、condition-leaf-editors、flag-table-binding、property-fields 和 structured-value 分担属性编辑。

主责索引 0923 共 14 条。基准路径样本 `src/ui/story-editor/condition-fields.ts`、`src/ui/story-editor/condition-leaf-editors.ts`、`src/ui/story-editor/condition-tree-model.ts`。关联验证样本 `tests/engineering-modularization/author-required-creation.test.ts`。

## 3. 目标设计

条件树、Flag 表、属性和诊断消费统一事实来源，显示、校验、提交各有职责。复用现有选择器，避免按实体复制同一交互。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按字段输入到命令的路径收拢绑定，提取重复条件与引用处理。非当前编辑态也使用对应版本分析结果，保留局部输入与错误提示。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0922，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

编辑条件、Flag 与依赖项后摘要及引用同步。只读版本能查阅，取消和校验失败不写源。重复进入无多次监听。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按字段输入到命令的路径收拢绑定，提取重复条件与引用处理。
- [ ] 编辑条件、Flag 与依赖项后摘要及引用同步。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
