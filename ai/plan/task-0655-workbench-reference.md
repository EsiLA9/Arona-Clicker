# Task 0655 · 以 Story 为基准统一引用属性、选择与只读跳转

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/workbench-core/README|高级编辑器工作台架构与交互复用]]。

以 Story「起始于」为样板，让编辑输入、只读展示、跳转和选择窗共享同一引用解析结果，再用 Entry 的 Story 引用验证复用。

## 2. 当前实现

从 story-editor/scene-view.ts、story-editor/controller.ts 和 workspace/entity-workbench.ts 追踪字段到索引、主题与导航。结合 0650 全实体调查和 0649 的只读差异核对已有 editor-author-property 用法。

## 3. 目标设计

字段定义声明允许的目标类型、必填性、来源、权限及展示能力。统一返回 ID、显示名、解析状态与可执行动作。组件可读取结果展示，输入和模态窗共用候选。写入仍走所属文档原提交路径。

## 4. 施工方案

先固定 Story 当前与历史行为，再提取最小接口，接入 Entry。保留场景卡片双击应用目标主题，移除重复引用按钮。缺失或歧义显示原 ID 和原因，不清空、不自动改写。

## 5. 依赖与施工边界

依赖 0652、0654，复用 0653 的失效反馈。0650 提供调查证据，无需等待全实体迁移。不强制外观一致，不修改 Schema。

## 6. 验收标准

验证两种实体、三种版本、可选和必填约束、同 ID 异来源、缺失及歧义。历史只读仍可导航，主题应用不改作者数据。选择窗取消零写入，切页后旧选择不能写入新标签。记录仍需专用适配的字段及原因。

## 7. 工作项

- [x] 核对施工基线。验收时 HEAD 为 7022f2c8，标签恢复、启动位置、调试跳转与部分 Story 改动仍在本机工作树。核实相关入口后再施工，保留已有改动。
- [x] 补充上述行为回归，按施工方案迁移并清理旧分支。
- [ ] 通过 npm test 运行相关套件（author-version-provider-targets、historical-entry-identity、dev-navigation-routing、editor-theme-memory），核对类型检查和真实操作，记录证据与未验项。

## 8. 施工记录

2026-12-19，7022f2c8 及本机已有修改。workspace/author-reference.ts 提供字段约束与候选解析。Story 场景卡双击应用主题，中键打开已索引声明，历史只读沿用同一张卡。Entry 的关联 Story 按来源范围和唯一可用候选判断。三版本场景用例核对了导航调用与作者数据不变。实际跳转落点仍待浏览器复核。局部标记依赖节点及返回范围，结构化列表依赖元素身份，场景主题依赖颜色组，这些继续由业务适配。

本批 npm test 定向 16 套 80 项通过，tsc --noEmit 通过。初次并行有两项版本就绪断言失败，原断言串行通过，随后将版本就绪等待上限统一为 4 秒再跑。见 .test-artifacts/652-final.log。另跑 author-pack-indexeddb 时 Chrome 与 Headless Shell 在返回结果前分别退出（2147483651、3221225595），见 .test-artifacts/653-chrome.log、653-browser.log。未跑全量。
