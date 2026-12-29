# 地图节点功能迁移 · 施工与验收记录

## 实交
- 保留地图与节点身份、空间位置、主图及高程。节点功能统一为可空的内联 `functionalities`，局部键不会因重排变化；四种功能按图类型验证。
- 旧实际动作单次迁移为 main，原 actionCondition 迁入功能条件；旧 inspect 或无动作但附条件、混写拒绝有损转换。已有文件诊断定位保留；历史查看不写原文件。Base 8 图 30 节点的内置和分发文件由正式工具重新生成，开发区域图样例也迁入新格式。
- 区域地图按功能投影；同一节点可以有两个移动及开图功能。多项点击只选中，具体按钮按地图、节点、功能和目标检查；旅行入口也复核该地址。普通通路及显式地图收录门槛保留。
- 星图节点无需单实体，空节点可选中；空功能但声明尚未支持的 reveal 节点隐藏，作者诊断。功能的执行条件与真实 graphCapability 分开，已知授权入口禁用而非撤销；子图落点可以无关联实体。多项目标不借首项的主题与购买状态。图的局部 ID 不作为隐匿目标标题。按图和节点选中；补位以所有显式目标去重。
- NEO 在节点→内容→交互复用集合工具、选择器、条件编辑、自动保存，允许复制、删除、重排、插入与换目标。无功能节点仍可编辑；外观与揭示留原页。

## 可复核证据
- `npm test -- tests/data/area-map tests/ui/workspace/neo-area-map.test.ts tests/ui/workspace/map-node-art.test.ts tests/ui/controller/lobby-selector-mount.test.ts tests/ui/workspace/next-area-page-integration.test.ts tests/ui/theme/next-selector-paint.test.ts tests/ui/theme/next-selector-snapshot-0751.test.ts`：8 文件 77 项通过（含空节点、两个移动目标加开图、第二项实际移动、旧格式正规化、重复局部键、禁止绕过显式收录、星座前后组合）。核心晚期回归 5 文件 69 项通过。
- Schema、架构边界、Base 内置及分发内容逐文件核对通过。Windows 分发目录 rename EPERM，使用官方导出器的隔离候选目录，仅同步 8 张地图与其 manifest，再用 --check 核对。
- 全仓 tsc 仍仅有既存四份工程基线 JSON 缺失（travel-fault、gacha-prefix、story-press、story-projection-golden）及三个衍生隐式 any；无本轮新增诊断。
- 隔离真实 Chrome，`.test-artifacts/node-functions-browser.mjs`：真实 Base 星图、独立信息节点、复合节点键盘选择及工作台呈现，无 JS 异常；截图 node-functions-{atlas,info,dual}.png。
- 隔离真实 Chrome，`.test-artifacts/node-functions-neo-browser.mjs`：实际创建并采用 Base 编辑副本、首次进入夏莱办公室地图、选择节点交互页、复制、上移、删除到 zero、Navi 选择千禧年区域图创建新功能；读取工作稿变更文件，确认为独立键和 openMap 正确目标，不增加节点。无 JS 异常。截图 node-functions-neo-{open,initial,reordered,empty,navi}.png。
- 旧 ZIP 正规化后再生成 ZIP 重读回归在 area-map-pack.test.ts；原始输入未被就地改写。

## 手工验收
启动 /game → 世界星图，选择现有世界线及全能基建；已有单功能操作保持原节奏。进入夏莱办公室，地图，选择区域后尝试前往。高级编辑器选择 NEO → 打开当前编辑包内地图，节点→内容→交互，复制、调整顺序、修改目标、添加同类型或不同类型功能。删除全部功能仍可浏览该节点。条件不影响其他功能；节点外观无变化。

本轮未逐一真实浏览器重跑损坏包、三版本快速切换、延迟确认、保存失败重试、拖拽、全套撤权动画、多功能第二项购买及导出编辑归档往返；现有相关测试留在仓库。旧含无动作条件的数据不自动消除条件。新一轮星图自身持久 reveal、节点解锁/价格/Affector 与跨包追加仍属独立专题。
