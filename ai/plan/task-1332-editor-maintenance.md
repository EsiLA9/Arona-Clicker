# Task 1332 · 核实 Navi 依赖环与公共控件边界

状态：待验收

## 1. 任务目标与范围

判定 Navi 双向依赖的实际影响并处理明确的层级倒置。

## 2. 当前实现

shared/navi.ts 挂载 navi-directory.ts，后者以 import type 引用 NaviField、NaviItem、NaviProvider，同时使用工作台树服务。

## 3. 目标设计

分别画出类型与运行时依赖。若仅类型环且契约归属清晰，可记录保留理由。若确有跨层泄漏，优先由调用方提供最小数据与操作。

## 4. 施工方案

检查模块初始化、树选择与销毁、Provider 回调和历史跳转。确需共享的契约再下沉。不得复制树控件或添加无行为转发层。

## 5. 依赖与施工边界

独立。保持 Navi 现有外观与普通输入、目录、高级搜索的交互。 遵循 [[ai/initiatives/editor-maintenance/README|专题约定]]。

## 6. 验收标准

架构检查区分混合环与运行时环。验证取消、键盘确认、切换来源后迟到结果失效、历史缺同版索引不跳当前。禁止通过屏蔽告警验收。

## 7. 工作项

- [x] 核实依赖边类型
- [x] 验证处理结论和回归

## 8. 施工记录

- 导入关系：navi.ts → navi-directory.ts（运行时值 mountNaviDirectory；类型 NaviDirectory）；navi-directory.ts → navi.ts（仅 import type NaviField/NaviItem/NaviProvider），因此不是模块初始化值循环。保留这组明确归属于 Navi 的契约，不新增文件仅为消除混合环。目录继续复用 EditorExplorerService、真实工作台目录结构/筛选、绑定和销毁（AbortSignal 与 unbind）。
- 实际问题：Navi 在没有主题 Context 时通过 `{escapeHtml:p.escape} as UIContext` 假装拥有完整游戏读取能力。沿 editor-explorer-column → 目录/滚动、editor-workspace-frame → workspace-titlebar → tabs → presentation-service 核实真实用量：仅 HTML 转义与可选表头主题。因此公共表头明确接受仅转义或真实主题能力，目录与 Navi 不再要求整个 UIContext。生产完整 Context 的主题渲染保持原样，无主题时默认 auto，不模拟其他能力、不复制目录 UI。
- 实际问题：高级选择器在原字段被换掉但 Modal 仍存在时，迟到意群读取会进入旧 Modal，查看来源只判断目标见证而不检查原字段仍在。沿现有 session.valid 约束相同输入身份，对异步筛选及来源查看增加失效门禁，继续使用原有提交见证和释放逻辑。未改历史引用的语义或目标数据。
- 回归 7 文件 38/38 通过，无跳过：neo-navi、neo-navi-witness、author-navi、author-file-version-selection、editor-explorer-structure、author-linked-story-navi、author-story-effective-relations；覆盖有效键盘确认一次、取消、复用目录展开、预览/多选隔离、旧字段迟到筛选及查看来源无效、新来源筛选正常、拒绝过期版本，以及历史缺同版索引时禁止跳当前。真实 NEO Entry/Story 联动通过 DOM 集成测试。
- 架构检查与独立基线均通过硬边界；Navi 的静态混合 SCC 仍如基线明确提示（其他 4 组同类提示与原大型文件提示保持，未屏蔽或修改架构检查）。类型检查通过；不进行全仓回归、真实浏览器或负责人验收。
