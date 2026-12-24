# Task 0920 · 拆解故事编辑器事件绑定

状态：待验收

## 1. 任务目标与范围

把超长 bind 变成可逐组替换与测试的交互注册。

## 2. 当前实现

StoryEditorController.bind 约 753 行，另有 authoringClick 和 editor-dialog、document-actions 等处理入口。

主责索引 0920 共 6 条。基准路径样本 `src/ui/story-editor/card-gradient-dialog.ts`、`src/ui/story-editor/catalog-dialog.ts`、`src/ui/story-editor/condition-tree-dialog.ts`。

## 3. 目标设计

按目录、文档、节点、检查器、弹窗和预览拆分绑定。根事件委托和局部监听各有清楚作用域，每次绑定都能释放。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。逐个追 data 属性、委托与直接监听的命令目标，先迁边界清楚的组，再把共享门禁放在合适的上游。静态组合注册并删除旧大函数中的重复分派。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0919，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

同一节点经局部重绘后一次输入只触发一次命令，旧弹窗不会提交新文档。列清各交互归属，原 753 行函数不再容纳跨域行为。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 逐个追 data 属性、委托与直接监听的命令目标，先迁边界清楚的组，再把共享门禁放在合适的上游。
- [x] 同一节点经局部重绘后一次输入只触发一次命令，旧弹窗不会提交新文档。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 原 StoryEditorController.bind 753 行现为约 59 行明确装配（`StoryRegionBindings` 为实际入口）。`region-binding.ts` 统一根级 capture 历史/写入门禁及 listener 生命周期，用显式静态前后顺序分派到每组能力，不扫描目录/注册全局服务，不接受 UIController，也不在第二份控制器中复制业务方法。每一根只允许一个安装，重复绑定先释放原安装；根更替、旧 disposer 和新的安装分别校验真实 owner。原只读历史 renderer 使用独立 bindReadOnlyDocument，并保留历史版本预览特殊 gate。实际 UI 准备 inline text/reference controls 和 native conflict controls 仍在原列生命周期内，订阅继续由原 scope 的 disposer 退订。
- `binding-document.ts` 负责导航、recovery、工作文件正文输入、Entry/Pool 条件/结果及文档命令的分流，按原顺序把明确操作委托给真实域命令。`binding-preview-reference.ts` 负责演出确认/选择、引用与 Flag/卡片弹窗（实际 0924 previewSession 决议链）；`binding-inspector.ts` 负责共用编辑门禁、节点类型、主题/演出设计、条件输入、legacy 表单及 working inspector 分流，继续调用 0922/0923 的真实命令/属性修改；无重复提交入口。`binding-node-interactions.ts` 统一选择/键盘、context menu、共享 clipboard、跨独立 center/right 容器的节点/Flag 拖拽，以及 overlay pointer 追踪；剪贴与拖动状态由同一个 StoryNodeInteractions 实例拥有，不能每个局部 DOM 重建独立建立。菜单回调仍检查 original draft/target/anchor，并新增本 scope write guard/abort 检查；局部根释放只关闭实际该根 anchor/menu 和它的 pointer capture。原节点命令/属性规则未改变（保持正式文件 working order/undo，legacy draft 操作、Flag table binding、声明修订/只读守卫）。原 card-gradient-dialog/catalog-dialog/condition-tree-dialog/document-actions/editor-dialog/node-context-menu 均保留实际职责，明确入口从上述组接线，不另建弹窗或重复监听。
- 新 `tests/engineering-modularization/story-source-session.test.ts` 的第三项直接证明同一个 DOM root 绑定两次、旧 disposer 晚到、只读 fence、最终释放都不会倍增命令。实际 6 文件 22/22 回归（Story forms 覆盖 Clip/Choice/Entry card、主题位置、Operation 与 travel 节点输入，版本入口/读失败重试、原生保存、关系、工作台局部重绘与关闭）；另单独运行 `r1-regressions-file-persistence.test.ts -t 'auto-saves real World and Story fields'` 1/1 通过（余 3 项按名称过滤），真实 Story Canvas 正文输入、native file 节点 drag/reorder、undo、正式采用及应用版本都通过。原基线 4 文件 17/17。最终 source/native save 2 文件 4/4。跨栏拖拽保留共享实例，实测文件节点拖动；并未另声称物理浏览器跨栏 Flag drag 已验收。
- 同时施工快照 atlas：value SCC 0，最大混合 SCC 16，StoryEditorController 仍有 4690 行（基线 bind 753 行已无旧实现，剩余作者操作由本组其他片接管）；独立 region-binding 58、document handler 165、inspector handler 312、node interaction 395、preview/reference handler 82 行；这些消费模块仅导入契约及实际模型/命令，不导入原大 Controller。TypeScript exit 0、架构检查通过；实际浏览器和全量套件由组末验收。
