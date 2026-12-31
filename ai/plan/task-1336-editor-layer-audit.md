# Task 1336 · 调查编辑命令、导航与输入生命周期

状态：待验收

## 1. 任务目标与范围

检查统一编辑管理是否真正控制命令、文档和切换。

## 2. 当前实现

EditorApplication、editor-workbench.ts、entity-document.ts、Story document-session.ts 和 World bindings 都参与编辑。多处直接调用 changeWorkingDefinitions。

## 3. 目标设计

区分页面调用同一命令与页面自行实现命令语义。核对文档身份、输入、撤销、挂起、保存回执、历史与导航各自的所有者。

## 4. 施工方案

对比 Story 节点和 Map 节点增删、Entry 与 IAS 修改、Markdown 与普通字段离开。追踪组合输入、取消、失败重试、关闭重开、旧按钮与迟到事件。判断是否重复建队列或决定保存时机。

## 5. 依赖与施工边界

依赖 1333，结论与 1334、1335 对照。不得将领域命令强行合成万能 CRUD。 遵循 [[ai/initiatives/editor-layer-audit/README|专题约定]]。

## 6. 验收标准

给出至少一对相同操作的成功与拒绝时序。逐处说明模型何时改变、何时可撤销、拒绝后标签和输入是否保持。

## 7. 工作项

- [x] 追踪命令与离开准备
- [x] 核对重复管理及异常路径

## 8. 施工记录

核对 Workbench 生命周期和各 Provider 的成功、拒绝、Pending、撤销、重试与关闭。真实历史 generic/specialized Navi 沿当前 index 跳转的缺口与 1338 共计一项；各文档回执观察确有适配重复，但不属于第二持久化队列。

证据：[[ai/initiatives/editor-layer-audit/evidence-1336|1336 调查交付]]。本专题只读产品源码与已有测试，未修改产品或用户数据，等待负责人验收。
