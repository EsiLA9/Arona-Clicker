# Task 0798 · 明确绘制部位、图层栈与资源候选的语义

状态：待验收

## 1. 任务目标与范围

建立三处真实组件共用的图层解释规则。任何新组件只需说明自己的绘制部位、来源和缺图底板。

## 2. 当前实现

src/engine/types/theme.ts 的 BackgroundLayerDef 已有 id、kind、value、opacity、position、size、repeat、blendMode、attachment、scale、rotation 和 enabled。对照 src/ui/presentation/next-surfaces.ts 的排序、校验和组语义，及 next-render-plan.ts 的绘制顺序。src/ui/components/world/next-area-model.ts 的 imageCandidates、illustration 目前过滤非图片并拼接不同来源，immediateImage 只取首张。

## 3. 目标设计

按“可见实体 → 绘制部位 → 来源 → 有序层 → 单层候选”解析。先处理展示覆盖、揭示和现有状态合并。左封面优先 left.panel，区域全景优先 centerPanel.area.main 再到 left.panel，设施优先 card；缺省才查对应实体的 theme.background。若已有显式继承、排序或清空约定，遵从并在记录中给出判例。区分无声明、显式 empty、禁用层、整体不可见和素材未就绪。显式空层本身不绘制，也不能抹去兄弟；主动清空的部位不得自动补回隐藏图片。

同源次序按正式解析结果从底到顶排列。身份限定在挂载实例、实体、部位与来源内，优先稳定 layer.id。无 ID 使用可解释的来源路径与原索引；重排时无法确定身份就安全重建受影响层。重复 ID 给出诊断和确定性处理，不能丢层、合并错层或串用旧状态。

## 4. 施工方案

先核实当前数据包中实际声明，记录至少一个单图和一个多层或测试声明的前后差异。提取或复用纯解析部分，保持原始组透明度与单层透明度分离。不能先乘组透明再二次应用。集中处理支持字段和非法值。旧单图过渡读取必须在 0800 退出，避免两套显示真相。

## 5. 依赖与施工边界

开工前先做 0802 的基线。核查 tests/ui/workspace/next-area-model.test.ts、现有 Next surface 测试。沿用已有 Schema，不扩作者字段。已揭示状态之前不得解析隐藏 Pic 或向 DOM 暴露引用。

## 6. 验收标准

表驱动测试覆盖三部位优先级、同源多图、独立全景、缺省回退、明确清空、多个同图引用、空层、禁用、无 ID 与重复 ID。运行基准素材得到五个有序绘制层，三张不同图片互不成为候选。验证早期单图效果及无授权显示时零请求。

## 7. 工作项

- [x] 列出来源和字段解释表
- [x] 完成有序解析与身份判断
- [x] 锁定单图兼容、揭示与回退行为

## 8. 施工记录

- 真实起点 7a8a0642 的 Area/Spot 仅取首图，并把多个不同 Host 与背景连成候选。本批撤除 model 的旧 image 字段。NextAreaModel.sources 现在是 NextVisualStack:{part,entity,source,hostId,opacity,roles?,cleared,layers,issues}，每层为已验证几何+有序 Paint+独立 key；模型从不查询 Pic URL。
- 可见实体先按既有表现覆盖和揭示。封面 left.panel→本实体有效 global(包含既有背景/全局 Host 的原正式优先级)，区域全景 centerPanel.area.main→left.panel→global，设施 card→global。已选层声明即使 []、全禁用、empty 或整组=0 也不串接其它来源；无声明显示旧中性占位。按既有 Next 声明编译/状态覆盖及 order；明确 empty 是 no-op，不删除兄弟，未授权实体不绑定资源。
- 同一源中每个 image 仅保留自己明确 Pic（合法直接图片 URL 可用），没有作者备用关系便不合成备选。归一化稳定 layer.id，匿名以来源路径、原索引和紧凑内容区分，重复 ID 诊断并独立保留、order 先选首个同名；不因其中一个非法层丢掉其它。透明度组与层分开，非法整组数值回退1并诊断；使用原 Next 既有有效几何字段与 URL 校验。
- 共享 next-surfaces 的 authoredLayers / normalizeLayerGeometry / resolvePaint；保持旧通用 Surface 行为不变。实际模型及专用合同测试共6项验证，无 URL 查询，单图、多层、独立全景、未登记、空/禁用/组0、duplicate/匿名、实际 state 覆盖。
