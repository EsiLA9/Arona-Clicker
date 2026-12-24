# Task 0795 · 保持三栏挂载并接通经典流与设施局部刷新

状态：待验收

## 1. 任务目标与范围

把 0794 的判断落在真实 DOM 上。聊天、区域、设施往返时保留外壳，余额和产速刷新不反复解析整个设施列表。

## 2. 当前实现

src/ui/controller/controller.ts 当前完整挂载使用 root.replaceChildren；workspace/next-area-refresh.ts 的 refreshNextAreaPage 先调 renderNextAreaRegions，再按 parts 选区，当前只在 area 模式更新中栏；patchUnit 会比较 bindingShape、序列化 SVG 并调用 patchEditorDOM。核查 columns/chat-content.ts、components/shared/header.ts 的 renderResourceStrip、经典流与单 Click 的实际绑定。

## 3. 目标设计

同一 Play 内保留页根、HUD、三栏元素。切模式同步 data-next-area-mode、当前路由、区域 ID、焦点、标题、返回动作及门控。中栏双向实现，特别覆盖详情回聊天；设施切换保留上部主图。保存真实会话锚点及各语境滚动。旅行成功后清旧设施与旧动作，内容变化按稳定实体身份更新。不同语境不继承错误滚动。

数值更新先判断命中范围，再生成必要内容。金额、产速、等级、价格和可用性原位更新；避免仅数字变化时仍生成三栏、扫描整表或序列化 SVG。资源首次由零变正、揭示和列表重排允许局部结构更新。保持原动作参数有效，不能让旧监听闭包继续操作上个实体。

## 4. 施工方案

沿用现有聊天流和 Click，核查退出、重入、订阅、计时器、发送、门控与滚动恢复。正确退役离开区域的绑定和相关浮层，保留其他区域已绑定节点。DOM 提交成功后更新控制器挂载信息；无法安全保留时走明确的原整页路径并记录原因。

## 5. 依赖与施工边界

依赖 0794。禁止重写流、Click 或经济计算，不为了保留节点而把不可见业务页一直运行。保留 Legacy、Records 与其他真实换页原有行为。

## 6. 验收标准

扩展 next-area-page-integration.test.ts、next-area-facility.test.ts。直接保存节点引用并断言跨模式相等；验证中栏真实内容及回聊天后单击只生效一次。测同区刷新、旅行成功与拒绝、长列表中部聚焦、余额跨过购买门槛、剧情阻塞与重复往返。不能只断言截图相似。

## 7. 工作项

- [x] 接通稳定外壳与双向中栏切换
- [x] 收窄数值刷新与监听更新
- [x] 验证节点、滚动、门控和单次动作

## 8. 施工记录

- 同 Play 真实页根、HUD、三栏长期挂载。左 Hero/滚动器、右按 Spot identity 的行、同 Area 中央 panorama 各自保留；chat↔area 替换的仅中栏内容、左栏模式相关控件和应变化的选择态。旅行清旧 Area/focus，变化的业务数据不等待图片。
- 沿现有 renderChatContent/bindStoryActions、FlowScroll 和唯一 Click；退出聊天仅释放原 host 的滚动/图片观察及 scrollbar，保留阅读锚点，重新进入按正常生命周期绑定。真实 Click 同路由旅行和重复 4 次往返后仅一次提交，旧按钮不能再次提交；绝无第二套聊天/生产服务。
- 数值与可购门槛使用同一正式查询直接原位更新价格/等级/产速/门控，未变化属性不写；有真实结构差异才局部重新投影。第一轮真实性能回归发现常态属性重复写入明显，已据此收紧差分及聚焦范围后复测（见 0797）。
