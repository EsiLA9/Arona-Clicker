# Task 0791 · 按组件用途解析 Area 与 Spot 图片来源

状态：待验收

## 1. 任务目标与范围

把“这里要显示什么”与“现有主题把图放在哪里”分开。交付左栏封面、中栏全景、设施插画三个真实使用处。相同 Pic 可供多个部位使用，仍允许各自裁切和透明度。

## 2. 当前实现

src/ui/components/world/next-area-model.ts 的 illustration 先查 left.panel 或 card，再查 theme.background。firstImage 取首张可解析图，只留下 URL 和 opacity。next-area-page.ts 的 areaArt 同时服务左栏与中栏，设施另写 img。检查 components/presentation/card-picture.ts、presentation/next-surfaces.ts 的 safeImageUrl 及 data-services/assets/pic-resolver.ts 对已有内容的规则。

## 3. 目标设计

先由现有实体表现与揭示逻辑确定允许显示的内容，再按用途解析。保留来源实体、用途、候选引用、当前可用地址与合成透明度之间的对应关系。字段和数据结构按实际代码裁剪。区分“根本没有图”“引用存在但尚未登记”“不允许展示”。不会显示的隐藏资源既不请求也不进入 DOM。

| 部位 | 首版来源 | 回退 |
| --- | --- | --- |
| 左栏区域封面 | 当前可见 Area 的既有 left.panel 图片 | 区域背景有效图、原几何底图 |
| 中栏区域全景 | 当前声明有明确独立用途时采用，否则复用区域封面 | 同一资源可不同裁切，不虚构新 Host |
| 设施插画 | 已知 Spot 的 card 有效图片 | 实体背景有效图、现有设施符号 |

保留当前候选顺序、启用状态、父子透明度与 URL 校验。首选暂不可用时即使已有次选，也要能发现首选迟到。无图不输出空 src。CSS 控制 cover/contain。

## 4. 施工方案

锁定 next-area-model.test.ts 现有行为。把旧字段到用途的适配收在小范围内，模板不再猜 Host。实际接通三处，说明运行时表现覆盖、内容包及未知实体的优先级。记录资源变更可观察到的真实 ID，供 0792 使用。

## 5. 依赖与施工边界

先采集 0797 基线。沿用 PicQueryPort、resolveEntityPresentation 及现有模型；不改数据包格式、编辑器或引擎加载规则。

## 6. 验收标准

有图、无图、无效地址、禁用层、零透明、同图复用、首选迟到、未揭示与旅行后空区域均有断言。锁定设施不从资源请求、属性、提示或备用文字泄漏身份。保留现有透明度与当前地点语义。

## 7. 工作项

- [x] 核对来源、覆盖与揭示规则
- [x] 接通三处消费者并保留候选依赖
- [x] 用正式模型及 DOM 测试证明降级行为

## 8. 施工记录

- 实际数据流：GameReadModel→既有实体表现及揭示→NextAreaModel.sources→三个模板用途。区域封面先取 left.panel，区域全景允许已存在 centerPanel.area.main 的独立图片声明优先，否则复用封面；设施取 card。各候选按显式层、背景的顺序，不创建新 Host 或数据格式。
- 候选保留 Pic ID、来源实体、用途、父子透明度与排序；PicService 真实登记后可重新解析。未揭示、禁用、透明度为零及不安全 URL 不会加载；未知实体不输出图像绑定。CSS 自有 cover/contain、原几何及设施符号在缺图时占位。
- 模型 3/3 及真实浏览器动态图片专项已验证；独立全景优先级也有断言。
