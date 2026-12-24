# Task 0926 · 世界、图鉴与实体编辑能力

状态：待处理

## 1. 任务目标与范围

在复用工作区与作者数据服务的同时隔离世界、图鉴和实体编辑行为。

## 2. 当前实现

bindRuntimeEditorCodexActions 约 169 行，world-browser-provider、world-authoring-source、codex、entity-workbench 和 entity-document 连接不同工具。

主责索引 0926 共 38 条。基准路径样本 `src/ui/components/shared/editor-entity-icon.ts`、`src/ui/runtime-editor/codex-details/field-tree.ts`、`src/ui/runtime-editor/codex-details/index.ts`。关联验证样本 `tests/engineering-modularization/author-world-entity-sources.test.ts`、`tests/engineering-modularization/entity-document.test.ts`。

## 3. 目标设计

实体浏览、文档、图鉴详情和世界编辑行为有各自入口，使用统一版本、选择和文档协议。编辑器无需持有整个玩家 Controller。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按 Area、Spot、支付条件和实体详情各追一条真实路径，清理重复分发与历史直写。核查公开入口、证据不足保留项与跨版本来源。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0925，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

世界工具和故事工具互跳后位置与文档正确。entity-document、entity-routes、world-forms 等相关回归通过，提交两个编辑器门面的职责差异。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按 Area、Spot、支付条件和实体详情各追一条真实路径，清理重复分发与历史直写。
- [ ] 世界工具和故事工具互跳后位置与文档正确。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
