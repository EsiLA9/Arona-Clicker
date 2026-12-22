# Task 0720 · 建立颜色值、色板与运算契约

状态：待验收

## 1. 任务目标与范围

让同一个色值可供配色、图层合成和 DOM 输出复用。作者只需提供颜色字面量。

## 2. 当前实现

src/engine/core/color.ts 提供 Rgba、Hsl、parseColor、mixLinear 和 compositeLayer。src/ui/presentation/theme-palette.ts 生成的 color-mix() 已超出 parseColor 的能力。src/data-services/contracts/color.ts 的 ColorGroupSlot 保留 role，ColorSystem.paletteOfGroup 则只取颜色数组。

## 3. 目标设计

在引擎纯函数模块建立只读 Color，r、g、b 为非线性 sRGB，a 为非预乘透明度，均为 0～1 有限浮点数。持久化用 HEX6/8，编辑中保留精度。解析失败携带原因，透明黑与缺值可区分。色板项含稳定 id、color、可选 role 和 enabled。引用按 ID 寻址，顺序只决定无主色时的首选项。来源和用途放在值外。

## 4. 施工方案

先用已知色样建立转换测试，再实现线性 RGB、OKLab、OKLCH 往返、无彩色无色相、固定明度色相降色度入域。分开提供感知插值、距离、相对亮度、对比度和按浏览器普通叠加规则的 source-over。CSS 仅在输出时序列化。

## 5. 依赖与施工边界

首项可独立开工。保留旧颜色函数行为，避免修改旧调用方。新增持久化字段时按 schema-sync 生成，纯内部模型无需写存档。

## 6. 验收标准

用黑白、灰、纯蓝、黄、半透明和越界目标色验证。HEX 往返每通道误差至多一个 8 位单位，黑白对比度 21，透明层保持底色。非法文本、NaN、重复成员 ID 均有诊断，移动色板项不破坏引用。 依项目约定通过 `npm test` 运行相关回归，临时证据归入 `.test-artifacts/`。

## 7. 工作项

- [x] 值与引用分离
- [x] 转换、合成与误差回归

## 8. 施工记录

523de452 · 新增 theme-next.ts，复用既有 RGBA 数学，增加 OKLab、色域映射、颜色距离、插值及按 ID 查询。next.test.ts 覆盖往返、透明度、重复 ID 与重排。旧包无独立成员 ID，运行时按槽生成的 ID 仅在当前声明内有效。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。
