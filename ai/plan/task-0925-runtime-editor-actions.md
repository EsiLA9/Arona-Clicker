# Task 0925 · 运行时编辑器动作按领域接管

状态：待验收

## 1. 任务目标与范围

使不同类别的运行时编辑动作可以独立修改、提交及回归。

## 2. 当前实现

runtime-editor/actions.ts 的 bindRuntimeDatapackEditorActions 约 312 行，另含 applyRuntimeEditorDraft、bindRuntimeInitAreaActions 等。

主责索引 0925 共 18 条。基准路径样本 `src/ui/runtime-editor/actions.ts`、`src/ui/runtime-editor/collection-prototypes.ts`、`src/ui/runtime-editor/collections.ts`。关联验证样本 `tests/engineering-modularization/current-operation-authoring.test.ts`、`tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts`。

## 3. 目标设计

数据包动作、表单编辑、草案应用、导出与恢复分域。每个入口使用相同的权限与目标身份，宿主只装配需要的模块。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追踪 launcher 到 actions、form、subdialog、persistence 的调用，按操作组提取处理器与表单转换，保留错误定位和草案校验。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0924，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

创建、修改、校验失败、取消、重新打开及导出行为不变。runtime-editor-payment-actions 的同一操作无重复写入。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追踪 launcher 到 actions、form、subdialog、persistence 的调用，按操作组提取处理器与表单转换，保留错误定位和草案校验。
- [x] 创建、修改、校验失败、取消、重新打开及导出行为不变。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- runtime-editor/actions.ts 的 bindRuntimeDatapackEditorActions 原 312 行实际接线改为约 40 行组装。新增 action-bindings.ts 按现有帧序装配草案捕获/字段引用、Chrome/切换与实际包入口、提交及应用/行编辑/诊断定位四个接口。显式 editor() 读取同一真实草案，不建立副本；表单暂存仍先于 Apply，校验、选定、范围、取消和反馈由原业务提交实现负责。原 Mod、Spot、Definition 写入端口及真实身份与错误检查未放宽；Codex 处理保留 0926 边界。
- 继续分出 world-form-bindings.ts，负责 Init 默认区域及 Area 拓扑候选、重排、添加/撤回的实际手势。只读目标 Init 及作者声明歧义事实，保留同 Init 检查、校验错误和原 draft 提交；不引入宽 Controller。现有集合/子对话框/恢复/导出业务模块沿原 API 使用。现有 Init/Area、collection 和主绑定真实节点改用具名且按节点持有的单一监听，重复绑定替换闭包，不累积旧 scope；旧已脱离 DOM 的已挂载节点不再可触发。
- 改前 7 文件 23 项通过、1 项原有环境跳过。改后 runtime-editor-payment-actions 3/3（两项增加同一 scope 重绑定，原失败 Spot 保留、嵌套支付回写断言保留），current-operation-authoring 4/4。新增 runtime-editor-bindings 对一次保存、退役节点和拓扑所有权作独立回归（最终 2/2），另复跑实际 r1-regressions-world-forms，该文件 4/4。实际工作稿和正式游戏状态未直接写入；全部素材使用测试 fixture。整组 TypeScript 检查过程中仅其他 Story preview 模块仍待并行收尾；本片未见剩余类型错误。真实浏览器、所有历史源和全量回归待整组。

- 复跑命令：node node_modules/vitest/vitest.mjs run tests/ui/runtime-editor/{runtime-editor-bindings,runtime-editor-payment-actions}.test.ts tests/engineering-modularization/r1-regressions-world-forms.test.ts --maxWorkers=1 --silent --reporter=dot。一次并行编辑过程中旧代码与新增退役断言交错，实际世界表单 4/4、支付 3/3 通过，退役断言在最新代码上与 editor-workbench-host.test 终轮独立复跑 3/3。
