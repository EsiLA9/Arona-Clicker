# NEO 组件与专业工具组合

承接 [[ai/initiatives/author-test-closure/delivery|1361 交付]] 和 [[ai/initiatives/editor-layer-audit/layer-audit|分层审查]]。首轮只调查及设计，基线 17764f33。以生产控件为起点，让新增页面能找到可直接组合的真实服务。

## N01 调查与设计

- [[ai/plan/task-1372-neo-component-composition|1372 逆向盘点生产控件与实际消费者]]
- [[ai/plan/task-1373-neo-component-composition|1373 对照四类页面的交互分叉与专业边界]]
- [[ai/plan/task-1374-neo-component-composition|1374 提出真实组件样册与首批复用方案]]

依次完成，在本目录合写 component-audit.md。记录实际修订，区分源码事实、已有测试、推断和未验项。无需全量实机验收。禁止修改产品、测试、Afterclass 或其他专题，1374 后停止。

## 待裁定路线

- N02 生产组件样册。直接加载真实组件和生产样式，支持典型状态与交互。
- N03 公共行为收束。仅处理多个页面存在实际差异且值得共享的能力。
- N04 页面组合验证。以 StoryEntry、Enhancement、Init 和普通实体试点，验证实际改动成本再决定推广。

不建设万能表单，不统一专业领域的业务规则，不提前启动长期工程治理。
